// v11 syllabus re-audit: entries that are in the wrong chapter and outside the 2028 syllabus leave the book.
// Runs in `npm run data` after apply-syllabus.mjs, and on its own. Running it twice changes nothing.
// An entry that is outside the syllabus but belongs where it is stays, marked "Beyond the syllabus" from
// src/data/where (the !beyond flag); this file is only for what is wrong for its chapter.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const generated = path.join(root, 'src/data/generated');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8'));
const writeJson = (name, value) => fs.writeFileSync(path.join(generated, name), JSON.stringify(value));

/** id → why it goes, and where an old link to it should now open (null: "This formula has left the book"). */
export const REMOVE = {
  'c-xii-1-2': { to: null, reason: 'Packing efficiency is solid-state chemistry, which the 2028 Chemistry syllabus does not include; it was filed under Solutions.' },
  'c-xii-1-3': { to: null, reason: 'Packing efficiency is solid-state chemistry, which the 2028 Chemistry syllabus does not include; it was filed under Solutions.' },
  'c-xii-1-11': { to: 'c-xi-4-28', reason: 'Lattice enthalpy is Class XI Chemical Bonding ("Calculation of lattice enthalpy (Born-Haber cycle)"), where the book already treats it in full; this bare symbol was filed under Class XII Solutions.' },
  'c-xii-5-1': { to: null, reason: 'Adsorption isotherms are surface chemistry, which the 2028 Chemistry syllabus does not include; it was filed under Solutions.' },
};

const manifest = readJson('manifest.json');
const aliases = readJson('idAliases.json');
const archivePath = path.join(root, 'archive/removed-formulas.json');
const archive = JSON.parse(fs.readFileSync(archivePath, 'utf8'));
const archived = new Set(archive.map((e) => e.id));
let removed = 0;

for (const subject of manifest.subjects) {
  for (const cls of subject.classes) {
    const file = `${subject.id}-${cls.level}.json`;
    const chunk = readJson(file);
    let changed = false;
    chunk.units.forEach((unit, ui) => {
      unit.subtopics = unit.subtopics.filter((sub) => {
        sub.items = sub.items.filter((item) => {
          const id = item.ref ?? item.id;
          const rule = REMOVE[id];
          if (!rule) return true;
          changed = true;
          removed++;
          if (!archived.has(id) && !item.ref) {
            archive.push({ ...item, subject: subject.id, classLevel: cls.level, unit: unit.name, subtopic: sub.name, verdict: 'out', reason: rule.reason, syllabusReference: 'v11 re-audit' });
            archived.add(id);
          }
          return false;
        });
        return sub.items.length > 0;
      });
      // The manifest follows the chunk.
      const mu = cls.units[ui];
      mu.subtopics = unit.subtopics.map((sub) => ({ name: sub.name, count: sub.items.length, topic: sub.topic }));
      mu.count = unit.subtopics.reduce((n, sub) => n + sub.items.length, 0);
    });
    cls.count = cls.units.reduce((n, u) => n + u.count, 0);
    if (changed) writeJson(file, chunk);
  }
}

for (const [id, rule] of Object.entries(REMOVE)) aliases[id] = rule.to;
// Ids that already pointed at a removed id now point where it went.
for (const [from, to] of Object.entries(aliases)) if (to && to in REMOVE) aliases[from] = REMOVE[to].to;

const ids = new Set();
for (const subject of manifest.subjects) for (const cls of subject.classes) for (const u of readJson(`${subject.id}-${cls.level}.json`).units) for (const s of u.subtopics) for (const it of s.items) ids.add(it.ref ?? it.id);
manifest.totals.entries = ids.size;
manifest.totals.archived = archive.length;

archive.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
fs.writeFileSync(archivePath, `${JSON.stringify(archive, null, 1)}\n`);
writeJson('manifest.json', manifest);
writeJson('idAliases.json', aliases);

// The classification follows: an entry that left the book is "out", whatever it was before.
const classPath = path.join(root, 'archive/classification.json');
const classification = JSON.parse(fs.readFileSync(classPath, 'utf8'));
for (const id of Object.keys(REMOVE)) if (classification[id]) classification[id].verdict = 'out';
fs.writeFileSync(classPath, `${JSON.stringify(classification)}\n`);
console.log(`v11 audit: ${removed} removed from the book now; ${ids.size} entries.`);
