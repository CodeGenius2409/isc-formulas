// The titration simulator: balanced equations, the papers' own numbers worked through, the
// concordant-reading rule, reading checks, the answer checks and their diagnoses, and the marks.
import { describe, expect, it } from 'vitest';
import {
  answerOk,
  averageOf,
  concordant,
  diagnose,
  differenceOk,
  fadeRate,
  flaskColour,
  GOOD_PREP,
  judgeEndpoint,
  makeExperiment,
  mark,
  parseAnswer,
  partsFor,
  prepEffects,
  readingOk,
  scenarioById,
  SCENARIOS,
  trialEndpoint,
  working,
  type Experiment,
  type Row,
} from '../../src/tools/titration/model';

// Counts atoms and charge on one side of an equation written in the model's LaTeX.
function side(tex: string): { atoms: Map<string, number>; charge: number } {
  const atoms = new Map<string, number>();
  let charge = 0;
  for (const term of tex.split(/\s\+\s/)) {
    const m = /^(\d*)(.*)$/.exec(term.trim())!;
    const coef = m[1] ? Number(m[1]) : 1;
    let body = m[2].replace(/\{\\cdot\}/g, '.');
    const ch = /\^\{(\d*)([+-])\}$/.exec(body);
    if (ch) {
      charge += coef * (ch[2] === '+' ? 1 : -1) * (ch[1] ? Number(ch[1]) : 1);
      body = body.slice(0, ch.index);
    }
    body = body.replace(/_\{?(\d+)\}?/g, '$1');
    for (const part of body.split('.')) {
      const pm = /^(\d*)(.*)$/.exec(part)!;
      const k = coef * (pm[1] ? Number(pm[1]) : 1);
      count(pm[2], k, atoms);
    }
  }
  return { atoms, charge };
}

function count(f: string, k: number, into: Map<string, number>) {
  const re = /\(([^()]*)\)(\d*)|([A-Z][a-z]?)(\d*)/g;
  for (const m of f.matchAll(re)) {
    if (m[1] !== undefined) count(m[1], k * (m[2] ? Number(m[2]) : 1), into);
    else into.set(m[3], (into.get(m[3]) ?? 0) + k * (m[4] ? Number(m[4]) : 1));
  }
}

function balanced(eq: string) {
  const [l, r] = eq.split('\\rightarrow');
  const a = side(l);
  const b = side(r);
  expect([...a.atoms.entries()].sort()).toEqual([...b.atoms.entries()].sort());
  expect(a.charge).toBe(b.charge);
}

describe('the equations', () => {
  for (const sc of SCENARIOS) {
    it(`${sc.id} balances`, () => {
      if (sc.trueX === undefined) balanced(sc.equation);
      else balanced(sc.equation.replace(/xH_2O/g, `${sc.trueX}H_2O`).replace(/10xH_2O|10\d+H_2O/g, `${10 * sc.trueX}H_2O`));
      if (sc.ionic) balanced(sc.ionic);
    });
  }

  it('use the mole ratio of the balanced equation', () => {
    expect([scenarioById('kmno4-fas')!.a, scenarioById('kmno4-fas')!.b]).toEqual([1, 5]);
    expect([scenarioById('kmno4-oxalic')!.a, scenarioById('kmno4-oxalic')!.b]).toEqual([2, 5]);
    expect([scenarioById('hcl-na2co3')!.a, scenarioById('hcl-na2co3')!.b]).toEqual([2, 1]);
    expect([scenarioById('h2so4-koh')!.a, scenarioById('h2so4-koh')!.b]).toEqual([1, 2]);
  });
});

const paper = (id: string, burettePerL: number, flaskPerL: number, pipette: 20 | 25 = 20): Experiment => ({ scenario: scenarioById(id)!, pipette, burettePerL, flaskPerL, trueFlaskM: 0, trueTitre: 0 });

