// Reads lines, planes, points and vectors in any ISC form:
//   points and vectors   (1, 2, −3)   or   î + 2ĵ − 3k̂   (also i + 2j − 3k)
//   lines                r = (î + 2ĵ) + λ(3î − ĵ + 2k̂)   (x − 1)/3 = (y − 2)/(−1) = (z + 1)/2   through (1,2,3) and (4,5,6)
//   planes               r · (2î − ĵ + k̂) = 5   2x − y + z = 5   x/2 + y/3 + z/4 = 1   through P, Q, R   through P normal n
// fraction.js is the class mathjs's Fraction is; importing it directly keeps mathjs's internals out of the tools' chunks.
import Fraction from 'fraction.js';
import { cross, isZ, isZero, planeThrough3, q, sub, Z, type Line, type Plane, type Q, type V } from './geom';

export class InputError extends Error {}

const clean = (s: string) =>
  s
    .replace(/[−–]/g, '-')
    .replace(/[îı]/g, 'i')
    .replace(/ĵ/g, 'j')
    .replace(/k̂/g, 'k')
    .replace(/\^/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function number(t: string): Q {
  const s = t.replace(/\s+/g, '');
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)(\/\d+(\.\d+)?)?$/.test(s)) throw new InputError(`"${t.trim()}" isn't a number.`);
  const [a, b] = s.split('/');
  return b === undefined ? q(a) : q(a).div(q(b));
}

/** A vector or point: (1, 2, −3), 1, 2, −3, or i + 2j − 3k. */
export function parseVector(src: string): V {
  const s = clean(src).replace(/^[A-Za-z]\s*(?=\()/, '').replace(/^[a-z]\s*=\s*/, '');
  const inner = s.replace(/^[([]\s*/, '').replace(/\s*[)\]]$/, '');
  if (/[ijk]/.test(inner)) {
    const out: V = [Z, Z, Z];
    const body = inner.replace(/\s+/g, '').replace(/\*|·/g, '');
    const re = /([+-]?)(\d+(?:\.\d+)?(?:\/\d+)?)?([ijk])/gy;
    let i = 0;
    while (i < body.length) {
      re.lastIndex = i;
      const m = re.exec(body);
      if (!m || !m[0]) throw new InputError(`Couldn't read "${body.slice(i, i + 6)}". Write a vector as 2i − j + 3k, or as (2, −1, 3).`);
      const k = m[2] ? number(m[2]) : q(1);
      const idx = 'ijk'.indexOf(m[3]);
      out[idx] = out[idx].add(m[1] === '-' ? k.neg() : k);
      i = re.lastIndex;
    }
    return out;
  }
  const parts = inner.split(',');
  if (parts.length !== 3) throw new InputError('A point or vector needs three numbers, such as (2, −1, 3), or the form 2i − j + 3k.');
  return parts.map(number) as V;
}

/** A linear expression in x, y, z: coefficients and constant. */
function linear(src: string): { c: V; k: Q } {
  const s = src.replace(/\s+/g, '').replace(/\*|·/g, '');
  if (!s) throw new InputError('Something is missing on one side.');
  const c: V = [Z, Z, Z];
  let k = Z;
  // Terms: sign, number, optional /number, optional variable, optional /number (as in x/2).
  const re = /([+-]?)(\d+(?:\.\d+)?)?(?:\/(\d+(?:\.\d+)?))?([xyz])?(?:\/(\d+(?:\.\d+)?))?/gy;
  let i = 0;
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || !m[0] || (m[2] === undefined && m[4] === undefined)) throw new InputError(`Couldn't read "${s.slice(i, i + 6)}". Write terms such as 2x, −y, x/3 or 5.`);
    let v = m[2] !== undefined ? q(m[2]) : q(1);
    if (m[3]) v = v.div(q(m[3]));
    if (m[5]) v = v.div(q(m[5]));
    if (m[1] === '-') v = v.neg();
    if (m[4]) {
      const idx = 'xyz'.indexOf(m[4]);
      c[idx] = c[idx].add(v);
    } else k = k.add(v);
    i = re.lastIndex;
  }
  return { c, k };
}

const PARAM = /(λ|μ|lambda|mu|t|s)/;

