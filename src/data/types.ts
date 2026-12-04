export type SubjectId = 'physics' | 'chemistry' | 'mathematics' | 'computerscience';
export type ClassLevel = 'XI' | 'XII';
/** Every unit is in the 2028 syllabus. "practical" marks Paper II, which has no theory marks. */
export type UnitStatus = 'syllabus' | 'practical';

/** How much a formula matters, from the syllabus and the papers. Absent means core. */
export type FormulaTier = 'supporting';

/** One symbol of a formula, explained (v11). For Computer Science it is a term: a piece of code or notation. */
export interface WhereItem {
  /** The symbol as the formula writes it, in LaTeX; code in backticks. */
  s: string;
  /** What it means, in plain words. */
  m: string;
  /** Its SI unit as ISC writes it (kg m s⁻¹), or "no unit". Left out where units don't apply. */
  u?: string;
  /** A vector quantity. */
  v?: 1;
  /** A constant: its row on the Data page. */
  k?: string;
  /** A constant's value as ISC papers use it, with its unit. */
  c?: string;
}

/** A stored formula, as it appears in a chunk or in shared.json. */
export interface FormulaEntry {
  id: string;
  name: string;
  latex: string;
  /** Computer Science written as code: words, `code` and $notation$. Used in place of latex there. */
  body?: string;
  note?: string;
  /** Names of entries merged into this one, kept searchable. */
  aka?: string[];
  tier?: FormulaTier;
  /** Bond-line structures for this entry. The drawings themselves are in structures.json. */
  structure?: EntryStructure;
  /** Structures with lone pairs for this entry, by id in src/data/lewis/figures.ts. */
  lewis?: string[];
  /** One of your own formulas, kept in this browser. */
  custom?: 1;
  /** Your own formula's symbols, which also make it findable. */
  variables?: { symbol: string; meaning: string; unit: string }[];
  /** A compound or reaction you typed as SMILES. */
  smiles?: string;
  /** Each symbol, explained: the formula page's "Where" (or "Terms", for code). */
  where?: WhereItem[];
  /** The conditions it holds under: "When it applies". */
  when?: string[];
  /** Its meaning wasn't certain, so only what is certain is shown. */
  needsReview?: 1;
  /** Outside the 2028 syllabus, kept for reference. */
  beyond?: 1;
}

/** One piece of a drawn reaction: a structure, words, a plus sign, or an arrow. */
export type StructureToken = { s: string; c?: number } | { t: string; c?: number } | { op: 1 } | { r: string; b?: 1 };

export interface EntryStructure {
  /** Compounds shown side by side, with their names. */
  list?: string[];
  /** A reaction, one row to each line. */
  rows?: StructureToken[][];
  /** The entry is written with R, and this is a worked example of it. */
  example?: 1;
  /** No names under the list: a question is asking for the name. */
  unnamed?: 1;
}

export interface Placement {
  subject: SubjectId;
  classLevel: ClassLevel;
  unit: string;
  subtopic: string;
}

/** An entry shown in more than one unit. Stored once, in shared.json. */
export interface SharedEntry extends FormulaEntry {
  subjects: SubjectId[];
  placements: Placement[];
}

export type ChunkItem = FormulaEntry | { ref: string };

export interface ChunkSubtopic {
  name: string;
  /** Its topic within the unit, as keyed in src/data/syllabus. */
  topic: string;
  items: ChunkItem[];
}

export interface ChunkUnit {
  name: string;
  /** The unit's number in the official syllabus. */
  number: number;
  subtopics: ChunkSubtopic[];
}

export interface Chunk {
  subject: SubjectId;
  classLevel: ClassLevel;
  units: ChunkUnit[];
}

export interface ManifestSubtopic {
  name: string;
  count: number;
  topic: string;
}

export interface ManifestUnit {
  name: string;
  status: UnitStatus;
  count: number;
  subtopics: ManifestSubtopic[];
}

export interface ManifestClass {
  level: ClassLevel;
  chunk: string;
  count: number;
  units: ManifestUnit[];
}

export interface ManifestSubject {
  id: SubjectId;
  label: string;
  code: string;
  classes: ManifestClass[];
}

export interface Manifest {
  generatedFrom: string;
  /** The edition of the syllabus each subject is mapped to. */
  syllabus: Record<SubjectId, string>;
  subjects: ManifestSubject[];
  /** legacy − merged − archived = entries. */
  totals: { legacy: number; merged: number; archived: number; entries: number; shared: number };
}

export interface SyllabusTopic {
  key: string;
  name: string;
  wording: string;
}

export interface SyllabusUnit {
  number: number;
  name: string;
  practical?: boolean;
  topics: SyllabusTopic[];
}

export interface SyllabusMarkGroup {
  units: number[];
  marks: number;
  label?: string;
}

export interface SyllabusClass {
  level: ClassLevel;
  paper: string;
  markGroups: SyllabusMarkGroup[];
  units: SyllabusUnit[];
}

export interface Syllabus {
  subject: SubjectId;
  code: string;
  edition: string;
  classes: SyllabusClass[];
}

/** A formula resolved for display, at a specific place in the book. */
export interface Formula extends FormulaEntry {
  subject: SubjectId;
  classLevel: ClassLevel;
  unit: string;
  unitIndex: number;
  subtopic: string;
  subtopicIndex: number;
  /** Section number as printed in the book, e.g. "2.3.14". */
  number: string;
  /** Present when this entry is also shown elsewhere. */
  shared?: SharedEntry;
}
