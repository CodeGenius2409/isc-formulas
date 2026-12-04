// The Data page (v11): every value against its source, ISC's values against the precise ones, the worked-out values
// recomputed, the Maths rows checked numerically, and search by symbol and by name.
import { describe, expect, it } from 'vitest';
import constantsFile from '../../src/data/reference/constants.json';
import { DATA_TABLES, dataRow, fold, matchRows, type DataRow } from '../../src/data/reference/data-page';
import { buildIndex, runSearch } from '../../src/search/engine';
import { DATA_PREFIX, dataSearchDoc } from '../../src/search/doc';

const SUP: Record<string, string> = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

/** The first number in a value: "6.626 070 15 × 10⁻³⁴ J s" → 6.62607015e-34. Grouping spaces, "…" and "(15)" go. */
function num(text: string): number {
  const s = text.replace(/^[^=]*=\s*/, (m) => (/^[A-Za-z∞ ]*=\s*/.test(m) ? '' : m)).replace(/−/g, '-');
  const m = /^([+-]?\d[\d ]*(?:\.[\d ]*\d)?)(?:…)?(?:\(\d+\))?(?:\s*×\s*10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/.exec(s.trim());
  if (!m) throw new Error(`no number in ${text}`);
  const exp = m[2] ? [...m[2]].map((c) => SUP[c]).join('') : '0';
  return Number(`${m[1].replace(/ /g, '')}e${exp}`);
}

const row = (id: string): DataRow => {
  const found = dataRow(id);
  if (!found) throw new Error(`no row ${id}`);
  return found.row;
};
const table = (id: string) => DATA_TABLES.find((t) => t.id === id)!;

// CODATA 2022, from NIST's complete listing (physics.nist.gov/cuu/Constants/Table/allascii.txt).
const CODATA: Record<string, number> = {
  c: 299792458,
  G: 6.6743e-11,
  g: 9.80665,
  h: 6.62607015e-34,
  hbar: 1.054571817e-34,
  e: 1.602176634e-19,
  me: 9.1093837139e-31,
  mp: 1.67262192595e-27,
  mn: 1.67492750056e-27,
  eps0: 8.8541878188e-12,
  mu0: 1.25663706127e-6,
  kB: 1.380649e-23,
  NA: 6.02214076e23,
  R: 8.314462618,
  sigma: 5.670374419e-8,
  b: 2.897771955e-3,
  RH: 10973731.568157,
  a0: 5.29177210544e-11,
  EH: 13.60569312299,
  u: 1.66053906892e-27,
  eV: 1.602176634e-19,
  atm: 101325,
  F: 96485.33212,
  Vm: 22.41396954,
};

// CIAAW abridged standard atomic weights, 2024 (ciaaw.org/abridged-atomic-weights.htm).
const CIAAW: Record<string, number> = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, Na: 22.99, Al: 26.982, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Cr: 51.996, Mn: 54.938, Fe: 55.845, Cu: 63.546, Zn: 65.38, Br: 79.904, Ag: 107.87, Ba: 137.33, Au: 196.97 };

// Standard reduction potentials at 298.15 K, from Wikipedia's "Standard electrode potential (data page)".
const E0: Record<string, number> = {
  'Li⁺/Li': -3.0401, 'K⁺/K': -2.931, 'Ca²⁺/Ca': -2.868, 'Na⁺/Na': -2.71, 'Mg²⁺/Mg': -2.372, 'Al³⁺/Al': -1.662, 'H₂O/H₂': -0.8277, 'Zn²⁺/Zn': -0.7618,
  'Cr³⁺/Cr': -0.74, 'Fe²⁺/Fe': -0.44, 'Cd²⁺/Cd': -0.4, 'Co²⁺/Co': -0.28, 'Ni²⁺/Ni': -0.257, 'Sn²⁺/Sn': -0.13, 'Pb²⁺/Pb': -0.126, 'Fe³⁺/Fe': -0.04, 'H⁺/H₂': 0,
  'Sn⁴⁺/Sn²⁺': 0.151, 'Cu²⁺/Cu⁺': 0.159, 'AgCl/Ag': 0.22233, 'Cu²⁺/Cu': 0.337, 'Cu⁺/Cu': 0.52, 'I₂/I⁻': 0.54, 'O₂/H₂O₂': 0.695, 'Fe³⁺/Fe²⁺': 0.771, 'Hg₂²⁺/Hg': 0.7973,
  'Ag⁺/Ag': 0.7996, 'NO₃⁻/NO': 0.958, 'Br₂/Br⁻': 1.066, 'O₂/H₂O': 1.229, 'Cr₂O₇²⁻/Cr³⁺': 1.33, 'Cl₂/Cl⁻': 1.36, 'MnO₄⁻/Mn²⁺': 1.51, 'H₂O₂/H₂O': 1.78, 'F₂/F⁻': 2.87,
};