describe('the papers’ numbers, worked through', () => {
  it('2019: 2.80 g of KMnO₄ and 6.25 g of impure oxalic acid per litre', () => {
    const p = partsFor(paper('kmno4-oxalic', 2.8, 6.25), 20);
    expect(p[0].value).toBe(0.0177);
    expect(p[1].value).toBe(0.0443); // 5 × 0.0177 × 20 / (2 × 20) = 0.04425
    expect(p[2].value).toBeCloseTo(0.0443 * 126, 4);
    expect(p[3].value).toBeCloseTo(((0.0443 * 126) / 6.25) * 100, 1);
  });

  it('2018: 1.95 g of KMnO₄ and 23.2 g of Mohr’s salt per litre give x close to 6', () => {
    // With x = 6, M = 23.2 / 392 and the titre is 5 M V / (5 × …) ≈ 19.2 ml for a 20 ml pipette.
    const exp = paper('kmno4-fas', 1.95, 23.2);
    const titre = ((23.2 / 392) * 20) / (5 * (1.95 / 158));
    expect(titre).toBeCloseTo(19.18, 2);
    const p = partsFor(exp, 19.2);
    expect(p[0].value).toBe(0.0123);
    expect(p.find((x) => x.kind === 'x')!.exact).toBeCloseTo(6, 0);
    expect(Math.round(p.find((x) => x.kind === 'x')!.value)).toBe(6);
  });

  it('2020: 1.15 g of KMnO₄ and 17.1 g of Mohr’s salt per litre', () => {
    const titre = Math.round((((17.1 / 392) * 20) / (5 * (1.15 / 158))) * 10) / 10;
    expect(titre).toBe(24);
    const p = partsFor(paper('kmno4-fas', 1.15, 17.1), titre);
    expect(p[0].value).toBe(0.0073);
    expect(Math.round(p.find((x) => x.kind === 'x')!.exact)).toBe(6);
  });

  it('the working is ISC-style: formula, substitution, result with a unit', () => {
    const w = working(paper('kmno4-oxalic', 2.8, 6.25), 20);
    expect(w).toHaveLength(4);
    expect(w[1].steps.map((s) => s.tex ?? '').join(' ')).toContain('\\dfrac{M_1V_1}{2} = \\dfrac{M_2V_2}{5}');
    expect(w[1].steps.at(-1)!.tex).toContain('0.0443');
    expect(w[3].steps.at(-1)!.tex).toContain('\\%');
  });
});

describe('every experiment', () => {
  it('gives a titre a burette can hold, for both pipettes and many seeds', () => {
    for (const sc of SCENARIOS)
      for (const pipette of [20, 25] as const)
        for (let seed = 1; seed < 60; seed++) {
          const e = makeExperiment(sc, seed, pipette);
          expect(e.trueTitre).toBeGreaterThanOrEqual(14.5);
          expect(e.trueTitre).toBeLessThanOrEqual(24.5);
          // Worked back from the true titre, the calculation finds the hidden truth.
          const parts = partsFor(e, e.trueTitre);
          const mf = parts.find((p) => p.kind === 'm-flask')!.exact;
          expect(mf).toBeCloseTo(e.trueFlaskM, 8);
          if (sc.trueX) expect(parts.find((p) => p.kind === 'x')!.exact).toBeCloseTo(sc.trueX, 6);
          if (e.truePurity) expect(parts.find((p) => p.kind === 'purity')!.exact).toBeCloseTo(e.truePurity, 6);
        }
  });

  it('is the same for the same seed, so a link reproduces it', () => {
    const sc = SCENARIOS[0];
    expect(makeExperiment(sc, 42, 20)).toEqual(makeExperiment(sc, 42, 20));
    expect(trialEndpoint(makeExperiment(sc, 42, 20), 1, 42)).toBe(trialEndpoint(makeExperiment(sc, 42, 20), 1, 42));
  });

  it('varies each run’s end point by at most a drop', () => {
    const e = makeExperiment(SCENARIOS[1], 7, 20);
    for (let t = 0; t < 20; t++) expect(Math.abs(trialEndpoint(e, t, 7) - e.trueTitre)).toBeLessThanOrEqual(0.05 + 1e-9);
  });
});

describe('the bench', () => {
  const sc = scenarioById('kmno4-oxalic')!;
  it('judges the end point: early, right, or past it', () => {
    expect(judgeEndpoint(19.9, 20)).toBe('early');
    expect(judgeEndpoint(20, 20)).toBe('good');
    expect(judgeEndpoint(20.05, 20)).toBe('good');
    expect(judgeEndpoint(20.2, 20)).toBe('over');
  });

  it('shows a permanent pale pink at the end point and a deep one past it', () => {
    expect(flaskColour(sc, GOOD_PREP(sc), 0.01, 0).words).toMatch(/pale pink/);
    expect(flaskColour(sc, GOOD_PREP(sc), 0.6, 0).words).toMatch(/past the end point/);
    expect(flaskColour(sc, GOOD_PREP(sc), -2, 0).words).toBe('colourless');
    const mo = scenarioById('hcl-na2co3')!;
    expect(flaskColour(mo, GOOD_PREP(mo), -2, 0).words).toBe('yellow');
    expect(flaskColour(mo, GOOD_PREP(mo), 0.02, 0).words).toMatch(/orange-red/);
  });

  it('lets a temporary colour linger near the end point, and much longer in cold oxalic acid', () => {
    const warm = GOOD_PREP(sc);
    expect(fadeRate(sc, warm, 0.1, true)).toBeLessThan(fadeRate(sc, warm, 5, true));
    expect(fadeRate(sc, { ...warm, warmed: false }, 5, true)).toBeLessThan(fadeRate(sc, warm, 5, true) / 10);
  });

  it('explains what each set-up mistake does to the titre', () => {
    expect(prepEffects(sc, GOOD_PREP(sc))).toEqual({ factor: 1, notes: [] });
    expect(prepEffects(sc, { ...GOOD_PREP(sc), buretteRinse: 'water' }).factor).toBeGreaterThan(1);
    expect(prepEffects(sc, { ...GOOD_PREP(sc), pipetteRinse: 'water' }).factor).toBeLessThan(1);
    expect(prepEffects(sc, { ...GOOD_PREP(sc), flaskRinse: 'solution' }).factor).toBeGreaterThan(1);
    const carb = scenarioById('hcl-na2co3')!;
    expect(prepEffects(carb, { ...GOOD_PREP(carb), indicator: 'phenolphthalein' }).factor).toBe(0.5);
  });
});

