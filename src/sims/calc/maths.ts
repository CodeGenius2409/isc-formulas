// Mathematics for the v10 simulators: binomial expansion and probability, quadratics, complex
// numbers, trigonometry, counting, and a small library of functions with their derivatives and
// antiderivatives written out. Pure functions, unit-tested with hand-checked values.

/** ⁿCᵣ exactly, as a number (exact below 2⁵³). */
export function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let k = Math.min(r, n - r);
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
}

export function nPr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let p = 1;
  for (let i = 0; i < r; i++) p *= n - i;
  return p;
}

export function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

/** Pascal's triangle, rows 0 to n. */
export function pascal(n: number): number[][] {
  const rows: number[][] = [[1]];
  for (let i = 1; i <= n; i++) {
    const prev = rows[i - 1];
    rows.push(Array.from({ length: i + 1 }, (_, k) => (k === 0 || k === i ? 1 : prev[k - 1] + prev[k])));
  }
  return rows;
}

/* ---------- Binomial expansion of (p·xᵃ + q·xᵇ)ⁿ ---------- */

export interface BinomialTerm {
  /** T(r + 1). */
  r: number;
  C: number;
  coefficient: number;
  power: number;
}

export function binomialTerms(n: number, p: number, a: number, q: number, b: number): BinomialTerm[] {
  return Array.from({ length: n + 1 }, (_, r) => ({ r, C: nCr(n, r), coefficient: nCr(n, r) * p ** (n - r) * q ** r, power: a * (n - r) + b * r }));
}

/** The middle term (n even) or two middle terms (n odd), as values of r. */
export function middleTerms(n: number): number[] {
  return n % 2 === 0 ? [n / 2] : [(n - 1) / 2, (n + 1) / 2];
}

/** The r with power of x equal to k, if one is a whole number from 0 to n. */
export function rForPower(n: number, a: number, b: number, k: number): number | null {
  if (a === b) return a * n === k ? 0 : null;
  const r = (k - a * n) / (b - a);
  return Number.isInteger(Math.round(r * 1e9) / 1e9) && Math.round(r) >= 0 && Math.round(r) <= n ? Math.round(r) : null;
}

/* ---------- Binomial probability ---------- */

export function binomialPmf(n: number, p: number, k: number): number {
  return nCr(n, k) * p ** k * (1 - p) ** (n - k);
}

/* ---------- Quadratics ---------- */

export interface QuadraticResult {
  D: number;
  nature: 'real and distinct' | 'real and equal' | 'complex (not real)';
  roots: { re: number; im: number }[];
  vertex: [number, number];
  sum: number;
  product: number;
  /** Integer factors (px + q)(rx + s) when the roots are rational and the coefficients whole. */
  factors: [number, number, number, number] | null;
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function quadratic(a: number, b: number, c: number): QuadraticResult {
  const D = b * b - 4 * a * c;
  const h = -b / (2 * a);
  const vertex: [number, number] = [h, c - (b * b) / (4 * a)];
  let roots: { re: number; im: number }[];
  if (D > 0) roots = [{ re: (-b - Math.sqrt(D)) / (2 * a), im: 0 }, { re: (-b + Math.sqrt(D)) / (2 * a), im: 0 }].sort((p, q) => p.re - q.re);
  else if (D === 0) roots = [{ re: h, im: 0 }, { re: h, im: 0 }];
  else roots = [{ re: h, im: -Math.sqrt(-D) / (2 * a) }, { re: h, im: Math.sqrt(-D) / (2 * a) }].sort((p, q) => p.im - q.im);
  let factors: QuadraticResult['factors'] = null;
  const whole = [a, b, c].every((v) => Number.isInteger(v));
  const s = Math.round(Math.sqrt(Math.max(D, 0)));
  if (whole && D >= 0 && s * s === D) {
    // Roots (−b ± s)/2a as fractions n/d, each giving a factor (d·x − n).
    const parts = [-b - s, -b + s].map((num) => {
      const g = gcd(num, 2 * a) || 1;
      let nn = num / g;
      let dd = (2 * a) / g;
      if (dd < 0) [nn, dd] = [-nn, -dd];
      return [dd, -nn] as [number, number];
    });
    const k = a / (parts[0][0] * parts[1][0]);
    if (Number.isInteger(k)) factors = [parts[0][0] * k, parts[0][1] * k, parts[1][0], parts[1][1]];
  }
  return { D, nature: D > 0 ? 'real and distinct' : D === 0 ? 'real and equal' : 'complex (not real)', roots, vertex, sum: -b / a, product: c / a, factors };
}

/* ---------- Complex numbers ---------- */

export interface Complex {
  re: number;
  im: number;
}

export const cAdd = (z: Complex, w: Complex): Complex => ({ re: z.re + w.re, im: z.im + w.im });
export const cSub = (z: Complex, w: Complex): Complex => ({ re: z.re - w.re, im: z.im - w.im });
export const cMul = (z: Complex, w: Complex): Complex => ({ re: z.re * w.re - z.im * w.im, im: z.re * w.im + z.im * w.re });
export function cDiv(z: Complex, w: Complex): Complex | null {
  const d = w.re * w.re + w.im * w.im;
  if (d === 0) return null;
  return { re: (z.re * w.re + z.im * w.im) / d, im: (z.im * w.re - z.re * w.im) / d };
}
export const cAbs = (z: Complex): number => Math.hypot(z.re, z.im);
/** The principal argument, in (−π, π]. */
export const cArg = (z: Complex): number => Math.atan2(z.im, z.re);

/** The square roots ±(x + iy) of a + ib, as ISC works them: x² − y² = a, 2xy = b, x² + y² = |z|. */
export function cSqrt(z: Complex): [Complex, Complex] {
  const m = cAbs(z);
  const x = Math.sqrt((m + z.re) / 2);
  const y = (z.im < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (m - z.re) / 2));
  return [
    { re: x, im: y },
    { re: -x, im: -y },
  ];
}

