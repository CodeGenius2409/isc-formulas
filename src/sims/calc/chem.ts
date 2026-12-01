// Chemistry for the v10 simulators: pH in every mode, concentration measures, gases, equilibria,
// rate laws, Arrhenius and Nernst. Pure functions, unit-tested with hand-checked values.

export const KW = 1e-14;
export const R = 8.314; // J K⁻¹ mol⁻¹
export const R_ATM = 0.0821; // L atm K⁻¹ mol⁻¹
export const F = 96500; // C mol⁻¹

const log10 = Math.log10;

export type PhMode = 'strong-acid' | 'strong-base' | 'weak-acid' | 'weak-base' | 'acid-buffer' | 'base-buffer' | 'salt-wa-sb' | 'salt-sa-wb' | 'salt-wa-wb' | 'dilution';

export interface PhResult {
  pH: number;
  h: number;
  oh: number;
  /** Degree of ionisation, for weak acids and bases. */
  alpha?: number;
  /** The √(KC) shortcut was close enough (α < 5%). */
  approx?: boolean;
}

const fromH = (h: number): PhResult => ({ pH: -log10(h), h, oh: KW / h });
const fromOH = (oh: number): PhResult => ({ pH: 14 + log10(oh), h: KW / oh, oh });

/**
 * A strong acid of concentration C. Water's own H⁺ is counted, so 10⁻⁸ M HCl is just acidic
 * (pH 6.98), not pH 8: [H⁺] solves h² − Ch − Kw = 0.
 */
export function strongAcid(C: number): PhResult {
  return fromH((C + Math.sqrt(C * C + 4 * KW)) / 2);
}

export function strongBase(C: number): PhResult {
  return fromOH((C + Math.sqrt(C * C + 4 * KW)) / 2);
}

/** A weak acid: α from Ostwald's law; [H⁺] = √(KaC) when α is small, else the quadratic. */
export function weakAcid(C: number, Ka: number): PhResult {
  const approxH = Math.sqrt(Ka * C);
  const alphaApprox = approxH / C;
  if (alphaApprox < 0.05) return { ...fromH(approxH), alpha: alphaApprox, approx: true };
  const x = (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * C)) / 2;
  return { ...fromH(x), alpha: x / C, approx: false };
}

export function weakBase(C: number, Kb: number): PhResult {
  const approxOH = Math.sqrt(Kb * C);
  const alphaApprox = approxOH / C;
  if (alphaApprox < 0.05) return { ...fromOH(approxOH), alpha: alphaApprox, approx: true };
  const x = (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * C)) / 2;
  return { ...fromOH(x), alpha: x / C, approx: false };
}

/** Henderson's equation for an acidic buffer: pH = pKa + log([salt]/[acid]). */
export function acidBuffer(pKa: number, salt: number, acid: number): PhResult {
  return fromH(10 ** -(pKa + log10(salt / acid)));
}

/** A basic buffer: pOH = pKb + log([salt]/[base]). */
export function baseBuffer(pKb: number, salt: number, base: number): PhResult {
  return fromOH(10 ** -(pKb + log10(salt / base)));
}

/** Salt hydrolysis, at 25 °C. */
export function saltPh(kind: 'salt-wa-sb' | 'salt-sa-wb' | 'salt-wa-wb', C: number, pKa: number, pKb: number): PhResult {
  const pH = kind === 'salt-wa-sb' ? 7 + pKa / 2 + log10(C) / 2 : kind === 'salt-sa-wb' ? 7 - pKb / 2 - log10(C) / 2 : 7 + pKa / 2 - pKb / 2;
  return fromH(10 ** -pH);
}

export interface Indicator {
  name: string;
  low: number;
  high: number;
  acid: string;
  base: string;
  acidColour: string;
  baseColour: string;
}

export const PH_INDICATORS: Indicator[] = [
  { name: 'Methyl orange', low: 3.1, high: 4.4, acid: 'red', base: 'yellow', acidColour: '#d7301f', baseColour: '#f2c12e' },
  { name: 'Phenolphthalein', low: 8.2, high: 10, acid: 'colourless', base: 'pink', acidColour: 'transparent', baseColour: '#e0468a' },
];

