// The vernier caliper and the screw gauge (v11), worked in whole micrometres so every reading is exact:
// a vernier's least count is 1000/N µm (100, 50 or 20 µm) and a screw gauge's is pitch/N µm (5, 10 or
// 20 µm), so a reading is always a whole number of least counts and never a floating-point sum.
// The drawing and the checks both read their numbers from here, so what is drawn is what is marked.

export type VernierN = 10 | 20 | 50;
export type ScrewPitch = 500 | 1000;
export type ScrewN = 50 | 100;

export const VERNIER_NS: readonly VernierN[] = [10, 20, 50];

/** A vernier's least count in µm: 1 MSD − 1 VSD = 1 mm/N, with N VSD = (N − 1) MSD. */
export function vernierLC(n: VernierN): number {
  return 1000 / n;
}

/** A screw gauge's least count in µm: pitch/N. */
export function screwLC(pitch: ScrewPitch, n: ScrewN): number {
  return pitch / n;
}

/** Throws unless x is a whole number of least counts: the drawing could not show it otherwise. */
function units(x: number, lc: number): number {
  const u = x / lc;
  if (!Number.isInteger(x) || !Number.isInteger(u)) throw new Error(`${x} µm is not a whole number of ${lc} µm least counts`);
  return u;
}

/**
 * Reading a vernier whose zero stands at R µm on the main scale: the main scale reading is the last
 * millimetre mark before the vernier zero (negative when the zero is left of the main zero), and the
 * vernier division that lines up with a main-scale mark is the vernier scale coincidence.
 */
export function vernierRead(R: number, n: VernierN): { msr: number; vsc: number; mark: number } {
  const u = units(R, vernierLC(n));
  const msr = Math.floor(u / n);
  const vsc = u - msr * n;
  // Vernier line i stands at R + i(N − 1)/N mm, so line vsc meets the main mark msr + vsc.
  return { msr, vsc, mark: msr + vsc };
}

/** A screw gauge's reading t µm as its scales show it: the last pitch mark uncovered, and the circular division on the line. */
export function screwRead(t: number, pitch: ScrewPitch, n: ScrewN): { psr: number; csr: number } {
  const u = units(t, screwLC(pitch, n));
  const turns = Math.floor(u / n);
  return { psr: turns * pitch, csr: u - turns * n };
}

export type ZeroSide = 'none' | 'positive' | 'negative';

export const zeroSide = (z: number): ZeroSide => (z > 0 ? 'positive' : z < 0 ? 'negative' : 'none');

/**
 * A vernier's zero error, read as ISC does with the jaws closed: the vernier zero right of the main zero
 * is a positive error, +n × LC; left of it, a negative error, −(N − n) × LC; n is the coinciding division.
 */
export function vernierZero(z: number, n: VernierN): { side: ZeroSide; coinciding: number; value: number } {
  const { vsc } = vernierRead(z, n);
  const lc = vernierLC(n);
  if (z === 0) return { side: 'none', coinciding: 0, value: 0 };
  return z > 0 ? { side: 'positive', coinciding: vsc, value: vsc * lc } : { side: 'negative', coinciding: vsc, value: -(n - vsc) * lc };
}

/**
 * A screw gauge's zero error with the faces touching: the circular scale's zero below the reference line
 * is a positive error, +n × LC; above it, a negative error, −(N − n) × LC; n is the division on the line.
 */
export function screwZero(z: number, pitch: ScrewPitch, n: ScrewN): { side: ZeroSide; onLine: number; value: number } {
  const { csr } = screwRead(z, pitch, n);
  const lc = screwLC(pitch, n);
  if (z === 0) return { side: 'none', onLine: 0, value: 0 };
  return z > 0 ? { side: 'positive', onLine: csr, value: csr * lc } : { side: 'negative', onLine: csr, value: -(n - csr) * lc };
}

/** The decimal places a least count gives a reading in mm: 0.1 → 1, 0.05 and 0.01 → 2, 0.005 → 3. */
export function decimalsFor(lc: number): number {
  for (let d = 0; d <= 3; d++) if (lc % 10 ** (3 - d) === 0) return d;
  return 3;
}

/** µm as a millimetre value with the given decimal places, exactly, with a true minus sign: −0.30. */
export function mmText(um: number, places: number): string {
  if (!Number.isInteger(um)) throw new Error(`${um} µm is not whole`);
  const sign = um < 0 ? '−' : '';
  const a = Math.abs(um);
  const whole = Math.floor(a / 1000);
  const frac = String(a % 1000).padStart(3, '0');
  if (places < 3 && Number(frac.slice(places)) !== 0) throw new Error(`${um} µm needs more than ${places} places`);
  return places === 0 ? `${sign}${whole}` : `${sign}${whole}.${frac.slice(0, places)}`;
}

