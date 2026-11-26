import { newFeatureId } from 'app/lib/id';
import { usePersistence } from 'app/lib/persistence/context';
import { CMomentLog } from 'app/lib/persistence/moment';
import { useZoomTo } from 'app/hooks/use_zoom_to';
import type { Point, Polygon } from 'geojson';
import { useAtomCallback } from 'jotai/utils';
import polylabel from 'polylabel';
import { useCallback } from 'react';
import { useQueryClient } from 'react-query';
import toast from 'react-hot-toast';
import { dataAtom, momentLogAtom } from 'state/jotai';
import { Mode, modeAtom } from 'state/mode';
import type { IWrappedFeature } from 'types';
import {
  type InterestGeometry,
  type ParsedInterest,
  serializeInterestFile
} from './interest_file';
import { EMPTY_FORM, type InterestForm, validateForm } from './schema';
import {
  existsOnDiskAtom,
  formAtom,
  savedSnapshotAtom,
  savingAtom,
  showErrorsAtom,
  sourceIdTouchedAtom
} from './state';
import {
  deleteInterest,
  INTERESTS_KEY,
  putInterest,
  useCategories
} from './use_interests';

export interface GeometryReadout extends InterestGeometry {
  polygonCount: number;
  pointCount: number;
  other: number;
}

export function readGeometry(
  features: Iterable<IWrappedFeature>
): GeometryReadout {
  let polygon: Polygon | null = null;
  let point: Point | null = null;
  let polygonCount = 0;
  let pointCount = 0;
  let other = 0;
  for (const { feature } of features) {
    const g = feature.geometry;
    if (g?.type === 'Polygon') {
      polygonCount++;
      polygon ??= g;
    } else if (g?.type === 'Point') {
      pointCount++;
      point ??= g;
    } else other++;
  }
  return { polygon, point, polygonCount, pointCount, other };
}

export function snapshotOf(form: InterestForm, g: InterestGeometry): string {
  return JSON.stringify({ form, polygon: g.polygon, point: g.point });
}

export function centreOf(polygon: Polygon): [number, number] {
  const [x, y] = polylabel(polygon.coordinates as number[][][], 1e-7);
  return [x, y];
}

function feature(geometry: Polygon | Point): IWrappedFeature {
  return {
    id: newFeatureId(),
    at: '',
    feature: { type: 'Feature', properties: {}, geometry }
  } as IWrappedFeature;
}

export function useInterestActions() {
  const rep = usePersistence();
  const transact = rep.useTransact();
  const zoomTo = useZoomTo();
  const qc = useQueryClient();
  const categories = useCategories();

  /** Replace everything on the map with the given geometry. */
  const setMapGeometry = useAtomCallback(
    useCallback(
      async (get, set, g: InterestGeometry) => {
        const ids = Array.from(get(dataAtom).featureMap.keys());
        const put: IWrappedFeature[] = [];
        if (g.polygon) put.push(feature(g.polygon));
        if (g.point) put.push(feature(g.point));
        set(dataAtom, (d) => ({ ...d, selection: { type: 'none' } }));
        set(modeAtom, { mode: Mode.NONE });
        await transact({
          deleteFeatures: ids,
          putFeatures: put.map(({ at: _at, ...rest }) => rest),
          quiet: true
        });
        set(momentLogAtom, new CMomentLog());
        if (put.length) zoomTo(put);
      },
      [transact, zoomTo]
    )
  );

  const loadInterest = useAtomCallback(
    useCallback(
      async (_get, set, parsed: ParsedInterest) => {
        await setMapGeometry(parsed);
        set(formAtom, parsed.form);
        set(existsOnDiskAtom, true);
        set(sourceIdTouchedAtom, true);
        set(showErrorsAtom, false);
        set(savedSnapshotAtom, snapshotOf(parsed.form, parsed));
      },
      [setMapGeometry]
    )
  );

  const newInterest = useAtomCallback(
    useCallback(
      async (_get, set) => {
        await setMapGeometry({ polygon: null, point: null });
        set(formAtom, EMPTY_FORM);
        set(existsOnDiskAtom, false);
        set(sourceIdTouchedAtom, false);
        set(showErrorsAtom, false);
        set(
          savedSnapshotAtom,
          snapshotOf(EMPTY_FORM, { polygon: null, point: null })
        );
        set(modeAtom, { mode: Mode.DRAW_POLYGON, modeOptions: {} } as any);
      },
      [setMapGeometry]
    )
  );

  const placePin = useAtomCallback(
    useCallback(
      async (get) => {
        const { polygon, point } = readGeometry(
          get(dataAtom).featureMap.values()
        );
        if (!polygon) return;
        const pin = feature({ type: 'Point', coordinates: centreOf(polygon) });
        const old = Array.from(get(dataAtom).featureMap.values()).filter(
          (f) => f.feature.geometry?.type === 'Point'
        );
        const { at: _at, ...rest } = pin;
        await transact({
          note: 'Place pin',
          deleteFeatures: old.map((f) => f.id),
          putFeatures: [rest]
        });
        void point;
      },
      [transact]
    )
  );

  const save = useAtomCallback(
    useCallback(
      async (get, set): Promise<boolean> => {
        const form = get(formAtom);
        const geo = readGeometry(get(dataAtom).featureMap.values());
        const errors = validateForm(form, categories);
        const geoError =
          geo.polygonCount !== 1
            ? 'Draw exactly one polygon'
            : geo.pointCount > 1
              ? 'Only one pin is allowed'
              : geo.other
                ? 'Remove lines and other shapes'
                : null;
        if (Object.keys(errors).length || geoError) {
          set(showErrorsAtom, true);
          toast.error(geoError ?? 'Fix the highlighted fields first');
          return false;
        }
        set(savingAtom, true);
        try {
          const text = serializeInterestFile(form, geo);
          const exists = get(existsOnDiskAtom);
          await putInterest(form.sourceId, text, !exists);
          set(existsOnDiskAtom, true);
          set(savedSnapshotAtom, snapshotOf(form, geo));
          await qc.invalidateQueries(INTERESTS_KEY);
          toast.success(`Saved ${form.sourceId}.json`);
          return true;
        } catch (e) {
          toast.error((e as Error).message);
          return false;
        } finally {
          set(savingAtom, false);
        }
      },
      [categories, qc]
    )
  );

  const remove = useAtomCallback(
    useCallback(
      async (get) => {
        const { sourceId } = get(formAtom);
        if (!get(existsOnDiskAtom)) return;
        if (!window.confirm(`Delete ${sourceId}.json from disk?`)) return;
        try {
          await deleteInterest(sourceId);
          await qc.invalidateQueries(INTERESTS_KEY);
          toast.success(`Deleted ${sourceId}.json`);
          await newInterest();
        } catch (e) {
          toast.error((e as Error).message);
        }
      },
      [qc, newInterest]
    )
  );

  return { loadInterest, newInterest, placePin, save, remove };
}
