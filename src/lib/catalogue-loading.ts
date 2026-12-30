import type {z} from 'zod';
import type {Call} from './catalogue';
import type {callListSchema} from './api/contracts';
import {ApiError} from './api/client';

type CallPage = z.infer<typeof callListSchema>;

export type CatalogueSnapshot = {
  pages: Map<number, Call[]>;
  total: number | null;
  pageCount: number | null;
};

export function loadedCalls(snapshot: CatalogueSnapshot): Call[] {
  const unique = new Map<string, Call>();
  for (const [, calls] of [...snapshot.pages].sort(([a], [b]) => a - b)) {
    for (const call of calls) unique.set(call.id, call);
  }
  return [...unique.values()];
}

async function pause(ms: number, signal: AbortSignal) {
  if (signal.aborted) throw signal.reason;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    signal.addEventListener('abort', abort, {once: true});
  });
}

async function fetchWithRetry(page: number, fetchPage: (page: number) => Promise<CallPage>, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw signal.reason;
    try { return await fetchPage(page); }
    catch (error) {
      if (signal.aborted || attempt >= 2 || (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429)) throw error;
      await pause(400 * (attempt + 1), signal);
    }
  }
}

export async function loadCataloguePages(
  snapshot: CatalogueSnapshot,
  fetchPage: (page: number) => Promise<CallPage>,
  onProgress: () => void,
  signal: AbortSignal,
): Promise<number[]> {
  const failed: number[] = [];
  if (!snapshot.pages.has(1)) {
    try {
      const first = await fetchWithRetry(1, fetchPage, signal);
      if (signal.aborted) return failed;
      snapshot.total = first.pagination.total;
      snapshot.pageCount = first.pagination.pages;
      snapshot.pages.set(1, first.calls);
      onProgress();
    } catch (error) {
      if (signal.aborted) return failed;
      return [1];
    }
  }
  for (let page = 2; page <= (snapshot.pageCount ?? 0); page += 2) {
    const remaining = [page, page + 1].filter(number => number <= (snapshot.pageCount ?? 0) && !snapshot.pages.has(number));
    await Promise.all(remaining.map(async number => {
      try {
        const result = await fetchWithRetry(number, fetchPage, signal);
        if (signal.aborted) return;
        snapshot.pages.set(number, result.calls);
        onProgress();
      } catch {
        if (!signal.aborted) failed.push(number);
      }
    }));
    if (signal.aborted) return failed;
  }
  return failed;
}
