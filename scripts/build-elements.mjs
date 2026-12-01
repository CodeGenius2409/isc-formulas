// Builds src/tools/periodic/elements.json from two sources, one per property, kept in scripts/data/elements:
//
//   ciaaw-abridged.json          IUPAC CIAAW Abridged Standard Atomic Weights 2024 (ciaaw.org, retrieved
//                                2026-11-29), for the 84 elements that have one.
//   pubchem-periodic-table.csv   PubChem's periodic table (pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/CSV,
//                                retrieved 2026-11-29): for elements with no standard atomic weight, the mass
//                                number of the longest-lived isotope (rounded from PubChem's mass); ground-state
//                                configurations, first ionisation energies (NIST ASD), Pauling electronegativities,
//                                oxidation states, standard state and category.
//   pyykko-atsumi-2009-single-bond.json   Single-bond covalent radii for elements 1–118, P. Pyykkö and M. Atsumi,
//                                Chem. Eur. J. 15 (2009) 186–197, as tabulated in Wikipedia's "Covalent radius".
//   electron-affinity-measured.json   Measured electron affinities in kJ/mol, from Wikipedia's "Electron
//                                affinity (data page)" (retrieved 2026-11-29), which cites a primary measurement
//                                for each. Its estimates (Bratsch's, for anions that are not stable: the noble
//                                gases, Be, N, Mg, Mn, Zn and others) are left out, so those cells are blank.
//                                PubChem's electron affinities are older (F 3.339 eV, not 3.4012), so not used.
//
// Nothing is filled in where a source is blank: the app says "no reliable value". Run: node scripts/build-elements.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('./data/elements/', import.meta.url);
const csv = readFileSync(new URL('pubchem-periodic-table.csv', dir), 'utf8');
const radii = JSON.parse(readFileSync(new URL('pyykko-atsumi-2009-single-bond.json', dir), 'utf8'));
const weights = JSON.parse(readFileSync(new URL('ciaaw-abridged.json', dir), 'utf8'));
const affinity = JSON.parse(readFileSync(new URL('electron-affinity-measured.json', dir), 'utf8')).kJ;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const EV_TO_KJ = 96.48533212; // kJ mol⁻¹ per eV (CODATA 2018)
const num = (s) => (s === '' || s == null ? null : Number(s));

/** Period and column of an element in the long form, with La and Ac in group 3 and Ce–Lu, Th–Lr below. */
function place(z) {
  const periods = [2, 10, 18, 36, 54, 86, 118];
  const period = periods.findIndex((end) => z <= end) + 1;
  const start = [0, 2, 10, 18, 36, 54, 86][period - 1] + 1;
  const k = z - start;
  if (period === 1) return { period, group: z === 1 ? 1 : 18, row: 1, col: z === 1 ? 1 : 18, block: 's' };
  if (period <= 3) {
    if (k < 2) return { period, group: k + 1, row: period, col: k + 1, block: 's' };
    const g = k + 11;
    return { period, group: g, row: period, col: g, block: 'p' };
  }
  if (period <= 5) {
    const g = k + 1;
    return { period, group: g, row: period, col: g, block: g <= 2 ? 's' : g <= 12 ? 'd' : 'p' };
  }
  // Periods 6 and 7: s, then La/Ac in group 3, then the f-block row, then groups 4–18.
  if (k < 2) return { period, group: k + 1, row: period, col: k + 1, block: 's' };
  if (k === 2) return { period, group: 3, row: period, col: 3, block: 'd' };
  if (k <= 16) return { period, group: 3, row: period === 6 ? 9 : 10, col: k + 1, block: 'f' };
  const g = k - 13;
  return { period, group: g, row: period, col: g, block: g <= 12 ? 'd' : 'p' };
}

// PubChem writes American names. These are the British ones, which the ISC syllabus and papers write
// (sulphur, as in sulphate and sulphuric acid everywhere else in the app).
const NAMES = { Aluminum: 'Aluminium', Cesium: 'Caesium', Sulfur: 'Sulphur' };

const CORE = { He: 2, Ne: 10, Ar: 18, Kr: 36, Xe: 54, Rn: 86 };

/** "[Ne]3s2 3p4" as subshells, keeping the order the source writes them in. */
function subshells(config) {
  const clean = config.replace(/\(predicted\)/, '').trim();
  const core = /^\[(\w+)\]/.exec(clean)?.[1] ?? null;
  const rest = clean.replace(/^\[\w+\]/, '').trim();
  const parts = [...rest.matchAll(/(\d)([spdf])(\d+)/g)].map((m) => ({ n: Number(m[1]), l: m[2], e: Number(m[3]) }));
  return { core, parts, predicted: /predicted/.test(config) };
}

const CATEGORY = { 'Alkali metal': 'metal', 'Alkaline earth metal': 'metal', 'Transition metal': 'metal', 'Post-transition metal': 'metal', Lanthanide: 'metal', Actinide: 'metal', Metalloid: 'metalloid', Nonmetal: 'non-metal', Halogen: 'non-metal', 'Noble gas': 'non-metal' };

const rows = parseCsv(csv);
if (rows.length !== 118) throw new Error(`Expected 118 elements, got ${rows.length}`);
const out = rows.map((r) => {
  const z = Number(r.AtomicNumber);
  const p = place(z);
  const cfg = subshells(r.ElectronConfiguration);
  const ie = num(r.IonizationEnergy);
  const ea = affinity[z] ?? null;
  return {
    z,
    symbol: r.Symbol,
    name: NAMES[r.Name] ?? r.Name,
    mass: weights[r.Symbol] ?? `[${Math.round(Number(r.AtomicWeight))}]`,
    ...p,
    core: cfg.core,
    config: cfg.parts.map((s) => `${s.n}${s.l}${s.e}`).join(' '),
    predicted: cfg.predicted || undefined,
    radius: radii[r.Symbol] ?? null,
    ie: ie === null ? null : Math.round(ie * EV_TO_KJ),
    en: num(r.Electronegativity),
    egh: ea === null ? null : Math.round(-ea) || 0,
    character: CATEGORY[r.GroupBlock],
    category: r.GroupBlock,
    oxidation: r.OxidationStates.replace(/\s+/g, ' ').trim(),
    state: r.StandardState.replace(/^Expected to be a /, 'expected ').toLowerCase(),
  };
});
for (const e of out) if (!(e.core === null || CORE[e.core])) throw new Error(`Unknown core for ${e.symbol}`);
writeFileSync(new URL('../src/tools/periodic/elements.json', import.meta.url), `${JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{')}\n`);
console.log(`Wrote ${out.length} elements.`);
