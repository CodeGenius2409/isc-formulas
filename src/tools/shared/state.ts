// A tool's state lives in two places. The URL holds exactly what is on screen, so one link sent to a
// class reproduces it. IndexedDB remembers the last state on this device, for coming back without a
// link. Storage can fail (private windows, blocked site data, a full disk), and the tool must still
// work when it does, so every call here is guarded.
import { openDB, type IDBPDatabase } from 'idb';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getRoute, writeToolQuery } from '../../lib/router';

const DB_NAME = 'isc-tools';
const STORE = 'state';

let database: Promise<IDBPDatabase | null> | null = null;

function open(): Promise<IDBPDatabase | null> {
  database ??= (async () => {
    try {
      return await openDB(DB_NAME, 1, {
        upgrade(db) {
          db.createObjectStore(STORE);
        },
      });
    } catch {
      return null;
    }
  })();
  return database;
}

export async function loadSaved<T>(tool: string): Promise<T | null> {
  try {
    const db = await open();
    return ((await db?.get(STORE, tool)) as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveState(tool: string, value: unknown): Promise<void> {
  try {
    const db = await open();
    await db?.put(STORE, value, tool);
  } catch {
    // The tool keeps working; only the memory between visits is lost.
  }
}

export async function forgetState(tool: string): Promise<void> {
  try {
    const db = await open();
    await db?.delete(STORE, tool);
  } catch {
    // Nothing was saved, or nothing can be.
  }
}

/** The tool's query, when the page is a tool page. */
export function toolParams(): URLSearchParams {
  const route = getRoute();
  return route.path[0] === 'tools' ? route.query : new URLSearchParams();
}

export interface Codec<T> {
  /** The state a link describes, or null when the link says nothing about it. */
  read: (params: URLSearchParams) => T | null;
  /** The query that reproduces the state. Keys left out are removed from the URL. */
  write: (state: T) => Record<string, string | null>;
  /** Saved state from an older version may not fit. */
  valid?: (value: unknown) => value is T;
}

/**
 * State for a tool: from the link if it has one, else from this device's last visit, else the
 * default. Changes go to the URL and to storage a moment after they stop, never on every move.
 */
export function useToolState<T>(tool: string, initial: () => T, codec: Codec<T>, options: { remember?: boolean } = {}): [T, (next: T | ((s: T) => T)) => void, () => void] {
  // A simulator inside a practice question starts from the question and keeps nothing.
  const remember = options.remember ?? true;
  const fromLink = useRef<T | null>(null);
  const [state, setState] = useState<T>(() => {
    try {
      fromLink.current = codec.read(toolParams());
    } catch {
      fromLink.current = null;
    }
    return fromLink.current ?? initial();
  });
  const touched = useRef(false);
  const latest = useRef(state);
  latest.current = state;

  // Come back to where this device left off, unless the student has already started. With a link,
  // only when the link is for the same set-up as the saved work (a reload, or the student's own link):
  // then the work in progress, which a link doesn't carry, is kept. A link to anything else wins.
  useEffect(() => {
    let live = true;
    if (!remember) return undefined;
    void loadSaved<T>(tool).then((saved) => {
      if (!live || touched.current || saved == null) return;
      if (codec.valid && !codec.valid(saved)) return;
      if (fromLink.current) {
        try {
          if (queryText(codec.write(saved)) !== queryText(codec.write(fromLink.current))) return;
        } catch {
          return;
        }
      }
      setState(saved);
    });
    return () => {
      live = false;
    };
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool]);

  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      try {
        if (getRoute().path[0] === 'tools' && getRoute().path[1] === tool) writeToolQuery(codec.write(latest.current));
      } catch {
        // A state that can't be written to a link still works on screen.
      }
      if (remember) void saveState(tool, latest.current);
    }, 280);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tool]);

  const update = useCallback((next: T | ((s: T) => T)) => {
    touched.current = true;
    setState(next as T);
  }, []);

  const reset = useCallback(() => {
    touched.current = true;
    setState(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [state, update, reset];
}

/** A query as text, with empty keys left out and the keys in order, to compare two set-ups. */
function queryText(q: Record<string, string | null>): string {
  return Object.keys(q)
    .filter((k) => q[k] != null && q[k] !== '')
    .sort()
    .map((k) => `${k}=${q[k]}`)
    .join('&');
}

/** Reads a number from the query, or null. */
export function qNum(params: URLSearchParams, key: string): number | null {
  const raw = params.get(key);
  if (raw == null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
