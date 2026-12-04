// Reads the "Where" and "When it applies" sources in src/data/where and works out each formula's lists.
// Shared by scripts/apply-where.mjs, which writes them into the formula data, and the unit tests.
//
// The sources are plain text, one file per chapter, so they are quick to write and easy to review:
//
//   # A comment.
//   @ m | mass | kg                         A symbol for the whole chapter: LaTeX | meaning | unit | flags
//   @ \vec F | force | N | v                Flags: v (a vector), k:<id> (a constant on the Data page)
//   ## Momentum and Newton’s Laws           A section; "== …" under it gives its formulas a default condition
//   p-xi-3-13                               A formula, by id. Flags after it: !review, !beyond
//   = Holds in an inertial frame            One "When it applies" line
//   @ v | speed | m s⁻¹                     What a symbol means in this formula only
//   - x | the variable of integration       A symbol left unexplained, and why
//
// _physics.txt and the other subject files hold the symbols that mean the same thing across a subject;
// _species.txt names chemical species and nuclides; _code.txt explains Java and Python words.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { symbolKey, symbolsOfLatex } from '../../src/data/symbols.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const WHERE_DIR = path.join(root, 'src/data/where');

const ID_LINE = /^((?:cs|p|c|m)-(?:xi|xii)-[\w-]+)((?:\s+![a-z]+)*)\s*$/;

/** Splits "a | b | c" on a pipe with a space either side, so |x| in LaTeX stays whole. */
const fields = (line) => line.split(/\s\|\s|\s\|$/).map((s) => s.trim());

export function parseItem(line, file, lineNo) {
  const [s, m, u = '', flags = ''] = fields(line);
  if (!s || !m) throw new Error(`${file}:${lineNo}: a symbol needs "symbol | meaning"`);
  const item = { s, m };
  if (u && u !== '-') item.u = u;
  for (const flag of flags.split(/\s+/).filter(Boolean)) {
    if (flag === 'v') item.v = 1;
    else if (flag.startsWith('k:')) item.k = flag.slice(2);
    else throw new Error(`${file}:${lineNo}: unknown flag ${flag}`);
  }
  return item;
}

