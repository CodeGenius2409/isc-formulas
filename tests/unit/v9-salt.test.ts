// Salt analysis to the student's laboratory notes: only the notes' ions; every salt has a result for every
// test the notes include; every salt is identified by the notes' procedure, and no two salts look the
// same; the notes' headings and columns; no dry heating test (the notes have none); the order rules;
// the marking; and balanced equations.
import { describe, expect, it } from 'vitest';
import { ANIONS, CATIONS, formulaOf, SALTS, saltById, type Anion, type Cation, type Salt } from '../../src/tools/salt/chemistry';
import { COLUMNS, confirmsFor, confirmTitle, EXPERIMENTS, expById, HEADINGS, markAnalysis, NEW_BENCH, resultSentence, suggestNext, type Bench } from '../../src/tools/salt/tests';

const NOTES_ANIONS = ['CO3', 'CH3COO', 'Cl', 'NO3', 'SO4'];
const NOTES_CATIONS = ['NH4', 'Pb', 'Al', 'Zn', 'Ba', 'Sr', 'Ca', 'Mg'];

// The notes' headings and columns, word for word (they print them in capitals).
const NOTES_HEADINGS = [
  'I. PRELIMINARY EXAMINATION',
  'SYSTEMATIC ANALYSIS OF ANIONS',
  'CONFIRMATORY TEST FOR ANIONS',
  'ANALYSIS OF ZERO GROUP CATION',
  'PREPARATION OF THE ORIGINAL SOLUTION',
  'GENERAL GROUP ANALYSIS OF CATIONS',
  'ANALYSIS OF GROUP I CATIONS',
  'ANALYSIS OF GROUP III CATIONS',
  'ANALYSIS OF GROUP IV CATIONS',
  'ANALYSIS OF GROUP V CATIONS',
  'ANALYSIS OF GROUP VI CATIONS',
];

