// The volumetric practical, as the ISC paper sets it: the titrations in the 2028 syllabus, their
// equations, a hidden truth for each experiment, the colour in the flask drop by drop, the
// observation table and its concordant readings, and the calculations with their checks, their
// common mistakes and their marks. Relative atomic masses are the papers' own (K = 39, Mn = 55 …).

export type ScenarioId = 'kmno4-fas' | 'kmno4-oxalic' | 'hcl-na2co3' | 'h2so4-na2co3' | 'hcl-naoh' | 'h2so4-koh';
export type PartKind = 'm-burette' | 'm-flask' | 'gpl' | 'molar-mass' | 'x' | 'purity' | 'ions';
export type Liquid = 'kmno4' | 'colourless';
export type Indicator = 'self' | 'methyl-orange' | 'phenolphthalein';

/** Relative atomic masses, as the papers give them. */
export const RAM: Record<string, number> = { H: 1, C: 12, N: 14, O: 16, Na: 23, S: 32, Cl: 35.5, K: 39, Mn: 55, Fe: 56 };

export interface Substance {
  /** As the paper names it. */
  name: string;
  formula: string;
  /** LaTeX for the formula. */
  tex: string;
  mr: number;
  /** How Mr is added up, for the working. */
  mrSum: string;
}

const S = {
  kmno4: { name: 'potassium manganate(VII)', formula: 'KMnO₄', tex: '\\mathrm{KMnO_4}', mr: 158, mrSum: '39 + 55 + 4 × 16 = 158' },
  fas: { name: 'ammonium iron(II) sulphate', formula: '(NH₄)₂SO₄·FeSO₄·xH₂O', tex: '\\mathrm{(NH_4)_2SO_4{\\cdot}FeSO_4{\\cdot}xH_2O}', mr: 284, mrSum: '(NH₄)₂SO₄·FeSO₄ = 2(14 + 4) + 32 + 64 + 56 + 32 + 64 = 284' },
  oxalic: { name: 'oxalic acid', formula: 'H₂C₂O₄·2H₂O', tex: '\\mathrm{H_2C_2O_4{\\cdot}2H_2O}', mr: 126, mrSum: '2 + 24 + 64 + 2 × 18 = 126' },
  hcl: { name: 'hydrochloric acid', formula: 'HCl', tex: '\\mathrm{HCl}', mr: 36.5, mrSum: '1 + 35.5 = 36.5' },
  h2so4: { name: 'sulphuric acid', formula: 'H₂SO₄', tex: '\\mathrm{H_2SO_4}', mr: 98, mrSum: '2 + 32 + 64 = 98' },
  na2co3x: { name: 'hydrated sodium carbonate', formula: 'Na₂CO₃·xH₂O', tex: '\\mathrm{Na_2CO_3{\\cdot}xH_2O}', mr: 106, mrSum: 'Na₂CO₃ = 46 + 12 + 48 = 106' },
  na2co3: { name: 'sodium carbonate', formula: 'Na₂CO₃', tex: '\\mathrm{Na_2CO_3}', mr: 106, mrSum: '46 + 12 + 48 = 106' },
  naoh: { name: 'sodium hydroxide', formula: 'NaOH', tex: '\\mathrm{NaOH}', mr: 40, mrSum: '23 + 16 + 1 = 40' },
  koh: { name: 'potassium hydroxide', formula: 'KOH', tex: '\\mathrm{KOH}', mr: 56, mrSum: '39 + 16 + 1 = 56' },
} satisfies Record<string, Substance>;

