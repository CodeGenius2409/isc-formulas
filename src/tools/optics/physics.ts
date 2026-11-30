// Ray optics for the bench. The New Cartesian sign convention, as the book and the solver use it:
// distances measured from the optical centre or pole, positive in the direction light travels
// (left to right), negative against it. A real object to the left has u < 0.
//   Lens:   1/v − 1/u = 1/f,  m = v/u,   f > 0 convex, f < 0 concave
//   Mirror: 1/v + 1/u = 1/f,  m = −v/u,  f < 0 concave, f > 0 convex, R = 2f
// The working is exact (mathjs fractions), then rounded for the readouts.
// fraction.js is the class mathjs's Fraction is; importing it directly keeps mathjs's internals out of the tools' chunks.
import Fraction from 'fraction.js';
import type { Step } from '../shared/Working';

export type ElementKind = 'convex-lens' | 'concave-lens' | 'concave-mirror' | 'convex-mirror' | 'plane-mirror';

export const ELEMENT_NAMES: Record<ElementKind, string> = {
  'convex-lens': 'Convex lens',
  'concave-lens': 'Concave lens',
  'concave-mirror': 'Concave mirror',
  'convex-mirror': 'Convex mirror',
  'plane-mirror': 'Plane mirror',
};

export const isMirror = (k: ElementKind) => k.endsWith('mirror');
export const isLens = (k: ElementKind) => k.endsWith('lens');

/** The signed focal length for a kind, from the size the student sets. */
export function signedF(kind: ElementKind, size: number): number {
  if (kind === 'plane-mirror') return Infinity;
  return kind === 'convex-lens' || kind === 'convex-mirror' ? Math.abs(size) : -Math.abs(size);
}

export interface Image {
  /** Image distance from the element, signed; Infinity when the rays come out parallel. */
  v: number;
  m: number;
  real: boolean;
  atInfinity: boolean;
}

const EPS = 1e-9;

export function image(kind: ElementKind, u: number, f: number): Image {
  if (kind === 'plane-mirror') return { v: -u, m: 1, real: false, atInfinity: false };
  if (isLens(kind)) {
    const inv = 1 / f + 1 / u;
    if (Math.abs(inv) < EPS) return { v: Infinity, m: Infinity, real: true, atInfinity: true };
    const v = 1 / inv;
    // A lens forms a real image on the far side, where v > 0.
    return { v, m: v / u, real: v > 0, atInfinity: false };
  }
  const inv = 1 / f - 1 / u;
  if (Math.abs(inv) < EPS) return { v: Infinity, m: Infinity, real: true, atInfinity: true };
  const v = 1 / inv;
  // A mirror's real image is in front of it, on the side the light returns to: v < 0.
  return { v, m: -v / u, real: v < 0, atInfinity: false };
}

export function nature(img: Image): string {
  if (img.atInfinity) return 'At infinity: the rays come out parallel, so no image forms.';
  const size = Math.abs(Math.abs(img.m) - 1) < 1e-6 ? 'same size' : Math.abs(img.m) > 1 ? 'magnified' : 'diminished';
  return `${img.real ? 'Real' : 'Virtual'}, ${img.m < 0 ? 'inverted' : 'upright'}, ${size}`;
}

/** Where the object is, in the words a textbook table uses. */
export function objectZone(kind: ElementKind, u: number, f: number): string {
  if (kind === 'plane-mirror') return 'In front of the mirror';
  const d = Math.abs(u);
  const F = Math.abs(f);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const two = isLens(kind) ? '2F' : 'C';
  if (kind === 'concave-lens' || kind === 'convex-mirror') return 'Anywhere in front';
  if (near(d, 2 * F)) return `At ${two}`;
  if (d > 2 * F) return `Beyond ${two}`;
  if (near(d, F)) return 'At F';
  if (d > F) return `Between F and ${two}`;
  return isLens(kind) ? 'Between F and the optical centre' : 'Between F and the pole';
}

// Exact working ----------------------------------------------------------------------------------

const Q = (x: number) => new Fraction(Number(x.toFixed(6)) as never);
const fracTex = (x: Fraction) => {
  const neg = x.s < 0n && x.n !== 0n;
  const body = x.d === 1n ? `${x.n}` : `\\frac{${x.n}}{${x.d}}`;
  return neg ? `-${body}` : body;
};
const paren = (x: Fraction) => (x.s < 0n ? `(${fracTex(x)})` : fracTex(x));
const r2 = (x: number) => String(Number(x.toFixed(2))).replace('-', '−');

