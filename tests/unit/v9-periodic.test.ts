// The periodic table's data: complete for all 118 elements, configurations that add up, values that
// match the sources, the anomalies the app explains actually present in the data, and quiz answers
// that agree with it.
import { describe, expect, it } from 'vitest';
import {
  findElements,
  ANOMALIES,
  aufbauConfig,
  BY_SYMBOL,
  boxes,
  compareSentence,
  membersOf,
  configText,
  electronCount,
  ELEMENTS,
  exceptionReason,
  fullConfig,
  isAufbauException,
  latexMentions,
  legendRanges,
  parseConfig,
  PROPS,
  QUIZ,
  scaleEdges,
  stepOf,
  unpaired,
  type PropKey,
} from '../../src/tools/periodic/data';

const el = (s: string) => BY_SYMBOL.get(s.toLowerCase())!;

describe('the elements', () => {
  it('are all 118, in order, each in its own cell', () => {
    expect(ELEMENTS).toHaveLength(118);
    ELEMENTS.forEach((e, i) => expect(e.z).toBe(i + 1));
    const cells = new Set(ELEMENTS.map((e) => `${e.row}:${e.col}`));
    expect(cells.size).toBe(118);
  });

  it('have every field that must never be blank', () => {
    for (const e of ELEMENTS) {
      expect(e.symbol).toMatch(/^[A-Z][a-z]?$/);
      expect(e.name.length).toBeGreaterThan(2);
      expect(e.mass).toMatch(/^(\d+\.\d+|\[\d+\])$/);
      expect(e.period).toBeGreaterThanOrEqual(1);
      expect(e.period).toBeLessThanOrEqual(7);
      expect(e.group).toBeGreaterThanOrEqual(1);
      expect(e.group).toBeLessThanOrEqual(18);
      expect(['s', 'p', 'd', 'f']).toContain(e.block);
      expect(['metal', 'metalloid', 'non-metal']).toContain(e.character);
      expect(e.state.length).toBeGreaterThan(2);
      expect(e.config).toMatch(/^\d[spdf]\d+( \d[spdf]\d+)*$/);
    }
  });

  it('have configurations whose electrons add up to the atomic number', () => {
    for (const e of ELEMENTS) expect(electronCount(fullConfig(e)), e.symbol).toBe(e.z);
  });

  it('never put more electrons in a subshell than it holds', () => {
    const cap = { s: 2, p: 6, d: 10, f: 14 };
    for (const e of ELEMENTS) for (const s of fullConfig(e)) expect(s.e, `${e.symbol} ${s.n}${s.l}`).toBeLessThanOrEqual(cap[s.l]);
  });

  it('sit in the block their differentiating electron is in, by the Aufbau order', () => {
    // La and Ac are drawn in group 3 and Ce–Lu, Th–Lr as the f-block, as the ISC and NCERT tables draw
    // them, though Aufbau alone would put La's and Ac's electron in 4f and 5f, and Lu's and Lr's in 5d and 6d.
    for (const e of ELEMENTS) {
      if (['La', 'Ac', 'Lu', 'Lr'].includes(e.symbol)) continue;
      const last = aufbauConfig(e.z).reduce((a, b) => (b.n + 'spdf'.indexOf(b.l) > a.n + 'spdf'.indexOf(a.l) || (b.n + 'spdf'.indexOf(b.l) === a.n + 'spdf'.indexOf(a.l) && b.n > a.n) ? b : a));
      expect(last.l, e.symbol).toBe(e.block);
    }
  });

  it('have masses from the CIAAW table, or a mass number when there is no standard atomic weight', () => {
    expect(el('Fe').mass).toBe('55.845');
    expect(el('Cl').mass).toBe('35.45');
    expect(el('Li').mass).toBe('6.94');
    expect(el('Cu').mass).toBe('63.546');
    expect(el('U').mass).toBe('238.03');
    expect(el('Tc').mass).toBe('[97]');
    expect(el('Pm').mass).toBe('[145]');
  });
});