export interface Scenario {
  id: ScenarioId;
  level: 'XI' | 'XII';
  title: string;
  burette: Substance;
  flask: Substance;
  /** In the balanced equation: a of the burette's substance reacts with b of the flask's. */
  a: number;
  b: number;
  equation: string;
  ionic?: string;
  indicator: Indicator;
  /** What the flask is given as, and what is hidden. */
  flaskGiven: 'hydrated' | 'impure' | 'unknown';
  /** For hydrated salts, the true number of water molecules. */
  trueX?: number;
  parts: PartKind[];
  /** The ion counted in an "ions" part, and how many come from one formula unit. */
  ion?: { name: string; per: number };
  /** Oxalic acid is warmed to 60–70 °C first. */
  warm?: boolean;
  /** Added to the flask before titrating. */
  addFirst: string;
  endColour: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'kmno4-fas',
    level: 'XII',
    title: 'KMnO₄ against ammonium iron(II) sulphate: molecular mass and x',
    burette: S.kmno4,
    flask: S.fas,
    a: 1,
    b: 5,
    equation: '2KMnO_4 + 8H_2SO_4 + 10(NH_4)_2SO_4{\\cdot}FeSO_4{\\cdot}xH_2O \\rightarrow K_2SO_4 + 2MnSO_4 + 10(NH_4)_2SO_4 + 5Fe_2(SO_4)_3 + 8H_2O + 10xH_2O',
    ionic: '2MnO_4^{-} + 10Fe^{2+} + 16H^{+} \\rightarrow 2Mn^{2+} + 10Fe^{3+} + 8H_2O',
    indicator: 'self',
    flaskGiven: 'hydrated',
    trueX: 6,
    parts: ['m-burette', 'm-flask', 'molar-mass', 'x'],
    addFirst: '20 ml of dilute sulphuric acid',
    endColour: 'one drop gives a light permanent pink colour',
  },
  {
    id: 'kmno4-oxalic',
    level: 'XII',
    title: 'KMnO₄ against oxalic acid: strength and percentage purity',
    burette: S.kmno4,
    flask: S.oxalic,
    a: 2,
    b: 5,
    equation: '2KMnO_4 + 3H_2SO_4 + 5H_2C_2O_4 \\rightarrow K_2SO_4 + 2MnSO_4 + 8H_2O + 10CO_2',
    ionic: '2MnO_4^{-} + 5C_2O_4^{2-} + 16H^{+} \\rightarrow 2Mn^{2+} + 10CO_2 + 8H_2O',
    indicator: 'self',
    flaskGiven: 'impure',
    parts: ['m-burette', 'm-flask', 'gpl', 'purity'],
    warm: true,
    addFirst: '20 ml of dilute sulphuric acid',
    endColour: 'a permanent pale pink colour that does not disappear on shaking',
  },
  {
    id: 'hcl-na2co3',
    level: 'XI',
    title: 'HCl against hydrated sodium carbonate: water of crystallisation',
    burette: S.hcl,
    flask: S.na2co3x,
    a: 2,
    b: 1,
    equation: 'Na_2CO_3 + 2HCl \\rightarrow 2NaCl + H_2O + CO_2',
    indicator: 'methyl-orange',
    flaskGiven: 'hydrated',
    trueX: 10,
    parts: ['m-burette', 'm-flask', 'molar-mass', 'x'],
    addFirst: '2 drops of methyl orange',
    endColour: 'the yellow changes to orange-red',
  },
  {
    id: 'h2so4-na2co3',
    level: 'XI',
    title: 'H₂SO₄ against sodium carbonate: molarity, strength and number of ions',
    burette: S.h2so4,
    flask: S.na2co3,
    a: 1,
    b: 1,
    equation: 'Na_2CO_3 + H_2SO_4 \\rightarrow Na_2SO_4 + H_2O + CO_2',
    indicator: 'methyl-orange',
    flaskGiven: 'unknown',
    parts: ['m-burette', 'm-flask', 'gpl', 'ions'],
    ion: { name: 'sodium ions', per: 2 },
    addFirst: '2 drops of methyl orange',
    endColour: 'the yellow changes to orange-red',
  },
  {
    id: 'hcl-naoh',
    level: 'XI',
    title: 'HCl against impure sodium hydroxide: percentage purity',
    burette: S.hcl,
    flask: S.naoh,
    a: 1,
    b: 1,
    equation: 'NaOH + HCl \\rightarrow NaCl + H_2O',
    indicator: 'phenolphthalein',
    flaskGiven: 'impure',
    parts: ['m-burette', 'm-flask', 'gpl', 'purity'],
    addFirst: '2 drops of phenolphthalein',
    endColour: 'the pink colour just disappears',
  },
  {
    id: 'h2so4-koh',
    level: 'XI',
    title: 'H₂SO₄ against potassium hydroxide: molarity, strength and number of ions',
    burette: S.h2so4,
    flask: S.koh,
    a: 1,
    b: 2,
    equation: '2KOH + H_2SO_4 \\rightarrow K_2SO_4 + 2H_2O',
    indicator: 'phenolphthalein',
    flaskGiven: 'unknown',
    parts: ['m-burette', 'm-flask', 'gpl', 'ions'],
    ion: { name: 'potassium ions', per: 1 },
    addFirst: '2 drops of phenolphthalein',
    endColour: 'the pink colour just disappears',
  },
];

export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);

export const liquidOf = (sc: Scenario): Liquid => (sc.burette === S.kmno4 ? 'kmno4' : 'colourless');

// The hidden truth ---------------------------------------------------------------------------

