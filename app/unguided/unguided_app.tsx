import { Dialogs } from 'app/components/dialogs';
import { ErrorBoundary } from 'app/components/elements';
import { MapComponent } from 'app/components/map_component';
import Modes from 'app/components/modes';
import Notifications from 'app/components/notifications';
import SearchBoxButton from 'app/components/search/search_box_button';
import { MapContext } from 'app/context/map_context';
import { useMapKeybindings } from 'app/hooks/use_map_keybindings';
import type PMap from 'app/lib/pmap';
import { useHotkeys } from 'integrations/hotkeys';
import { useAtomValue } from 'jotai';
import { Tooltip as T } from 'radix-ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dataAtom } from 'state/jotai';
import 'styles/globals.css';
import { InterestFormPanel } from './interest_form';
import { InterestList } from './interest_list';
import { existsOnDiskAtom, formAtom, savedSnapshotAtom } from './state';
import { readGeometry, snapshotOf, useInterestActions } from './use_actions';
import { BasemapSwitcher, HalfCircleTool } from './toolbar_extras';
import { useContextLayer } from './use_context_layer';
import { useInterests, type InterestEntry } from './use_interests';

export function UnguidedApp() {
  const [map, setMap] = useState<PMap | null>(null);
  return (
    <main className="h-screen flex flex-col bg-white dark:bg-gray-800">
      <T.Provider>
        <MapContext.Provider value={map}>
          <ErrorBoundary
            fallback={() => (
              <div className="p-4">Something broke — reload.</div>
            )}
          >
            <Workspace setMap={setMap} />
          </ErrorBoundary>
          <Dialogs />
          <Notifications />
        </MapContext.Provider>
      </T.Provider>
    </main>
  );
}

function Workspace({ setMap }: { setMap: (m: PMap | null) => void }) {
  const form = useAtomValue(formAtom);
  const exists = useAtomValue(existsOnDiskAtom);
  const snapshot = useAtomValue(savedSnapshotAtom);
  const data = useAtomValue(dataAtom);
  const { data: entries, isLoading } = useInterests();
  const { loadInterest, newInterest, save, placePin } = useInterestActions();

  const geo = readGeometry(data.featureMap.values());
  const dirty = snapshotOf(form, geo) !== snapshot;

  useMapKeybindings();
  useHotkeys(
    'meta+s, Ctrl+s',
    (e) => {
      e.preventDefault();
      void save();
    },
    { enableOnFormTags: true },
    [save]
  );

  const confirmDiscard = useCallback(
    () => !dirty || window.confirm('Discard unsaved changes?'),
    [dirty]
  );

  const pick = useCallback(
    (e: InterestEntry) => {
      if (!e.parsed || !confirmDiscard()) return;
      void loadInterest(e.parsed);
    },
    [confirmDiscard, loadInterest]
  );
  const pickById = useCallback(
    (id: string) => {
      const e = entries?.find((x) => x.sourceId === id);
      if (e) pick(e);
    },
    [entries, pick]
  );

  useContextLayer(entries, exists ? form.sourceId : null, pickById);

  // Auto-place a pin when a polygon first appears with no pin.
  const hadPolygon = useRef(false);
  useEffect(() => {
    const has = geo.polygonCount === 1;
    if (has && !hadPolygon.current && geo.pointCount === 0) void placePin();
    hadPolygon.current = has;
  }, [geo.polygonCount, geo.pointCount, placePin]);

  // Warn on tab close with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  return (
    <div className="flex flex-auto min-h-0">
      <InterestList
        entries={entries}
        isLoading={isLoading}
        onPick={pick}
        onNew={() => confirmDiscard() && void newInterest()}
      />
      <div className="flex-auto flex flex-col min-w-0">
        <div className="flex items-center h-12 px-2 border-b border-gray-200 dark:border-gray-900">
          <Modes replaceGeometryForId={null} />
          <HalfCircleTool />
          <div className="flex-auto" />
          <BasemapSwitcher />
          <span className="text-sm text-gray-500 pr-2">
            {form.name || 'Untitled interest'}
          </span>
        </div>
        <div className="flex-auto relative">
          <SearchBoxButton />
          <MapComponent setMap={setMap} />
        </div>
      </div>
      <InterestFormPanel dirty={dirty} />
    </div>
  );
}
