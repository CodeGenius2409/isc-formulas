// Your exams, kept on this device in IndexedDB and in the Progress backup. Loaded only by the screens that show them.
import { openDB, type IDBPDatabase } from 'idb';
import { createStore } from '../lib/store';
import { cleanExam, type Exam, type ExamDraft } from './model';

const DB_NAME = 'isc-exams';
const STORE = 'exams';

export const examsStore = createStore<Exam[]>([]);
/** False until the saved exams have been read, so a screen can wait rather than flash "no exams". */
export const examsLoadedStore = createStore<boolean>(false);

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

/** Reads the saved exams on first need, then gives the list as it is now. Blocked storage means they last until the page closes. */
export function loadExams(): Promise<Exam[]> {
  loading ??= (async () => {
    const db = await open();
    if (db) {
      try {
        const rows = ((await db.getAll(STORE)) as unknown[]).map(cleanExam).filter((e): e is Exam => e !== null);
        // Anything saved while this was loading is newer, so it wins.
        examsStore.set((now) => [...rows.filter((r) => !now.some((e) => e.id === r.id)), ...now]);
      } catch {
        // The exams in memory still work.
      }
    }
    examsLoadedStore.set(true);
  })();
  return loading.then(() => examsStore.get());
}

async function put(rows: Exam[]): Promise<void> {
  const db = await open();
  if (!db || !rows.length) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    await Promise.all([...rows.map((row) => tx.store.put(row)), tx.done]);
  } catch {
    // Storage is full or blocked. The exams in memory still work.
  }
}

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** Saves a new exam, or changes one when `id` is given. Returns what was saved. */
export async function saveExam(draft: ExamDraft, id?: string, now = new Date()): Promise<Exam> {
  const stamp = now.toISOString();
  const before = id ? examsStore.get().find((e) => e.id === id) : undefined;
  const exam: Exam = {
    ...draft,
    otherSubject: draft.subject === 'other' ? draft.otherSubject?.trim() : '',
    paper: draft.paper.trim(),
    notes: draft.notes.trim(),
    id: before?.id ?? newId(),
    created: before?.created ?? stamp,
    updated: stamp,
  };
  examsStore.set((list) => (before ? list.map((e) => (e.id === exam.id ? exam : e)) : [...list, exam]));
  await put([exam]);
  return exam;
}

export async function deleteExam(id: string): Promise<void> {
  examsStore.set((list) => list.filter((e) => e.id !== id));
  const db = await open();
  try {
    await db?.delete(STORE, id);
  } catch {
    // It is gone from memory; storage will be tidied next time.
  }
}

/** Merges exams from a backup and never deletes: a new exam is added, and one you have is replaced only by a newer edit. */
export async function mergeExams(raw: unknown): Promise<number> {
  if (!Array.isArray(raw)) return 0;
  await loadExams();
  const mine = new Map(examsStore.get().map((e) => [e.id, e]));
  const changed: Exam[] = [];
  for (const item of raw) {
    const exam = cleanExam(item);
    if (!exam) continue;
    const have = mine.get(exam.id);
    if (have && have.updated >= exam.updated) continue;
    mine.set(exam.id, exam);
    changed.push(exam);
  }
  if (changed.length) {
    examsStore.set([...mine.values()]);
    await put(changed);
  }
  return changed.length;
}