/** µm as centimetres, one more place than in mm: 19.40 mm → 1.940 cm. */
export function cmText(um: number, mmPlaces: number): string {
  const places = mmPlaces + 1;
  const step = 10 ** (4 - places);
  const a = Math.abs(um);
  if (!Number.isInteger(um) || a % step !== 0) throw new Error(`${um} µm needs more than ${places} places in cm`);
  const digits = String(a / step).padStart(places + 1, '0');
  return `${um < 0 ? '−' : ''}${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

/**
 * What a student typed, in mm, as whole µm and the decimal places written, without floating point.
 * "−0.3", "-0.30", "+0.05", "19.4" are read; anything else, or finer than 1 µm, is null.
 */
export function parseMm(text: string): { um: number; places: number } | null {
  const m = /^\s*([+\-−]?)(\d+)(?:\.(\d{0,3}))?\s*$/.exec(text.replace(',', '.'));
  if (!m) return null;
  const frac = (m[3] ?? '').padEnd(3, '0');
  const um = Number(m[2]) * 1000 + Number(frac);
  return { um: m[1] === '-' || m[1] === '−' ? -um : um, places: (m[3] ?? '').length };
}

/** A whole number a student typed (a division), or null. */
export function parseWhole(text: string): number | null {
  const m = /^\s*(\d{1,3})\s*$/.exec(text);
  return m ? Number(m[1]) : null;
}

/* ---------- Random set-ups for Practice and Exam, from a seed so a link reproduces them ---------- */

/** A small, fast, seeded generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const between = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

export type VernierObject = 'sphere' | 'cylinder' | 'ring' | 'beaker';
export type ScrewObject = 'wire' | 'sheet';

/** How each object is measured, and its size in Learn, in µm: a whole number of every vernier's least count. */
export const VERNIER_OBJECTS: Record<VernierObject, { name: string; measure: string; jaws: 'outer' | 'inner' | 'depth'; learn: number; range: [number, number] }> = {
  sphere: { name: 'Sphere (a pendulum bob)', measure: 'diameter', jaws: 'outer', learn: 19_400, range: [12_000, 30_000] },
  cylinder: { name: 'Cylinder', measure: 'diameter', jaws: 'outer', learn: 25_300, range: [15_000, 40_000] },
  ring: { name: 'Ring', measure: 'inner diameter', jaws: 'inner', learn: 31_700, range: [20_000, 45_000] },
  beaker: { name: 'Beaker', measure: 'depth', jaws: 'depth', learn: 48_500, range: [35_000, 70_000] },
};

export const SCREW_OBJECTS: Record<ScrewObject, { name: string; measure: string; learn: number; range: [number, number] }> = {
  wire: { name: 'Wire', measure: 'diameter', learn: 820, range: [300, 1_600] },
  sheet: { name: 'Thin sheet', measure: 'thickness', learn: 1_240, range: [200, 2_400] },
};

/** Readings at different places on an object: each a little off, and adding to nothing, so the mean is the object's true size. */
const SPREADS: readonly (readonly number[])[] = [
  [0, 1, -1, 0],
  [1, 0, 0, -1],
  [1, 1, -1, -1],
  [-1, 0, 1, 0],
  [0, -1, 0, 1],
  [2, -1, -1, 0],
];

export interface VernierSetup {
  object: VernierObject;
  size: number;
  zero: number;
  /** The size at each of the four places an exam reading is taken. */
  places: number[];
}

/** A random object and zero error for a vernier with N divisions. */
export function vernierSetup(seed: number, n: VernierN, object?: VernierObject): VernierSetup {
  const r = rng(seed * 7919 + n);
  const lc = vernierLC(n);
  const obj = object ?? pick(r, ['sphere', 'cylinder', 'ring', 'beaker'] as const);
  const [lo, hi] = VERNIER_OBJECTS[obj].range;
  const size = between(r, lo / lc, hi / lc) * lc;
  const sign = pick(r, [1, -1, 1, -1, 0] as const);
  const zero = sign * between(r, 1, Math.floor(n / 2)) * lc;
  const spread = pick(r, SPREADS);
  return { object: obj, size, zero, places: spread.map((d) => size + d * lc) };
}

export interface ScrewSetup {
  object: ScrewObject;
  size: number;
  zero: number;
  places: number[];
}

export function screwSetup(seed: number, pitch: ScrewPitch, n: ScrewN, object?: ScrewObject): ScrewSetup {
  const r = rng(seed * 104729 + pitch + n);
  const lc = screwLC(pitch, n);
  const obj = object ?? pick(r, ['wire', 'sheet'] as const);
  const [lo, hi] = SCREW_OBJECTS[obj].range;
  const size = between(r, lo / lc, hi / lc) * lc;
  const sign = pick(r, [1, -1, 1, -1, 0] as const);
  const zero = sign * between(r, 1, Math.min(8, n / 5)) * lc;
  const spread = pick(r, SPREADS);
  return { object: obj, size, zero, places: spread.map((d) => size + d * lc) };
}

/* ---------- Moving the instruments ---------- */

/**
 * Where the sliding jaw can go: the gap between the jaws in µm, a whole number of least counts, from
 * 0 to the end of the scale, and never through the object (outer jaws stop at its diameter, inner jaws
 * at the ring's inside, the depth rod at the beaker's bottom).
 */
export function clampGap(gap: number, lc: number, object: { jaws: 'outer' | 'inner' | 'depth'; size: number } | null, max = 150_000): number {
  let g = Math.round(gap / lc) * lc;
  g = Math.max(0, Math.min(max, g));
  if (object) {
    if (object.jaws === 'outer') g = Math.max(object.size, g);
    else g = Math.min(object.size, g);
  }
  return g;
}

/** The gap is closed on the object: the jaws touch it. */
export const touching = (gap: number, object: { size: number } | null) => (object ? gap === object.size : gap === 0);

/**
 * The screw gauge turned to a new scale reading. Its thread has a little play (backlash): after the turn
 * is reversed, the thimble moves `play` least counts before the spindle follows. `lag` is how far the
 * thimble is ahead of the spindle now (0 when it was last turned to close, up to `play` after opening).
 * The spindle stops on the object (or the anvil) however far the thimble is turned to close.
 */
export function turnScrew(
  state: { t: number; lag: number },
  target: number,
  opts: { lc: number; zero: number; size: number | null; play: number; max: number },
): { t: number; lag: number } {
  const { lc, zero, play } = opts;
  const floor = (opts.size ?? 0) + zero;
  let t = Math.round(target / lc) * lc;
  t = Math.min(opts.max + zero, t);
  let lag = state.lag;
  if (t > state.t) {
    // Opening: the play is taken up first, then the spindle moves back with the thimble.
    lag = Math.min(play * lc, lag + (t - state.t));
  } else if (t < state.t) {
    // Closing: the thimble catches up with the spindle first.
    lag = Math.max(0, lag - (state.t - t));
    // The spindle (at t − lag) cannot pass the object; with no lag left, nor can the thimble.
    if (t - lag < floor) {
      t = floor + lag;
    }
  }
  return { t, lag };
}

/** Where the screw gauge's spindle face is, in µm from the anvil: the thimble's reading less its play and the zero error. */
export const spindleGap = (t: number, lag: number, zero: number) => t - lag - zero;

/* ---------- Results the Exam table asks for ---------- */

/** The volume of a sphere of diameter d µm, in cm³. */
export function sphereVolumeCm3(dUm: number): number {
  const dCm = dUm / 10_000;
  return (Math.PI * dCm ** 3) / 6;
}

/** The percentage error in a wire's cross-section: ΔA/A × 100 = 2 Δd/d × 100, with Δd the least count. */
export function areaPercentError(dUm: number, lc: number): number {
  return ((2 * lc) / dUm) * 100;
}

/** x to s significant figures, as text with trailing zeros kept: 0.0240, 3.82. */
export function sigText(x: number, s: number): string {
  if (x === 0) return (0).toFixed(Math.max(0, s - 1));
  const p = Math.floor(Math.log10(Math.abs(x)));
  const places = s - 1 - p;
  if (places >= 0) return x.toFixed(places);
  const f = 10 ** -places;
  return String(Math.round(x / f) * f);
}

/** The significant figures written in a typed number: "3.80" → 3, "0.024" → 2, "19.40" → 4. */
export function sigFigsOf(text: string): number {
  const t = text.trim().replace(/^[+\-−]/, '');
  const digits = t.replace('.', '').replace(/^0+/, '');
  if (!t.includes('.')) return digits.replace(/0+$/, '').length || 1;
  return digits.length || 1;
}