/** A small seeded generator, so a link reproduces the same experiment. */
export function rng(seed: number) {
  // Spread small seeds over the whole range first: a Lehmer generator's first outputs for 1, 2, 3 … are tiny.
  let s = Math.abs(Math.imul(Math.floor(seed) || 1, 2654435761)) % 2147483647 || 1;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  next();
  next();
  return next;
}

export interface Experiment {
  scenario: Scenario;
  pipette: 20 | 25;
  /** g per litre of the burette's solution, as given. */
  burettePerL: number;
  /** g per litre of the flask's solution as given (the hydrated or impure solid), or null when unknown. */
  flaskPerL: number | null;
  /** Hidden: the flask's true molarity. */
  trueFlaskM: number;
  /** Hidden: the percentage purity, for an impure sample. */
  truePurity?: number;
  /** The titre a perfect titration gives, in ml. */
  trueTitre: number;
}

const round = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp;

/** A new experiment, with given masses in the papers' ranges and a titre between about 15 and 24 ml. */
export function makeExperiment(sc: Scenario, seed: number, pipette: 20 | 25): Experiment {
  const r = rng(seed);
  const pick = (lo: number, hi: number, dp: number) => round(lo + (hi - lo) * r(), dp);
  for (let tries = 0; tries < 200; tries++) {
    let burettePerL: number;
    let flaskPerL: number | null = null;
    let trueFlaskM: number;
    let truePurity: number | undefined;
    if (sc.id === 'kmno4-fas') {
      burettePerL = pick(1.1, 3.2, 2);
      flaskPerL = pick(14, 30, 1);
      trueFlaskM = flaskPerL / (S.fas.mr + 18 * sc.trueX!);
    } else if (sc.id === 'kmno4-oxalic') {
      burettePerL = pick(2.6, 3.4, 2);
      flaskPerL = pick(5.8, 7.2, 2);
      truePurity = pick(82, 98, 1);
      trueFlaskM = (flaskPerL * truePurity) / 100 / S.oxalic.mr;
    } else if (sc.id === 'hcl-na2co3') {
      burettePerL = pick(3.4, 4.0, 2);
      flaskPerL = pick(13, 16, 2);
      trueFlaskM = flaskPerL / (S.na2co3x.mr + 18 * sc.trueX!);
    } else if (sc.id === 'hcl-naoh') {
      burettePerL = pick(3.4, 4.0, 2);
      flaskPerL = pick(3.8, 4.6, 2);
      truePurity = pick(82, 97, 1);
      trueFlaskM = (flaskPerL * truePurity) / 100 / S.naoh.mr;
    } else if (sc.id === 'h2so4-na2co3') {
      burettePerL = pick(4.5, 5.4, 2);
      flaskPerL = null;
      trueFlaskM = pick(0.04, 0.06, 4);
    } else {
      burettePerL = pick(4.5, 5.4, 2);
      flaskPerL = null;
      trueFlaskM = pick(0.08, 0.11, 4);
    }
    const mb = burettePerL / sc.burette.mr;
    // M_A V_A / a = M_B V_B / b, so V_A = a M_B V_B / (b M_A).
    const trueTitre = (sc.a * trueFlaskM * pipette) / (sc.b * mb);
    if (trueTitre >= 14.5 && trueTitre <= 24.5) return { scenario: sc, pipette, burettePerL, flaskPerL, trueFlaskM, truePurity, trueTitre };
  }
  throw new Error('No experiment fits');
}

/**
 * An experiment with given masses and a given true titre, as a practice question sets it: the hidden
 * concentration is the one that titre implies.
 */
export function experimentFrom(sc: Scenario, burettePerL: number, flaskPerL: number | null, titre: number, pipette: 20 | 25): Experiment {
  const mb = burettePerL / sc.burette.mr;
  const trueFlaskM = (sc.b * mb * titre) / (sc.a * pipette);
  const truePurity = sc.flaskGiven === 'impure' && flaskPerL ? Math.round(((trueFlaskM * sc.flask.mr) / flaskPerL) * 1000) / 10 : undefined;
  return { scenario: sc, pipette, burettePerL, flaskPerL, trueFlaskM, truePurity, trueTitre: titre };
}

/** Each run's own end point: the pipette drains a little differently each time, by up to a drop. */
export function trialEndpoint(exp: Experiment, trial: number, seed: number): number {
  const r = rng(seed * 31 + trial * 977 + 5);
  const jitter = [-0.05, 0, 0, 0, 0.05][Math.floor(r() * 5)];
  return exp.trueTitre + jitter;
}

/** Where the burette is filled to before a run: near the top, on a 0.05 ml mark. */
export function fillLevel(seed: number, trial: number): number {
  const r = rng(seed * 17 + trial * 131 + 3);
  return round(Math.floor(r() * 41) * 0.05, 2);
}