/* ---------- Trigonometry ---------- */

export function quadrant(deg: number): 1 | 2 | 3 | 4 | 0 {
  const d = ((deg % 360) + 360) % 360;
  if (d % 90 === 0) return 0;
  return d < 90 ? 1 : d < 180 ? 2 : d < 270 ? 3 : 4;
}

/* ---------- Functions for the calculus tools ---------- */

export interface CalcFn {
  id: string;
  label: string;
  tex: string;
  f: (x: number) => number;
  df: (x: number) => number;
  dfTex: string;
  /** How f′ comes: which rule, written out. */
  rule: string[];
  /** An antiderivative and its TeX, when there is a simple one. */
  F?: (x: number) => number;
  FTex?: string;
  /** First principles in steps, for the simplest functions. */
  principles?: string[];
  domain?: [number, number];
}

export const CALC_FNS: CalcFn[] = [
  { id: 'x2', label: 'x²', tex: 'x^2', f: (x) => x * x, df: (x) => 2 * x, dfTex: '2x', rule: ['\\frac{d}{dx}x^n=nx^{n-1}'], F: (x) => (x * x * x) / 3, FTex: '\\frac{x^3}{3}', principles: ['\\frac{(x+h)^2-x^2}{h}=\\frac{2xh+h^2}{h}=2x+h', '\\lim_{h\\to0}(2x+h)=2x'] },
  { id: 'cubic', label: 'x³ − 3x', tex: 'x^3-3x', f: (x) => x ** 3 - 3 * x, df: (x) => 3 * x * x - 3, dfTex: '3x^2-3', rule: ['\\frac{d}{dx}x^3=3x^2,\\quad \\frac{d}{dx}3x=3'], F: (x) => x ** 4 / 4 - 1.5 * x * x, FTex: '\\frac{x^4}{4}-\\frac{3x^2}{2}', domain: [-2.5, 2.5], principles: ['\\frac{(x+h)^3-3(x+h)-(x^3-3x)}{h}=3x^2+3xh+h^2-3', '\\lim_{h\\to0}(3x^2+3xh+h^2-3)=3x^2-3'] },
  { id: 'sin', label: 'sin x', tex: '\\sin x', f: Math.sin, df: Math.cos, dfTex: '\\cos x', rule: ['\\frac{d}{dx}\\sin x=\\cos x'], F: (x) => -Math.cos(x), FTex: '-\\cos x', principles: ['\\frac{\\sin(x+h)-\\sin x}{h}=\\frac{2\\cos\\left(x+\\frac h2\\right)\\sin\\frac h2}{h}', '\\lim_{h\\to0}\\cos\\left(x+\\tfrac h2\\right)\\cdot\\frac{\\sin(h/2)}{h/2}=\\cos x'] },
  { id: 'cos', label: 'cos x', tex: '\\cos x', f: Math.cos, df: (x) => -Math.sin(x), dfTex: '-\\sin x', rule: ['\\frac{d}{dx}\\cos x=-\\sin x'], F: Math.sin, FTex: '\\sin x' },
  { id: 'exp', label: 'eˣ', tex: 'e^x', f: Math.exp, df: Math.exp, dfTex: 'e^x', rule: ['\\frac{d}{dx}e^x=e^x'], F: Math.exp, FTex: 'e^x', principles: ['\\frac{e^{x+h}-e^x}{h}=e^x\\cdot\\frac{e^h-1}{h}', '\\lim_{h\\to0}\\frac{e^h-1}{h}=1\\ \\Rightarrow\\ e^x'] },
  { id: 'ln', label: 'ln x', tex: '\\ln x', f: Math.log, df: (x) => 1 / x, dfTex: '\\frac1x', rule: ['\\frac{d}{dx}\\ln x=\\frac1x'], F: (x) => x * Math.log(x) - x, FTex: 'x\\ln x-x', domain: [0.05, 6] },
  { id: 'xsin', label: 'x sin x (product)', tex: 'x\\sin x', f: (x) => x * Math.sin(x), df: (x) => Math.sin(x) + x * Math.cos(x), dfTex: '\\sin x+x\\cos x', rule: ['\\text{Product rule: }(uv)\'=u\'v+uv\'', 'u=x,\\ v=\\sin x:\\quad 1\\cdot\\sin x+x\\cos x'], F: (x) => Math.sin(x) - x * Math.cos(x), FTex: '\\sin x-x\\cos x' },
  { id: 'sin2x', label: 'sin 2x (chain)', tex: '\\sin 2x', f: (x) => Math.sin(2 * x), df: (x) => 2 * Math.cos(2 * x), dfTex: '2\\cos 2x', rule: ['\\text{Chain rule: }\\frac{dy}{dx}=\\frac{dy}{du}\\cdot\\frac{du}{dx}', 'u=2x:\\quad \\cos u\\cdot2=2\\cos 2x'], F: (x) => -Math.cos(2 * x) / 2, FTex: '-\\frac{\\cos 2x}{2}' },
  { id: 'quot', label: 'x/(1 + x²) (quotient)', tex: '\\frac{x}{1+x^2}', f: (x) => x / (1 + x * x), df: (x) => (1 - x * x) / (1 + x * x) ** 2, dfTex: '\\frac{1-x^2}{(1+x^2)^2}', rule: ['\\text{Quotient rule: }\\left(\\frac uv\\right)\'=\\frac{u\'v-uv\'}{v^2}', '\\frac{1\\cdot(1+x^2)-x\\cdot2x}{(1+x^2)^2}=\\frac{1-x^2}{(1+x^2)^2}'], F: (x) => Math.log(1 + x * x) / 2, FTex: '\\tfrac12\\ln(1+x^2)' },
];

