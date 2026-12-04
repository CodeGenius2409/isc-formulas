// Types for the plain-JavaScript source reader, so the unit tests can import it.
export interface WhereSourceItem {
  s: string;
  m: string;
  u?: string;
  v?: 1;
  k?: string;
}
export interface WhereResolution {
  where: { s: string; m: string; u?: string; v?: 1; k?: string; c?: string }[];
  when: string[];
  unresolved: { key: string; tex: string; kind: string }[];
  unused: string[];
  skipped: { key: string; why: string }[];
  block: { id: string; file: string; flags: Set<string> } | undefined;
}
export const WHERE_DIR: string;
export function loadSources(dir?: string): unknown;
export function resolveFormula(entry: object, subject: string, sources: unknown, constants?: Record<string, unknown>): WhereResolution;
export function itemKeys(item: { s: string }, chemistry: boolean): string[];
export function indexOfTerm(text: string, term: string): number;