// Mistakes in the set-up --------------------------------------------------------------------

export interface Prep {
  /** Burette rinsed with the solution it will hold (right), or only with water. */
  buretteRinse: 'solution' | 'water';
  pipetteRinse: 'solution' | 'water';
  flaskRinse: 'water' | 'solution';
  indicator: Indicator;
  warmed: boolean;
}

export const GOOD_PREP = (sc: Scenario): Prep => ({ buretteRinse: 'solution', pipetteRinse: 'solution', flaskRinse: 'water', indicator: sc.indicator, warmed: Boolean(sc.warm) });

/** How each set-up mistake moves the end point, and why. Each is a factor on the titre. */
export function prepEffects(sc: Scenario, p: Prep): { factor: number; notes: string[] } {
  let factor = 1;
  const notes: string[] = [];
  if (p.buretteRinse === 'water') {
    factor *= 1.03;
    notes.push(`The burette was rinsed only with water, so the drops left inside dilute the ${sc.burette.formula}: more of it is needed, and the titre comes out too large. Rinse the burette with the solution it will hold.`);
  }
  if (p.pipetteRinse === 'water') {
    factor *= 0.97;
    notes.push(`The pipette was rinsed only with water, so it delivers ${sc.flask.formula} solution diluted by the water left inside: the titre comes out too small. Rinse the pipette with the solution it will measure.`);
  }
  if (p.flaskRinse === 'solution') {
    factor *= 1.04;
    notes.push(
      `The conical flask was rinsed with the ${sc.flask.formula} solution, so the film left inside adds to the pipetted volume: the titre comes out too large. Rinse the flask with distilled water only; water left in it does no harm, as it changes no amount of substance.`,
    );
  }
  if (sc.indicator !== 'self' && p.indicator === 'phenolphthalein' && sc.flask === S.na2co3x) {
    factor *= 0.5;
    notes.push(
      'Phenolphthalein loses its pink when the carbonate has become hydrogencarbonate (Na₂CO₃ + HCl → NaHCO₃ + NaCl), halfway to the real end point, so the titre is half what it should be. The syllabus uses methyl orange, which changes only when all the carbonate has reacted.',
    );
  }
  if (sc.indicator !== 'self' && p.indicator === 'phenolphthalein' && sc.flask === S.na2co3) {
    factor *= 0.5;
    notes.push('Phenolphthalein loses its pink when the carbonate has become hydrogencarbonate, halfway to the real end point, so the titre is half what it should be. The syllabus uses methyl orange.');
  }
  return { factor, notes };
}

// The colour in the flask ---------------------------------------------------------------------

const mix = (a: [number, number, number], b: [number, number, number], t: number): string => {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
};

const rgb = (c: [number, number, number]) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

// Real colours, not theme colours: a solution looks the same on any bench. Each is checked against
// both themes' page colours in the tests, so the flask never vanishes into the page.
const CLEAR: [number, number, number] = [226, 236, 240];
/** A colourless solution, as `flaskBaseColour` gives it; the drawing shows it as a faint tint of the page. */
export const CLEAR_CSS = 'rgb(226 236 240)';
const PALE_YELLOW: [number, number, number] = [238, 236, 196];
const PALE_PINK: [number, number, number] = [246, 190, 220];
const DARK_PINK: [number, number, number] = [214, 84, 160];
const DEEP_PURPLE: [number, number, number] = [140, 30, 118];
const KMNO4_CLOUD: [number, number, number] = [196, 60, 158];
const MO_YELLOW: [number, number, number] = [246, 210, 84];
const MO_ORANGE: [number, number, number] = [240, 128, 70];
const MO_RED: [number, number, number] = [212, 50, 54];
const PH_PINK: [number, number, number] = [232, 92, 176];
const PH_FADING: [number, number, number] = [244, 184, 216];

export interface BaseColour {
  /** CSS colour of the whole solution. */
  fill: string;
  /** CSS colour of the cloud where drops land, before they mix in. */
  cloudFill: string;
  /** The solution in words: "colourless", "pale pink", "dark pink" … */
  words: string;
  /** The cloud in words, as "a pink cloud". */
  cloudWords: string;
}

/**
 * The solution's colour `excess` ml past this run's end point (negative before it). The end point
 * itself spans half a drop before it to just under two drops past, as `endState` in bench.ts has it.
 */