/** Rounds x to the significant figures written in `shown`. */
function roundLike(x: number, shown: string): number {
  const core = shown.replace(/×.*$/, '').replace(/[^\d.]/g, '');
  // "96500" has three significant figures; "0.3010" has four.
  const digits = (core.includes('.') ? core.replace('.', '').replace(/^0+/, '') : core.replace(/^0+/, '').replace(/0+$/, '')).length;
  return Number(x.toPrecision(Math.max(1, digits)));
}

describe('the Data page: structure', () => {
  it('has a unique id on every row', () => {
    const ids = DATA_TABLES.flatMap((t) => t.rows.map((r) => r.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('names a source for every table', () => {
    for (const t of DATA_TABLES) expect(t.source.length, t.id).toBeGreaterThan(20);
  });

  it('has a row for every constant a Where list links to, with the same value', () => {
    for (const c of constantsFile.constants) {
      const found = dataRow(c.id);
      expect(found?.table.id, c.id).toBe('constants');
      expect(found?.row.value.startsWith(c.isc.replace(/ \(.*\)$/, '')), `${c.id}: ${found?.row.value} vs ${c.isc}`).toBe(true);
    }
  });

  it('gives the Avogadro constant as ISC prints it, 6.023 × 10²³', () => {
    expect(constantsFile.constants.find((c) => c.id === 'NA')?.isc).toBe('6.023 × 10²³ mol⁻¹');
    expect(row('NA').note).toMatch(/6\.022/);
  });
});

describe('the Data page: constants against CODATA 2022', () => {
  it('quotes every precise value as CODATA gives it', () => {
    for (const [id, value] of Object.entries(CODATA)) {
      const r = row(id);
      expect(Math.abs(num(r.precise!) - value) / value, id).toBeLessThan(1e-9);
    }
  });

  it('has the Coulomb constant as 1/4πε₀', () => {
    expect(num(row('k').precise!) / (1 / (4 * Math.PI * CODATA.eps0))).toBeCloseTo(1, 8);
  });

  it('marks as exact only what the SI fixes', () => {
    const exact = ['c', 'g', 'h', 'hbar', 'e', 'kB', 'NA', 'R', 'sigma', 'b', 'eV', 'atm', 'F', 'Vm'];
    for (const r of table('constants').rows) expect(Boolean(r.exact), r.id).toBe(exact.includes(r.id));
  });

  it("rounds each value to use correctly from the precise one, except ISC's 6.023", () => {
    for (const r of table('constants').rows) {
      if (['mu0', 'Kw', 'NA', 'RH', 'u'].includes(r.id)) continue;
      expect(num(r.value), r.id).toBe(roundLike(CODATA[r.id] ?? num(r.precise!), r.value));
    }
    // R for hydrogen and for an infinitely heavy nucleus both round to 1.097 × 10⁷.
    expect(roundLike(CODATA.RH, '1.097')).toBe(1.097e7);
    expect(roundLike(CODATA.RH / (1 + CODATA.me / CODATA.mp), '1.097')).toBe(1.097e7);
    expect(roundLike(CODATA.u, '1.66')).toBe(1.66e-27);
    expect(roundLike(931.49410372, '931.5')).toBe(931.5);
    // 4π × 10⁻⁷ agrees with the measured μ₀ to 10 significant figures.
    expect(Number((4 * Math.PI * 1e-7).toPrecision(10))).toBe(Number(CODATA.mu0.toPrecision(10)));
    expect(row('NA').value).toBe('6.023 × 10²³ mol⁻¹');
  });

  it('gives the printed forms correctly', () => {
    expect(roundLike(1.007276466579, '1.0073')).toBe(1.0073);
    expect(roundLike(1.00866491606, '1.0087')).toBe(1.0087);
    expect(row('RH').note).toContain('1.096 78 × 10⁷');
    expect(roundLike(CODATA.RH / (1 + CODATA.me / CODATA.mp), '1.096 78')).toBe(1.09678e7);
    expect(row('Vm').note).toContain('22.710 954 64');
    expect((CODATA.R * 273.15) / 100).toBeCloseTo(22.71095464, 7);
    expect((CODATA.R * 273.15) / 101.325).toBeCloseTo(22.41396954, 7);
  });
});

describe('the Data page: atomic masses against CIAAW 2024', () => {
  it('quotes CIAAW for each element, and ISC\'s value is within half a unit of it', () => {
    const rows = table('masses').rows;
    expect(rows.map((r) => r.symbol).sort()).toEqual(Object.keys(CIAAW).sort());
    for (const r of rows) {
      expect(Number(r.precise), r.symbol).toBe(CIAAW[r.symbol]);
      expect(Math.abs(Number(r.value) - CIAAW[r.symbol]), r.symbol).toBeLessThan(0.5);
      expect(r.printed?.in, r.symbol).toMatch(/^Chemistry .*20\d\d/);
    }
  });
});

describe('the Data page: electrode potentials', () => {
  const rows = table('potentials').rows;
  it('quotes the data page for each couple', () => {
    expect(rows.map((r) => r.symbol).sort()).toEqual(Object.keys(E0).sort());
    for (const r of rows) expect(num(r.precise!), r.symbol).toBe(E0[r.symbol]);
  });
  it('is sorted from the most negative to the most positive', () => {
    const values = rows.map((r) => num(r.precise!));
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });
  it("keeps ISC's values within 0.015 V of the table's", () => {
    for (const r of rows.filter((x) => x.printed)) expect(Math.abs(num(r.value) - num(r.precise!)), r.symbol).toBeLessThanOrEqual(0.0151);
  });
});

describe('the Data page: common values', () => {
  it('has the SI prefixes from 10⁻¹⁸ to 10¹⁸', () => {
    const p = Object.fromEntries(table('prefixes').rows.map((r) => [r.symbol, num(`1 × ${r.value}`)]));
    expect(p).toEqual({ E: 1e18, P: 1e15, T: 1e12, G: 1e9, M: 1e6, k: 1e3, h: 1e2, da: 1e1, d: 1e-1, c: 1e-2, m: 1e-3, μ: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15, a: 1e-18 });
  });

  it('gives the conversions', () => {
    expect(num(row('v-atm').value)).toBe(101325);
    expect(num(row('v-eV').value)).toBe(1.602176634e-19);
    expect(num(row('v-cal').value)).toBe(4.184);
    expect(num(`1 × ${row('v-A').value}`)).toBe(1e-10);
    expect(num(row('v-Latm').value)).toBe(101.325);
    expect(num(row('v-kWh').value)).toBe(3.6e6);
    expect(num(row('v-C').value)).toBe(273.15);
    expect(101325 / 1e5).toBe(1.01325);
  });

  it('works out R in each unit from the exact R', () => {
    const R = CODATA.R;
    const check = (id: string, precise: number) => {
      expect(num(row(id).precise!) / precise, id).toBeCloseTo(1, 8);
      expect(num(row(id).value), id).toBe(roundLike(precise, row(id).value));
    };
    check('r-J', R);
    check('r-Latm', R / 101.325);
    check('r-Lbar', R / 100);
    check('r-erg', R * 1e7);
    expect(num(row('r-cal').precise!)).toBeCloseTo(R / 4.184, 6);
    expect(roundLike(R / 4.184, '1.987')).toBe(1.987);
  });

  it('works out 2.303RT/F and RT/F', () => {
    const f = (T: number) => (Math.LN10 * CODATA.R * T) / CODATA.F;
    expect(f(298)).toBeCloseTo(0.05913, 5);
    expect(f(298.15)).toBeCloseTo(0.05916, 5);
    expect(roundLike(f(298), '0.0591')).toBe(0.0591);
    expect(roundLike(f(298.15), '0.0592')).toBe(0.0592);
    expect(row('n-nernst').precise).toBe('0.059 13 V at 298 K; 0.059 16 V at 298.15 K');
    expect((CODATA.R * 298) / CODATA.F).toBeCloseTo(0.02568, 5);
    expect(num(row('n-ln10').precise!)).toBeCloseTo(Math.LN10, 9);
  });

  it('gives the logarithms and numbers', () => {
    const cases: [string, number][] = [['x-log2', Math.log10(2)], ['x-log3', Math.log10(3)], ['x-log5', Math.log10(5)], ['x-log7', Math.log10(7)], ['x-ln2', Math.LN2], ['x-pi', Math.PI], ['x-e', Math.E]];
    for (const [id, v] of cases) {
      expect(num(row(id).precise!), id).toBeCloseTo(v, 9);
      expect(num(row(id).value), id).toBe(roundLike(v, row(id).value));
    }
  });

  it('gives the trigonometric values', () => {
    const read = (s: string) => (s === 'not defined' ? NaN : Function(`return ${s.replace(/√(\d)/g, 'Math.sqrt($1)')}`)() as number);
    for (const r of table('trig').rows) {
      const deg = Number(r.symbol.replace('°', ''));
      const x = (deg * Math.PI) / 180;
      const m = /^sin (.+), cos (.+), tan (.+)$/.exec(r.value)!;
      expect(read(m[1]), r.id).toBeCloseTo(Math.sin(x), 12);
      expect(read(m[2]), r.id).toBeCloseTo(Math.cos(x), 12);
      if (deg === 90) expect(m[3]).toBe('not defined');
      else expect(read(m[3]), r.id).toBeCloseTo(Math.tan(x), 12);
    }
  });

  it('gives the standard limits', () => {
    const a = 3;
    const n = 4;
    const near = (fn: (x: number) => number, at = 0) => fn(at + 1e-6);
    expect(near((x) => Math.sin(x) / x)).toBeCloseTo(1, 5);
    expect(near((x) => Math.tan(x) / x)).toBeCloseTo(1, 5);
    expect(near((x) => (1 - Math.cos(x)) / x ** 2, 1e-3)).toBeCloseTo(0.5, 5);
    expect(near((x) => Math.expm1(x) / x)).toBeCloseTo(1, 5);
    expect(near((x) => (a ** x - 1) / x)).toBeCloseTo(Math.log(a), 5);
    expect(near((x) => Math.log1p(x) / x)).toBeCloseTo(1, 5);
    expect(near((x) => (1 + x) ** (1 / x))).toBeCloseTo(Math.E, 5);
    expect(near((x) => (x ** n - a ** n) / (x - a), a)).toBeCloseTo(n * a ** (n - 1), 3);
    expect(table('limits').rows.map((r) => r.value)).toEqual(['1', '1', '1/2', '1', 'ln a', '1', 'e', 'n aⁿ⁻¹']);
  });

  it('gives the standard derivatives', () => {
    const d = (fn: (x: number) => number, x: number) => (fn(x + 1e-6) - fn(x - 1e-6)) / 2e-6;
    const x = 0.4;
    const a = 3;
    const sec = (t: number) => 1 / Math.cos(t);
    const cosec = (t: number) => 1 / Math.sin(t);
    const cot = (t: number) => 1 / Math.tan(t);
    const cases: [string, (t: number) => number, number][] = [
      ['d-xn', (t) => t ** 5, 5 * x ** 4],
      ['d-sin', Math.sin, Math.cos(x)],
      ['d-cos', Math.cos, -Math.sin(x)],
      ['d-tan', Math.tan, sec(x) ** 2],
      ['d-cot', cot, -(cosec(x) ** 2)],
      ['d-sec', sec, sec(x) * Math.tan(x)],
      ['d-cosec', cosec, -cosec(x) * cot(x)],
      ['d-exp', Math.exp, Math.exp(x)],
      ['d-ax', (t) => a ** t, a ** x * Math.log(a)],
      ['d-ln', Math.log, 1 / x],
      ['d-asin', Math.asin, 1 / Math.sqrt(1 - x * x)],
      ['d-acos', Math.acos, -1 / Math.sqrt(1 - x * x)],
      ['d-atan', Math.atan, 1 / (1 + x * x)],
    ];
    for (const [id, fn, expected] of cases) {
      expect(row(id), id).toBeTruthy();
      expect(d(fn, x), id).toBeCloseTo(expected, 5);
    }
  });
});

describe('the Data page: search', () => {
  const first = (q: string, tableId?: string) => {
    const found = matchRows(q).filter((t) => !tableId || t.table.id === tableId);
    return found[0]?.rows[0]?.id;
  };
  const ids = (q: string) => matchRows(q).flatMap((t) => t.rows.map((r) => r.id));

  it('finds a constant by its symbol', () => {
    expect(first('h', 'constants')).toBe('h');
    expect(first('G', 'constants')).toBe('G');
    expect(first('ε0')).toBe('eps0');
    expect(first('ε₀')).toBe('eps0');
    expect(first('epsilon')).toBe('eps0');
    expect(first('μ0')).toBe('mu0');
    expect(first('ħ')).toBe('hbar');
    expect(first('kB')).toBe('kB');
    expect(first('N_A')).toBe('NA');
    expect(first('me', 'constants')).toBe('me');
    expect(first('σ', 'constants')).toBe('sigma');
  });

  it('finds things by name', () => {
    expect(ids('Planck')).toEqual(expect.arrayContaining(['h', 'hbar']));
    expect(first('Avogadro')).toBe('NA');
    expect(first('Faraday')).toBe('F');
    expect(first('Rydberg')).toBe('RH');
    expect(ids('copper')).toEqual(expect.arrayContaining(['m-Cu']));
    expect(ids('Cu')).toEqual(expect.arrayContaining(['m-Cu', 'e-Cu2p_Cu']));
    expect(ids('zinc')).toContain('m-Zn');
    expect(ids('log 2')).toContain('x-log2');
    expect(ids('0.0591')).toContain('n-nernst');
    expect(ids('calorie')).toContain('v-cal');
    expect(ids('micro')).toContain('p-micro');
    expect(ids('sulfur')).toContain('m-S');
    expect(ids('tan')).toContain('t-45');
  });

  it('shows everything for an empty query, and nothing for nonsense', () => {
    expect(ids('').length).toBe(DATA_TABLES.reduce((n, t) => n + t.rows.length, 0));
    expect(ids('qwxz')).toEqual([]);
  });

  it('folds symbols to plain words', () => {
    expect(fold('ε₀')).toBe('epsilon0');
    expect(fold('mₑ')).toBe('me');
    expect(fold('k_B')).toBe('kb');
    expect(fold('Å')).toBe('a');
  });

  it("puts the rows in Find's index", () => {
    const docs = DATA_TABLES.flatMap((t) => t.rows.map((r) => dataSearchDoc(r, t)));
    const index = buildIndex(docs);
    const top = (q: string) => runSearch(index, q, {}, 5).hits.map((h) => h.id);
    expect(top('Planck constant')[0]).toBe(`${DATA_PREFIX}h`);
    expect(top('Avogadro')[0]).toBe(`${DATA_PREFIX}NA`);
    expect(top('copper')).toContain(`${DATA_PREFIX}m-Cu`);
    expect(top('permittivity')[0]).toBe(`${DATA_PREFIX}eps0`);
    expect(runSearch(index, 'Avogadro', { subject: 'chemistry' }, 5).hits[0]?.id).toBe(`${DATA_PREFIX}NA`);
  });
});
