import { Button } from 'app/components/elements';
import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { useCallback, type ReactNode } from 'react';
import { dataAtom } from 'state/jotai';
import {
  estimateAudioSeconds,
  slugify,
  validateForm,
  type InterestForm
} from './schema';
import {
  existsOnDiskAtom,
  formAtom,
  savingAtom,
  showErrorsAtom,
  sourceIdTouchedAtom
} from './state';
import { readGeometry, useInterestActions } from './use_actions';
import { useCategories } from './use_interests';
import { useAtomValue as useVal } from 'jotai';

const input =
  'block w-full rounded border-gray-300 text-sm focus:border-purple-500 focus:ring-purple-500 dark:bg-gray-700 dark:border-gray-600';

function Field({
  label,
  error,
  hint,
  children
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
        {label}
      </span>
      {children}
      {error ? (
        <span className="block text-xs text-red-600 mt-1">{error}</span>
      ) : null}
      {!error && hint ? (
        <span className="block text-xs text-gray-400 mt-1">{hint}</span>
      ) : null}
    </label>
  );
}

export function InterestFormPanel({ dirty }: { dirty: boolean }) {
  const [form, setForm] = useAtom(formAtom);
  const exists = useAtomValue(existsOnDiskAtom);
  const [touched, setTouched] = useAtom(sourceIdTouchedAtom);
  const showErrors = useAtomValue(showErrorsAtom);
  const saving = useAtomValue(savingAtom);
  const categories = useCategories();
  const { save, remove, placePin } = useInterestActions();
  const data = useVal(dataAtom);
  const geo = readGeometry(data.featureMap.values());

  const errors = validateForm(form, categories);
  const err = (k: keyof InterestForm) => (showErrors ? errors[k] : undefined);

  const set = useCallback(
    (patch: Partial<InterestForm>) => setForm((f) => ({ ...f, ...patch })),
    [setForm]
  );

  const seconds = estimateAudioSeconds(form.transcript);
  const words = form.transcript.trim()
    ? form.transcript.trim().split(/\s+/).length
    : 0;

  const geoMsg =
    geo.polygonCount === 0
      ? 'Draw a polygon on the map (press 4).'
      : geo.polygonCount > 1
        ? `${geo.polygonCount} polygons — keep exactly one.`
        : geo.pointCount > 1
          ? `${geo.pointCount} pins — keep at most one.`
          : geo.other
            ? 'Remove lines / other shapes.'
            : null;

  const saveAndPreventDefault = useAtomCallback(
    useCallback(
      (_g, _s, e: React.FormEvent) => {
        e.preventDefault();
        void save();
      },
      [save]
    )
  );

  return (
    <form
      onSubmit={saveAndPreventDefault}
      className="w-96 flex-none flex flex-col border-l border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-900 overflow-hidden"
    >
      <div className="flex-auto overflow-y-auto p-3 space-y-4">
        <Field label="Name" error={err('name')}>
          <input
            className={input}
            value={form.name}
            onChange={(e) =>
              set({
                name: e.target.value,
                ...(exists || touched
                  ? {}
                  : { sourceId: slugify(e.target.value) })
              })
            }
          />
        </Field>

        <Field
          label="File name (source_id)"
          error={err('sourceId')}
          hint={
            exists
              ? 'Locked: changing it would create a different interest in the database.'
              : `${form.sourceId || '…'}.json`
          }
        >
          <input
            className={clsx(input, exists && 'bg-gray-100 text-gray-500')}
            value={form.sourceId}
            disabled={exists}
            onChange={(e) => {
              setTouched(true);
              set({ sourceId: e.target.value });
            }}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Category" error={err('category')}>
            <select
              className={input}
              value={form.category}
              onChange={(e) => set({ category: e.target.value })}
            >
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Priority"
            error={err('priority')}
            hint="Higher = more important"
          >
            <input
              type="number"
              step={1}
              className={input}
              value={form.priority}
              onChange={(e) =>
                set({
                  priority: e.target.value === '' ? NaN : Number(e.target.value)
                })
              }
            />
          </Field>
        </div>

        <label className="flex items-center gap-x-2 text-sm">
          <input
            type="checkbox"
            className="rounded text-purple-600"
            checked={form.is_premium}
            onChange={(e) => set({ is_premium: e.target.checked })}
          />
          Premium interest
        </label>

        <Field
          label="Transcript"
          error={err('transcript')}
          hint={`${words} words · ~${seconds}s of audio · spoken as “${form.name || 'name'} - …”`}
        >
          <textarea
            className={clsx(input, 'min-h-[220px]')}
            value={form.transcript}
            onChange={(e) => set({ transcript: e.target.value })}
          />
        </Field>

        <Field label="Image URL (optional)" error={err('image_url')}>
          <input
            className={input}
            value={form.image_url}
            placeholder="https://…"
            onChange={(e) => set({ image_url: e.target.value })}
          />
        </Field>

        <div className="text-sm border rounded p-2 border-gray-200 dark:border-gray-600">
          <div className="font-semibold text-xs uppercase tracking-wide text-gray-500 mb-1">
            Geometry
          </div>
          <div>
            Polygon {geo.polygonCount === 1 ? '✓' : '✗'} · Pin{' '}
            {geo.pointCount === 1 ? '✓' : geo.pointCount === 0 ? '(none)' : '✗'}
          </div>
          {geoMsg && showErrors ? (
            <div className="text-xs text-red-600 mt-1">{geoMsg}</div>
          ) : geoMsg ? (
            <div className="text-xs text-gray-400 mt-1">{geoMsg}</div>
          ) : null}
          <Button
            type="button"
            size="xs"
            className="mt-2"
            disabled={geo.polygonCount !== 1}
            onClick={() => void placePin()}
          >
            {geo.pointCount ? 'Re-centre pin' : 'Place pin at centre'}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-x-2 p-3 border-t border-gray-200 dark:border-gray-900">
        <Button
          type="submit"
          variant="primary"
          disabled={saving || (!dirty && exists)}
        >
          {saving ? 'Saving…' : exists ? 'Save' : 'Create file'}
        </Button>
        {dirty ? (
          <span className="text-xs text-amber-600">Unsaved changes</span>
        ) : exists ? (
          <span className="text-xs text-gray-400">Saved</span>
        ) : null}
        <div className="flex-auto" />
        {exists ? (
          <Button
            type="button"
            variant="destructive"
            onClick={() => void remove()}
          >
            Delete
          </Button>
        ) : null}
      </div>
    </form>
  );
}