export function flaskBaseColour(sc: Scenario, p: Prep, excess: number): BaseColour {
  const atEnd = excess >= -0.025;
  const over = excess >= 0.1;
  if (sc.indicator === 'self') {
    const fas = sc.flask === S.fas;
    if (!atEnd) return { fill: rgb(fas ? PALE_YELLOW : CLEAR), cloudFill: rgb(KMNO4_CLOUD), words: fas ? 'very pale yellow' : 'colourless', cloudWords: 'a pink cloud' };
    if (!over) return { fill: rgb(PALE_PINK), cloudFill: rgb(PALE_PINK), words: 'pale pink', cloudWords: '' };
    const t = Math.min(1, (excess - 0.1) / 0.6);
    return { fill: mix(DARK_PINK, DEEP_PURPLE, t), cloudFill: rgb(DARK_PINK), words: t < 0.5 ? 'dark pink' : 'deep purple-pink', cloudWords: '' };
  }
  if (p.indicator === 'phenolphthalein') {
    if (atEnd) return { fill: rgb(CLEAR), cloudFill: rgb(CLEAR), words: 'colourless', cloudWords: '' };
    // The pink pales over the last half millilitre as the alkali runs out.
    const t = Math.max(0, Math.min(1, (excess + 0.6) / 0.6));
    return { fill: mix(PH_PINK, PH_FADING, t), cloudFill: rgb(CLEAR), words: t > 0.5 ? 'pale pink' : 'pink', cloudWords: 'a colourless patch' };
  }
  if (!atEnd) return { fill: rgb(MO_YELLOW), cloudFill: mix(MO_ORANGE, MO_RED, 0.3), words: 'yellow', cloudWords: 'an orange-red patch' };
  if (!over) return { fill: rgb(MO_ORANGE), cloudFill: rgb(MO_ORANGE), words: 'orange-red', cloudWords: '' };
  return { fill: mix(MO_ORANGE, MO_RED, Math.min(1, (excess - 0.1) / 0.3 + 0.5)), cloudFill: rgb(MO_RED), words: 'red', cloudWords: '' };
}

// Readings and the table ----------------------------------------------------------------------

export interface Row {
  /** What the student wrote. */
  a: string;
  b: string;
  d: string;
  /** The true burette levels. */
  trueA: number;
  trueB: number;
  /** How the run ended. */
  end: 'early' | 'good' | 'over';
}

export const READ_TOL = 0.05 + 1e-9;

export function parseReading(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const v = Number(t);
  return v >= 0 && v <= 50 ? v : null;
}

export function readingOk(typed: string, truth: number): boolean {
  const v = parseReading(typed);
  return v !== null && Math.abs(v - truth) <= READ_TOL;
}

export function differenceOk(row: Pick<Row, 'a' | 'b' | 'd'>): boolean {
  const a = parseReading(row.a);
  const b = parseReading(row.b);
  const d = parseReading(row.d);
  return a !== null && b !== null && d !== null && Math.abs(b - a - d) < 1e-6;
}

/**
 * The concordant titre: two consecutive runs with exactly the same difference, as the syllabus
 * defines it. The latest such pair counts.
 */
export function concordant(rows: Pick<Row, 'd'>[]): { value: number; rows: [number, number] } | null {
  for (let i = rows.length - 1; i > 0; i--) {
    const x = parseReading(rows[i].d);
    const y = parseReading(rows[i - 1].d);
    if (x !== null && y !== null && Math.abs(x - y) < 1e-9) return { value: x, rows: [i - 1, i] };
  }
  return null;
}