/** A line in vector form, Cartesian form, or through two points. */
export function parseLine(src: string): Line {
  const s = clean(src);
  const two = /^through\s*(.+?)\s*(?:and|,)\s*(\(.+\))\s*$/i.exec(s);
  if (two) {
    const a = parseVector(two[1]);
    const b = sub(parseVector(two[2]), a);
    if (isZero(b)) throw new InputError('The two points are the same, so they fix no line.');
    return { a, b };
  }
  if (PARAM.test(s) && s.includes('+')) {
    // r = a + λb: split at the + before the parameter.
    const body = s.replace(/^r\s*=\s*/, '').replace(/^\\?vec\{?r\}?\s*=\s*/, '');
    const m = new RegExp(String.raw`^(.*)\+\s*${PARAM.source}\s*(.+)$`).exec(body);
    if (!m) throw new InputError('Write a vector line as r = (a) + λ(b).');
    const a = parseVector(m[1].trim().replace(/^\((.*)\)$/, '$1'));
    const b = parseVector(m[3].trim().replace(/^\((.*)\)$/, '$1'));
    if (isZero(b)) throw new InputError('The direction vector is zero, so this is a point, not a line.');
    return { a, b };
  }
  const parts = s.split('=');
  if (parts.length === 3) {
    const a: V = [Z, Z, Z];
    const b: V = [Z, Z, Z];
    const seen = new Set<number>();
    for (const part of parts) {
      // (numerator)/denominator, or a bare numerator over 1.
      const t = part.trim();
      const frac = /^\(?(.+?)\)?\s*\/\s*\(?\s*([+-]?[\d./]+)\s*\)?$/.exec(t);
      const numer = frac ? frac[1] : t;
      const denom = frac ? number(frac[2]) : q(1);
      const lin = linear(numer.replace(/^\(|\)$/g, ''));
      const used = lin.c.map((x, i) => (isZ(x) ? -1 : i)).filter((i) => i >= 0);
      if (used.length !== 1) throw new InputError(`Each part of the Cartesian form should hold one of x, y and z; "${t}" doesn't.`);
      const i = used[0];
      if (seen.has(i)) throw new InputError(`${'xyz'[i]} appears twice.`);
      seen.add(i);
      // (c·x + k)/d = λ  ⇒  x = −k/c + (d/c)λ
      a[i] = lin.k.neg().div(lin.c[i]);
      b[i] = denom.div(lin.c[i]);
    }
    if (isZero(b)) throw new InputError('Every direction ratio is 0, so this is a point, not a line.');
    return { a, b };
  }
  throw new InputError('Write a line as r = (a) + λ(b), as (x − x₁)/a = (y − y₁)/b = (z − z₁)/c, or as "through (1, 2, 3) and (4, 5, 6)".');
}

/** A plane in vector form, Cartesian (or intercept) form, through three points, or through a point with a normal. */
export function parsePlane(src: string): Plane {
  const s = clean(src);
  const three = /^through\s*(\(.+?\))\s*,?\s*(\(.+?\))\s*,?\s*(?:and\s*)?(\(.+?\))\s*$/i.exec(s);
  if (three) {
    const pl = planeThrough3(parseVector(three[1]), parseVector(three[2]), parseVector(three[3]));
    if (!pl) throw new InputError('The three points are in a line, so they don’t fix a plane.');
    return pl;
  }
  const pn = /^through\s*(\(.+?\))\s*,?\s*(?:with\s*)?(?:normal|perpendicular\s*to)\s*(.+)$/i.exec(s);
  if (pn) {
    const p = parseVector(pn[1]);
    const n = parseVector(pn[2]);
    if (isZero(n)) throw new InputError('The normal can’t be the zero vector.');
    return { n, d: n[0].mul(p[0]).add(n[1].mul(p[1])).add(n[2].mul(p[2])) };
  }
  const vec = /^r\s*(?:\.|·|⋅)\s*(.+?)\s*=\s*(.+)$/i.exec(s);
  if (vec) {
    const n = parseVector(vec[1].trim().replace(/^\((.*)\)$/, '$1'));
    if (isZero(n)) throw new InputError('The normal can’t be the zero vector.');
    return { n, d: number(vec[2]) };
  }
  const parts = s.split('=');
  if (parts.length === 2) {
    const l = linear(parts[0]);
    const r = linear(parts[1]);
    const n = sub(l.c, r.c);
    if (isZero(n)) throw new InputError('This has no x, y or z, so it isn’t a plane.');
    return { n, d: r.k.sub(l.k) };
  }
  throw new InputError('Write a plane as 2x − y + z = 5, as r · (2î − ĵ + k̂) = 5, or as "through (1, 0, 0), (0, 1, 0), (0, 0, 1)".');
}

/** A tidy normal for showing: divided by the common factor, as a student would simplify. */
export function simplifyPlane(p: Plane): Plane {
  const all = [...p.n, p.d].filter((x) => !isZ(x));
  if (!all.every((x) => x.d === 1n)) return p;
  const g = all.reduce((acc, x) => gcd(acc, x.n), all[0].n);
  if (g <= 1n) return p;
  const f = new Fraction(1n, g);
  return { n: p.n.map((x) => x.mul(f)) as V, d: p.d.mul(f) };
}

function gcd(a: bigint, b: bigint): bigint {
  return b === 0n ? a : gcd(b, a % b);
}

export { cross };