/** The lens or mirror formula with the student's numbers, then m, then the nature. */
export function working(kind: ElementKind, u: number, f: number): Step[] {
  const img = image(kind, u, f);
  const U = Q(u);
  if (kind === 'plane-mirror') {
    return [
      { say: 'A plane mirror forms the image as far behind it as the object is in front:', tex: `v=-u=-(${fracTex(U)})=${fracTex(U.neg())}\\text{ cm}`, text: `v = −u = ${r2(-u)} cm`, result: true },
      { say: 'Magnification:', tex: 'm=-\\frac{v}{u}=1', text: 'm = 1' },
      { say: 'Virtual, upright and the same size.', result: true },
    ];
  }
  const F = Q(f);
  const lens = isLens(kind);
  const steps: Step[] = [
    { say: 'Using the New Cartesian sign convention, with distances from the ' + (lens ? 'optical centre' : 'pole') + ':', tex: `u=${fracTex(U)}\\text{ cm},\\quad f=${fracTex(F)}\\text{ cm}${lens ? '' : `,\\quad R=2f=${fracTex(F.mul(new Fraction(2)))}\\text{ cm}`}` },
    { say: lens ? 'Lens formula:' : 'Mirror formula:', tex: lens ? '\\frac{1}{v}-\\frac{1}{u}=\\frac{1}{f}' : '\\frac{1}{v}+\\frac{1}{u}=\\frac{1}{f}' },
    { tex: lens ? `\\frac{1}{v}=\\frac{1}{f}+\\frac{1}{u}=\\frac{1}{${paren(F)}}+\\frac{1}{${paren(U)}}` : `\\frac{1}{v}=\\frac{1}{f}-\\frac{1}{u}=\\frac{1}{${paren(F)}}-\\frac{1}{${paren(U)}}` },
  ];
  const inv = lens ? new Fraction(1).div(F).add(new Fraction(1).div(U)) : new Fraction(1).div(F).sub(new Fraction(1).div(U));
  steps.push({ tex: `\\frac{1}{v}=${fracTex(inv)}` });
  if (img.atInfinity) {
    steps.push({ say: '1/v = 0, so v is infinite: the object is at the focus, and the rays leave parallel.', result: true });
    return steps;
  }
  const V = new Fraction(1).div(inv);
  steps.push({ tex: `v=${fracTex(V)}\\text{ cm}${V.d === 1n ? '' : `\\approx ${r2(img.v)}\\text{ cm}`}`, text: `v = ${r2(img.v)} cm`, result: true });
  const M = lens ? V.div(U) : V.div(U).neg();
  steps.push({ say: 'Magnification:', tex: lens ? `m=\\frac{v}{u}=\\frac{${fracTex(V)}}{${paren(U)}}=${fracTex(M)}${M.d === 1n ? '' : `\\approx ${r2(img.m)}`}` : `m=-\\frac{v}{u}=-\\frac{${fracTex(V)}}{${paren(U)}}=${fracTex(M)}${M.d === 1n ? '' : `\\approx ${r2(img.m)}`}`, text: `m = ${r2(img.m)}` });
  const side = lens ? (img.v > 0 ? 'on the other side of the lens' : 'on the same side as the object') : img.v < 0 ? 'in front of the mirror' : 'behind the mirror';
  steps.push({ say: `v is ${img.v > 0 ? 'positive' : 'negative'}, so the image is ${side}: ${nature(img).toLowerCase()}, ${r2(Math.abs(img.v))} cm from the ${lens ? 'lens' : 'mirror'}.`, result: true });
  return steps;
}

/** Power in dioptres, with f in metres. */
export function power(f: number): number {
  return 100 / f;
}

export function powerSteps(f: number, name = 'P'): Step[] {
  const F = Q(f);
  const P = new Fraction(100).div(F);
  return [{ say: 'Power, with f in metres:', tex: `${name}=\\frac{1}{f}=\\frac{100}{f\\,(\\text{cm})}=\\frac{100}{${paren(F)}}=${fracTex(P)}${P.d === 1n ? '' : `\\approx ${r2(power(f))}`}\\text{ D}`, text: `${name} = ${r2(power(f))} D` }];
}

/** Two thin lenses, in contact (d = 0) or a distance d apart. */
export function combination(f1: number, f2: number, d: number): { F: number; P: number; steps: Step[] } {
  const P1 = power(f1);
  const P2 = power(f2);
  const steps: Step[] = [...powerSteps(f1, 'P_1'), ...powerSteps(f2, 'P_2')];
  if (Math.abs(d) < 1e-9) {
    const P = P1 + P2;
    const F = 100 / P;
    steps.push({ say: 'Lenses in contact:', tex: `P=P_1+P_2=${r2(P1)}+${P2 < 0 ? `(${r2(P2)})` : r2(P2)}=${r2(P)}\\text{ D}`, text: `P = P₁ + P₂ = ${r2(P)} D` });
    steps.push({ tex: `\\frac{1}{F}=\\frac{1}{f_1}+\\frac{1}{f_2}\\Rightarrow F=${Number.isFinite(F) ? `${r2(F)}\\text{ cm}` : '\\infty'}`, text: `F = ${Number.isFinite(F) ? `${r2(F)} cm` : '∞'}`, result: true });
    return { F, P, steps };
  }
  const inv = 1 / f1 + 1 / f2 - d / (f1 * f2);
  const F = 1 / inv;
  steps.push({ say: `Lenses ${r2(d)} cm apart:`, tex: `\\frac{1}{F}=\\frac{1}{f_1}+\\frac{1}{f_2}-\\frac{d}{f_1f_2}\\Rightarrow F=${r2(F)}\\text{ cm}`, text: `F = ${r2(F)} cm`, result: true });
  steps.push({ tex: `P=\\frac{100}{F}=${r2(100 / F)}\\text{ D}`, text: `P = ${r2(100 / F)} D` });
  return { F, P: 100 / F, steps };
}

