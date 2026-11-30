// The elements, typed, and everything worked out from them: full configurations, the Aufbau
// prediction and where the real atom differs from it, the trend scales, the anomalies the syllabus
// names, and the quiz. The numbers themselves come from scripts/build-elements.mjs, one source per
// property (see PROPS), and nothing is filled in where a source is blank.
import raw from './elements.json';

export type Block = 's' | 'p' | 'd' | 'f';
export type Character = 'metal' | 'metalloid' | 'non-metal';

export interface Element {
  z: number;
  symbol: string;
  name: string;
  /** CIAAW's abridged standard atomic weight, as written there, or "[97]": the longest-lived isotope's mass number. */
  mass: string;
  period: number;
  group: number;
  /** Where it sits in the drawn table: rows 1–7, and 9–10 for the f-block rows below. */
  row: number;
  col: number;
  block: Block;
  /** The noble-gas core, as "Ar", or null for H and He. */
  core: string | null;
  /** The electrons outside the core, as the source orders them: "4s2 3d6". */
  config: string;
  /** Superheavy elements whose configuration is a prediction. */
  predicted?: boolean;
  radius: number | null;
  ie: number | null;
  en: number | null;
  egh: number | null;
  character: Character;
  category: string;
  oxidation: string;
  state: string;
}

export const ELEMENTS: Element[] = raw as Element[];
export const BY_Z = new Map(ELEMENTS.map((e) => [e.z, e]));
export const BY_SYMBOL = new Map(ELEMENTS.map((e) => [e.symbol.toLowerCase(), e]));

export const CORE_Z: Record<string, number> = {
  He: 2,
  Ne: 10,
  Ar: 18,
  Kr: 36,
  Xe: 54,
  Rn: 86,
};

/** Elements with no stable isotopes have no standard atomic weight: their mass is "[97]", a mass number. */
export function hasStandardWeight(e: Element): boolean {
  return !e.mass.startsWith('[');
}

// Configurations ---------------------------------------------------------------------------

export interface Subshell {
  n: number;
  l: Block;
  e: number;
}

const L_ORDER: Record<Block, number> = { s: 0, p: 1, d: 2, f: 3 };
export const CAPACITY: Record<Block, number> = { s: 2, p: 6, d: 10, f: 14 };

export function parseConfig(text: string): Subshell[] {
  return [...text.matchAll(/(\d)([spdf])(\d+)/g)].map((m) => ({
    n: Number(m[1]),
    l: m[2] as Block,
    e: Number(m[3]),
  }));
}

/** The order subshells fill in, by the n + l rule. */
export const AUFBAU: { n: number; l: Block }[] = (() => {
  const all: { n: number; l: Block }[] = [];
  for (let n = 1; n <= 7; n++) for (const l of ['s', 'p', 'd', 'f'] as Block[]) if (L_ORDER[l] < n && !(l === 'f' && n > 5) && !(l === 'd' && n > 6)) all.push({ n, l });
  return all.sort((a, b) => a.n + L_ORDER[a.l] - (b.n + L_ORDER[b.l]) || a.n - b.n);
})();

/** Written as textbooks write it: in order of n, then l. */
export function byShell(parts: Subshell[]): Subshell[] {
  return [...parts].sort((a, b) => a.n - b.n || L_ORDER[a.l] - L_ORDER[b.l]);
}

export function fullConfig(e: Element): Subshell[] {
  const core = e.core ? fullConfig(BY_Z.get(CORE_Z[e.core])!) : [];
  return byShell([...core, ...parseConfig(e.config)]);
}

export function electronCount(parts: Subshell[]): number {
  return parts.reduce((s, p) => s + p.e, 0);
}

/** What the Aufbau principle alone predicts for Z electrons. */
export function aufbauConfig(z: number): Subshell[] {
  const out: Subshell[] = [];
  let left = z;
  for (const s of AUFBAU) {
    if (left <= 0) break;
    const e = Math.min(CAPACITY[s.l], left);
    out.push({ ...s, e });
    left -= e;
  }
  return byShell(out);
}

export const configKey = (parts: Subshell[]) =>
  byShell(parts)
    .filter((p) => p.e > 0)
    .map((p) => `${p.n}${p.l}${p.e}`)
    .join(' ');

export function isAufbauException(e: Element): boolean {
  return configKey(fullConfig(e)) !== configKey(aufbauConfig(e.z));
}