describe('the observation table', () => {
  it('checks readings to 0.05 ml and the difference exactly', () => {
    expect(readingOk('0.4', 0.35)).toBe(true);
    expect(readingOk('0.35', 0.35)).toBe(true);
    expect(readingOk('0.2', 0.35)).toBe(false);
    expect(readingOk('abc', 0.35)).toBe(false);
    expect(differenceOk({ a: '0.4', b: '20.6', d: '20.2' })).toBe(true);
    expect(differenceOk({ a: '0.4', b: '20.6', d: '20.1' })).toBe(false);
  });

  it('takes two consecutive identical titres as concordant, and never an average', () => {
    expect(concordant([{ d: '20.5' }, { d: '20.2' }, { d: '20.2' }])).toEqual({ value: 20.2, rows: [1, 2] });
    expect(concordant([{ d: '20.2' }, { d: '20.3' }, { d: '20.2' }])).toBeNull();
    expect(averageOf([{ d: '20.2' }, { d: '20.3' }])).toBeCloseTo(20.25, 6);
  });
});

describe('answers', () => {
  const exp = paper('kmno4-oxalic', 2.8, 6.25);
  const parts = partsFor(exp, 20);
  it('reads numbers as students write them', () => {
    expect(parseAnswer('0.0177')).toBe(0.0177);
    expect(parseAnswer('6.02 × 10^22')).toBeCloseTo(6.02e22, -18);
    expect(parseAnswer('6.02x10^22')).toBeCloseTo(6.02e22, -18);
    expect(parseAnswer('6.02e22')).toBeCloseTo(6.02e22, -18);
    expect(parseAnswer('6.02 × 10²²')).toBeCloseTo(6.02e22, -18);
    expect(parseAnswer('two')).toBeNull();
  });

  it('accepts a molarity to four places, worked either way', () => {
    expect(answerOk(parts[0], '0.0177')).toBe(true);
    expect(answerOk(parts[0], '0.01772')).toBe(true);
    expect(answerOk(parts[0], '0.0190')).toBe(false);
    expect(answerOk(parts[3], String(parts[3].value + 0.6))).toBe(true);
    expect(answerOk(parts[3], String(parts[3].value + 3))).toBe(false);
  });

  it('names the common slips', () => {
    expect(diagnose(exp, 20, parts[0], String(2.8 * 158))).toMatch(/multiplied by the molar mass/);
    expect(diagnose(exp, 20, parts[1], String((2 * 0.0177 * 20) / (5 * 20)))).toMatch(/upside down/);
    expect(diagnose(exp, 20, parts[1], String((0.0177 * 20) / 20))).toMatch(/mole ratio is missing/);
    expect(diagnose(exp, 20, parts[3], String((6.25 / parts[2].value) * 100))).toMatch(/Upside down/);
    const fas = paper('kmno4-fas', 1.95, 23.2);
    const fp = partsFor(fas, 19.2);
    expect(diagnose(fas, 19.2, fp[3], String(fp[2].value / 18))).toMatch(/Subtract the anhydrous part/);
  });
});

describe('marks, out of 7', () => {
  const exp: Experiment = { ...makeExperiment(scenarioById('kmno4-oxalic')!, 11, 20) };
  const t = Math.round(exp.trueTitre * 10) / 10;
  const row = (a: number): Row => ({ a: a.toFixed(1), b: (a + t).toFixed(1), d: t.toFixed(1), trueA: a, trueB: a + t, end: 'good' });

  it('gives full marks for a right table, the concordant titre and right answers', () => {
    const rows = [row(0.5), row(1), row(0.2)];
    const answers = partsFor(exp, t).map((p) => String(p.value));
    const m = mark(exp, rows, t.toFixed(1), answers);
    expect(m.total).toBe(7);
  });

  it('takes the concordance mark away for an average', () => {
    const rows = [row(0.5), { ...row(1), b: (1 + t + 0.1).toFixed(1), d: (t + 0.1).toFixed(1), trueB: 1 + t + 0.1 }];
    const avg = ((t + t + 0.1) / 2).toFixed(2);
    const m = mark(exp, rows, avg, []);
    expect(m.concordance).toBe(0);
    expect(m.notes.join(' ')).toMatch(/no two consecutive|isn’t the concordant|an average/i);
  });
});