export function averageOf(rows: Pick<Row, 'd'>[]): number | null {
  const v = rows.map((r) => parseReading(r.d)).filter((x): x is number => x !== null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

// The calculations ----------------------------------------------------------------------------

export interface PartResult {
  kind: PartKind;
  /** The question, as the paper asks it. */
  ask: string;
  unit: string;
  /** The answer, worked with values carried to four decimal places as a student writes them. */
  value: number;
  /** The same, with nothing rounded on the way. */
  exact: number;
  places: number;
}

export function partsFor(exp: Experiment, titre: number): PartResult[] {
  const sc = exp.scenario;
  const r4 = (v: number) => round(v, 4);
  const mbExact = exp.burettePerL / sc.burette.mr;
  const mb = r4(mbExact);
  const mfExact = (sc.b * mbExact * titre) / (sc.a * exp.pipette);
  const mf = r4((sc.b * mb * titre) / (sc.a * exp.pipette));
  const out: PartResult[] = [];
  const given = exp.flaskPerL;
  for (const k of sc.parts) {
    if (k === 'm-burette') out.push({ kind: k, ask: `The molarity of the ${sc.burette.name} solution.`, unit: 'M', value: mb, exact: mbExact, places: 4 });
    if (k === 'm-flask') out.push({ kind: k, ask: `The molarity of the ${sc.flask.name} solution.`, unit: 'M', value: mf, exact: mfExact, places: 4 });
    if (k === 'molar-mass') out.push({ kind: k, ask: `The molecular mass of ${sc.flask.name}, from the experimental data.`, unit: 'g mol⁻¹', value: round(given! / mf, 2), exact: given! / mfExact, places: 2 });
    if (k === 'x') {
      const mm = round(given! / mf, 2);
      out.push({ kind: k, ask: `The number of molecules of water of crystallisation, x, in ${sc.flask.formula}.`, unit: '', value: round((mm - sc.flask.mr) / 18, 2), exact: (given! / mfExact - sc.flask.mr) / 18, places: 2 });
    }
    if (k === 'gpl') out.push({ kind: k, ask: `The strength of the ${sc.flask.name} solution in g per litre.`, unit: 'g L⁻¹', value: round(mf * sc.flask.mr, 4), exact: mfExact * sc.flask.mr, places: 4 });
    if (k === 'purity') {
      const gpl = round(mf * sc.flask.mr, 4);
      out.push({ kind: k, ask: `The percentage purity of the sample of ${sc.flask.name}.`, unit: '%', value: round((gpl / given!) * 100, 2), exact: ((mfExact * sc.flask.mr) / given!) * 100, places: 2 });
    }
    if (k === 'ions') out.push({ kind: k, ask: `The number of ${sc.ion!.name} in one litre of the ${sc.flask.name} solution.`, unit: '', value: mf * sc.ion!.per * 6.022e23, exact: mfExact * sc.ion!.per * 6.022e23, places: 3 });
  }
  return out;
}

/** Reads "6.02 × 10^22", "6.02e22", "6.02x10^22" and plain numbers. */
export function parseAnswer(s: string): number | null {
  const t = s
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '')
    .replace(/[−–]/g, '-')
    .replace(/[×xX*]10\^?\(?(-?\d+)\)?$/, 'e$1')
    .replace(/[×xX*]10([⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/, (_, e: string) => `e${e.replace('⁻', '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)))}`);
  if (!/^-?\d*\.?\d+(e-?\d+)?$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export function answerOk(part: PartResult, typed: string): boolean {
  const v = parseAnswer(typed);
  if (v === null) return false;
  const near = (ref: number) => {
    if (part.kind === 'm-burette' || part.kind === 'm-flask') return Math.abs(v - ref) <= Math.max(0.0002, Math.abs(ref) * 0.005);
    if (part.kind === 'purity') return Math.abs(v - ref) <= 1;
    if (part.kind === 'x') return Math.abs(v - ref) <= 0.3 || (Number.isInteger(v) && v === Math.round(ref));
    return Math.abs(v - ref) <= Math.abs(ref) * 0.01;
  };
  return near(part.value) || near(part.exact);
}

/** When a wrong answer matches a known slip, the slip and how to put it right. */
export function diagnose(exp: Experiment, titre: number, part: PartResult, typed: string): string | null {
  const v = parseAnswer(typed);
  if (v === null) return 'Write a number (powers of ten as 6.02 × 10^22 or 6.02e22).';
  if (answerOk(part, typed)) return null;
  const sc = exp.scenario;
  const mb = exp.burettePerL / sc.burette.mr;
  const close = (ref: number) => Math.abs(v - ref) <= Math.abs(ref) * 0.01 + 1e-4;
  if (part.kind === 'm-burette') {
    if (close(exp.burettePerL * sc.burette.mr)) return 'You multiplied by the molar mass. Molarity = strength in g per litre ÷ molar mass.';
    if (close(exp.burettePerL)) return 'That is the strength in g per litre. Divide it by the molar mass to get the molarity.';
  }
  if (part.kind === 'm-flask') {
    if (close((sc.a * mb * titre) / (sc.b * exp.pipette))) return `The mole ratio is upside down. ${sc.a} mol of ${sc.burette.formula} react with ${sc.b} mol of ${sc.flask.formula}, so M₁V₁/${sc.a} = M₂V₂/${sc.b}.`;
    if (sc.a !== sc.b && close((mb * titre) / exp.pipette)) return `The mole ratio is missing: M₁V₁ = M₂V₂ holds only when they react one to one. Here it is ${sc.a} : ${sc.b}, so M₁V₁/${sc.a} = M₂V₂/${sc.b}.`;
    if (close((sc.b * mb * exp.pipette) / (sc.a * titre))) return 'The volumes are swapped: V₁ is the titre from the burette, V₂ the volume pipetted.';
  }
  if (part.kind === 'molar-mass' && exp.flaskPerL) {
    const mf = partsFor(exp, titre).find((p) => p.kind === 'm-flask')!.value;
    if (close(mf / exp.flaskPerL)) return 'Upside down: molecular mass = strength in g per litre ÷ molarity.';
  }
  if (part.kind === 'x') {
    const mm = partsFor(exp, titre).find((p) => p.kind === 'molar-mass')!.value;
    if (close(mm / 18)) return `Subtract the anhydrous part first: x = (molecular mass − ${sc.flask.mr}) ÷ 18.`;
  }
  if (part.kind === 'purity' && exp.flaskPerL) {
    const gpl = partsFor(exp, titre).find((p) => p.kind === 'gpl')!.value;
    if (close((exp.flaskPerL / gpl) * 100)) return 'Upside down: percentage purity = (strength found ÷ strength of the impure sample) × 100.';
  }
  if (part.kind === 'ions' && sc.ion && sc.ion.per !== 1) {
    const mf = partsFor(exp, titre).find((p) => p.kind === 'm-flask')!.value;
    if (close(mf * 6.022e23)) return `Each ${sc.flask.formula} gives ${sc.ion.per} ${sc.ion.name}, so multiply by ${sc.ion.per} as well.`;
  }
  return null;
}

// The working ---------------------------------------------------------------------------------

export interface WorkStep {
  say?: string;
  tex?: string;
  text?: string;
  result?: boolean;
}

const f4 = (v: number) => v.toFixed(4);
const fx = (v: number, dp: number) => v.toFixed(dp);
/** A burette reading as written: to 0.1 ml, or to 0.05 when it falls between marks (18.3, 18.35). */
export const readingText = (v: number) => v.toFixed(2).replace(/(\.\d)0$/, '$1');

export function sci(v: number): { tex: string; text: string } {
  const e = Math.floor(Math.log10(Math.abs(v)));
  const m = v / 10 ** e;
  return { tex: `${m.toFixed(3)} \\times 10^{${e}}`, text: `${m.toFixed(3)} × 10^${e}` };
}

export function working(exp: Experiment, titre: number): { part: PartResult; steps: WorkStep[] }[] {
  const sc = exp.scenario;
  const parts = partsFor(exp, titre);
  const get = (k: PartKind) => parts.find((p) => p.kind === k)!;
  const B = sc.burette.tex;
  const F = sc.flask.tex;
  return parts.map((part) => {
    const steps: WorkStep[] = [];
    if (part.kind === 'm-burette') {
      steps.push({ say: `Molar mass of ${sc.burette.formula}:`, text: sc.burette.mrSum, tex: `${B} = ${sc.burette.mrSum.replace(/×/g, '\\times').replace(/ = (\d+(\.\d+)?)$/, ' = $1')}` });
      steps.push({ tex: `\\text{Molarity} = \\dfrac{\\text{strength (g L}^{-1})}{\\text{molar mass}} = \\dfrac{${exp.burettePerL}}{${sc.burette.mr}} = ${f4(part.value)}\\ \\text{M}`, result: true });
    }
    if (part.kind === 'm-flask') {
      const mb = get('m-burette').value;
      steps.push({ say: 'From the equation,', tex: `${sc.a}\\ \\text{mol}\\ ${B} \\equiv ${sc.b}\\ \\text{mol}\\ ${F.replace('{\\cdot}xH_2O', '')}` });
      steps.push({ tex: `\\dfrac{M_1V_1}{${sc.a}} = \\dfrac{M_2V_2}{${sc.b}}`, text: `M1V1/${sc.a} = M2V2/${sc.b}` });
      steps.push({
        say: `M₁ = ${f4(mb)} M, V₁ = ${readingText(titre)} ml (titre), V₂ = ${exp.pipette} ml (pipette):`,
        tex: `M_2 = \\dfrac{${sc.b} \\times ${f4(mb)} \\times ${readingText(titre)}}{${sc.a} \\times ${exp.pipette}} = ${f4(part.value)}\\ \\text{M}`,
        result: true,
      });
    }
    if (part.kind === 'molar-mass') {
      const mf = get('m-flask').value;
      steps.push({ tex: `\\text{Molecular mass} = \\dfrac{\\text{strength (g L}^{-1})}{\\text{molarity}} = \\dfrac{${exp.flaskPerL}}{${f4(mf)}} = ${fx(part.value, 2)}\\ \\text{g mol}^{-1}`, result: true });
    }
    if (part.kind === 'x') {
      const mm = get('molar-mass').value;
      steps.push({ say: `Anhydrous part: ${sc.flask.mrSum}; each H₂O = 18.`, tex: `${sc.flask.mr} + 18x = ${fx(mm, 2)}` });
      steps.push({ tex: `x = \\dfrac{${fx(mm, 2)} - ${sc.flask.mr}}{18} = ${fx(part.value, 2)} \\approx ${Math.round(part.value)}`, result: true });
    }
    if (part.kind === 'gpl') {
      const mf = get('m-flask').value;
      steps.push({ say: `Molar mass of ${sc.flask.formula}:`, text: sc.flask.mrSum, tex: `${F} = ${sc.flask.mrSum.replace(/×/g, '\\times')}` });
      steps.push({ tex: `\\text{Strength} = \\text{molarity} \\times \\text{molar mass} = ${f4(mf)} \\times ${sc.flask.mr} = ${f4(part.value)}\\ \\text{g L}^{-1}`, result: true });
    }
    if (part.kind === 'purity') {
      const gpl = get('gpl').value;
      steps.push({ tex: `\\text{Percentage purity} = \\dfrac{\\text{strength found}}{\\text{strength of the impure sample}} \\times 100 = \\dfrac{${f4(gpl)}}{${exp.flaskPerL}} \\times 100 = ${fx(part.value, 2)}\\%`, result: true });
    }
    if (part.kind === 'ions') {
      const mf = get('m-flask').value;
      const s = sci(part.value);
      steps.push({
        say: `Each ${sc.flask.formula} gives ${sc.ion!.per} ${sc.ion!.name.replace(/s$/, '')}${sc.ion!.per > 1 ? 's' : ''}.`,
        tex: `\\text{Number} = ${f4(mf)} \\times ${sc.ion!.per} \\times 6.022 \\times 10^{23} = ${s.tex}`,
        text: `Number = ${f4(mf)} × ${sc.ion!.per} × 6.022 × 10^23 = ${s.text}`,
        result: true,
      });
    }
    return { part, steps };
  });
}

// Marks ---------------------------------------------------------------------------------------

export interface Marks {
  table: number;
  concordance: number;
  accuracy: number;
  parts: number[];
  total: number;
  notes: string[];
}

/**
 * Out of 7, as Question 1 is. ICSE doesn't publish its scheme, so this one is ours: the table
 * (readings and differences right) 1, concordant readings with the titre stated (not an average) 1,
 * the titre within 0.1 ml of the true one 1 (within 0.2, half), and 1 for each calculation.
 */
export function mark(exp: Experiment, rows: Row[], titreTyped: string, answers: string[]): Marks {
  const notes: string[] = [];
  const goodRows = rows.filter((r) => readingOk(r.a, r.trueA) && readingOk(r.b, r.trueB) && differenceOk(r));
  const table = rows.length >= 2 && goodRows.length === rows.length ? 1 : rows.length >= 2 && goodRows.length >= rows.length - 1 ? 0.5 : 0;
  if (table < 1) notes.push('Table: every reading must match the burette to 0.05 ml, and each difference must be B − A exactly.');
  const conc = concordant(rows);
  const titre = parseReading(titreTyped);
  let concordance = 0;
  if (conc && titre !== null && Math.abs(titre - conc.value) < 1e-9) concordance = 1;
  else if (!conc) notes.push('No two consecutive titres are exactly the same, so there is no concordant value.');
  else if (titre !== null) {
    const avg = averageOf(rows);
    notes.push(avg !== null && Math.abs(titre - avg) < 0.006 ? 'The titre stated is an average; only the concordant value is accepted.' : `The titre stated isn’t the concordant value (${readingText(conc.value)} ml).`);
  }
  const used = titre ?? conc?.value ?? null;
  let accuracy = 0;
  if (used !== null) {
    const off = Math.abs(used - exp.trueTitre);
    accuracy = off <= 0.1 + 1e-9 ? 1 : off <= 0.2 + 1e-9 ? 0.5 : 0;
    if (accuracy < 1) notes.push(`The titre is ${off.toFixed(2)} ml from the true value, ${exp.trueTitre.toFixed(2)} ml.`);
  }
  const parts = used === null ? partsFor(exp, exp.trueTitre).map(() => 0) : partsFor(exp, used).map((p, i) => (answerOk(p, answers[i] ?? '') ? 1 : 0));
  const total = table + concordance + accuracy + parts.reduce((s, x) => s + x, 0);
  return { table, concordance, accuracy, parts, total, notes };
}

export const PRACTICAL_RAM_TEXT = 'K = 39, Mn = 55, Fe = 56, S = 32, N = 14, Na = 23, Cl = 35.5, C = 12, O = 16, H = 1';