describe('twenty spot checks against the sources', () => {
  // NIST first ionisation energies in kJ/mol, Pauling electronegativities, measured ΔegH, and Pyykkö's radii.
  const CHECKS: [string, PropKey, number][] = [
    ['H', 'ie', 1312],
    ['He', 'ie', 2372],
    ['Li', 'ie', 520],
    ['N', 'ie', 1402],
    ['O', 'ie', 1314],
    ['F', 'ie', 1681],
    ['Ne', 'ie', 2081],
    ['Na', 'ie', 496],
    ['Ar', 'ie', 1521],
    ['Cs', 'ie', 376],
    ['F', 'en', 3.98],
    ['O', 'en', 3.44],
    ['Cl', 'en', 3.16],
    ['Cs', 'en', 0.79],
    ['Cl', 'egh', -349],
    ['F', 'egh', -328],
    ['O', 'egh', -141],
    ['C', 'radius', 75],
    ['Cl', 'radius', 99],
    ['Na', 'radius', 155],
  ];
  for (const [s, k, v] of CHECKS) it(`${s} ${k} = ${v}`, () => expect(PROPS[k].value(el(s))).toBe(v));

  it('leaves blank what has no reliable value, and fills nothing in', () => {
    for (const s of ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'Be', 'N', 'Mg']) expect(el(s).egh, s).toBeNull();
    for (const s of ['He', 'Ne', 'Ar']) expect(el(s).en, s).toBeNull();
  });
});

describe('configurations', () => {
  it('are written as textbooks write them', () => {
    expect(configText(fullConfig(el('Fe')))).toBe('1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁶ 4s²');
    expect(configText(fullConfig(el('Fe')), true, el('Fe'))).toBe('[Ar] 3d⁶ 4s²');
    expect(configText(fullConfig(el('Cr')), true, el('Cr'))).toBe('[Ar] 3d⁵ 4s¹');
    expect(configText(fullConfig(el('Cu')), true, el('Cu'))).toBe('[Ar] 3d¹⁰ 4s¹');
    expect(configText(fullConfig(el('O')))).toBe('1s² 2s² 2p⁴');
  });

  it('find Cr and Cu as exceptions to the Aufbau order, with their reasons, and not Fe or Zn', () => {
    expect(isAufbauException(el('Cr'))).toBe(true);
    expect(isAufbauException(el('Cu'))).toBe(true);
    expect(exceptionReason(el('Cr'))).toMatch(/half-filled/);
    expect(exceptionReason(el('Cu'))).toMatch(/completely filled/);
    expect(exceptionReason(el('Cr'))).toContain('[Ar] 3d⁴ 4s²');
    for (const s of ['H', 'O', 'Fe', 'Mn', 'Zn', 'Ga', 'Br']) expect(isAufbauException(el(s)), s).toBe(false);
  });

  it('fill orbital boxes by Hund’s rule', () => {
    expect(boxes({ n: 3, l: 'd', e: 6 })).toEqual(['pair', 'up', 'up', 'up', 'up']);
    expect(boxes({ n: 2, l: 'p', e: 3 })).toEqual(['up', 'up', 'up']);
    expect(boxes({ n: 2, l: 'p', e: 4 })).toEqual(['pair', 'up', 'up']);
    expect(unpaired(parseConfig(el('Cr').config))).toBe(6);
    expect(unpaired(parseConfig(el('Fe').config))).toBe(4);
    expect(unpaired(parseConfig(el('N').config))).toBe(3);
  });
});