/** Why an element's configuration differs from the Aufbau prediction. Cr and Cu are the syllabus's. */
export function exceptionReason(e: Element): string | null {
  if (!isAufbauException(e)) return null;
  const halfD = ['Cr', 'Mo'];
  const fullD = ['Cu', 'Ag', 'Au'];
  if (halfD.includes(e.symbol))
    return `Expected ${configText(aufbauConfig(e.z), true, e)}, but one s electron moves into the d subshell. A half-filled d⁵ with a single s electron is more stable: the d and s energies are very close, and six unpaired electrons with parallel spins give the most exchange energy and the least repulsion.`;
  if (fullD.includes(e.symbol))
    return `Expected ${configText(aufbauConfig(e.z), true, e)}, but one s electron moves into the d subshell, which is then completely filled. A full d¹⁰ is symmetrical and has the greatest exchange energy, which more than pays for the move, since the d and s energies are so close.`;
  if (e.symbol === 'Pd') return `Expected ${configText(aufbauConfig(e.z), true, e)}, but both 5s electrons are in 4d, which is then full. Like Cu, a full d¹⁰ is especially stable.`;
  return `Expected ${configText(aufbauConfig(e.z), true, e)}. The energies of the subshells being filled here are so close that the real configuration is found by experiment, not by a rule. Only Cr and Cu are asked for in the syllabus.`;
}

const SUP: Record<string, string> = {
  0: '⁰',
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: '⁵',
  6: '⁶',
  7: '⁷',
  8: '⁸',
  9: '⁹',
};
export const sup = (n: number) => String(n).replace(/\d/g, (d) => SUP[d]);

/** "1s² 2s² 2p⁴", or with a core, "[Ar] 3d⁶ 4s²". */
export function configText(parts: Subshell[], short = false, e?: Element): string {
  let list = byShell(parts);
  let prefix = '';
  if (short && e) {
    const coreSym = coreOf(electronCount(list) === e.z ? e.z : electronCount(list));
    if (coreSym) {
      const coreParts = fullConfig(BY_Z.get(CORE_Z[coreSym])!);
      const keys = new Set(coreParts.map((p) => `${p.n}${p.l}`));
      list = list.filter((p) => !keys.has(`${p.n}${p.l}`) || coreParts.find((c) => `${c.n}${c.l}` === `${p.n}${p.l}`)!.e !== p.e);
      prefix = `[${coreSym}] `;
    }
  }
  return prefix + list.map((p) => `${p.n}${p.l}${sup(p.e)}`).join(' ');
}

/** The largest noble-gas core below Z electrons. */
function coreOf(z: number): string | null {
  let best: string | null = null;
  for (const [sym, n] of Object.entries(CORE_Z)) if (n < z && (!best || n > CORE_Z[best])) best = sym;
  return best;
}

/** The subshells outside the core, for orbital boxes. */
export function valenceSubshells(e: Element): Subshell[] {
  return byShell(parseConfig(e.config));
}

/** Arrows in boxes by Hund's rule: one in each box, spins parallel, before any pairs. */
export function boxes(s: Subshell): ('up' | 'pair' | 'empty')[] {
  const n = CAPACITY[s.l] / 2;
  return Array.from({ length: n }, (_, i) => (s.e >= n + i + 1 ? 'pair' : s.e >= i + 1 ? 'up' : 'empty'));
}

export function unpaired(parts: Subshell[]): number {
  return parts.reduce((sum, s) => sum + boxes(s).filter((b) => b === 'up').length, 0);
}

// Properties -------------------------------------------------------------------------------

export type PropKey = 'radius' | 'ie' | 'en' | 'egh' | 'character';
export type ViewKey = 'block' | PropKey;

export interface PropDef {
  key: PropKey;
  label: string;
  /** For a cell's or a legend's few words. */
  short: string;
  unit: string;
  /** Spoken unit. */
  spoken: string;
  source: string;
  /** The value the scale darkens with: ΔegH darkens as it gets more negative. */
  scaleValue: (e: Element) => number | null;
  value: (e: Element) => number | null;
  /** "larger", "higher", "more negative". */
  more: string;
  less: string;
  across: {
    dir: 'increases' | 'decreases' | 'becomes more negative';
    why: string;
  };
  down: {
    dir: 'increases' | 'decreases' | 'becomes less negative';
    why: string;
  };
}

