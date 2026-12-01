// Alternating current and capacitors for the v10 simulators. Pure functions, unit-tested with
// hand-checked values.

export const EPS0 = 8.85e-12;

export interface LcrResult {
  XL: number;
  XC: number;
  Z: number;
  /** r.m.s. current, and the r.m.s. p.d. across each part. */
  I: number;
  VR: number;
  VL: number;
  VC: number;
  /** Phase of the supply voltage ahead of the current, in radians: + inductive, − capacitive. */
  phi: number;
  powerFactor: number;
  power: number;
  f0: number;
  Q: number;
  bandwidth: number;
  /** The half-power frequencies, where I = I₀/√2. */
  f1: number;
  f2: number;
  nature: 'inductive' | 'capacitive' | 'resistive';
}

/** A series LCR circuit on an r.m.s. supply V at frequency f. */
export function lcr(R: number, L: number, C: number, V: number, f: number): LcrResult {
  const w = 2 * Math.PI * f;
  const XL = w * L;
  const XC = 1 / (w * C);
  const Z = Math.hypot(R, XL - XC);
  const I = V / Z;
  const phi = Math.atan2(XL - XC, R);
  const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
  const Q = Math.sqrt(L / C) / R;
  const a = R / (2 * L);
  const root = Math.sqrt(a * a + 1 / (L * C));
  const f1 = (root - a) / (2 * Math.PI);
  const f2 = (root + a) / (2 * Math.PI);
  const rel = Math.abs(XL - XC) / Math.max(XL, XC);
  return {
    XL,
    XC,
    Z,
    I,
    VR: I * R,
    VL: I * XL,
    VC: I * XC,
    phi,
    powerFactor: R / Z,
    power: V * I * (R / Z),
    f0,
    Q,
    bandwidth: f2 - f1,
    f1,
    f2,
    nature: rel < 1e-3 ? 'resistive' : XL > XC ? 'inductive' : 'capacitive',
  };
}

/**
 * A parallel-plate capacitor of area A and separation d, with a slab of dielectric constant K and
 * thickness t pushed a fraction `inserted` of the way in. The part with the slab is ε₀A/(d − t + t/K),
 * the part without ε₀A/d, side by side (in parallel).
 */
export function plateCapacitance(A: number, d: number, K: number, t: number, inserted: number): number {
  const th = Math.min(Math.max(t, 0), d);
  const x = Math.min(Math.max(inserted, 0), 1);
  return EPS0 * A * ((1 - x) / d + x / (d - th + th / K));
}

/** Two or three capacitors in series or parallel across V: the equivalent, and each one's charge and p.d. */
export function combine(caps: number[], arrangement: 'series' | 'parallel', V: number): { C: number; Q: number; each: { C: number; Q: number; V: number; U: number }[]; U: number } {
  if (arrangement === 'parallel') {
    const C = caps.reduce((s, c) => s + c, 0);
    return { C, Q: C * V, U: 0.5 * C * V * V, each: caps.map((c) => ({ C: c, Q: c * V, V, U: 0.5 * c * V * V })) };
  }
  const C = 1 / caps.reduce((s, c) => s + 1 / c, 0);
  const Q = C * V;
  return { C, Q, U: 0.5 * C * V * V, each: caps.map((c) => ({ C: c, Q, V: Q / c, U: (0.5 * Q * Q) / c })) };
}