/** What an indicator looks like at this pH. */
export function indicatorAt(ind: Indicator, pH: number): { word: string; colour: string } {
  if (pH < ind.low) return { word: ind.acid, colour: ind.acidColour };
  if (pH > ind.high) return { word: ind.base, colour: ind.baseColour };
  return { word: `changing (${ind.acid} to ${ind.base})`, colour: `color-mix(in srgb, ${ind.acidColour === 'transparent' ? '#ffffff' : ind.acidColour}, ${ind.baseColour})` };
}

/** Universal indicator, roughly: red through orange, yellow, green, blue to violet. */
export function universalColour(pH: number): string {
  const stops: [number, [number, number, number]][] = [
    [0, [200, 30, 40]],
    [3, [235, 90, 40]],
    [5, [245, 200, 40]],
    [7, [80, 170, 70]],
    [9, [40, 130, 180]],
    [11, [60, 70, 170]],
    [14, [110, 40, 140]],
  ];
  const p = Math.min(14, Math.max(0, pH));
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [p0, c0] = stops[i - 1];
      const [p1, c1] = stops[i];
      const f = (p - p0) / (p1 - p0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return 'rgb(110, 40, 140)';
}

/* ---------- Concentrations ---------- */

export interface Solution {
  moles: number;
  molarity: number;
  molality: number;
  normality: number;
  massPercent: number;
  ppm: number;
  moleFraction: number;
  solutionMass: number;
  solventMass: number;
}

/** Mass m g of a solute (molar mass M, n-factor) made up to V mL of solution of density ρ g/mL, in water. */
export function solution(m: number, M: number, V: number, density: number, nFactor: number): Solution {
  const moles = m / M;
  const solutionMass = density * V;
  const solventMass = solutionMass - m;
  const water = solventMass / 18;
  return {
    moles,
    molarity: moles / (V / 1000),
    molality: moles / (solventMass / 1000),
    normality: (moles * nFactor) / (V / 1000),
    massPercent: (m / solutionMass) * 100,
    ppm: (m / solutionMass) * 1e6,
    moleFraction: moles / (moles + water),
    solutionMass,
    solventMass,
  };
}

/* ---------- Gases ---------- */

export const PRESSURE_UNITS = { atm: 1, kPa: 101.325, mmHg: 760 } as const;

/** PV = nRT with P in atm, V in L, T in K. */
export function idealPressure(n: number, T: number, V: number): number {
  return (n * R_ATM * T) / V;
}

/* ---------- Equilibrium ---------- */

export interface Reaction {
  id: string;
  /** Species and stoichiometric coefficients: negative for reactants. */
  species: { name: string; nu: number }[];
  /** Kc at the reference temperature, and ΔH in kJ/mol. */
  Kc: number;
  T: number;
  dH: number;
}

export const REACTIONS: Reaction[] = [
  { id: 'hi', species: [{ name: 'H₂', nu: -1 }, { name: 'I₂', nu: -1 }, { name: 'HI', nu: 2 }], Kc: 50, T: 717, dH: -9.5 },
  { id: 'nh3', species: [{ name: 'N₂', nu: -1 }, { name: 'H₂', nu: -3 }, { name: 'NH₃', nu: 2 }], Kc: 0.5, T: 673, dH: -92 },
  { id: 'n2o4', species: [{ name: 'N₂O₄', nu: -1 }, { name: 'NO₂', nu: 2 }], Kc: 4.6e-3, T: 298, dH: 57 },
];

export function quotient(r: Reaction, c: number[]): number {
  return r.species.reduce((q, s, i) => q * c[i] ** s.nu, 1);
}

/** The extent x (mol/L) that brings concentrations c to equilibrium with constant K: Q(c + νx) = K. */
export function equilibrate(r: Reaction, c: number[], K: number): number[] {
  // x runs between the limits that keep every concentration at or above zero.
  let lo = -Infinity;
  let hi = Infinity;
  r.species.forEach((s, i) => {
    const bound = -c[i] / s.nu;
    if (s.nu < 0) hi = Math.min(hi, bound);
    else lo = Math.max(lo, bound);
  });
  const f = (x: number) => Math.log(quotient(r, c.map((v, i) => Math.max(v + r.species[i].nu * x, 1e-300)))) - Math.log(K);
  let a = lo + 1e-15 * Math.max(1, Math.abs(lo));
  let b = hi - 1e-15 * Math.max(1, Math.abs(hi));
  for (let k = 0; k < 200; k++) {
    const m = (a + b) / 2;
    if (f(m) > 0) b = m;
    else a = m;
  }
  const x = (a + b) / 2;
  return c.map((v, i) => Math.max(0, v + r.species[i].nu * x));
}

/** K at another temperature, from van't Hoff: ln(K₂/K₁) = −ΔH/R (1/T₂ − 1/T₁). */
export function kAt(r: Reaction, T: number): number {
  return r.Kc * Math.exp(((-r.dH * 1000) / R) * (1 / T - 1 / r.T));
}

/** Kp = Kc(RT)^Δn, with R = 0.0821 for pressures in atm. */
export function kpOf(r: Reaction, Kc: number, T: number): { Kp: number; dn: number } {
  const dn = r.species.reduce((s, x) => s + x.nu, 0);
  return { Kp: Kc * (R_ATM * T) ** dn, dn };
}

/* ---------- Kinetics ---------- */

export type Order = 0 | 1 | 2;

/** [A] at time t for a zero, first or second order reaction. */
export function concAt(order: Order, A0: number, k: number, t: number): number {
  if (order === 0) return Math.max(0, A0 - k * t);
  if (order === 1) return A0 * Math.exp(-k * t);
  return A0 / (1 + k * A0 * t);
}

export function halfLife(order: Order, A0: number, k: number): number {
  return order === 0 ? A0 / (2 * k) : order === 1 ? Math.LN2 / k : 1 / (k * A0);
}

/* ---------- Arrhenius ---------- */

/** k = A e^(−Ea/RT), Ea in J/mol. */
export function arrhenius(A: number, Ea: number, T: number): number {
  return A * Math.exp(-Ea / (R * T));
}

/** The two-temperature form: log(k₂/k₁) = Ea/(2.303R) (1/T₁ − 1/T₂). */
export function rateRatio(Ea: number, T1: number, T2: number): number {
  return 10 ** ((Ea / (2.303 * R)) * (1 / T1 - 1 / T2));
}

/* ---------- Electrochemistry ---------- */

export const ELECTRODES = [
  { id: 'Mg', ion: 'Mg²⁺', metal: 'Mg', z: 2, E0: -2.37 },
  { id: 'Al', ion: 'Al³⁺', metal: 'Al', z: 3, E0: -1.66 },
  { id: 'Zn', ion: 'Zn²⁺', metal: 'Zn', z: 2, E0: -0.76 },
  { id: 'Fe', ion: 'Fe²⁺', metal: 'Fe', z: 2, E0: -0.44 },
  { id: 'Ni', ion: 'Ni²⁺', metal: 'Ni', z: 2, E0: -0.25 },
  { id: 'Pb', ion: 'Pb²⁺', metal: 'Pb', z: 2, E0: -0.13 },
  { id: 'Cu', ion: 'Cu²⁺', metal: 'Cu', z: 2, E0: 0.34 },
  { id: 'Ag', ion: 'Ag⁺', metal: 'Ag', z: 1, E0: 0.8 },
] as const;

export type Electrode = (typeof ELECTRODES)[number];

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/**
 * A cell of two metal electrodes: the one with the lower E° is the anode. n is the electrons in the
 * balanced equation; Q = [anode ion]^(n/z_a) / [cathode ion]^(n/z_c).
 */
export function cell(a: Electrode, b: Electrode, ca: number, cb: number): { anode: Electrode; cathode: Electrode; cAnode: number; cCathode: number; E0: number; n: number; Q: number; E: number; dG: number } {
  const [anode, cathode, cAnode, cCathode] = a.E0 <= b.E0 ? [a, b, ca, cb] : [b, a, cb, ca];
  const n = (anode.z * cathode.z) / gcd(anode.z, cathode.z);
  const E0 = cathode.E0 - anode.E0;
  const Q = cAnode ** (n / anode.z) / cCathode ** (n / cathode.z);
  const E = E0 - (0.0591 / n) * Math.log10(Q);
  return { anode, cathode, cAnode, cCathode, E0, n, Q, E, dG: -n * F * E };
}