export const MINUS = '−';
export const signed = (v: number) => (v < 0 ? `${MINUS}${Math.abs(v)}` : String(v));

export const PROPS: Record<PropKey, PropDef> = {
  radius: {
    key: 'radius',
    label: 'Atomic radius (covalent)',
    short: 'Radius',
    unit: 'pm',
    spoken: 'picometres',
    source: 'Single-bond covalent radii, P. Pyykkö and M. Atsumi, Chem. Eur. J. 15 (2009) 186.',
    value: (e) => e.radius,
    scaleValue: (e) => e.radius,
    more: 'larger',
    less: 'smaller',
    across: {
      dir: 'decreases',
      why: 'Nuclear charge rises by one each step while electrons join the same shell, which shield one another poorly, so the shell is pulled in.',
    },
    down: {
      dir: 'increases',
      why: 'Each period adds a new shell, further from the nucleus, and the inner shells shield it.',
    },
  },
  ie: {
    key: 'ie',
    label: 'First ionisation enthalpy',
    short: 'IE₁',
    unit: 'kJ mol⁻¹',
    spoken: 'kilojoules per mole',
    source: 'First ionisation energies from the NIST Atomic Spectra Database, via PubChem; converted from eV at 96.485 kJ mol⁻¹ per eV and rounded.',
    value: (e) => e.ie,
    scaleValue: (e) => e.ie,
    more: 'higher',
    less: 'lower',
    across: {
      dir: 'increases',
      why: 'The atom gets smaller and its nuclear charge larger, so the outer electron is held more tightly.',
    },
    down: {
      dir: 'decreases',
      why: 'The outer electron is further from the nucleus and better shielded by the inner shells, so it is easier to remove.',
    },
  },
  en: {
    key: 'en',
    label: 'Electronegativity (Pauling)',
    short: 'EN',
    unit: '',
    spoken: '',
    source: 'Pauling electronegativities, via PubChem.',
    value: (e) => e.en,
    scaleValue: (e) => e.en,
    more: 'higher',
    less: 'lower',
    across: {
      dir: 'increases',
      why: 'A smaller atom with a larger nuclear charge pulls the shared electrons of a bond harder.',
    },
    down: {
      dir: 'decreases',
      why: 'The bonding electrons are further from the nucleus and better shielded from it.',
    },
  },
  egh: {
    key: 'egh',
    label: 'Electron gain enthalpy',
    short: 'ΔegH',
    unit: 'kJ mol⁻¹',
    spoken: 'kilojoules per mole',
    source: 'Electron affinities via PubChem, with ΔegH = −(electron affinity), converted from eV at 96.485 kJ mol⁻¹ per eV.',
    value: (e) => e.egh,
    scaleValue: (e) => (e.egh === null ? null : -e.egh),
    more: 'more negative',
    less: 'less negative',
    across: {
      dir: 'becomes more negative',
      why: 'A smaller atom with a larger nuclear charge attracts an added electron more, so more energy is released.',
    },
    down: {
      dir: 'becomes less negative',
      why: 'The added electron goes into a shell further from the nucleus, so it is attracted less.',
    },
  },
  character: {
    key: 'character',
    label: 'Metallic character',
    short: 'Metallic',
    unit: '',
    spoken: '',
    source: 'Metal, metalloid or non-metal, from PubChem’s classification of each element.',
    value: (e) => ({ metal: 3, metalloid: 2, 'non-metal': 1 })[e.character],
    scaleValue: (e) => ({ metal: 3, metalloid: 2, 'non-metal': 1 })[e.character],
    more: 'more metallic',
    less: 'less metallic',
    across: {
      dir: 'decreases',
      why: 'Ionisation enthalpy rises across a period, so atoms lose electrons less readily.',
    },
    down: {
      dir: 'increases',
      why: 'Ionisation enthalpy falls down a group, so outer electrons are lost more readily.',
    },
  },
};

export const CHARACTER_SHORT: Record<Character, string> = {
  metal: 'M',
  metalloid: 'Md',
  'non-metal': 'Nm',
};

export function formatValue(key: PropKey, e: Element): string | null {
  const v = PROPS[key].value(e);
  if (v === null) return null;
  if (key === 'character') return e.character;
  if (key === 'en') return v.toFixed(2);
  return signed(v);
}

