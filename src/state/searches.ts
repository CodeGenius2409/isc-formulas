// Your recent searches, newest first, for the empty Find page. Kept on this device only.
import { createStore } from '../lib/store';
import { readJson, writeJson } from '../lib/storage';

const KEY = 'isc-searches';
export const SEARCH_LIMIT = 8;

function load(): string[] {
  const raw = readJson<unknown>(KEY, []);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && x.trim() !== '').slice(0, SEARCH_LIMIT) : [];
}

export const searchesStore = createStore<string[]>(load(), (list) => writeJson(KEY, list));

/** Tidies a query as it is kept: one space between words, no space at the ends. */
export const tidyQuery = (q: string) => q.trim().replace(/\s+/g, ' ');

/** Puts a search at the top; the same words in another case count as the same search. */
export function noteSearch(query: string): void {
  const q = tidyQuery(query);
  if (q.length < 2) return;
  searchesStore.set((list) => (list[0] === q ? list : [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, SEARCH_LIMIT)));
}

export function forgetSearch(query: string): void {
  searchesStore.set((list) => list.filter((x) => x !== query));
}

export function clearSearches(): void {
  searchesStore.set([]);
}
