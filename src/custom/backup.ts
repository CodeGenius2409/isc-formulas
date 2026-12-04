// Backing up your own formulas: the file format, checking a file before importing it, and the import itself.
// Kept apart from the store so that only the backup controls load it, not the first screen.
import { customStore, ensureCustomLoaded, saveCustom, type CustomFormula } from './store';

export interface CustomBackup {
  app: 'isc-formula-book';
  kind: 'custom-formulas';
  version: 1;
  exportedAt: string;
  formulas: CustomFormula[];
}

export function exportCustom(): CustomBackup {
  return { app: 'isc-formula-book', kind: 'custom-formulas', version: 1, exportedAt: new Date().toISOString(), formulas: customStore.get().formulas };
}

const SUBJECTS = ['physics', 'chemistry', 'mathematics', 'computerscience'];
const LIMITS = { name: 200, latex: 4000, note: 2000, smiles: 1000, subtopic: 120, variables: 30, when: 8 };
const isText = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;
const optional = (x: unknown, max: number) => x === undefined || isText(x, max);

/** Why a record can't be imported, or null if it can. A bad file must not be able to harm anything. */
export function problemWith(x: unknown): string | null {
  if (typeof x !== 'object' || x === null) return 'not a formula';
  const f = x as Record<string, unknown>;
  if (!isText(f.id, 200) || !/^u-[\w-]+$/.test(f.id)) return 'its id is not one of yours';
  if (!isText(f.name, LIMITS.name) || !f.name.trim()) return 'it has no name';
  if (!isText(f.latex, LIMITS.latex) || !f.latex.trim()) return 'it has no formula';
  if (!SUBJECTS.includes(f.subject as string)) return 'its subject is not known';
  if (f.level !== 'XI' && f.level !== 'XII') return 'its class is not known';
  if (!isText(f.unit, 10) || !isText(f.subtopic, LIMITS.subtopic) || !f.subtopic.trim()) return 'its place in the book is missing';
  if (!optional(f.note, LIMITS.note) || !optional(f.smiles, LIMITS.smiles) || !optional(f.equation, LIMITS.latex)) return 'a field is too long';
  if (f.variables !== undefined) {
    if (!Array.isArray(f.variables) || f.variables.length > LIMITS.variables) return 'its variables are not readable';
    for (const v of f.variables as Record<string, unknown>[]) {
      if (!isText(v?.symbol, 40) || !isText(v?.meaning, 200) || !isText(v?.unit, 40)) return 'its variables are not readable';
    }
  }
  if (f.when !== undefined && !(Array.isArray(f.when) && f.when.length <= LIMITS.when && f.when.every((line) => isText(line, 300)))) return 'its conditions are not readable';
  if (f.lewis !== undefined && !(Array.isArray(f.lewis) && f.lewis.every((id) => isText(id, 60)))) return 'its structure is not readable';
  if (typeof f.createdAt !== 'number' || typeof f.updatedAt !== 'number') return 'its dates are missing';
  return null;
}

export type ParsedCustomBackup = { ok: true; formulas: CustomFormula[]; skipped: number } | { ok: false; error: string };

export function parseCustomBackup(text: string): ParsedCustomBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  const file = data as Partial<CustomBackup> | null;
  if (typeof file !== 'object' || file === null || file.app !== 'isc-formula-book' || file.kind !== 'custom-formulas') return { ok: false, error: 'That file is not a formulas file from this app.' };
  if (file.version !== 1) return { ok: false, error: `This file is version ${String(file.version)}, which this app cannot read.` };
  if (!Array.isArray(file.formulas)) return { ok: false, error: 'That file has no formulas in it.' };
  const formulas = file.formulas.filter((f) => problemWith(f) === null);
  return { ok: true, formulas, skipped: file.formulas.length - formulas.length };
}

export interface ImportPlan {
  add: CustomFormula[];
  replace: CustomFormula[];
  duplicates: number;
}

/**
 * Works out what an import should do. The same id keeps whichever was edited last. The same name and
 * formula under a different id counts as a copy, so importing a file twice changes nothing.
 */
export function planImport(incoming: CustomFormula[], current: CustomFormula[]): ImportPlan {
  const plan: ImportPlan = { add: [], replace: [], duplicates: 0 };
  const byId = new Map(current.map((f) => [f.id, f]));
  const sameContent = new Set(current.map((f) => `${f.name}\n${f.latex}`));
  for (const f of incoming) {
    const mine = byId.get(f.id);
    if (mine) {
      if (f.updatedAt > mine.updatedAt) plan.replace.push(f);
      else plan.duplicates++;
    } else if (sameContent.has(`${f.name}\n${f.latex}`)) {
      plan.duplicates++;
    } else {
      plan.add.push(f);
      byId.set(f.id, f);
      sameContent.add(`${f.name}\n${f.latex}`);
    }
  }
  return plan;
}

export async function importCustom(incoming: CustomFormula[]): Promise<ImportPlan> {
  await ensureCustomLoaded();
  const plan = planImport(incoming, customStore.get().formulas);
  for (const f of [...plan.add, ...plan.replace]) await saveCustom(f);
  return plan;
}