/** One source file: its glossary and its formula blocks. */
export function parseSource(text, file) {
  const glossary = [];
  const blocks = new Map();
  const sectionDefaults = new Map();
  const sectionGlossaries = new Map();
  let block = null;
  let section = null;
  text.split(/\r?\n/).forEach((raw, index) => {
    const lineNo = index + 1;
    const line = raw.trimEnd();
    if (!line.trim() || /^#(\s|$)/.test(line)) return;
    if (line.startsWith('## ')) {
      section = line.slice(3).trim();
      block = null;
      return;
    }
    const id = ID_LINE.exec(line);
    if (id) {
      if (blocks.has(id[1])) throw new Error(`${file}:${lineNo}: ${id[1]} appears twice`);
      block = { id: id[1], flags: new Set(id[2].split(/\s+!/).map((f) => f.trim()).filter(Boolean)), when: [], items: [], skip: [], file, line: lineNo, section };
      blocks.set(id[1], block);
      return;
    }
    if (line.startsWith('== ')) {
      if (!section) throw new Error(`${file}:${lineNo}: "==" needs a section above it`);
      const list = sectionDefaults.get(section) ?? [];
      list.push(line.slice(3).trim());
      sectionDefaults.set(section, list);
      return;
    }
    if (line.startsWith('= ')) {
      if (!block) throw new Error(`${file}:${lineNo}: "=" outside a formula`);
      block.when.push(line.slice(2).trim());
      return;
    }
    if (line.startsWith('@ ')) {
      const item = parseItem(line.slice(2), file, lineNo);
      if (block) block.items.push(item);
      else if (section) {
        // Under a section heading, before its first formula: the section's own symbols.
        const list = sectionGlossaries.get(section) ?? [];
        list.push(item);
        sectionGlossaries.set(section, list);
      } else glossary.push(item);
      return;
    }
    if (line.startsWith('- ')) {
      if (!block) throw new Error(`${file}:${lineNo}: "-" outside a formula`);
      const [s, why] = fields(line.slice(2));
      if (!why) throw new Error(`${file}:${lineNo}: say why ${s} is left out`);
      block.skip.push({ s, why });
      return;
    }
    throw new Error(`${file}:${lineNo}: can't read "${line}"`);
  });
  return { glossary, blocks, sectionDefaults, sectionGlossaries };
}

export function loadSources(dir = WHERE_DIR) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort() : [];
  const subjectGlossary = {};
  const species = new Map();
  const code = [];
  const chapters = new Map();
  const blocks = new Map();
  for (const file of files) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    if (file === '_species.txt') {
      text.split(/\r?\n/).forEach((line, i) => {
        if (!line.trim() || /^#(\s|$)/.test(line)) return;
        const [key, name] = fields(line);
        if (!name) throw new Error(`${file}:${i + 1}: "species | name"`);
        if (species.has(key)) throw new Error(`${file}:${i + 1}: ${key} appears twice`);
        species.set(key, name);
      });
      continue;
    }
    if (file === '_code.txt') {
      text.split(/\r?\n/).forEach((line, i) => {
        if (!line.trim() || /^#(\s|$)/.test(line)) return;
        if (!line.startsWith('@ ')) throw new Error(`${file}:${i + 1}: code terms start with "@ "`);
        code.push(parseItem(line.slice(2), file, i + 1));
      });
      continue;
    }
    const parsed = parseSource(text, file);
    const subject = /^_(physics|chemistry|mathematics|computerscience)\.txt$/.exec(file);
    if (subject) {
      subjectGlossary[subject[1]] = parsed.glossary;
      if (parsed.blocks.size) throw new Error(`${file}: a subject file holds symbols only`);
      continue;
    }
    chapters.set(file, parsed);
    for (const [id, block] of parsed.blocks) {
      if (blocks.has(id)) throw new Error(`${file}: ${id} is also in ${blocks.get(id).file}`);
      blocks.set(id, { ...block, chapter: parsed });
    }
  }
  return { subjectGlossary, species, code, chapters, blocks };
}

const keysOf = (latex, chemistry) => symbolsOfLatex(latex, { chemistry }).map(symbolKey);

/** Keys an item explains. Code (in backticks) explains itself, by its text. */
export function itemKeys(item, chemistry) {
  if (/^`.*`$/.test(item.s)) return [];
  return keysOf(item.s, chemistry);
}

function glossaryMap(list, chemistry) {
  const map = new Map();
  for (const item of list ?? []) {
    const keys = itemKeys(item, chemistry);
    if (keys.length !== 1) throw new Error(`Glossary symbol ${item.s} should be one symbol, read as ${JSON.stringify(keys)}`);
    map.set(keys[0], item);
  }
  return map;
}

const glossaryCache = new WeakMap();
function cachedGlossary(list, chemistry) {
  if (!list) return new Map();
  let map = glossaryCache.get(list);
  if (!map) {
    map = glossaryMap(list, chemistry);
    glossaryCache.set(list, map);
  }
  return map;
}

/** Plain text of a code body: what its Terms must appear in. */
export const codeText = (body) => body;

/** A Computer Science body's terms: the formula's own first, then any word from _code.txt in its code. */
function codeTerms(body, own, dictionary) {
  const spans = [...body.matchAll(/`([^`]+)`/g)].map((m) => m[1]).join('\n');
  const found = [];
  for (const item of dictionary) {
    const term = item.s.replace(/^`|`$/g, '');
    const at = indexOfTerm(spans, term);
    if (at >= 0) found.push({ item, at });
  }
  found.sort((a, b) => a.at - b.at);
  const ownTerms = new Set(own.map((i) => i.s));
  const out = [...own];
  for (const { item } of found) {
    if (ownTerms.has(item.s)) continue;
    // A longer term already listed covers a shorter one inside it (Math.pow covers pow).
    const term = item.s.replace(/^`|`$/g, '');
    if (out.some((o) => o.s !== item.s && o.s.replace(/^`|`$/g, '').includes(term))) continue;
    out.push(item);
  }
  return out;
}

/** Finds a code term as a whole word (or a whole operator). */
export function indexOfTerm(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const before = /^[A-Za-z_]/.test(term) ? '(?<![A-Za-z0-9_.])' : '';
  const after = /[A-Za-z0-9_]$/.test(term) ? '(?![A-Za-z0-9_])' : '';
  const m = new RegExp(`${before}${escaped}${after}`).exec(text);
  return m ? m.index : -1;
}

/**
 * The Where list and When lines for one formula.
 * Returns the lists, and what could not be explained so a check can report it.
 */
const NOBLE_CORES = { He: 'helium', Ne: 'neon', Ar: 'argon', Kr: 'krypton', Xe: 'xenon', Rn: 'radon' };

export function resolveFormula(entry, subject, sources, constants = {}) {
  const block = sources.blocks.get(entry.id);
  const chemistry = subject === 'chemistry';
  const result = { where: [], when: [], unresolved: [], unused: [], skipped: [], block };
  if (!block) return result;
  const chapter = block.chapter;
  result.when = block.when.length ? [...block.when] : [...(chapter.sectionDefaults.get(block.section) ?? [])];

  const decorate = (item, tex) => {
    const out = { s: tex ?? item.s, m: item.m };
    if (item.u) out.u = item.u;
    if (item.v) out.v = 1;
    if (item.k) {
      out.k = item.k;
      const c = constants[item.k];
      if (!c) throw new Error(`${block.file}: no constant "${item.k}" on the Data page`);
      out.c = c.isc ?? c.value;
    }
    return out;
  };

  if (entry.body && subject === 'computerscience') {
    // Terms, for code.
    const terms = codeTerms(entry.body, block.items, sources.code);
    result.where = terms.map((t) => decorate(t));
    for (const t of block.items) {
      const term = t.s.replace(/^`|`$/g, '');
      if (!entry.body.includes(term)) result.unused.push(t.s);
    }
    return result;
  }

  const hits = symbolsOfLatex(entry.latex, { chemistry });
  const own = block.items.map((item) => ({ item, keys: itemKeys(item, chemistry), used: false }));
  const skips = new Map(block.skip.map((s) => [keysOf(s.s, chemistry)[0] ?? s.s, s]));
  const sectionGloss = cachedGlossary(chapter.sectionGlossaries.get(block.section), chemistry);
  const unitGloss = cachedGlossary(chapter.glossary, chemistry);
  const subjectGloss = cachedGlossary(sources.subjectGlossary[subject], chemistry);
  const covered = new Set();
  for (const hit of hits) {
    const key = symbolKey(hit);
    if (covered.has(key)) continue;
    const mine = own.find((o) => o.keys.includes(key));
    if (mine) {
      if (!mine.used) {
        mine.used = true;
        // An item covering several symbols shows as written; one covering a single symbol shows as the formula writes it.
        result.where.push(decorate(mine.item, mine.keys.length === 1 ? hit.tex : mine.item.s));
      }
      mine.keys.forEach((k) => covered.add(k));
      continue;
    }
    if (skips.has(key)) {
      result.skipped.push({ key: key, why: skips.get(key).why });
      covered.add(key);
      continue;
    }
    const shared = sectionGloss.get(key) ?? unitGloss.get(key) ?? subjectGloss.get(key);
    if (shared) {
      result.where.push(decorate(shared, hit.tex));
      covered.add(key);
      continue;
    }
    if (hit.kind === 'species' || hit.kind === 'nuclide') {
      const name = sources.species.get(hit.key);
      if (name) {
        result.where.push({ s: hit.tex, m: name });
        covered.add(key);
        continue;
      }
    }
    // [A]_0, [H⁺]_1: which concentration is meant needs the formula's own words.
    if (hit.kind === 'conc' && /^\[.*\]$/.test(hit.key)) {
      const inner = hit.key.slice(1, -1);
      // [Ar] 3d⁵ 4s¹: a noble-gas core in an electron configuration, not a concentration.
      if (NOBLE_CORES[inner]) {
        result.where.push({ s: hit.tex, m: `${NOBLE_CORES[inner]} core: the electron configuration of ${NOBLE_CORES[inner]}` });
        covered.add(key);
        continue;
      }
      const name = sources.species.get(inner);
      if (name) {
        result.where.push({ s: hit.tex, m: `molar concentration of ${name}`, u: 'mol L⁻¹' });
        covered.add(key);
        continue;
      }
    }
    if (hit.dummy) {
      covered.add(key);
      continue;
    }
    result.unresolved.push(hit);
  }
  for (const o of own) {
    if (!o.used) {
      // Code-like terms in CS LaTeX entries (an operator such as +) are allowed when they appear in the formula.
      if (subject === 'computerscience' && (o.keys.length === 0 || o.keys.every((k) => covered.has(k)))) {
        const term = o.item.s.replace(/^`|`$/g, '');
        if (entry.latex.includes(term) || o.keys.length) {
          result.where.push(decorate(o.item));
          continue;
        }
      }
      result.unused.push(o.item.s);
    }
  }
  return result;
}