/** Follows the notes' procedure, writing the right inference each time. */
function walk(saltId: string) {
  const s = saltById(saltId)!;
  let b: Bench = NEW_BENCH;
  const inferences: Record<string, string> = {};
  for (let i = 0; i < 60; i++) {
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

/** Every experiment run in the notes' order, so each finds what it needs: the observation of each. */
function everything(s: Salt): Map<string, string> {
  let b: Bench = NEW_BENCH;
  const seen = new Map<string, string>();
  const order = ['look', 'odour-acid', 'odour-naoh', 'sol-water', 'sol-hcl', 'flame', 'dil', 'conc', 'bacl2', 'c-CO3', 'c-CH3COO', 'c-CH3COO-ester', 'c-Cl', 'c-Cl-ag', 'c-NO3', 'c-NO3-cu', 'c-SO4', 'g0', 'c-NH4', 'os', 'g1', 'c-Pb', 'c-Pb-ki', 'g2', 'g3', 'c-Al', 'c-Al-lake', 'g4', 'c-Zn', 'c-Zn-ferro', 'g5', 'c-Ba', 'c-Sr', 'c-Ca', 'g6'];
  expect([...order].sort()).toEqual(EXPERIMENTS.map((e) => e.id).sort());
  for (const id of order) {
    const r = expById(id)!.run(s, b);
    expect(r.blocked, `${s.id} ${id}`).toBeUndefined();
    b = r.bench;
    seen.set(id, r.observation);
  }
  return seen;
}

/** What a student concludes from the notes' tests alone: the positive results and the flame. */
function identify(seen: Map<string, string>): { anion: Anion | null; cation: Cation | null } {
  const pos = (id: string, text: string) => (seen.get(id) ?? '').startsWith(text);
  const anion: Anion | null = pos('c-CO3', 'Brisk effervescence')
    ? 'CO3'
    : pos('c-CH3COO', 'Deep red') && pos('c-CH3COO-ester', 'Pleasant fruity')
      ? 'CH3COO'
      : pos('c-Cl', 'Greenish yellow') && pos('c-Cl-ag', 'White curdy')
        ? 'Cl'
        : pos('c-NO3', 'Brown ring') && pos('c-NO3-cu', 'Reddish brown irritating')
          ? 'NO3'
          : pos('c-SO4', 'White precipitate, soluble')
            ? 'SO4'
            : null;
  let cation: Cation | null = null;
  if (pos('c-NH4', 'A brown precipitate')) cation = 'NH4';
  else if (pos('c-Pb', 'Yellow') && pos('c-Pb-ki', 'Yellow')) cation = 'Pb';
  else if (pos('c-Al', 'White precipitate') && pos('c-Al-lake', 'Blue lake')) cation = 'Al';
  else if (pos('c-Zn', 'White precipitate') && pos('c-Zn-ferro', 'Bluish white')) cation = 'Zn';
  else if (pos('c-Ba', 'Yellow')) cation = 'Ba';
  else if (pos('c-Sr', 'White')) cation = 'Sr';
  else if (pos('c-Ca', 'White')) cation = 'Ca';
  else if (pos('g6', 'White crystalline')) cation = 'Mg';
  return { anion, cation };
}

describe('the ions and salts', () => {
  it('use exactly the notes’ ions', () => {
    expect(Object.keys(ANIONS).sort()).toEqual([...NOTES_ANIONS].sort());
    expect(Object.keys(CATIONS).sort()).toEqual([...NOTES_CATIONS].sort());
  });

  it('give every ion at least one salt, so each can be practised', () => {
    for (const a of NOTES_ANIONS) expect(SALTS.some((s) => s.anion === a), a).toBe(true);
    for (const c of NOTES_CATIONS) expect(SALTS.some((s) => s.cation === c), c).toBe(true);
  });

  it('keep only salts that dissolve in water, as the notes prepare the original solution', () => {
    for (const c of ['Pb', 'Ba', 'Ca', 'Sr']) expect(SALTS.some((s) => s.cation === c && s.anion === 'SO4')).toBe(false);
    for (const c of ['Pb', 'Zn', 'Ba', 'Sr', 'Ca', 'Mg']) expect(SALTS.some((s) => s.cation === c && s.anion === 'CO3')).toBe(false);
  });

  it('are each one anion and one cation, with no repeats', () => {
    expect(new Set(SALTS.map((s) => s.id)).size).toBe(SALTS.length);
  });

  it('build formulas from the charges', () => {
    expect(formulaOf('Al', 'SO4')).toBe('Al₂(SO₄)₃');
    expect(formulaOf('NH4', 'CO3')).toBe('(NH₄)₂CO₃');
    expect(formulaOf('Pb', 'NO3')).toBe('Pb(NO₃)₂');
    expect(formulaOf('Ca', 'CH3COO')).toBe('Ca(CH₃COO)₂');
  });
});

describe('the notes’ layout', () => {
  it('uses the notes’ headings, in the notes’ order', () => {
    expect(HEADINGS.map((h) => h.title.toUpperCase())).toEqual(NOTES_HEADINGS);
  });

  it('uses the notes’ columns', () => {
    expect(COLUMNS.map((c) => c.toUpperCase())).toEqual(['EXPERIMENT', 'OBSERVATION', 'INFERENCE']);
  });

  it('names each anion’s confirmatory test as the notes do', () => {
    expect(confirmTitle('CO3').toUpperCase()).toBe('CONFIRMATORY TEST FOR CARBONATE (CO₃²⁻)');
    expect(confirmTitle('SO4').toUpperCase()).toBe('CONFIRMATORY TEST FOR SULPHATE (SO₄²⁻)');
  });

  it('ends with the notes’ result', () => {
    expect(resultSentence('Pb²⁺', 'NO₃⁻')).toBe('The given salt contains Pb²⁺ as the cation and NO₃⁻ as the anion.');
  });

  it('has no dry heating test, as the notes have none', () => {
    expect(EXPERIMENTS.some((e) => /dry heat|heated in a dry|dry test tube.*alone/i.test(e.text) || /dry heat/i.test(e.short))).toBe(false);
  });

  it('gives every ion of the notes its confirmatory tests', () => {
    for (const ion of [...NOTES_ANIONS, ...NOTES_CATIONS]) expect(confirmsFor(ion as Anion).length, ion).toBeGreaterThan(0);
    expect(confirmsFor('CH3COO')).toHaveLength(2);
    expect(confirmsFor('Cl')).toHaveLength(2);
    expect(confirmsFor('NO3')).toHaveLength(2);
  });
});

describe('the notes’ procedure', () => {
  for (const salt of SALTS) {
    it(`gives ${salt.id} a result for every test, and identifies it`, () => {
      const seen = everything(salt);
      for (const [id, obs] of seen) expect(obs.trim(), `${salt.id} ${id}`).not.toBe('');
      expect(identify(seen)).toEqual({ anion: salt.anion, cation: salt.cation });
    });

    it(`follows the notes’ order for ${salt.id}, ending at its confirmatory tests, with no warnings`, () => {
      const { b } = walk(salt.id);
      for (const id of [...confirmsFor(salt.anion), ...confirmsFor(salt.cation)]) expect(b.done, id).toContain(id);
    });
  }

  it('no two salts give the same observations', () => {
    const sigs = new Map<string, string>();
    for (const s of SALTS) {
      const sig = [...everything(s).values()].join('|');
      expect(sigs.get(sig), `${s.id} looks like ${sigs.get(sig)}`).toBeUndefined();
      sigs.set(sig, s.id);
    }
  });

  it('blocks a group tested out of order, and group tests before the original solution', () => {
    const s = saltById('Zn-SO4')!;
    expect(expById('g1')!.run(s, NEW_BENCH).blocked).toMatch(/original solution/);
    const os = expById('os')!.run(s, NEW_BENCH).bench;
    expect(expById('g3')!.run(s, os).blocked).toMatch(/in order/);
    expect(expById('c-Zn')!.run(s, os).blocked).toMatch(/Group IV test first/);
  });

  it('warns when conc. H₂SO₄ comes before dil. HCl', () => {
    expect(expById('conc')!.run(saltById('Ba-Cl')!, NEW_BENCH).warning).toMatch(/dil\. HCl first/);
  });

  it('shows barium and strontium in the strontium and calcium tests too, as they really do', () => {
    const ba = everything(saltById('Ba-Cl')!);
    expect(ba.get('c-Sr')).toBe('White precipitate.');
    expect(ba.get('c-Ca')).toBe('White precipitate.');
    expect(expById('c-Ca')!.right(saltById('Ba-Cl')!, NEW_BENCH)[0]).toMatch(/^Not Ca²⁺/);
  });
});

describe('marking', () => {
  it('gives 4 for a full, right analysis, and takes marks for a wrong ion and a skipped confirmation', () => {
    const { s, b, inferences } = walk('Ba-Cl');
    expect(markAnalysis(s, b, inferences, { anion: 'Cl', cation: 'Ba' }, []).total).toBe(4);
    const wrong = markAnalysis(s, b, inferences, { anion: 'NO3', cation: 'Ba' }, []);
    expect(wrong.anion).toBe(1);
    const noConfirm = { ...inferences };
    delete noConfirm['c-Ba'];
    const m = markAnalysis(s, { ...b, done: b.done.filter((d) => d !== 'c-Ba') }, noConfirm, { anion: 'Cl', cation: 'Ba' }, []);
    expect(m.cation).toBe(1.5);
  });

  it('marks an ammonium salt from the zero group alone', () => {
    const { s, b, inferences } = walk('NH4-SO4');
    expect(markAnalysis(s, b, inferences, { anion: 'SO4', cation: 'NH4' }, []).total).toBe(4);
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
      const b: Bench = { ...NEW_BENCH, os: true, group: 6, pptGroup: CATIONS[s.cation].group };
      for (const e of EXPERIMENTS) {
        for (const eq of e.chemistry?.(s, b) ?? []) {
          const body = eq.replace(/^\\mathrm\{/, '').replace(/\}$/, '');
          if (!/\\rightarrow /.test(body) || /\\text|xrightarrow/.test(body)) continue;
          const [l, r] = body.split('\\rightarrow');
          const a = side(l);
          const c = side(r);
          expect([...a.atoms.entries()].sort(), `${s.id} ${e.id}: ${eq}`).toEqual([...c.atoms.entries()].sort());
          expect(a.charge, `${s.id} ${e.id}: ${eq}`).toBe(c.charge);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(60);
  });
});
