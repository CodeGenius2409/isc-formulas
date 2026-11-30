// Salt analysis: only the syllabus's ions, every salt identifiable by the formal procedure, no two
// salts giving the same observations, balanced equations, the order rules, and the marking.
import { describe, expect, it } from 'vitest';
import { ANIONS, CATIONS, formulaOf, SALTS, saltById, type Anion, type Cation } from '../../src/tools/salt/chemistry';
import { confirmFor, EXPERIMENTS, expById, markAnalysis, NEW_BENCH, suggestNext, type Bench } from '../../src/tools/salt/tests';

const SYLLABUS_ANIONS = ['CO3', 'NO2', 'S', 'SO3', 'SO4', 'NO3', 'CH3COO', 'Cl', 'Br', 'I', 'C2O4', 'PO4'];
const SYLLABUS_CATIONS = ['NH4', 'Pb', 'Cu', 'Al', 'Fe', 'Zn', 'Mn', 'Ni', 'Co', 'Ba', 'Sr', 'Ca', 'Mg'];

/** Follows the formal procedure, writing the right inference each time. */
function walk(saltId: string) {
  const s = saltById(saltId)!;
  let b: Bench = NEW_BENCH;
  const inferences: Record<string, string> = {};
  for (let i = 0; i < 40; i++) {
    const next = suggestNext(s, b);
    if (!next) break;
    const e = expById(next.id)!;
    const r = e.run(s, b);
    expect(r.blocked, `${saltId}: ${next.id} blocked`).toBeUndefined();
    expect(r.warning, `${saltId}: ${next.id} warned`).toBeUndefined();
    b = r.bench;
    inferences[e.id] = e.right(s, b)[0];
  }
  return { s, b, inferences };
}

describe('the ions and salts', () => {
  it('use exactly the syllabus’s ions', () => {
    expect(Object.keys(ANIONS).sort()).toEqual([...SYLLABUS_ANIONS].sort());
    expect(Object.keys(CATIONS).sort()).toEqual([...SYLLABUS_CATIONS].sort());
  });

  it('give every ion at least one salt, so each can be practised', () => {
    for (const a of SYLLABUS_ANIONS)
      expect(
        SALTS.some((s) => s.anion === a),
        a,
      ).toBe(true);
    for (const c of SYLLABUS_CATIONS)
      expect(
        SALTS.some((s) => s.cation === c),
        c,
      ).toBe(true);
  });

  it('never give the insoluble sulphates the syllabus excludes', () => {
    for (const c of ['Pb', 'Ba', 'Ca', 'Sr']) expect(SALTS.some((s) => s.cation === c && s.anion === 'SO4')).toBe(false);
  });

  it('are each one anion and one cation, with no repeats', () => {
    expect(new Set(SALTS.map((s) => s.id)).size).toBe(SALTS.length);
  });

  it('build formulas from the charges', () => {
    expect(formulaOf('Al', 'SO4')).toBe('Al₂(SO₄)₃');
    expect(formulaOf('NH4', 'PO4')).toBe('(NH₄)₃PO₄');
    expect(formulaOf('Pb', 'NO3')).toBe('Pb(NO₃)₂');
    expect(formulaOf('Cu', 'SO4')).toBe('CuSO₄');
    expect(formulaOf('Fe', 'Cl')).toBe('FeCl₃');
    expect(formulaOf('Ca', 'CH3COO')).toBe('Ca(CH₃COO)₂');
    expect(formulaOf('NH4', 'C2O4')).toBe('(NH₄)₂C₂O₄');
  });
});

