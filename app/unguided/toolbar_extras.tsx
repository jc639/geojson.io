import MenuAction from 'app/components/menu_action';
import LAYERS from 'app/lib/default_styles';
import { USelection } from 'state';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  activeStyleIdAtom,
  circleTypeAtom,
  dataAtom,
  ephemeralStateAtom,
  Mode,
  modeAtom
} from 'state/jotai';

function HalfCircleIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
      <path
        d="M1.5 11 A6 6 0 0 1 13.5 11 Z"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

export function HalfCircleTool() {
  const [{ mode, modeOptions }, setMode] = useAtom(modeAtom);
  const setData = useSetAtom(dataAtom);
  const setEphemeralState = useSetAtom(ephemeralStateAtom);
  const circleType = useAtomValue(circleTypeAtom);
  return (
    <MenuAction
      role="radio"
      hotkey="7"
      label="Half circle (drag from the middle of the flat edge)"
      selected={mode === Mode.DRAW_CIRCLE && !!modeOptions?.half}
      onClick={(e) => {
        setEphemeralState({ type: 'none' });
        setData((data) => ({ ...data, selection: USelection.none() }));
        setMode({
          mode: Mode.DRAW_CIRCLE,
          modeOptions: {
            multi: !!e?.shiftKey,
            replaceGeometryForId: null,
            circleType,
            half: true
          }
        });
      }}
    >
      <HalfCircleIcon />
    </MenuAction>
  );
}

export function BasemapSwitcher() {
  const [active, setActive] = useAtom(activeStyleIdAtom);
  return (
    <select
      aria-label="Basemap"
      value={LAYERS[active] ? active : 'STANDARD'}
      onChange={(e) => setActive(e.target.value)}
      className="rounded border-gray-300 text-sm py-1 pl-2 pr-7 mr-2 dark:bg-gray-700 dark:border-gray-600"
    >
      {Object.entries(LAYERS).map(([id, style]) => (
        <option key={id} value={id}>
          {id === 'STANDARD_SATELLITE'
            ? 'Satellite (Mapbox Standard)'
            : style.name}
        </option>
      ))}
    </select>
  );
}
