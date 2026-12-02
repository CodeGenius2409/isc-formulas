// Oscillations and waves for the v10 simulators: SHM of a spring or a pendulum, beats, and the
// harmonics of strings and pipes. Pure functions, unit-tested with hand-checked values.

export interface ShmAt {
  x: number;
  v: number;
  a: number;
}

/** x = A sin(ωt + φ), v = Aω cos(ωt + φ), a = −ω²x. */
export function shmAt(A: number, omega: number, phase: number, t: number): ShmAt {
  const th = omega * t + phase;
  const x = A * Math.sin(th);
  return { x, v: A * omega * Math.cos(th), a: -omega * omega * x };
}

/** ω for a spring, √(k/m), or a simple pendulum, √(g/L). */
export function omegaOf(mode: 'spring' | 'pendulum', p: { k: number; m: number; L: number; g: number }): number {
  return mode === 'pendulum' ? Math.sqrt(p.g / p.L) : Math.sqrt(p.k / p.m);
}

/** Kinetic and potential energy at displacement x: ½mω²(A² − x²) and ½mω²x². */
export function shmEnergy(m: number, omega: number, A: number, x: number): { ke: number; pe: number; total: number } {
  const c = 0.5 * m * omega * omega;
  return { ke: c * (A * A - x * x), pe: c * x * x, total: c * A * A };
}

/** The beat frequency of two notes, |f₁ − f₂|, and the beat period. */
export function beats(f1: number, f2: number): { fBeat: number; period: number } {
  const fBeat = Math.abs(f1 - f2);
  return { fBeat, period: fBeat === 0 ? Infinity : 1 / fBeat };
}

export type Column = 'string' | 'open' | 'closed';

/**
 * The nth mode of a string fixed at both ends or an open pipe (λ = 2L/n, every harmonic), or a pipe
 * closed at one end (only odd harmonics: the nth allowed mode is the (2n − 1)th harmonic, λ = 4L/(2n − 1)).
 */
export function mode(column: Column, L: number, v: number, n: number): { harmonic: number; lambda: number; f: number; nodes: number; antinodes: number } {
  if (column === 'closed') {
    const harmonic = 2 * n - 1;
    const lambda = (4 * L) / harmonic;
    return { harmonic, lambda, f: v / lambda, nodes: n, antinodes: n };
  }
  const lambda = (2 * L) / n;
  // A string has nodes at both ends; an open pipe has antinodes at both ends.
  return column === 'string'
    ? { harmonic: n, lambda, f: v / lambda, nodes: n + 1, antinodes: n }
    : { harmonic: n, lambda, f: v / lambda, nodes: n, antinodes: n + 1 };
}

/** The speed of a transverse wave on a string, √(T/μ). */
export function stringSpeed(tension: number, mu: number): number {
  return Math.sqrt(tension / mu);
}