export function spokenValue(key: PropKey, e: Element): string {
  const def = PROPS[key];
  const v = formatValue(key, e);
  if (v === null) return `${def.label.toLowerCase()}: no reliable value`;
  if (key === 'character') return v;
  return `${def.label.toLowerCase()} ${v.replace(MINUS, 'minus ')}${def.spoken ? ` ${def.spoken}` : ''}`;
}

// The scale -----------------------------------------------------------------------------------

export const STEPS = 7;

const nice = (v: number) => {
  if (v === 0) return 0;
  const mag = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
  return Math.round(v / mag) * mag;
};

/**
 * Edges for seven steps. The values are bunched (most ionisation enthalpies lie between 500 and
 * 1000 kJ mol⁻¹), so the steps hold equal numbers of elements rather than equal widths, which lets a
 * trend show; the legend gives every edge, so nothing is hidden by it.
 */
export function scaleEdges(key: PropKey): number[] {
  if (key === 'character') return [1.5, 2.5];
  const vals = ELEMENTS.map(PROPS[key].scaleValue)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const edges: number[] = [];
  for (let i = 1; i < STEPS; i++) {
    const v = nice(vals[Math.floor((vals.length * i) / STEPS)]);
    if (!edges.length || v > edges[edges.length - 1]) edges.push(v);
  }
  return edges;
}

/** Step 1 (least) to 7 (most), or null for no value. Metallic character uses steps 2, 4 and 6. */
export function stepOf(key: PropKey, e: Element, edges: number[]): number | null {
  const v = PROPS[key].scaleValue(e);
  if (v === null) return null;
  if (key === 'character') return v * 2;
  let i = 0;
  while (i < edges.length && v >= edges[i]) i++;
  return i + 1;
}

/** The legend's ranges, in the property's own sign. */
export function legendRanges(key: PropKey, edges: number[]): { step: number; text: string }[] {
  if (key === 'character')
    return [
      { step: 2, text: 'Non-metal' },
      { step: 4, text: 'Metalloid' },
      { step: 6, text: 'Metal' },
    ];
  const show = (v: number) => (key === 'egh' ? signed(-v) : key === 'en' ? v.toFixed(1) : String(v));
  const out: { step: number; text: string }[] = [];
  for (let i = 0; i <= edges.length; i++) {
    const lo = i === 0 ? null : edges[i - 1];
    const hi = i === edges.length ? null : edges[i];
    const text = lo === null ? `below ${show(hi!)}` : hi === null ? `${show(lo)} and over` : `${show(lo)} to ${show(hi)}`;
    out.push({
      step: i + 1,
      text: key === 'egh' ? text.replace('below', 'less negative than').replace('and over', 'or more negative') : text,
    });
  }
  return out;
}

// Anomalies ------------------------------------------------------------------------------------

export interface Anomaly {
  id: string;
  prop: PropKey;
  title: string;
  /** The elements to mark. */
  symbols: string[];
  why: string;
  /** True when the data show it; the tests require it. */
  holds: () => boolean;
}

const el = (s: string) => BY_SYMBOL.get(s.toLowerCase())!;