// Paraxial rays ----------------------------------------------------------------------------------

export interface BenchElement {
  kind: ElementKind;
  /** Position on the bench, cm. */
  x: number;
  /** Signed focal length, cm. */
  f: number;
}

/** A ray as a polyline of real segments, then where it seems to come from, if it does. */
export interface Ray {
  pts: [number, number][];
  /** Dashed backward extensions, for virtual images. */
  virtual: [number, number][][];
}

/**
 * Traces a ray from the object tip with a given slope through the elements in order. Lenses bend it
 * by θ′ = θ − y/f; a mirror sends it back with θ′ = −θ − y/f (paraxial, so slopes stand in for angles).
 */
export function trace(startX: number, startY: number, slope: number, els: BenchElement[], benchEnd: [number, number]): Ray {
  const pts: [number, number][] = [[startX, startY]];
  let x = startX;
  let y = startY;
  let s = slope;
  let dir = 1;
  const virtual: [number, number][][] = [];
  const ordered = [...els].sort((a, b) => a.x - b.x);
  for (const el of ordered) {
    if (el.x <= x + 1e-9) continue;
    y += s * (el.x - x);
    x = el.x;
    pts.push([x, y]);
    if (isMirror(el.kind)) {
      s = el.kind === 'plane-mirror' ? -s : -s - y / el.f;
      dir = -1;
      break;
    }
    s = s - y / el.f;
  }
  // Out to the edge of the bench, in whichever direction the light now goes.
  const edge = dir > 0 ? benchEnd[1] : benchEnd[0];
  pts.push([edge, y + s * (edge - x)]);
  // Behind the last element, the ray as it appears to have come: dashed, as far as the far edge.
  const back = dir > 0 ? benchEnd[0] : benchEnd[1];
  virtual.push([
    [x, y],
    [back, y + s * (back - x)],
  ]);
  return { pts, virtual };
}

/** Least count of the bench: readings are recorded to 0.1 cm. */
export const roundReading = (x: number) => Math.round(x * 10) / 10;

// The prism -------------------------------------------------------------------------------------

export interface PrismResult {
  r1: number;
  r2: number;
  e: number | null;
  delta: number | null;
  /** Angle of incidence for minimum deviation, and that deviation. */
  iMin: number;
  dMin: number;
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function prism(A: number, n: number, i: number): PrismResult {
  const r1 = toDeg(Math.asin(Math.sin(toRad(i)) / n));
  const r2 = A - r1;
  const s = n * Math.sin(toRad(r2));
  const e = Math.abs(s) <= 1 ? toDeg(Math.asin(s)) : null;
  const iMin = toDeg(Math.asin(Math.min(1, n * Math.sin(toRad(A / 2)))));
  return { r1, r2, e, delta: e === null ? null : i + e - A, iMin, dMin: 2 * iMin - A };
}

export function prismSteps(A: number, n: number, i: number): Step[] {
  const p = prism(A, n, i);
  const d = (x: number) => `${r2(x)}^\\circ`;
  const steps: Step[] = [
    { say: 'Refraction at the first face, by Snell’s law:', tex: `\\sin r_1=\\frac{\\sin i}{n}=\\frac{\\sin ${d(i)}}{${n}}\\Rightarrow r_1=${d(p.r1)}` },
    { say: 'Inside the prism,', tex: `r_1+r_2=A\\Rightarrow r_2=${A}^\\circ-${d(p.r1)}=${d(p.r2)}` },
  ];
  if (p.e === null) {
    steps.push({ say: `n sin r₂ = ${r2(n * Math.sin(toRad(p.r2)))} > 1, so the ray is totally internally reflected at the second face and doesn't emerge.`, result: true });
    return steps;
  }
  steps.push({ say: 'At the second face:', tex: `\\sin e=n\\sin r_2\\Rightarrow e=${d(p.e)}` });
  steps.push({ say: 'Deviation:', tex: `\\delta=i+e-A=${d(i)}+${d(p.e)}-${A}^\\circ=${d(p.delta!)}`, text: `δ = ${r2(p.delta!)}°`, result: true });
  steps.push({ say: 'At minimum deviation r₁ = r₂ = A/2, and', tex: `n=\\frac{\\sin\\frac{A+\\delta_m}{2}}{\\sin\\frac{A}{2}}\\Rightarrow \\delta_m=${d(p.dMin)}\\ \\text{at}\\ i=${d(p.iMin)}`, text: `δm = ${r2(p.dMin)}° at i = ${r2(p.iMin)}°` });
  return steps;
}
