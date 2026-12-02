// Mechanics for the Atwood machine, the inclined plane and collisions. Pure functions, tested by hand
// against worked answers in tests/unit/v10-physics.test.ts. SI units throughout.

const RAD = Math.PI / 180;

// ---------------------------------------------------------------------------------------------
// Connected bodies

export interface AtwoodResult {
  /** Size of the acceleration, m s⁻². */
  a: number;
  /** Tension in the string, N. */
  T: number;
  /** Which way it goes: m₁ falls, m₂ falls, or nothing moves. */
  moves: 'm1' | 'm2' | 'none';
}

/** Two masses hanging over one light, smooth pulley. */
export function atwood(m1: number, m2: number, g: number): AtwoodResult {
  const a = (Math.abs(m1 - m2) * g) / (m1 + m2);
  const T = (2 * m1 * m2 * g) / (m1 + m2);
  return { a, T, moves: m1 > m2 ? 'm1' : m2 > m1 ? 'm2' : 'none' };
}

export interface TableResult {
  a: number;
  T: number;
  /** The friction on the block on the table, N: limiting (μN) when it slides, just enough when it doesn't. */
  f: number;
  /** Normal reaction on the block on the table. */
  N: number;
  moves: boolean;
  /** The largest friction can be, μm₁g. */
  limit: number;
}

/**
 * m₁ on a horizontal table (coefficient of friction μ), joined over a pulley at the edge to m₂ hanging.
 * μ is taken as both the static and the kinetic coefficient, as ISC problems give one μ.
 */
export function tableAtwood(m1: number, m2: number, mu: number, g: number): TableResult {
  const N = m1 * g;
  const limit = mu * N;
  const pull = m2 * g;
  if (pull <= limit + 1e-12) return { a: 0, T: pull, f: pull, N, moves: false, limit };
  const a = ((m2 - mu * m1) * g) / (m1 + m2);
  const T = (m1 * m2 * g * (1 + mu)) / (m1 + m2);
  return { a, T, f: limit, N, moves: true, limit };
}

// ---------------------------------------------------------------------------------------------
// The inclined plane

export type SlopeMotion = 'down' | 'up' | 'rest';

export interface SlopeInput {
  /** Angle of the slope, degrees. */
  deg: number;
  mu: number;
  m: number;
  g: number;
  /** An applied force, N, at `phi` degrees above the slope, pulling up the slope. */
  F: number;
  phi: number;
  /** What the block is doing: sliding down, pushed up (moving up the slope), or held at rest. */
  motion: SlopeMotion;
}

export interface SlopeResult {
  /** mg sin θ and mg cos θ, N. */
  along: number;
  across: number;
  /** Normal reaction, N. Below zero means the push would lift the block off the slope. */
  N: number;
  /** Friction, N, as a signed component up the slope (+) or down it (−). */
  f: number;
  /** μN, the most friction can be. */
  limit: number;
  /** Acceleration up the slope (+) or down it (−), m s⁻². 0 when the block stays at rest. */
  a: number;
  /** The block slides (or keeps moving) rather than staying put. */
  moving: boolean;
  /** For "at rest": the friction needed to hold it, signed up the slope. */
  needed: number;
  /** Angle of repose, tan⁻¹ μ, in degrees. */
  repose: number;
  liftsOff: boolean;
}