export const ANOMALIES: Anomaly[] = [
  {
    id: 'n-o',
    prop: 'ie',
    title: 'N above O, and P above S',
    symbols: ['N', 'O', 'P', 'S'],
    why: 'Nitrogen’s 2p³ is half-filled, one electron in each orbital, which is especially stable. Oxygen’s fourth 2p electron has to pair up, and the repulsion between the pair makes it easier to remove. P and S, one period down, do the same.',
    holds: () => el('N').ie! > el('O').ie! && el('P').ie! > el('S').ie!,
  },
  {
    id: 'be-b',
    prop: 'ie',
    title: 'Be above B, and Mg above Al',
    symbols: ['Be', 'B', 'Mg', 'Al'],
    why: 'Boron’s outer electron is in 2p, which is higher in energy than 2s and partly shielded by the 2s pair, so it is removed more easily than beryllium’s 2s electron. Mg and Al, one period down, do the same.',
    holds: () => el('Be').ie! > el('B').ie! && el('Mg').ie! > el('Al').ie!,
  },
  {
    id: 'f-cl',
    prop: 'egh',
    title: 'F less negative than Cl, and O than S',
    symbols: ['F', 'Cl', 'O', 'S'],
    why: 'Fluorine is so small that an added electron is crowded in among the seven already in its compact second shell, and their repulsion outweighs some of the attraction. Chlorine’s larger third shell has more room, so its ΔegH is the most negative of all. O and S do the same.',
    holds: () => el('F').egh! > el('Cl').egh! && el('O').egh! > el('S').egh!,
  },
  {
    id: 'noble-egh',
    prop: 'egh',
    title: 'Noble gases: positive',
    symbols: ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'],
    why: 'A noble gas has a full outer shell, so an added electron would have to start a new shell further out. The anion is unstable and ΔegH is positive (energy must be put in). It can’t be measured directly, so there is no reliable value and these cells are blank.',
    holds: () => ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'].every((s) => el(s).egh === null),
  },
  {
    id: 'ga-al',
    prop: 'radius',
    title: 'Ga no larger than Al',
    symbols: ['Al', 'Ga'],
    why: 'Gallium comes after the ten 3d electrons, which shield the nucleus poorly. Its outer electrons feel a larger effective nuclear charge, which cancels the extra shell, so Ga is slightly smaller than Al.',
    holds: () => el('Ga').radius! <= el('Al').radius!,
  },
  {
    id: 'lanthanide',
    prop: 'radius',
    title: 'Lanthanoid contraction: Hf ≈ Zr',
    symbols: ['Zr', 'Hf', 'Nb', 'Ta', 'Mo', 'W'],
    why: 'Between La and Hf come the fourteen 4f electrons, which shield very poorly, so atoms shrink steadily across the lanthanoids. That shrinking cancels the extra shell, and the 5d metals are almost the same size as the 4d metals above them (Zr and Hf, Nb and Ta, Mo and W).',
    holds: () =>
      [
        ['Zr', 'Hf'],
        ['Nb', 'Ta'],
        ['Mo', 'W'],
      ].every(([a, b]) => Math.abs(el(a).radius! - el(b).radius!) <= 3),
  },
  {
    id: 'noble-radius',
    prop: 'radius',
    title: 'Noble gases look small here',
    symbols: ['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn'],
    why: 'Textbook tables often show the noble gases as the largest atoms in their periods. Those are van der Waals radii, measured between atoms that don’t bond, and can’t be compared with covalent radii. Every radius here is the same kind, a covalent one, so the noble gases follow the trend.',
    holds: () => el('Ne').radius! < el('Li').radius!,
  },
];

// Trend pairs and the quiz ---------------------------------------------------------------------

export type QuizProp = 'radius' | 'ie' | 'en' | 'egh';

export interface QuizQuestion {
  id: string;
  prop: QuizProp;
  a: Element;
  b: Element;
  /** The one with the larger value (or, for ΔegH, the more negative). */
  answer: Element;
  relation: 'period' | 'group';
  why: string;
}

const QUIZ_PROPS: QuizProp[] = ['radius', 'ie', 'en', 'egh'];

export function quizQuestionText(q: QuizQuestion): string {
  const word = {
    radius: 'has the larger atomic radius',
    ie: 'has the higher first ionisation enthalpy',
    en: 'is more electronegative',
    egh: 'has the more negative electron gain enthalpy',
  }[q.prop];
  return `Which ${word}, ${q.a.name} (${q.a.symbol}) or ${q.b.name} (${q.b.symbol})?`;
}

/** Larger means "more" for the property: ΔegH counts more negative as more. */
const more = (prop: QuizProp, e: Element) => PROPS[prop].scaleValue(e);

/**
 * Every pair of neighbours in the s and p blocks, across a period (2–5) or down a group, for each
 * property, whose answer the data give. A pair that goes against the simple trend is asked only
 * when it is one of the named anomalies, so that the reason given is always right.
 */
