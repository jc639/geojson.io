import { PlusIcon } from '@radix-ui/react-icons';
import { Button } from 'app/components/elements';
import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { categoryColor } from './category_colors';
import { formAtom, existsOnDiskAtom } from './state';
import { useConfig, type InterestEntry } from './use_interests';

export function InterestList({
  entries,
  isLoading,
  onPick,
  onNew
}: {
  entries: InterestEntry[] | undefined;
  isLoading: boolean;
  onPick: (e: InterestEntry) => void;
  onNew: () => void;
}) {
  const current = useAtomValue(formAtom).sourceId;
  const exists = useAtomValue(existsOnDiskAtom);
  const { data: config } = useConfig();

  return (
    <aside className="w-64 flex-none flex flex-col border-r border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-900 overflow-hidden">
      <div className="p-2 border-b border-gray-200 dark:border-gray-900">
        <Button variant="primary" size="full-width" onClick={onNew}>
          <PlusIcon /> New interest
        </Button>
      </div>
      <ul className="flex-auto overflow-y-auto">
        {isLoading ? (
          <li className="p-3 text-sm text-gray-500">Loading…</li>
        ) : null}
        {entries?.length === 0 ? (
          <li className="p-3 text-sm text-gray-500">No files yet.</li>
        ) : null}
        {entries?.map((e) => {
          const f = e.parsed?.form;
          return (
            <li key={e.sourceId}>
              <button
                onClick={() => onPick(e)}
                className={clsx(
                  'w-full text-left px-3 py-2 text-sm border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700',
                  exists &&
                    current === e.sourceId &&
                    'bg-purple-50 dark:bg-gray-900'
                )}
              >
                <div className="flex items-center gap-x-2">
                  <span
                    className="inline-block w-2 h-2 rounded-full flex-none"
                    style={{ background: categoryColor(f?.category ?? '') }}
                  />
                  <span className="truncate font-medium">
                    {f?.name || e.sourceId}
                  </span>
                  {f?.is_premium ? (
                    <span className="text-[10px] uppercase text-amber-600">
                      premium
                    </span>
                  ) : null}
                </div>
                <div className="text-xs text-gray-500 truncate pl-4">
                  {e.error ? `⚠ ${e.error}` : `${e.sourceId}.json`}
                  {f && !e.parsed?.polygon ? ' · no polygon' : ''}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="p-2 text-[11px] text-gray-400 border-t border-gray-200 dark:border-gray-900 break-all">
        {config?.dir}
      </div>
    </aside>
  );
}
