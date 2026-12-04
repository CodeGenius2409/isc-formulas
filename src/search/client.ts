// Talks to the search worker. The index builds lazily, the first time find opens. If
// workers are unavailable, the same engine runs on the main thread.
import type MiniSearch from 'minisearch';
import { customStore } from '../custom/store';
import { loadAllFormulas } from '../data/book';
import type { Formula } from '../data/types';
import { DATA_PREFIX, dataSearchDoc, TOOL_PREFIX, toolSearchDoc, toSearchDoc, type SearchDoc, type SearchFilters, type SearchHit } from './doc';
import { DATA_TABLES, dataRow, type DataRow, type DataTable } from '../data/reference/data-page';
import { toolById, TOOLS, type ToolEntry } from '../tools/catalog';
import type { WorkerRequest, WorkerResponse } from './worker';

export interface SearchResults {
  hits: { formula: Formula; terms: string[] }[];
  total: number;
  /** Tools whose name, words or chapters match, shown before the formulas. */
  tools: ToolEntry[];
  /** Rows of the Data page: a constant, an atomic mass, an electrode potential or a common value. */
  data: { row: DataRow; table: DataTable }[];
}

let formulas: Map<string, Formula> | null = null;
let worker: Worker | null = null;
let fallback: ((query: string, filters: SearchFilters, limit: number) => { hits: SearchHit[]; total: number }) | null = null;
let ready: Promise<void> | null = null;
let nextId = 1;
const pending = new Map<number, (r: { hits: SearchHit[]; total: number }) => void>();

async function useMainThread(docs: SearchDoc[]): Promise<void> {
  const { buildIndex, runSearch } = await import('./engine');
  const index: MiniSearch<SearchDoc> = buildIndex(docs);
  fallback = (query, filters, limit) => runSearch(index, query, filters, limit);
}

// Your formulas changing means a new index, built the next time someone searches.
let indexed = customStore.get().formulas;
customStore.subscribe(() => {
  if (customStore.get().formulas === indexed) return;
  indexed = customStore.get().formulas;
  worker?.terminate();
  worker = null;
  fallback = null;
  ready = null;
});

/** Starts indexing. Safe to call repeatedly. */
export function prepareSearch(): Promise<void> {
  ready ??= (async () => {
    const all = await loadAllFormulas();
    formulas = new Map(all.map((f) => [f.id, f]));
    const docs = [...all.map(toSearchDoc), ...TOOLS.map(toolSearchDoc), ...DATA_TABLES.flatMap((t) => t.rows.map((r) => dataSearchDoc(r, t)))];
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    } catch {
      worker = null;
    }
    if (!worker) {
      await useMainThread(docs);
      return;
    }
    const active = worker;
    await new Promise<void>((resolve) => {
      active.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data;
        if (message.type === 'ready') resolve();
        else {
          pending.get(message.id)?.({ hits: message.hits, total: message.total });
          pending.delete(message.id);
        }
      };
      active.onerror = () => {
        // A worker that fails to start must not leave search broken.
        worker = null;
        void useMainThread(docs).then(resolve);
      };
      active.postMessage({ type: 'index', docs } satisfies WorkerRequest);
    });
  })();
  return ready;
}

export async function search(query: string, filters: SearchFilters = {}, limit = 40): Promise<SearchResults> {
  await prepareSearch();
  let result: { hits: SearchHit[]; total: number };
  if (worker) {
    const active = worker;
    result = await new Promise((resolve) => {
      const id = nextId++;
      pending.set(id, resolve);
      active.postMessage({ type: 'search', id, query, filters, limit } satisfies WorkerRequest);
    });
  } else {
    result = fallback ? fallback(query, filters, limit) : { hits: [], total: 0 };
  }
  const tools = result.hits.flatMap((h) => (h.id.startsWith(TOOL_PREFIX) ? [toolById(h.id.slice(TOOL_PREFIX.length))].filter((t): t is ToolEntry => Boolean(t)) : []));
  const data = result.hits.flatMap((h) => (h.id.startsWith(DATA_PREFIX) ? [dataRow(h.id.slice(DATA_PREFIX.length))].filter((d): d is { row: DataRow; table: DataTable } => Boolean(d)) : []));
  return {
    total: result.total - tools.length - data.length,
    tools,
    data,
    hits: result.hits.flatMap((h) => {
      const formula = formulas?.get(h.id);
      return formula ? [{ formula, terms: h.terms }] : [];
    }),
  };
}

export function getFormula(id: string): Formula | undefined {
  return formulas?.get(id);
}