export const QUIZ: QuizQuestion[] = (() => {
  const out: QuizQuestion[] = [];
  const main = ELEMENTS.filter((e) => (e.block === 's' || e.block === 'p') && e.period >= 2 && e.period <= 5 && e.group !== 18);
  const at = (period: number, group: number) => main.find((e) => e.period === period && e.group === group);
  for (const prop of QUIZ_PROPS) {
    const anomalies = ANOMALIES.filter((x) => x.prop === prop);
    for (const a of main) {
      const pairs: [Element | undefined, 'period' | 'group'][] = [
        [at(a.period, a.group === 2 ? 13 : a.group + 1), 'period'],
        [at(a.period + 1, a.group), 'group'],
      ];
      for (const [b, relation] of pairs) {
        if (!b) continue;
        const va = more(prop, a);
        const vb = more(prop, b);
        if (va === null || vb === null || va === vb) continue;
        // Across a period, the later element should have more (radius: less); down a group, the lower one less (radius: more).
        const trendSaysB = relation === 'period' ? prop !== 'radius' : prop === 'radius';
        const answer = vb > va ? b : a;
        const anomaly = anomalies.find((x) => x.symbols.includes(a.symbol) && x.symbols.includes(b.symbol));
        const followsTrend = (answer === b) === trendSaysB;
        if (!followsTrend && !anomaly) continue;
        const def = PROPS[prop];
        const why =
          !followsTrend && anomaly ? anomaly.why : relation === 'period' ? `Across a period, ${def.label.toLowerCase()} ${def.across.dir}. ${def.across.why}` : `Down a group, ${def.label.toLowerCase()} ${def.down.dir}. ${def.down.why}`;
        out.push({
          id: `${prop}-${a.symbol}-${b.symbol}`,
          prop,
          a,
          b,
          answer,
          relation,
          why,
        });
      }
    }
  }
  return out;
})();

// Graphs and comparing -----------------------------------------------------------------------

export interface GraphPick {
  kind: 'period' | 'group';
  n: number;
}

export function membersOf(g: GraphPick): Element[] {
  return ELEMENTS.filter((e) => (g.kind === 'period' ? e.period === g.n : e.group === g.n && e.block !== 'f')).sort((a, b) => a.z - b.z);
}

/** One line per property: the order, and the trend that explains it when the elements share a period or group. */
export function compareSentence(k: PropKey, els: Element[]): string {
  const def = PROPS[k];
  const withV = els.filter((e) => def.scaleValue(e) !== null).sort((a, b) => def.scaleValue(b)! - def.scaleValue(a)!);
  const none = els.filter((e) => def.scaleValue(e) === null);
  if (withV.length < 2) return `${def.label}: not enough reliable values to compare.`;
  const order = withV.map((e) => e.symbol).join(' > ');
  const samePeriod = els.every((e) => e.period === els[0].period);
  const sameGroup = els.every((e) => e.group === els[0].group && e.block !== 'f');
  const reason = samePeriod ? ` They share period ${els[0].period}: across a period it ${def.across.dir}.` : sameGroup ? ` They share group ${els[0].group}: down a group it ${def.down.dir}.` : '';
  return `${def.label} (${def.more} first): ${order}.${reason}${none.length ? ` No reliable value for ${none.map((e) => e.symbol).join(', ')}.` : ''}`;
}

// Searching ------------------------------------------------------------------------------------

export function findElements(query: string): Element[] {
  const q = query.trim().toLowerCase();
  if (!q) return ELEMENTS;
  const n = Number(q);
  if (Number.isInteger(n) && n > 0) return ELEMENTS.filter((e) => e.z === n);
  // The names students also use: sulphur in the papers, and the American spellings.
  const alias: Record<string, string> = { sulphur: 'sulfur', aluminum: 'aluminium', cesium: 'caesium' };
  const name = Object.entries(alias).find(([a]) => q.length > 3 && a.startsWith(q))?.[1] ?? q;
  return ELEMENTS.filter((e) => e.symbol.toLowerCase() === q || e.name.toLowerCase().includes(name)).sort((a, b) => Number(b.symbol.toLowerCase() === q) - Number(a.symbol.toLowerCase() === q));
}

/** Words that are also element symbols, which a formula's text uses as words. */
const WORDLIKE = new Set(['In', 'As', 'I', 'At', 'No', 'Be', 'He', 'Am', 'Es', 'Ho', 'Po']);

/** Whether a formula's LaTeX writes the element's symbol inside a chemical formula. */
export function latexMentions(latex: string, symbol: string): boolean {
  const blocks = [...latex.matchAll(/\\(?:text|mathrm|ce)\{([^}]*)\}/g)].map((m) => m[1]);
  for (const block of blocks) {
    for (const token of block.split(/[\s,;:.+\-=→()[\]]+/)) {
      if (!token || !/^(?:[A-Z][a-z]?\d*)+$/.test(token)) continue;
      const symbols: string[] = token.match(/[A-Z][a-z]?/g) ?? [];
      if (!symbols.every((s) => BY_SYMBOL.has(s.toLowerCase()))) continue;
      if (symbols.length === 1 && WORDLIKE.has(token)) continue;
      if (symbols.includes(symbol)) return true;
    }
  }
  return false;
}
