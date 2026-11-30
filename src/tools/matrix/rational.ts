// Exact numbers for the matrix calculator: mathjs's own Fraction type, so 1/3 stays 1/3 and an
// answer is never a rounded decimal.
// fraction.js is the class mathjs's Fraction is; importing it directly keeps mathjs's internals out of the tools' chunks.
import Fraction from 'fraction.js';

export type Q = Fraction;
export type Mat = Q[][];

export const q = (v: number | string | bigint | Q): Q => new Fraction(v as never);
export const ZERO = q(0);
export const ONE = q(1);

export const isZero = (x: Q) => x.n === 0n;
export const isInt = (x: Q) => x.d === 1n;
export const eq = (a: Q, b: Q) => a.equals(b);
export const sign = (x: Q) => (x.n === 0n ? 0 : x.s < 0n ? -1 : 1);

/** Reads an entry as typed: an integer, a fraction such as 3/4 or −3/4, or a decimal. */
export function parseEntry(text: string): Q | null {
  const t = text.trim().replace(/−/g, '-').replace(/\s+/g, '');
  if (t === '') return null;
  if (/^[+-]?\d+$/.test(t)) return q(t);
  const frac = /^([+-]?\d+)\/([+-]?\d+)$/.exec(t);
  if (frac) {
    if (/^[+-]?0+$/.test(frac[2])) return null;
    return q(frac[1]).div(q(frac[2]));
  }
  if (/^[+-]?(\d+\.\d*|\.\d+)$/.test(t)) return q(t);
  return null;
}

/** −3/4 as a reader writes it, with a true minus. */
export function text(x: Q): string {
  const neg = x.s < 0n && x.n !== 0n;
  const body = x.d === 1n ? `${x.n}` : `${x.n}/${x.d}`;
  return neg ? `−${body}` : body;
}

/** LaTeX: −\frac{3}{4}. */
export function tex(x: Q): string {
  const neg = x.s < 0n && x.n !== 0n;
  const body = x.d === 1n ? `${x.n}` : `\\frac{${x.n}}{${x.d}}`;
  return neg ? `-${body}` : body;
}

/** A value inside a sum: brackets round a negative, as in 2(−3). */
export function texB(x: Q): string {
  return sign(x) < 0 ? `(${tex(x)})` : tex(x);
}

export function decimal(x: Q, places = 4): string {
  const v = Number(x.n) / Number(x.d) * (x.s < 0n ? -1 : 1);
  return String(Number(v.toFixed(places))).replace('-', '−');
}

// Matrices -------------------------------------------------------------------------------------

export const rows = (m: Mat) => m.length;
export const cols = (m: Mat) => m[0]?.length ?? 0;
export const square = (m: Mat) => rows(m) === cols(m);

export function identity(n: number): Mat {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)));
}

export function zeros(r: number, c: number): Mat {
  return Array.from({ length: r }, () => Array.from({ length: c }, () => ZERO));
}

export const map = (m: Mat, f: (x: Q, i: number, j: number) => Q): Mat => m.map((row, i) => row.map((x, j) => f(x, i, j)));
export const add = (a: Mat, b: Mat): Mat => map(a, (x, i, j) => x.add(b[i][j]));
export const sub = (a: Mat, b: Mat): Mat => map(a, (x, i, j) => x.sub(b[i][j]));
export const scale = (k: Q, a: Mat): Mat => map(a, (x) => k.mul(x));
export const transpose = (a: Mat): Mat => Array.from({ length: cols(a) }, (_, j) => Array.from({ length: rows(a) }, (_, i) => a[i][j]));
export const isZeroMat = (a: Mat) => a.every((r) => r.every(isZero));
export const sameMat = (a: Mat, b: Mat) => rows(a) === rows(b) && cols(a) === cols(b) && a.every((r, i) => r.every((x, j) => eq(x, b[i][j])));

export function mul(a: Mat, b: Mat): Mat {
  return Array.from({ length: rows(a) }, (_, i) => Array.from({ length: cols(b) }, (_, j) => a[i].reduce((s, x, k) => s.add(x.mul(b[k][j])), ZERO)));
}

export function minorMatrix(a: Mat, i: number, j: number): Mat {
  return a.filter((_, r) => r !== i).map((row) => row.filter((_, c) => c !== j));
}

export function det(a: Mat): Q {
  const n = rows(a);
  if (n === 1) return a[0][0];
  if (n === 2) return a[0][0].mul(a[1][1]).sub(a[0][1].mul(a[1][0]));
  return a[0].reduce((s, x, j) => {
    const c = det(minorMatrix(a, 0, j));
    return j % 2 ? s.sub(x.mul(c)) : s.add(x.mul(c));
  }, ZERO);
}

export function cofactor(a: Mat, i: number, j: number): Q {
  const m = rows(a) === 1 ? ONE : det(minorMatrix(a, i, j));
  return (i + j) % 2 ? m.neg() : m;
}

export const cofactors = (a: Mat): Mat => map(a, (_, i, j) => cofactor(a, i, j));
export const adjoint = (a: Mat): Mat => transpose(cofactors(a));

export function inverse(a: Mat): Mat | null {
  const d = det(a);
  if (isZero(d)) return null;
  return scale(ONE.div(d), adjoint(a));
}

/** The rank, by elimination. Used only to settle consistency when (adj A)B = O can't. */
export function rank(a: Mat): number {
  const m = a.map((r) => [...r]);
  let rank = 0;
  const nc = cols(m);
  for (let c = 0; c < nc && rank < rows(m); c++) {
    const p = m.findIndex((r, i) => i >= rank && !isZero(r[c]));
    if (p < 0) continue;
    [m[rank], m[p]] = [m[p], m[rank]];
    for (let i = 0; i < rows(m); i++) {
      if (i === rank || isZero(m[i][c])) continue;
      const f = m[i][c].div(m[rank][c]);
      m[i] = m[i].map((x, k) => x.sub(f.mul(m[rank][k])));
    }
    rank++;
  }
  return rank;
}

/** A bracketed matrix in LaTeX, as the papers print one. */
export function matTex(a: Mat, kind: 'bmatrix' | 'vmatrix' = 'bmatrix'): string {
  return `\\begin{${kind}}${a.map((r) => r.map(tex).join('&')).join('\\\\')}\\end{${kind}}`;
}

export function matText(a: Mat, open = '[', close = ']'): string {
  return `${open}${a.map((r) => r.map(text).join(' ')).join('; ')}${close}`;
}

/** The fraction common to every entry, so (1/|A|) adj A can be shown with it outside. */
export function commonDenominator(a: Mat): bigint {
  const g = (x: bigint, y: bigint): bigint => (y === 0n ? x : g(y, x % y));
  return a.flat().reduce((l, x) => (l * x.d) / g(l, x.d), 1n);
}