export function slope(p: SlopeInput): SlopeResult {
  const th = p.deg * RAD;
  const ph = p.phi * RAD;
  const along = p.m * p.g * Math.sin(th);
  const across = p.m * p.g * Math.cos(th);
  const N = across - p.F * Math.sin(ph);
  const liftsOff = N < -1e-9;
  const Nn = Math.max(0, N);
  const limit = p.mu * Nn;
  // Everything but friction, up the slope positive.
  const D = p.F * Math.cos(ph) - along;
  const repose = Math.atan(p.mu) / RAD;
  const needed = -D;
  if (p.motion === 'rest') {
    const holds = Math.abs(needed) <= limit + 1e-9;
    if (holds) return { along, across, N, f: needed, limit, a: 0, moving: false, needed, repose, liftsOff };
    // Friction can't hold it: it slides the way the rest of the forces push, with friction at its limit against it.
    const f = D > 0 ? -limit : limit;
    return { along, across, N, f, limit, a: (D + f) / p.m, moving: true, needed, repose, liftsOff };
  }
  if (p.motion === 'down') {
    // Moving down the slope: kinetic friction acts up it.
    const f = limit;
    const a = (D + f) / p.m;
    return { along, across, N, f, limit, a, moving: true, needed, repose, liftsOff };
  }
  // Moving up the slope: kinetic friction acts down it.
  const f = -limit;
  return { along, across, N, f, limit, a: (D + f) / p.m, moving: true, needed, repose, liftsOff };
}

/** Whether a block released from rest (no applied force) slides: tan θ > μ. */
export function slidesFromRest(deg: number, mu: number): boolean {
  return Math.tan(deg * RAD) > mu + 1e-12;
}

// ---------------------------------------------------------------------------------------------
// Collisions in one dimension

export type CollisionKind = 'elastic' | 'inelastic' | 'restitution';

export interface CollisionResult {
  v1: number;
  v2: number;
  /** Coefficient of restitution used: 1 elastic, 0 perfectly inelastic. */
  e: number;
  pBefore: number;
  pAfter: number;
  keBefore: number;
  keAfter: number;
  /** Kinetic energy turned to other forms, J. */
  keLost: number;
  /** They actually meet: the one behind is faster. */
  meet: boolean;
  /** Impulse on body 2 (= −impulse on body 1), N s. */
  impulse: number;
}

/**
 * Head-on collision on a line. Velocities are positive to the right. With the coefficient of restitution
 * e, v₂ − v₁ = −e(u₂ − u₁); e = 1 is elastic and e = 0 perfectly inelastic (they move together).
 * A wall is m₂ = Infinity with u₂ = 0.
 */
export function collide(m1: number, u1: number, m2: number, u2: number, e: number): CollisionResult {
  const meet = u1 > u2;
  let v1: number;
  let v2: number;
  if (!Number.isFinite(m2)) {
    // An immovable wall: body 1 rebounds with e times its speed, the wall stays put.
    v1 = meet ? -e * u1 + (1 + e) * u2 : u1;
    v2 = u2;
  } else if (!meet) {
    v1 = u1;
    v2 = u2;
  } else {
    v1 = (m1 * u1 + m2 * u2 - m2 * e * (u1 - u2)) / (m1 + m2);
    v2 = (m1 * u1 + m2 * u2 + m1 * e * (u1 - u2)) / (m1 + m2);
  }
  const finite2 = Number.isFinite(m2);
  const pBefore = m1 * u1 + (finite2 ? m2 * u2 : 0);
  const pAfter = m1 * v1 + (finite2 ? m2 * v2 : 0);
  const keBefore = 0.5 * m1 * u1 * u1 + (finite2 ? 0.5 * m2 * u2 * u2 : 0);
  const keAfter = 0.5 * m1 * v1 * v1 + (finite2 ? 0.5 * m2 * v2 * v2 : 0);
  return { v1, v2, e, pBefore, pAfter, keBefore, keAfter, keLost: keBefore - keAfter, meet, impulse: m1 * (u1 - v1) };
}

export function restitutionOf(kind: CollisionKind, e: number): number {
  return kind === 'elastic' ? 1 : kind === 'inelastic' ? 0 : Math.min(1, Math.max(0, e));
}

/** Two springs: in series 1/k = 1/k₁ + 1/k₂, in parallel k = k₁ + k₂; one spring is just k₁. */
export function effectiveK(mode: string, k1: number, k2: number): number {
  return mode === 'series' ? (k1 * k2) / (k1 + k2) : mode === 'parallel' ? k1 + k2 : k1;
}
