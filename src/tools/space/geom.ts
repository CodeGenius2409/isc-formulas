// Exact 3D geometry for the lines-and-planes viewer. Inputs are rational, so feet of perpendiculars,
// images and intersections are rational too, and every distance, cosine and length is a rational
// over a square root. Answers are shown as ISC writes them (7/√6) with a decimal after.
// fraction.js is the class mathjs's Fraction is; importing it directly keeps mathjs's internals out of the tools' chunks.
import Fraction from 'fraction.js';

export type Q = Fraction;
export type V = [Q, Q, Q];

export const q = (v: number | string | bigint | Q): Q => new Fraction(v as never);
export const Z = q(0);
export const isZ = (x: Q) => x.n === 0n;
export const v3 = (x: number | string, y: number | string, z: number | string): V => [q(x), q(y), q(z)];

export const add = (a: V, b: V): V => [a[0].add(b[0]), a[1].add(b[1]), a[2].add(b[2])];
export const sub = (a: V, b: V): V => [a[0].sub(b[0]), a[1].sub(b[1]), a[2].sub(b[2])];
export const scale = (k: Q, a: V): V => [k.mul(a[0]), k.mul(a[1]), k.mul(a[2])];
export const dot = (a: V, b: V): Q => a[0].mul(b[0]).add(a[1].mul(b[1])).add(a[2].mul(b[2]));
export const cross = (a: V, b: V): V => [a[1].mul(b[2]).sub(a[2].mul(b[1])), a[2].mul(b[0]).sub(a[0].mul(b[2])), a[0].mul(b[1]).sub(a[1].mul(b[0]))];
export const norm2 = (a: V): Q => dot(a, a);
export const isZero = (a: V) => a.every(isZ);
export const num = (x: Q) => x.valueOf();
export const nv = (a: V): [number, number, number] => [num(a[0]), num(a[1]), num(a[2])];
export const sameV = (a: V, b: V) => a.every((x, i) => x.equals(b[i]));
export const parallel = (a: V, b: V) => isZero(cross(a, b));

// Exact square roots --------------------------------------------------------------------------

/** √m = k√s for a whole number m, with s square-free. */
function sqrtInt(m: bigint): { k: bigint; s: bigint } {
  let k = 1n;
  let s = 1n;
  let rest = m;
  for (let p = 2n; p * p <= rest; p++) {
    let count = 0;
    while (rest % p === 0n) {
      rest /= p;
      count++;
    }
    k *= p ** BigInt(Math.floor(count / 2));
    if (count % 2) s *= p;
  }
  s *= rest;
  return { k, s };
}

/** A number c·√s, with c rational and s a square-free whole number: exact, and printable as ISC does. */
export interface Surd {
  c: Q;
  s: bigint;
}

/** √x for rational x ≥ 0: √(p/q) = √(pq)/q. */
export function sqrtQ(x: Q): Surd {
  const p = x.n;
  const d = x.d;
  const { k, s } = sqrtInt(p * d);
  return { c: q(k).div(q(d)), s };
}

/** N / √D, where D is a rational square, written N/√D the ISC way, or as a rational when it comes out whole. */
export function over(n: Q, d2: Q): Surd {
  const r = sqrtQ(d2);
  // n / (c√s) = (n/c)/√s = (n/(c s))√s
  return { c: n.div(r.c).div(q(r.s)), s: r.s };
}

export const surdValue = (x: Surd) => num(x.c) * Math.sqrt(Number(x.s));

const big = (b: bigint) => (b < 0n ? -b : b);

/**
 * The way a teacher writes c·√s: a whole multiple as 2√3, a fraction that clears into a numerator
 * over the root as 3/√2 or 7/√6 (the form the distance formulas give), and otherwise √293/7.
 */
function surdParts(x: Surd): { sign: boolean; form: 'rational' | 'times' | 'over' | 'fraction'; a: bigint; b: bigint; numer?: bigint } {
  const sign = x.c.s < 0n && x.c.n !== 0n;
  const a = big(x.c.n);
  const b = x.c.d;
  if (x.s === 1n || x.c.n === 0n) return { sign, form: 'rational', a, b };
  if (b === 1n) return { sign, form: 'times', a, b };
  const numer = q(a).mul(q(x.s)).div(q(b));
  if (numer.d === 1n) return { sign, form: 'over', a, b, numer: numer.n };
  return { sign, form: 'fraction', a, b };
}

export function surdTex(x: Surd): string {
  const p = surdParts(x);
  const sign = p.sign ? '-' : '';
  if (x.c.n === 0n) return '0';
  switch (p.form) {
    case 'rational':
      return `${sign}${p.b === 1n ? `${p.a}` : `\\frac{${p.a}}{${p.b}}`}`;
    case 'times':
      return `${sign}${p.a === 1n ? '' : p.a}\\sqrt{${x.s}}`;
    case 'over':
      return `${sign}\\frac{${p.numer}}{\\sqrt{${x.s}}}`;
    case 'fraction':
      return `${sign}\\frac{${p.a === 1n ? '' : p.a}\\sqrt{${x.s}}}{${p.b}}`;
  }
}

