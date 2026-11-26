import type { GeoJSONSource, MapMouseEvent } from 'mapbox-gl';
import { MapContext } from 'app/context/map_context';
import type { FeatureCollection } from 'geojson';
import { useContext, useEffect, useMemo, useRef } from 'react';
import { CATEGORY_COLOR_EXPR } from './category_colors';
import type { InterestEntry } from './use_interests';

const SRC = 'unguided-others';
const FILL = 'unguided-others-fill';
const LINE = 'unguided-others-line';
const LABEL = 'unguided-others-label';

/**
 * Draw every saved interest (except the one being edited) faintly
 * on the map for context. Re-adds itself whenever the style reloads.
 */
export function useContextLayer(
  entries: InterestEntry[] | undefined,
  currentId: string | null,
  onPick: (sourceId: string) => void
) {
  const pmap = useContext(MapContext);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  const data = useMemo<FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: (entries ?? [])
        .filter((e) => e.parsed?.polygon && e.sourceId !== currentId)
        .map((e) => ({
          type: 'Feature',
          properties: {
            sourceId: e.sourceId,
            name: e.parsed!.form.name,
            category: e.parsed!.form.category
          },
          geometry: e.parsed!.polygon!
        }))
    }),
    [entries, currentId]
  );
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    const map = pmap?.map;
    if (!map) return;

    const apply = () => {
      if (!map.isStyleLoaded() && !map.getStyle()) return;
      const src = map.getSource<GeoJSONSource>(SRC);
      if (src) {
        src.setData(dataRef.current);
        return;
      }
      map.addSource(SRC, { type: 'geojson', data: dataRef.current });
      map.addLayer({
        id: FILL,
        type: 'fill',
        source: SRC,
        paint: {
          'fill-color': CATEGORY_COLOR_EXPR as any,
          'fill-opacity': 0.18
        }
      });
      map.addLayer({
        id: LINE,
        type: 'line',
        source: SRC,
        paint: {
          'line-color': CATEGORY_COLOR_EXPR as any,
          'line-width': 1.5,
          'line-opacity': 0.8
        }
      });
      map.addLayer({
        id: LABEL,
        type: 'symbol',
        source: SRC,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 12,
          'text-allow-overlap': false
        },
        paint: {
          'text-color': '#1f2937',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5
        }
      });
    };

    const onStyle = () => apply();
    const onClick = (e: MapMouseEvent) => {
      const f = map.queryRenderedFeatures(e.point, { layers: [FILL] })[0];
      const id = f?.properties?.sourceId;
      if (id) pickRef.current(id);
    };
    const onEnter = () => (map.getCanvas().style.cursor = 'pointer');
    const onLeave = () => (map.getCanvas().style.cursor = '');

    map.on('style.load', onStyle);
    map.on('styledata', onStyle);
    map.on('dblclick', FILL, onClick);
    map.on('mouseenter', FILL, onEnter);
    map.on('mouseleave', FILL, onLeave);
    apply();
    return () => {
      map.off('style.load', onStyle);
      map.off('styledata', onStyle);
      map.off('dblclick', FILL, onClick);
      map.off('mouseenter', FILL, onEnter);
      map.off('mouseleave', FILL, onLeave);
    };
  }, [pmap]);

  useEffect(() => {
    const src = pmap?.map?.getSource<GeoJSONSource>(SRC);
    src?.setData(data);
  }, [pmap, data]);
}