describe('trends and anomalies', () => {
  it('every anomaly the app explains is present in the data', () => {
    for (const a of ANOMALIES) expect(a.holds(), a.id).toBe(true);
  });

  it('the scale steps rise with the value and cover every element that has one', () => {
    for (const k of ['radius', 'ie', 'en', 'egh'] as PropKey[]) {
      const edges = scaleEdges(k);
      for (let i = 1; i < edges.length; i++) expect(edges[i]).toBeGreaterThan(edges[i - 1]);
      for (const e of ELEMENTS) {
        const step = stepOf(k, e, edges);
        if (PROPS[k].value(e) === null) expect(step).toBeNull();
        else expect(step).toBeGreaterThanOrEqual(1);
      }
      expect(legendRanges(k, edges)).toHaveLength(edges.length + 1);
      expect(stepOf(k, el(k === 'radius' ? 'Cs' : 'F'), edges)).toBe(edges.length + 1);
    }
  });

  it('the graph along a period or group takes the right elements', () => {
    expect(membersOf({ kind: 'period', n: 2 }).map((e) => e.symbol)).toEqual(['Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne']);
    expect(membersOf({ kind: 'group', n: 17 }).map((e) => e.symbol)).toEqual(['F', 'Cl', 'Br', 'I', 'At', 'Ts']);
  });

  it('compares in the right order, and names the trend', () => {
    expect(compareSentence('ie', [el('Na'), el('Mg'), el('Al')])).toContain('Mg > Al > Na');
    expect(compareSentence('radius', [el('Li'), el('Na'), el('K')])).toMatch(/K > Na > Li.*down a group/);
  });
});

describe('the quiz', () => {
  it('has questions on every property, and every answer agrees with the data', () => {
    for (const k of ['radius', 'ie', 'en', 'egh']) expect(QUIZ.filter((q) => q.prop === k).length, k).toBeGreaterThan(10);
    for (const q of QUIZ) {
      const va = PROPS[q.prop].scaleValue(q.a)!;
      const vb = PROPS[q.prop].scaleValue(q.b)!;
      expect(q.answer.z).toBe(va > vb ? q.a.z : q.b.z);
    }
  });

  it('asks the anomalies, with the anomaly as the reason', () => {
    const no = QUIZ.find((q) => q.prop === 'ie' && q.a.symbol === 'N' && q.b.symbol === 'O')!;
    expect(no.answer.symbol).toBe('N');
    expect(no.why).toMatch(/half-filled/);
    const be = QUIZ.find((q) => q.prop === 'ie' && q.a.symbol === 'Be' && q.b.symbol === 'B')!;
    expect(be.answer.symbol).toBe('Be');
    const f = QUIZ.find((q) => q.prop === 'egh' && q.a.symbol === 'F' && q.b.symbol === 'Cl')!;
    expect(f.answer.symbol).toBe('Cl');
  });

  it('gives a trend as the reason only when the pair follows it', () => {
    for (const q of QUIZ) {
      if (!/^(Across|Down)/.test(q.why)) continue;
      const later = q.b;
      const trendSaysB = q.relation === 'period' ? q.prop !== 'radius' : q.prop === 'radius';
      expect(q.answer.z === later.z, q.id).toBe(trendSaysB);
    }
  });
});

describe('formula pages that mention an element', () => {
  it('find the symbol inside a chemical formula, not inside a word', () => {
    expect(latexMentions('2\\text{MnO}_4^{-}+5\\text{H}_2\\text{O}_2', 'Mn')).toBe(true);
    expect(latexMentions('2\\text{MnO}_4^{-}', 'O')).toBe(true);
    expect(latexMentions('\\text{Cl}^{-}', 'C')).toBe(false);
    expect(latexMentions('\\text{In acid}', 'In')).toBe(false);
    expect(latexMentions('\\Delta H = q', 'H')).toBe(false);
  });
});

describe('finding an element', () => {
  it('by symbol, number, the IUPAC name, or the name the papers use', () => {
    expect(findElements('fe')[0].name).toBe('Iron');
    expect(findElements('26')[0].symbol).toBe('Fe');
    expect(findElements('sulphur')[0].symbol).toBe('S');
    expect(findElements('aluminium')[0].symbol).toBe('Al');
    expect(findElements('caesium')[0].symbol).toBe('Cs');
  });
});
