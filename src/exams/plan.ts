// How ready you are for one exam, and what to do next: worked out from your review schedule and mistakes, over the
// chapters the exam covers. Nothing here is stored; it is read afresh each time Today opens.
import type { ClassLevel, Formula } from '../data/types';
import type { Mistake } from '../practice/progress';
import type { SrsItem } from '../practice/srs';
import type { Exam } from './model';

export interface ChapterReadiness {
  level: ClassLevel;
  /** Position in the class's list of units, as the book's links use. */
  index: number;
  /** The syllabus number, as "XII-3" stores it. */
  number: number;
  name: string;
  total: number;
  learned: number;
  /** Mistakes not yet put right. */
  open: number;
}

export interface ExamPlan {
  chapters: ChapterReadiness[];
  total: number;
  learned: number;
  /** The chapter to work on first, or null when there is nothing to tell them apart. */
  weakest: ChapterReadiness | null;
  /** The class and chapters a mock paper should use. */
  mock: { level: ClassLevel; units: number[] };
}

/** "XII-3" → { level: 'XII', number: 3 }. */
export function parseChapter(key: string): { level: ClassLevel; number: number } | null {
  const m = /^(XI|XII)-(\d{1,2})$/.exec(key);
  return m ? { level: m[1] as ClassLevel, number: Number(m[2]) } : null;
}

/** The classes an exam draws on: its chapters' classes, or Class XII when it names none, as the syllabus sets the Class XII papers on the Class XII units. */
export function levelsOf(exam: Pick<Exam, 'chapters'>): ClassLevel[] {
  const levels = new Set(exam.chapters.map((c) => parseChapter(c)?.level).filter((l): l is ClassLevel => Boolean(l)));
  return levels.size ? (['XI', 'XII'] as const).filter((l) => levels.has(l)) : ['XII'];
}

/** A formula counts as learned once it has been recalled correctly twice in a row, as on the Progress page. */
export const isLearned = (item: SrsItem | undefined) => (item?.repetitions ?? 0) >= 2;

interface UnitLike {
  index: number;
  number: string;
  name: string;
  subtopics: { formulas: Pick<Formula, 'id'>[] }[];
}

export function planFor(exam: Pick<Exam, 'subject' | 'chapters'>, unitsByLevel: Partial<Record<ClassLevel, UnitLike[]>>, srs: Record<string, SrsItem>, mistakes: Pick<Mistake, 'formulaId' | 'resolved'>[]): ExamPlan {
  const wanted = new Set(exam.chapters);
  const openByFormula = new Map<string, number>();
  for (const m of mistakes) if (!m.resolved) openByFormula.set(m.formulaId, (openByFormula.get(m.formulaId) ?? 0) + 1);

  const chapters: ChapterReadiness[] = [];
  for (const level of levelsOf(exam)) {
    for (const unit of unitsByLevel[level] ?? []) {
      const number = Number(unit.number);
      if (wanted.size && !wanted.has(`${level}-${number}`)) continue;
      const ids = unit.subtopics.flatMap((s) => s.formulas.map((f) => f.id));
      if (!ids.length) continue;
      chapters.push({
        level,
        index: unit.index,
        number,
        name: unit.name,
        total: ids.length,
        learned: ids.filter((id) => isLearned(srs[id])).length,
        open: ids.reduce((n, id) => n + (openByFormula.get(id) ?? 0), 0),
      });
    }
  }

  const total = chapters.reduce((n, c) => n + c.total, 0);
  const learned = chapters.reduce((n, c) => n + c.learned, 0);
  // Most open mistakes first; then the smallest share learned; then the earlier chapter.
  const ranked = [...chapters].sort((a, b) => b.open - a.open || a.learned / a.total - b.learned / b.total || (a.level === b.level ? a.number - b.number : a.level === 'XI' ? -1 : 1));
  const top = ranked[0] ?? null;
  const weakest = top && (ranked.length > 1 || top.open > 0) ? top : null;

  const counts = { XI: 0, XII: 0 };
  for (const c of exam.chapters) {
    const p = parseChapter(c);
    if (p) counts[p.level]++;
  }
  const level: ClassLevel = counts.XI > counts.XII ? 'XI' : 'XII';
  const units = exam.chapters.map(parseChapter).filter((p): p is { level: ClassLevel; number: number } => p !== null && p.level === level).map((p) => p.number).sort((a, b) => a - b);
  return { chapters, total, learned, weakest, mock: { level, units } };
}

/** A formula for today, the same all day on this device and different the next: a walk through the whole book by date. */
export function dayIndex(day: string, count: number): number {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return count > 0 ? h % count : 0;
}
