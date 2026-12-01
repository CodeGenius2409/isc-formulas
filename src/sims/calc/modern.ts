// Atoms, photons and nuclei for the v10 simulators. Pure functions, unit-tested with hand-checked values.

export const RYDBERG = 1.097e7; // m⁻¹
export const H = 6.63e-34; // J s
export const E_CHARGE = 1.6e-19; // C
export const C = 3e8; // m s⁻¹
export const H_EV = H / E_CHARGE; // eV s

/** Hydrogen (Bohr): energy of level n in eV, and the orbit's radius in nm. */
export function bohrLevel(n: number): { E: number; r: number } {
  return { E: -13.6 / (n * n), r: 0.0529 * n * n };
}

export const SERIES = ['Lyman', 'Balmer', 'Paschen', 'Brackett', 'Pfund'] as const;

/** A fall from level `upper` to `lower`: the photon's energy (eV) and wavelength (nm) by Rydberg's formula, and its series. */
export function transition(upper: number, lower: number): { dE: number; lambda: number; series: string; region: 'ultraviolet' | 'visible' | 'infrared' } {
  const dE = 13.6 * (1 / (lower * lower) - 1 / (upper * upper));
  const inv = RYDBERG * (1 / (lower * lower) - 1 / (upper * upper));
  const lambda = 1e9 / inv;
  return { dE, lambda, series: SERIES[lower - 1] ?? `n = ${lower}`, region: lambda < 380 ? 'ultraviolet' : lambda > 750 ? 'infrared' : 'visible' };
}

/** Einstein's photoelectric equation, with f in Hz and φ in eV. */
export function photoelectric(f: number, phi: number): { photon: number; kmax: number; stopping: number; f0: number; lambda0: number; emits: boolean } {
  const photon = H_EV * f;
  const kmax = photon - phi;
  const f0 = phi / H_EV;
  return { photon, kmax: Math.max(0, kmax), stopping: Math.max(0, kmax), f0, lambda0: C / f0, emits: kmax > 0 };
}

/** Radioactive decay: N = N₀e^(−λt), with λ = ln 2 / T½ and the mean life 1/λ. */
export function decay(N0: number, half: number, t: number): { lambda: number; N: number; activity: number; mean: number; halves: number } {
  const lambda = Math.LN2 / half;
  const N = N0 * Math.exp(-lambda * t);
  return { lambda, N, activity: lambda * N, mean: 1 / lambda, halves: t / half };
}

/** A repeatable random sequence (mulberry32), so a grid of nuclei decays the same way each time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