/* ---------- Limits ---------- */

export interface LimitCase {
  id: string;
  label: string;
  tex: string;
  a: number;
  f: (x: number) => number;
  left: number | null;
  right: number | null;
  form: string;
  steps: string[];
}

export const LIMITS: LimitCase[] = [
  { id: 'sinx', label: 'sin x / x at 0', tex: '\\lim_{x\\to0}\\frac{\\sin x}{x}', a: 0, f: (x) => Math.sin(x) / x, left: 1, right: 1, form: '0/0', steps: ['\\text{A standard limit: }\\lim_{x\\to0}\\frac{\\sin x}{x}=1'] },
  { id: 'factor', label: '(x² − 4)/(x − 2) at 2', tex: '\\lim_{x\\to2}\\frac{x^2-4}{x-2}', a: 2, f: (x) => (x * x - 4) / (x - 2), left: 4, right: 4, form: '0/0', steps: ['\\frac{x^2-4}{x-2}=\\frac{(x-2)(x+2)}{x-2}=x+2\\quad(x\\ne2)', '\\lim_{x\\to2}(x+2)=4'] },
  { id: 'exp', label: '(eˣ − 1)/x at 0', tex: '\\lim_{x\\to0}\\frac{e^x-1}{x}', a: 0, f: (x) => (Math.exp(x) - 1) / x, left: 1, right: 1, form: '0/0', steps: ['\\text{A standard limit: }\\lim_{x\\to0}\\frac{e^x-1}{x}=1'] },
  { id: 'cos', label: '(1 − cos x)/x² at 0', tex: '\\lim_{x\\to0}\\frac{1-\\cos x}{x^2}', a: 0, f: (x) => (1 - Math.cos(x)) / (x * x), left: 0.5, right: 0.5, form: '0/0', steps: ['1-\\cos x=2\\sin^2\\frac x2', '\\frac{2\\sin^2(x/2)}{x^2}=\\frac12\\left(\\frac{\\sin(x/2)}{x/2}\\right)^2\\to\\frac12'] },
  { id: 'power', label: '(xⁿ − aⁿ)/(x − a), n = 3, a = 2', tex: '\\lim_{x\\to2}\\frac{x^3-8}{x-2}', a: 2, f: (x) => (x ** 3 - 8) / (x - 2), left: 12, right: 12, form: '0/0', steps: ['\\lim_{x\\to a}\\frac{x^n-a^n}{x-a}=na^{n-1}', '3\\times2^2=12'] },
  { id: 'abs', label: '|x|/x at 0', tex: '\\lim_{x\\to0}\\frac{|x|}{x}', a: 0, f: (x) => Math.abs(x) / x, left: -1, right: 1, form: '0/0', steps: ['x<0:\\ \\frac{|x|}{x}=-1;\\qquad x>0:\\ \\frac{|x|}{x}=1', '\\text{LHL}=-1\\ne1=\\text{RHL}'] },
  { id: 'recip', label: '1/x at 0', tex: '\\lim_{x\\to0}\\frac1x', a: 0, f: (x) => 1 / x, left: -Infinity, right: Infinity, form: '1/0', steps: ['\\text{From the left }\\frac1x\\to-\\infty;\\ \\text{from the right }\\frac1x\\to+\\infty'] },
];