describe('the formal procedure', () => {
  for (const salt of SALTS) {
    it(`identifies ${salt.id}, one path, in order, with no warnings`, () => {
      const { s, b, inferences } = walk(salt.id);
      // The confirmations along the way name exactly this salt's ions.
      const confirmed = Object.entries(inferences)
        .filter(([, v]) => / confirmed$/.test(v))
        .map(([, v]) => v.replace(/ confirmed$/, ''));
      expect(confirmed).toContain(ANIONS[s.anion].label);
      expect(confirmed).toContain(CATIONS[s.cation].label);
      for (const c of confirmed) expect([ANIONS[s.anion].label, CATIONS[s.cation].label]).toContain(c);
      // A student who wrote all that and named the ions gets full marks.
      const m = markAnalysis(s, b, inferences, { anion: s.anion, cation: s.cation }, []);
      expect(m.total, m.notes.join(' ')).toBe(4);
    });
  }

  it('no two salts give the same observations', () => {
    const seen = new Map<string, string>();
    for (const s of SALTS) {
      let b: Bench = { ...NEW_BENCH, extract: true, os: s.soluble ? 'water' : 'acid', removedH2S: true };
      const obs: string[] = [];
      for (const e of EXPERIMENTS) {
        const r = e.run(s, { ...b, group: 6, pptGroup: null });
        obs.push(r.observation);
      }
      // The group tests in order as well.
      for (const id of ['g1', 'g2', 'g2-boil', 'g3', 'g4', 'g5', 'g6']) {
        const r = expById(id)!.run(s, b);
        b = r.bench;
        obs.push(r.observation);
      }
      const key = obs.join('|');
      expect(seen.get(key), `${s.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, s.id);
    }
  });

  it('blocks a group tested out of order, and wet anion tests without the extract', () => {
    const s = saltById('Cu-SO4')!;
    const os = expById('os-water')!.run(s, NEW_BENCH).bench;
    expect(expById('g3')!.run(s, os).blocked).toMatch(/in order/);
    expect(expById('c-SO4')!.run(s, NEW_BENCH).blocked).toMatch(/sodium carbonate extract/);
  });

  it('shows a Group IV sulphide in Group III when H₂S was not removed, and warns', () => {
    const s = saltById('Zn-SO4')!;
    let b = expById('os-water')!.run(s, NEW_BENCH).bench;
    b = expById('g1')!.run(s, b).bench;
    b = expById('g2')!.run(s, b).bench;
    const r = expById('g3')!.run(s, b);
    expect(r.observation).toMatch(/dirty white/);
    expect(r.warning).toMatch(/not boiled off/);
  });

  it('brings Mg(OH)₂ down in Group III when NH₄Cl is left out', () => {
    const s = saltById('Mg-SO4')!;
    let b = expById('os-water')!.run(s, NEW_BENCH).bench;
    for (const id of ['g1', 'g2', 'g2-boil']) b = expById(id)!.run(s, b).bench;
    const r = expById('g3-wrong')!.run(s, b);
    expect(r.observation).toMatch(/white precipitate/);
    expect(r.warning).toMatch(/NH₄Cl must be added first/);
  });

  it('shows the milky sulphur of Fe³⁺ in Group II', () => {
    const s = saltById('Fe-Cl')!;
    let b = expById('os-water')!.run(s, NEW_BENCH).bench;
    b = expById('g1')!.run(s, b).bench;
    expect(expById('g2')!.run(s, b).observation).toMatch(/milky/);
  });

  it('warns about the wrong solvent for a lead salt', () => {
    expect(expById('os-acid')!.run(saltById('Pb-NO3')!, NEW_BENCH).warning).toMatch(/PbCl₂/);
  });

  it('every ion has a confirmatory experiment that exists', () => {
    for (const ion of [...SYLLABUS_ANIONS, ...SYLLABUS_CATIONS]) expect(expById(confirmFor(ion as Anion | Cation)), ion).toBeDefined();
  });
});

describe('marking', () => {
  it('takes marks away for a wrong ion and a skipped confirmation', () => {
    const { s, b, inferences } = walk('Ba-Cl');
    const wrong = markAnalysis(s, b, inferences, { anion: 'Br', cation: 'Ba' }, []);
    expect(wrong.anion).toBe(1);
    const noConfirm = { ...inferences };
    delete noConfirm['c-Ba'];
    const m = markAnalysis(s, { ...b, done: b.done.filter((d) => d !== 'c-Ba') }, noConfirm, { anion: 'Cl', cation: 'Ba' }, []);
    expect(m.cation).toBe(1.5);
  });
});

// Equations balance: atoms and charge on both sides.
function count(f: string, k: number, into: Map<string, number>) {
  for (const m of f.matchAll(/\(([^()]*)\)(\d*)|\[([^[\]]*)\](\d*)|([A-Z][a-z]?)(\d*)/g)) {
    if (m[1] !== undefined) count(m[1], k * (m[2] ? Number(m[2]) : 1), into);
    else if (m[3] !== undefined) count(m[3], k * (m[4] ? Number(m[4]) : 1), into);
    else into.set(m[5], (into.get(m[5]) ?? 0) + k * (m[6] ? Number(m[6]) : 1));
  }
}

function side(tex: string) {
  const atoms = new Map<string, number>();
  let charge = 0;
  for (const raw of tex.split(/\s\+\s/)) {
    let t = raw.trim().replace(/\\(uparrow|downarrow)/g, '');
    const m = /^(\d*)(.*)$/.exec(t)!;
    const coef = m[1] ? Number(m[1]) : 1;
    t = m[2];
    const ch = /\^\{?(\d*)([+-])\}?$/.exec(t);
    if (ch) {
      charge += coef * (ch[2] === '+' ? 1 : -1) * (ch[1] ? Number(ch[1]) : 1);
      t = t.slice(0, ch.index);
    }
    t = t.replace(/_\{?(\d+)\}?/g, '$1');
    for (const part of t.split('{\\cdot}')) {
      const pm = /^(\d*)(.*)$/.exec(part)!;
      count(pm[2], coef * (pm[1] ? Number(pm[1]) : 1), atoms);
    }
  }
  return { atoms, charge };
}

describe('the equations in “Show chemistry”', () => {
  it('balance, in atoms and in charge', () => {
    let checked = 0;
    for (const s of SALTS) {
      let b: Bench = { ...NEW_BENCH, extract: true, os: 'water', group: 6, removedH2S: true };
      for (const e of EXPERIMENTS) {
        b = { ...b, pptGroup: CATIONS[s.cation].group };
        for (const eq of e.chemistry?.(s, b) ?? []) {
          const body = eq.replace(/^\\mathrm\{/, '').replace(/\}$/, '');
          if (!/\\rightarrow /.test(body) || /\\text|xrightarrow|M\^\{n\+\}|starch/.test(body)) continue;
          const [l, r] = body.split('\\rightarrow');
          const a = side(l);
          const c = side(r);
          expect([...a.atoms.entries()].sort(), `${s.id} ${e.id}: ${eq}`).toEqual([...c.atoms.entries()].sort());
          expect(a.charge, `${s.id} ${e.id}: ${eq}`).toBe(c.charge);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});
