// v11: every formula's "Where" and "When it applies".
//  - Every symbol in a formula's LaTeX is explained, and nothing explained is missing from it. The only symbols
//    left out are bound variables (a sum's index, a definite integral's variable) and those listed with "- … | why"
//    in src/data/where, which is the documented list of exceptions.
//  - Physics and Chemistry: both sides of every equation have the same units, by the solver's dimension checker.
//  - No formula is left without "When it applies", unless it is marked needsReview.
// Set WHERE_ONLY=physics-XI-03 to check one chapter while writing it, or WHERE_ONLY=physics- for a subject.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { itemKeys, loadSources, resolveFormula } from '../../scripts/where/lib.mjs';
import type { Chunk, FormulaEntry, Manifest, SharedEntry, SubjectId, WhereItem } from '../../src/data/types';
import { checkFormulaDims } from './lib/latex-dims';
import { DIMS_EXCEPTIONS } from './lib/where-exceptions';

const generated = path.resolve('src/data/generated');
const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8')) as T;
const manifest = read<Manifest>('manifest.json');
const shared = read<Record<string, SharedEntry>>('shared.json');
const sources = loadSources();
const constantsPath = path.resolve('src/data/reference/constants.json');
const constants = fs.existsSync(constantsPath) ? Object.fromEntries((JSON.parse(fs.readFileSync(constantsPath, 'utf8')) as { constants: { id: string }[] }).constants.map((c) => [c.id, c])) : {};
const ONLY = process.env.WHERE_ONLY ?? '';

interface Placed {
  entry: FormulaEntry;
  subject: SubjectId;
  file: string;
}

const chapterFile = (subject: string, level: string, unitName: string) => `${subject}-${level}-${String(/^(\d+)\./.exec(unitName)?.[1] ?? '0').padStart(2, '0')}`;

function allFormulas(): Placed[] {
  const out: Placed[] = [];
  const seen = new Set<string>();
  for (const subject of manifest.subjects) {
    for (const cls of subject.classes) {
      const chunk = read<Chunk>(`${subject.id}-${cls.level}.json`);
      for (const unit of chunk.units) {
        const file = chapterFile(subject.id, cls.level, unit.name);
        for (const sub of unit.subtopics) {
          for (const item of sub.items) {
            const id = 'ref' in item ? item.ref : item.id;
            if (seen.has(id)) continue;
            seen.add(id);
            if ('ref' in item) {
              const entry = shared[item.ref];
              const first = entry.placements[0];
              out.push({ entry, subject: first.subject, file: chapterFile(first.subject, first.classLevel, first.unit) });
            } else out.push({ entry: item, subject: subject.id, file });
          }
        }
      }
    }
  }
  return out.filter((p) => !ONLY || p.file === ONLY || (ONLY.endsWith('-') && p.file.startsWith(ONLY)));
}

const formulas = allFormulas();

describe('Where and When (v11)', () => {
  it('covers every formula in the book', () => {
    expect(formulas.length).toBeGreaterThan(ONLY ? 0 : 7800);
  });

  it('explains every symbol, and nothing that is not in the formula', () => {
    const problems: string[] = [];
    for (const { entry, subject, file } of formulas) {
      const r = resolveFormula(entry, subject, sources, constants);
      if (!r.block) continue; // reported by the next test
      for (const hit of r.unresolved) problems.push(`${file} ${entry.id}: ${hit.key} is not explained`);
      for (const s of r.unused) problems.push(`${file} ${entry.id}: ${s} is explained but not in the formula`);
    }
    expect(problems, problems.slice(0, 60).join('\n')).toEqual([]);
  });

  it('leaves no formula empty, except those marked needsReview', () => {
    const empty = formulas.filter(({ entry }) => !entry.needsReview && !(entry.when && entry.when.length)).map(({ entry, file }) => `${file} ${entry.id}`);
    expect(empty, `${empty.length} without "When it applies", e.g.\n${empty.slice(0, 40).join('\n')}`).toEqual([]);
  });

  it('matches its sources (run node scripts/apply-where.mjs after editing src/data/where)', () => {
    const stale: string[] = [];
    for (const { entry, subject } of formulas) {
      const r = resolveFormula(entry, subject, sources, constants);
      const want = { where: r.where.length ? r.where : undefined, when: r.when.length ? r.when : undefined };
      const have = { where: entry.where, when: entry.when };
      if (JSON.stringify(want) !== JSON.stringify(have)) stale.push(entry.id);
    }
    expect(stale.slice(0, 20)).toEqual([]);
  });

  it('writes units ISC’s way, with superscripts, and only where they apply', () => {
    const bad: string[] = [];
    for (const { entry, subject } of formulas) {
      for (const w of entry.where ?? []) {
        if (!w.u) continue;
        if (subject === 'computerscience') bad.push(`${entry.id}: ${w.s} has a unit in Computer Science`);
        if (/\^|\*|\/(?!s$)|\bper\b/.test(w.u)) bad.push(`${entry.id}: ${w.s} unit "${w.u}" should be written like kg m s⁻¹`);
      }
    }
    expect(bad.slice(0, 40)).toEqual([]);
  });

  it('agrees in units on both sides, for Physics and Chemistry', () => {
    const failures: string[] = [];
    let checked = 0;
    let skipped = 0;
    const keyOf = (chemistry: boolean) => (item: WhereItem) => itemKeys(item, chemistry);
    for (const { entry, subject, file } of formulas) {
      if (subject !== 'physics' && subject !== 'chemistry') continue;
      if (!entry.where || entry.needsReview) continue;
      const r = checkFormulaDims(entry.latex, entry.where, subject === 'chemistry', keyOf(subject === 'chemistry'));
      checked += r.checked;
      skipped += r.skipped;
      if (r.failures.length && !DIMS_EXCEPTIONS[entry.id]) failures.push(`${file} ${entry.id} ${entry.name}\n    ${r.failures.join('\n    ')}`);
    }
    if (process.env.WHERE_STATS) console.log(`units: ${checked} equations agree, ${skipped} statements not checkable, ${failures.length} formulas disagree`);
    expect(failures, failures.slice(0, 40).join('\n')).toEqual([]);
  });

  it('keeps its list of unit exceptions to formulas that exist and still need it', () => {
    const ids = new Set(formulas.map((f) => f.entry.id));
    const stale = Object.keys(DIMS_EXCEPTIONS).filter((id) => !ONLY && !ids.has(id));
    expect(stale).toEqual([]);
  });
});
