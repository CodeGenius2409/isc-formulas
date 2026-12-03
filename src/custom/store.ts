// Your own formulas, kept in this browser's IndexedDB. The list is also held in memory so the book can read
// it straight away. If storage is blocked, as in some private windows, they last only until the page closes,
// and the app says so.
import { openDB, type IDBPDatabase } from 'idb';
import { createStore } from '../lib/store';
import type { ClassLevel, SubjectId } from '../data/types';

export interface CustomVariable {
  symbol: string;
  meaning: string;
  unit: string;
}

export interface CustomFormula {
  /** "u-" and a UUID, which can never clash with a built-in id or an alias. */
  id: string;
  name: string;
  latex: string;
  note?: string;
  variables?: CustomVariable[];
  /** "When it applies": one condition a line (v11). */
  when?: string[];
  /** In solver form, such as F = m*a. With variables defined, this makes the formula solvable. */
  equation?: string;
  /** A compound, or a reaction written reactants>>products. */
  smiles?: string;
  /** A structure with lone pairs, by id in src/data/lewis/figures.ts. */
  lewis?: string[];
  subject: SubjectId;
  level: ClassLevel;
  /** The chapter's number in the syllabus. */
  unit: string;
  /** A section's name. If it is not one of the chapter's own, it is a section of yours. */
  subtopic: string;
  createdAt: number;
  updatedAt: number;
}

export interface CustomState {
  status: 'loading' | 'ready' | 'unavailable';
  formulas: CustomFormula[];
}

const DB_NAME = 'isc-custom';
const STORE = 'formulas';
const BACKED_UP_KEY = 'isc-custom-backed-up';
const INCLUDE_KEY = 'isc-custom-practice';

export const customStore = createStore<CustomState>({ status: 'loading', formulas: [] });

let database: Promise<IDBPDatabase | null> | null = null;

function open(): Promise<IDBPDatabase | null> {
  database ??= (async () => {
    try {
      return await openDB(DB_NAME, 1, {
        upgrade(db) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        },
      });
    } catch {
      return null;
    }
  })();
  return database;
}

let loading: Promise<void> | null = null;

/** Reads the formulas on first need. Never fails: blocked storage is a state, not an error. */
export function ensureCustomLoaded(): Promise<void> {
  loading ??= (async () => {
    const db = await open();
    if (!db) {
      customStore.set((s) => ({ ...s, status: 'unavailable' }));
      return;
    }
    try {
      const formulas = (await db.getAll(STORE)) as CustomFormula[];
      customStore.set({ status: 'ready', formulas: formulas.sort((a, b) => a.createdAt - b.createdAt) });
    } catch {
      customStore.set((s) => ({ ...s, status: 'unavailable' }));
    }
  })();
  return loading;
}

export function newCustomId(): string {
  const uuid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `u-${uuid}`;
}

export const isCustomId = (id: string): boolean => id.startsWith('u-');

/** Asks the browser to keep this site's storage. It can decline, which is why export exists. */
function askToKeep(): void {
  try {
    void navigator.storage?.persist?.();
  } catch {
    // Not every browser offers this.
  }
}

async function write(formula: CustomFormula): Promise<void> {
  const db = await open();
  if (!db) return;
  try {
    await db.put(STORE, formula);
  } catch {
    customStore.set((s) => ({ ...s, status: 'unavailable' }));
  }
}

export async function saveCustom(formula: CustomFormula): Promise<void> {
  await ensureCustomLoaded();
  customStore.set((s) => {
    const others = s.formulas.filter((f) => f.id !== formula.id);
    return { ...s, formulas: [...others, formula].sort((a, b) => a.createdAt - b.createdAt) };
  });
  await write(formula);
  askToKeep();
}

export async function eraseCustom(id: string): Promise<void> {
  customStore.set((s) => ({ ...s, formulas: s.formulas.filter((f) => f.id !== id) }));
  const db = await open();
  try {
    await db?.delete(STORE, id);
  } catch {
    customStore.set((s) => ({ ...s, status: 'unavailable' }));
  }
}

export const findCustom = (id: string): CustomFormula | undefined => customStore.get().formulas.find((f) => f.id === id);

// The gentle reminder to back up, and the practice option

function readNumber(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export const customBackupStore = createStore<number>(readNumber(BACKED_UP_KEY), (count) => {
  try {
    localStorage.setItem(BACKED_UP_KEY, String(count));
  } catch {
    // The reminder may just come back sooner.
  }
});

/** How many are new since the last export, once that is enough to be worth a reminder. */
export function unsavedCount(formulas: number, backedUp: number): number {
  const unsaved = formulas - backedUp;
  return unsaved >= 3 ? unsaved : 0;
}

/** Off by default: generated practice leaves your formulas out unless you ask for them, as recall cards. */
export const customInPracticeStore = createStore<boolean>(readNumber(INCLUDE_KEY) === 1, (on) => {
  try {
    localStorage.setItem(INCLUDE_KEY, on ? '1' : '0');
  } catch {
    // It just won't be remembered.
  }
});
