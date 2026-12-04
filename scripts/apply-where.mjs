// Writes "Where" and "When it applies" into the formula data (v11). Runs last in `npm run data`, and on its own:
//   node scripts/apply-where.mjs                  apply to src/data/generated
//   node scripts/apply-where.mjs --show <file>    print one chapter's lists for review (e.g. physics-XI-03)
//   node scripts/apply-where.mjs --check [file]   list what is missing, and change nothing
// The sources are in src/data/where; scripts/where/lib.mjs explains their format.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSources, resolveFormula } from './where/lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generated = path.join(root, 'src/data/generated');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8'));
const writeJson = (name, value) => fs.writeFileSync(path.join(generated, name), JSON.stringify(value));

const args = process.argv.slice(2);
const show = args[0] === '--show' ? args[1] : null;
const check = args[0] === '--check';
const only = check ? args[1] ?? null : show;

const sources = loadSources();
const constantsFile = path.join(root, 'src/data/reference/constants.json');
const constants = fs.existsSync(constantsFile) ? Object.fromEntries(JSON.parse(fs.readFileSync(constantsFile, 'utf8')).constants.map((c) => [c.id, c])) : {};

const manifest = readJson('manifest.json');
const shared = readJson('shared.json');
const FIELDS = ['where', 'when', 'needsReview', 'beyond'];

/** The source file a chapter's formulas belong in: physics-XI-03.txt. */
const chapterFile = (subject, level, unitName) => `${subject}-${level}-${String(/^(\d+)\./.exec(unitName)?.[1] ?? '0').padStart(2, '0')}.txt`;

const problems = [];
const stats = { formulas: 0, withWhen: 0, withWhere: 0, review: 0, beyond: 0, unresolved: 0 };
const seenShared = new Set();

function apply(entry, subject, place) {
  for (const f of FIELDS) delete entry[f];
  const r = resolveFormula(entry, subject, sources, constants);
  stats.formulas++;
  if (!r.block) {
    problems.push(`${place}: ${entry.id} has no entry`);
    return r;
  }
  if (r.block.file !== place && !(entry.placements)) problems.push(`${place}: ${entry.id} is written in ${r.block.file}`);
  if (r.where.length) {
    entry.where = r.where;
    stats.withWhere++;
  }
  if (r.when.length) {
    entry.when = r.when;
    stats.withWhen++;
  }
  if (r.block.flags.has('review')) {
    entry.needsReview = 1;
    stats.review++;
  }
  if (r.block.flags.has('beyond')) {
    entry.beyond = 1;
    stats.beyond++;
  }
  if (!r.when.length && !r.block.flags.has('review')) problems.push(`${place}: ${entry.id} has no "When it applies"`);
  for (const hit of r.unresolved) {
    stats.unresolved++;
    problems.push(`${place}: ${entry.id} doesn't explain ${hit.kind === 'sym' ? hit.key : `${hit.kind} ${hit.key}`}   (${hit.tex})`);
  }
  for (const s of r.unused) problems.push(`${place}: ${entry.id} explains ${s}, which isn't in the formula`);
  return r;
}

function printFormula(entry, r) {
  const flags = [entry.needsReview ? '!review' : '', entry.beyond ? '!beyond' : ''].filter(Boolean).join(' ');
  console.log(`\n${entry.id} ${flags}| ${entry.name}\n   ${entry.body ? entry.body.replace(/\n/g, ' ⏎ ') : entry.latex}${entry.note ? `\n   note: ${entry.note}` : ''}`);
  for (const w of r.where) console.log(`   · ${w.s} = ${w.m}${w.v ? ' (vector)' : ''}${w.u ? `, ${w.u}` : ''}${w.c ? ` [${w.c}]` : ''}`);
  for (const s of r.skipped) console.log(`   - ${s.key}: ${s.why}`);
  for (const w of r.when) console.log(`   > ${w}`);
  for (const u of r.unresolved) console.log(`   ?? ${u.key}`);
}

for (const subject of manifest.subjects) {
  for (const cls of subject.classes) {
    const chunkName = `${subject.id}-${cls.level}.json`;
    const chunk = readJson(chunkName);
    for (const unit of chunk.units) {
      const file = chapterFile(subject.id, cls.level, unit.name);
      if (only && `${only}.txt` !== file) continue;
      if (show) console.log(`\n# ${file}`);
      for (const sub of unit.subtopics) {
        if (show) console.log(`\n## ${sub.name}`);
        for (const item of sub.items) {
          if (item.ref) {
            const entry = shared[item.ref];
            const first = entry.placements[0];
            const home = chapterFile(first.subject, first.classLevel, first.unit);
            if (home !== file) continue;
            if (seenShared.has(item.ref)) continue;
            seenShared.add(item.ref);
            const r = apply(entry, first.subject, file);
            if (show) printFormula(entry, r);
            continue;
          }
          const r = apply(item, subject.id, file);
          if (show) printFormula(item, r);
        }
      }
    }
    if (!check && !show) writeJson(chunkName, chunk);
  }
}
if (!check && !show) writeJson('shared.json', shared);

// Blocks for formulas that aren't in the book.
const known = new Set();
for (const subject of manifest.subjects) for (const cls of subject.classes) for (const u of readJson(`${subject.id}-${cls.level}.json`).units) for (const s of u.subtopics) for (const it of s.items) known.add(it.ref ?? it.id);
for (const id of sources.blocks.keys()) if (!known.has(id)) problems.push(`${sources.blocks.get(id).file}: ${id} is not in the book`);

if (check || show) {
  for (const p of problems) console.log(p);
  console.log(`\n${stats.formulas} formulas: ${stats.withWhen} with When, ${stats.withWhere} with Where, ${stats.review} to review, ${stats.beyond} beyond the syllabus, ${stats.unresolved} symbols unexplained, ${problems.length} problems.`);
} else {
  console.log(`Where and When written for ${stats.withWhen} of ${stats.formulas} formulas (${problems.length} problems; run with --check to list them).`);
}
