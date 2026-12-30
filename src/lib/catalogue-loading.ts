import type {z} from 'zod';
import type {CallSummary} from './catalogue';
import type {callSummaryListSchema} from './api/contracts';
import {ApiError} from './api/client';

type CallPage = z.infer<typeof callSummaryListSchema>;

export type CatalogueSnapshot = {
  pages: Map<number, CallSummary[]>;
  total: number | null;
  pageCount: number | null;
  token?: string;
};

export function loadedCalls(snapshot: CatalogueSnapshot): CallSummary[] {
  const unique = new Map<string, CallSummary>();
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

async function fetchWithRetry(page: number, token: string | undefined, fetchPage: (page: number, token?: string) => Promise<CallPage>, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw signal.reason;
    try { return await fetchPage(page, token); }
    catch (error) {
      if (signal.aborted || attempt >= 2 || (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429)) throw error;
      await pause(400 * (attempt + 1), signal);
    }
  }
}

export async function loadCataloguePages(
  snapshot: CatalogueSnapshot,
  fetchPage: (page: number, token?: string) => Promise<CallPage>,
  onProgress: () => void,
  signal: AbortSignal,
  restartRemaining = 1,
): Promise<number[]> {
  const failed: number[] = [];
  if (!snapshot.pages.has(1)) {
    try {
      const first = await fetchWithRetry(1, undefined, fetchPage, signal);
      if (signal.aborted) return failed;
      snapshot.total = first.pagination.total;
      snapshot.pageCount = first.pagination.pages;
      snapshot.token = first.pagination.snapshot;
      snapshot.pages.set(1, first.calls);
      onProgress();
    } catch (error) {
      if (signal.aborted) return failed;
      return [1];
    }
  }
  for (let page = 2; page <= (snapshot.pageCount ?? 0); page += 2) {
    const remaining = [page, page + 1].filter(number => number <= (snapshot.pageCount ?? 0) && !snapshot.pages.has(number));
    let expired = false;
    await Promise.all(remaining.map(async number => {
      try {
        const result = await fetchWithRetry(number, snapshot.token, fetchPage, signal);
        if (signal.aborted) return;
        if(snapshot.token && result.pagination.snapshot !== snapshot.token){expired = true;return;}
        snapshot.pages.set(number, result.calls);
        onProgress();
      } catch (error) {
        if(error instanceof ApiError && error.status === 409){expired = true;return;}
        if (!signal.aborted) failed.push(number);
      }
    }));
    if (signal.aborted) return failed;
    if(expired){
      snapshot.pages.clear();snapshot.total=null;snapshot.pageCount=null;snapshot.token=undefined;
      onProgress();
      return restartRemaining>0?loadCataloguePages(snapshot,fetchPage,onProgress,signal,restartRemaining-1):[1];
    }
  }
  return failed;
}
