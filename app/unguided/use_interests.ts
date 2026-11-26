import { useQuery } from 'react-query';
import { parseInterestFile, type ParsedInterest } from './interest_file';
import { FALLBACK_CATEGORIES } from './schema';

export interface InterestEntry {
  sourceId: string;
  parsed: ParsedInterest | null;
  error?: string;
}

export const INTERESTS_KEY = 'unguided-interests';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/interests${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export function useConfig() {
  return useQuery('unguided-config', () =>
    api<{ dir: string; categories: string[] }>('/config')
  );
}

export function useCategories(): string[] {
  return useConfig().data?.categories ?? FALLBACK_CATEGORIES;
}

export function useInterests() {
  return useQuery(INTERESTS_KEY, async (): Promise<InterestEntry[]> => {
    const raw =
      await api<{ sourceId: string; json?: unknown; error?: string }[]>('');
    return raw.map((r) => ({
      sourceId: r.sourceId,
      error: r.error,
      parsed: r.error ? null : parseInterestFile(r.sourceId, r.json)
    }));
  });
}

export function putInterest(sourceId: string, text: string, create: boolean) {
  return api<{ ok: true }>(
    `/${encodeURIComponent(sourceId)}?${create ? 'create=1' : ''}`,
    {
      method: 'PUT',
      body: text
    }
  );
}

export function deleteInterest(sourceId: string) {
  return api<{ ok: true }>(`/${encodeURIComponent(sourceId)}`, {
    method: 'DELETE'
  });
}