export function surdText(x: Surd): string {
  const p = surdParts(x);
  const sign = p.sign ? '−' : '';
  if (x.c.n === 0n) return '0';
  switch (p.form) {
    case 'rational':
      return `${sign}${p.b === 1n ? `${p.a}` : `${p.a}/${p.b}`}`;
    case 'times':
      return `${sign}${p.a === 1n ? '' : p.a}√${x.s}`;
    case 'over':
      return `${sign}${p.numer}/√${x.s}`;
    case 'fraction':
      return `${sign}${p.a === 1n ? '' : p.a}√${x.s}/${p.b}`;
  }
}

export const dec = (v: number, places = 3) => (Math.abs(v) < 5e-12 ? '0' : String(Number(v.toFixed(places))).replace('-', '−'));

// Printing vectors and equations -------------------------------------------------------------

export function qTex(x: Q): string {
  const neg = x.s < 0n && x.n !== 0n;
  const body = x.d === 1n ? `${x.n}` : `\\frac{${x.n}}{${x.d}}`;
  return neg ? `-${body}` : body;
}

export function qText(x: Q): string {
  const neg = x.s < 0n && x.n !== 0n;
  const body = x.d === 1n ? `${x.n}` : `${x.n}/${x.d}`;
  return neg ? `−${body}` : body;
}

const UNIT_TEX = ['\\hat{i}', '\\hat{j}', '\\hat{k}'];
const UNIT_TEXT = ['î', 'ĵ', 'k̂'];

/** 2î − ĵ + k̂. */
export function vecTex(a: V): string {
  let out = '';
  a.forEach((c, i) => {
    if (isZ(c)) return;
    const neg = c.s < 0n;
    const mag = c.abs();
    const coef = mag.equals(q(1)) ? '' : qTex(mag);
    out += `${neg ? '-' : out ? '+' : ''}${coef}${UNIT_TEX[i]}`;
  });
  return out || '\\vec{0}';
}

export function vecText(a: V): string {
  let out = '';
  a.forEach((c, i) => {
    if (isZ(c)) return;
    const neg = c.s < 0n;
    const mag = c.abs();
    const coef = mag.equals(q(1)) ? '' : qText(mag);
    out += `${neg ? (out ? ' − ' : '−') : out ? ' + ' : ''}${coef}${UNIT_TEXT[i]}`;
  });
  return out || '0';
}

export const ptTex = (a: V) => `(${a.map(qTex).join(',\\ ')})`;
export const ptText = (a: V) => `(${a.map(qText).join(', ')})`;

/** (x − 1)/2 = (y + 3)/(−1) = z/4, the symmetric Cartesian form. */
export function cartesianLineTex(a: V, b: V): string {
  return ['x', 'y', 'z']
    .map((v, i) => {
      const top = isZ(a[i]) ? v : `${v}${a[i].s < 0n ? '+' : '-'}${qTex(a[i].abs())}`;
      return `\\frac{${top}}{${qTex(b[i])}}`;
    })
    .join('=');
}

export function cartesianLineText(a: V, b: V): string {
  return ['x', 'y', 'z']
    .map((v, i) => {
      const top = isZ(a[i]) ? v : `(${v} ${a[i].s < 0n ? '+' : '−'} ${qText(a[i].abs())})`;
      return `${top}/${b[i].s < 0n ? `(${qText(b[i])})` : qText(b[i])}`;
    })
    .join(' = ');
}

/** ax + by + cz = d. */
export function planeTex(n: V, d: Q): string {
  let out = '';
  ['x', 'y', 'z'].forEach((v, i) => {
    const c = n[i];
    if (isZ(c)) return;
    const mag = c.abs();
    out += `${c.s < 0n ? '-' : out ? '+' : ''}${mag.equals(q(1)) ? '' : qTex(mag)}${v}`;
  });
  return `${out}=${qTex(d)}`;
}

export function planeText(n: V, d: Q): string {
  let out = '';
  ['x', 'y', 'z'].forEach((v, i) => {
    const c = n[i];
    if (isZ(c)) return;
    const mag = c.abs();
    out += `${c.s < 0n ? (out ? ' − ' : '−') : out ? ' + ' : ''}${mag.equals(q(1)) ? '' : qText(mag)}${v}`;
  });
  return `${out} = ${qText(d)}`;
}

// Objects ----------------------------------------------------------------------------------------

export interface Line {
  a: V;
  b: V;
}

export interface Plane {
  n: V;
  d: Q;
}

export const pointOnLine = (l: Line, t: Q): V => add(l.a, scale(t, l.b));

export function planeThrough3(p: V, r: V, s: V): Plane | null {
  const n = cross(sub(r, p), sub(s, p));
  if (isZero(n)) return null;
  return { n, d: dot(n, p) };
}

/** The point where a plane is nearest the origin, a good centre for drawing its patch. */
export function planeFoot(pl: Plane): V {
  return scale(pl.d.div(norm2(pl.n)), pl.n);
}

/** Intercepts a, b, c of x/a + y/b + z/c = 1, where they exist. */
export function intercepts(pl: Plane): (Q | null)[] {
  return pl.n.map((c) => (isZ(c) || isZ(pl.d) ? null : pl.d.div(c)));
}
