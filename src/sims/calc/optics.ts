// Refraction and interference for the v10 simulators. Pure functions, unit-tested with hand-checked values.

const DEG = Math.PI / 180;
export const C_LIGHT = 3e8;

export interface Refraction {
  /** The angle of refraction in degrees, or null for total internal reflection. */
  r: number | null;
  /** The critical angle in degrees, when the light goes into a less dense medium. */
  critical: number | null;
  tir: boolean;
  /** Exactly at the critical angle: the refracted ray runs along the surface. */
  grazing: boolean;
}

/** Snell's law, n₁ sin i = n₂ sin r, with total internal reflection past the critical angle. */
export function refract(n1: number, n2: number, iDeg: number): Refraction {
  const critical = n1 > n2 ? Math.asin(n2 / n1) / DEG : null;
  const s = (n1 * Math.sin(iDeg * DEG)) / n2;
  // Within a hair of the critical angle counts as at it, so a typed i_c shows the grazing ray.
  if (critical != null && Math.abs(iDeg - critical) < 1e-6) return { r: 90, critical, tir: false, grazing: true };
  if (s > 1) return { r: null, critical, tir: true, grazing: false };
  const r = Math.asin(s) / DEG;
  return { r, critical, tir: false, grazing: r > 90 - 1e-6 };
}

/** Real and apparent depth seen from above, near the normal: n = real/apparent. */
export function apparentDepth(real: number, n: number): { apparent: number; shift: number } {
  const apparent = real / n;
  return { apparent, shift: real - apparent };
}

/** Young's double slit: the fringe width and the positions of the nth bright and dark fringes (same units as D and λ/d). */
export function ydse(lambda: number, d: number, D: number, n: number): { beta: number; bright: number; dark: number; angular: number } {
  const beta = (lambda * D) / d;
  return { beta, bright: n * beta, dark: ((2 * n - 1) * beta) / 2, angular: lambda / d };
}

/** Relative intensity at y on the screen, 0 to 1: cos²(π d y / λD). */
export function ydseIntensity(y: number, lambda: number, d: number, D: number): number {
  const c = Math.cos((Math.PI * d * y) / (lambda * D));
  return c * c;
}

/** The colour of light of wavelength nm, roughly, as an rgb() string; null outside the visible range. */
export function wavelengthColor(nm: number): string | null {
  if (nm < 380 || nm > 750) return null;
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm < 440) [r, g, b] = [-(nm - 440) / 60, 0, 1];
  else if (nm < 490) [r, g, b] = [0, (nm - 440) / 50, 1];
  else if (nm < 510) [r, g, b] = [0, 1, -(nm - 510) / 20];
  else if (nm < 580) [r, g, b] = [(nm - 510) / 70, 1, 0];
  else if (nm < 645) [r, g, b] = [1, -(nm - 645) / 65, 0];
  else [r, g, b] = [1, 0, 0];
  // Dimmer towards the ends of the visible range.
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (750 - nm)) / 50 : 1;
  const c = (v: number) => Math.round(255 * (v * f) ** 0.8);
  return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
}
