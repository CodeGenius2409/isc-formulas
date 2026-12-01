// Arithmetic in a base as it is done by hand: addition with the carries written above the columns,
// subtraction with the borrows, long multiplication with its partial products, and the 1's and 2's
// complement methods. Every column says what happened in it.
import { DIGITS, wholeToBase } from './numbers';

const d = (ch: string) => DIGITS.indexOf(ch);
const D = (n: number) => DIGITS[n];

export interface Operand {
  whole: string;
  frac: string | null;
}

/** Both numbers padded to the same columns, the points lined up. Padding digits are marked. */
export interface Aligned {
  /** Digits, left to right, with the point after `point` of them. */
  digits: string[];
  /** Which digits were added to line the numbers up. */
  padded: boolean[];
}

export function align(a: Operand, b: Operand): { a: Aligned; b: Aligned; point: number; fracLen: number } {
  const W = Math.max(a.whole.length, b.whole.length);
  const F = Math.max(a.frac?.length ?? 0, b.frac?.length ?? 0);
  const one = (x: Operand): Aligned => {
    const left = W - x.whole.length;
    const right = F - (x.frac?.length ?? 0);
    return {
      digits: [...'0'.repeat(left), ...x.whole, ...(x.frac ?? ''), ...'0'.repeat(right)],
      padded: [...Array(left).fill(true), ...Array(x.whole.length).fill(false), ...Array(x.frac?.length ?? 0).fill(false), ...Array(right).fill(true)],
    };
  };
  return { a: one(a), b: one(b), point: W, fracLen: F };
}

export interface AddColumn {
  /** The carry written above this column (into it), 0 for none. */
  carryIn: number;
  digit: string;
  carryOut: number;
  say: string;
}

export interface Sum {
  base: number;
  rows: Aligned[];
  point: number;
  fracLen: number;
  /** Columns left to right, matching the rows' digits. */
  cols: AddColumn[];
  /** A final carry, written as an extra digit at the left. */
  extra: string;
  result: Operand;
}

/** How a column's total is said: "1 + 1 = 10: write 0, carry 1" in binary, "7 + 5 = 12 = 1 × 8 + 4" otherwise. */
function columnSay(parts: number[], base: number, total: number, digit: number, carry: number): string {
  const named = parts.map((p) => (base > 10 && p > 9 ? `${D(p)} (${p})` : String(p)));
  const sum = named.join(' + ');
  if (base === 2) return `${sum} = ${wholeToBase(BigInt(total), 2)}${parts.length > 1 ? '' : ''}: write ${digit}${carry ? `, carry ${wholeToBase(BigInt(carry), 2)}` : ''}`;
  if (total < base) return `${sum} = ${total}: write ${D(digit)}${digit > 9 ? ` (${digit})` : ''}`;
  return `${sum} = ${total} = ${carry} × ${base} + ${digit}: write ${D(digit)}, carry ${carry}`;
}

/** Adds any number of rows in a base, column by column from the right. */
export function addRows(rows: Aligned[], base: number, point: number, fracLen: number): Sum {
  const n = rows[0].digits.length;
  const cols: AddColumn[] = Array(n);
  let carry = 0;
  for (let i = n - 1; i >= 0; i--) {
    const parts = rows.map((r) => d(r.digits[i]));
    const withCarry = carry ? [...parts, carry] : parts;
    const total = withCarry.reduce((s, x) => s + x, 0);
    const digit = total % base;
    const out = Math.floor(total / base);
    cols[i] = { carryIn: carry, digit: D(digit), carryOut: out, say: columnSay(withCarry, base, total, digit, out) };
    carry = out;
  }
  const extra = carry ? wholeToBase(BigInt(carry), base) : '';
  const all = extra + cols.map((c) => c.digit).join('');
  const wholeLen = point + extra.length;
  const whole = all.slice(0, wholeLen).replace(/^0+(?=.)/, '') || '0';
  const frac = fracLen ? all.slice(wholeLen) : null;
  return { base, rows, point, fracLen, cols, extra, result: { whole, frac } };
}

export function add(a: Operand, b: Operand, base: number): Sum {
  const al = align(a, b);
  return addRows([al.a, al.b], base, al.point, al.fracLen);
}

export interface SubColumn {
  /** The top digit as it stands after lending to the right and borrowing from the left, when changed. */
  top: number;
  changed: boolean;
  borrowed: boolean;
  lent: boolean;
  digit: string;
  say: string;
}

export interface Difference {
  base: number;
  top: Aligned;
  bottom: Aligned;
  point: number;
  fracLen: number;
  cols: SubColumn[];
  /** True when the second number was bigger: the numbers were swapped and the answer is negative. */
  swapped: boolean;
  result: Operand;
  neg: boolean;
}

const cmpOperands = (a: Aligned, b: Aligned) => {
  for (let i = 0; i < a.digits.length; i++) {
    const x = d(a.digits[i]);
    const y = d(b.digits[i]);
    if (x !== y) return x - y;
  }
  return 0;
};

/** Subtraction with borrows, the larger number on top. */
export function subtract(a: Operand, b: Operand, base: number): Difference {
  const al = align(a, b);
  const swapped = cmpOperands(al.a, al.b) < 0;
  const top = swapped ? al.b : al.a;
  const bottom = swapped ? al.a : al.b;
  const n = top.digits.length;
  const cols: SubColumn[] = Array(n);
  let lend = 0;
  for (let i = n - 1; i >= 0; i--) {
    const orig = d(top.digits[i]);
    const sub = d(bottom.digits[i]);
    let t = orig - lend;
    const lent = lend === 1;
    const borrowed = t < sub;
    if (borrowed) t += base;
    const digit = t - sub;
    // A digit by its letter; a borrowed value of the base or more (3 + 16 = 19) as a number, except in
    // binary, where 1 + 2 is written 11 as students do.
    const name = (x: number) => (base === 2 && x >= 2 ? wholeToBase(BigInt(x), 2) : base > 10 && x > 9 && x < base ? `${D(x)} (${x})` : String(x));
    let say = '';
    if (lent) say += `It lent 1 to the column on its right, so ${name(orig)} is now ${orig - 1 < 0 ? '−1' : name(orig - 1)}. `;
    if (borrowed) say += `${orig - lend} − ${name(sub)} can’t be done, so borrow 1 from the next column, worth ${base} here: ${name(orig - lend)} + ${base} = ${name(t)}${base === 2 ? ` (${t})` : ''}. ${name(t)} − ${name(sub)} = ${name(digit)}: write ${D(digit)}`;
    else say += `${name(t)} − ${name(sub)} = ${name(digit)}: write ${D(digit)}`;
    cols[i] = { top: t, changed: lent || borrowed, borrowed, lent, digit: D(digit), say };
    lend = borrowed ? 1 : 0;
  }
  const all = cols.map((c) => c.digit).join('');
  const whole = all.slice(0, al.point).replace(/^0+(?=.)/, '') || '0';
  const frac = al.fracLen ? all.slice(al.point) : null;
  const zero = /^0*$/.test(all);
  return { base, top, bottom, point: al.point, fracLen: al.fracLen, cols, swapped, result: { whole, frac }, neg: swapped && !zero };
}

export interface Partial {
  /** The digit of the multiplier this row is for. */
  by: string;
  /** a × that digit, in the base. */
  value: string;
  /** Places it is shifted left. */
  shift: number;
}

export interface Product {
  base: number;
  a: string;
  b: string;
  partials: Partial[];
  sum: Sum | null;
  result: string;
}

/** Long multiplication of whole numbers: one partial product per digit of the multiplier, then their sum. */
export function multiply(a: string, b: string, base: number): Product {
  const B = BigInt(base);
  const av = [...a].reduce((s, c) => s * B + BigInt(d(c)), 0n);
  const partials: Partial[] = [...b].reverse().map((digit, shift) => ({ by: digit, value: wholeToBase(av * BigInt(d(digit)), base), shift }));
  const total = [...b].reduce((s, c) => s * B + BigInt(d(c)), 0n) * av;
  const result = wholeToBase(total, base);
  if (partials.length < 2) return { base, a, b, partials, sum: null, result };
  const width = Math.max(...partials.map((p) => p.value.length + p.shift));
  const rows: Aligned[] = partials.map((p) => {
    const digits = (p.value + '0'.repeat(p.shift)).padStart(width, '0');
    const left = width - p.value.length - p.shift;
    return { digits: [...digits], padded: [...digits].map((_, i) => i < left || i >= width - p.shift) };
  });
  return { base, a, b, partials, sum: addRows(rows, base, width, 0), result };
}

// ---- Complements

export const flip = (bits: string) => [...bits].map((b) => (b === '0' ? '1' : '0')).join('');

export interface PlusOne {
  /** The carry into each column, left to right. */
  carries: number[];
  result: string;
  /** A carry out of the leftmost column. */
  out: boolean;
}

/** Adds 1 to a row of bits, keeping its width. */
export function plusOne(bits: string): PlusOne {
  const n = bits.length;
  const carries = Array(n).fill(0);
  const out = [...bits];
  let carry = 1;
  for (let i = n - 1; i >= 0; i--) {
    carries[i] = carry;
    const s = Number(bits[i]) + carry;
    out[i] = String(s % 2);
    carry = s >> 1;
  }
  return { carries, result: out.join(''), out: carry === 1 };
}

export interface Range {
  lo: bigint;
  hi: bigint;
}

export function signedRange(width: number, kind: 'ones' | 'twos'): Range {
  const half = 2n ** BigInt(width - 1);
  return kind === 'twos' ? { lo: -half, hi: half - 1n } : { lo: -(half - 1n), hi: half - 1n };
}

export interface Negative {
  width: number;
  value: bigint;
  /** The size of the number in bits, before complementing. */
  magnitude: string;
  ones: string;
  twos: PlusOne;
  /** When the number won't fit in the width. */
  overflow: string | null;
}

/** A number in a width, as sign-and-size, 1's complement and 2's complement. */
export function negative(value: bigint, width: number): Negative {
  const mag = value < 0n ? -value : value;
  const magnitude = wholeToBase(mag, 2).padStart(width, '0');
  const r2 = signedRange(width, 'twos');
  let overflow: string | null = null;
  if (value < r2.lo || value > r2.hi) overflow = `${value} is outside the range for ${width} bits, ${r2.lo} to ${r2.hi}: it needs more bits.`;
  else if (magnitude.length > width) overflow = `${mag} needs ${magnitude.length} bits.`;
  const bits = magnitude.slice(-width);
  const ones = flip(bits);
  return { width, value, magnitude: bits, ones, twos: plusOne(ones), overflow };
}

export interface ComplementSub {
  kind: 'ones' | 'twos';
  width: number;
  a: string;
  b: string;
  /** The subtrahend's complement, with the +1 step for 2's complement. */
  ones: string;
  twos: PlusOne | null;
  /** a + complement. */
  sum: Sum;
  carryOut: boolean;
  /** 1's complement: the end-around carry added back. */
  endAround: PlusOne | null;
  /** The answer's bits, before any sign. */
  bits: string;
  /** No carry: the answer is negative, its size the complement of the sum. */
  negative: boolean;
  /** The size of a negative answer: the complement of the sum. */
  magnitude: string | null;
  /** 1's complement's second zero: all 1s, read as 0. */
  negativeZero: boolean;
  overflow: string | null;
}

/**
 * Subtraction by adding the complement of the subtrahend, in `width` bits. With 1's complement an
 * end-around carry is added back; with 2's complement the carry is discarded. No carry means the
 * answer is negative, and its size is the complement of the sum.
 */
export function subtractByComplement(a: string, b: string, kind: 'ones' | 'twos', width: number): ComplementSub {
  let overflow: string | null = null;
  if (a.replace(/^0+/, '').length > width || b.replace(/^0+/, '').length > width) overflow = `The numbers need more than ${width} bits: choose a wider width.`;
  const A = a.replace(/^0+(?=.)/, '').padStart(width, '0').slice(-width);
  const Bb = b.replace(/^0+(?=.)/, '').padStart(width, '0').slice(-width);
  const ones = flip(Bb);
  const twos = kind === 'twos' ? plusOne(ones) : null;
  const comp = twos ? twos.result : ones;
  const sum = addRows(
    [
      { digits: [...A], padded: [...A].map(() => false) },
      { digits: [...comp], padded: [...comp].map(() => false) },
    ],
    2,
    width,
    0,
  );
  // A + (2ⁿ − B) carries out exactly when A ≥ B. For B = 0, 2ⁿ itself needs the extra bit: the
  // carry comes from forming the complement, not from the sum.
  const carryOut = sum.extra === '1' || Boolean(twos?.out);
  const rest = sum.cols.map((c) => c.digit).join('');
  let bits = rest;
  let endAround: PlusOne | null = null;
  if (carryOut && kind === 'ones') {
    endAround = plusOne(rest);
    bits = endAround.result;
  }
  const negativeAnswer = !carryOut;
  let magnitude: string | null = null;
  let negativeZero = false;
  if (negativeAnswer) {
    magnitude = kind === 'ones' ? flip(rest) : plusOne(flip(rest)).result;
    // All 1s with no carry is "negative zero" in 1's complement: the answer is 0.
    if (/^0+$/.test(magnitude)) {
      magnitude = null;
      negativeZero = kind === 'ones';
      bits = '0'.repeat(width);
    }
  }
  return { kind, width, a: A, b: Bb, ones, twos, sum, carryOut, endAround, bits, negative: negativeAnswer && magnitude !== null, magnitude, negativeZero, overflow };
}

export interface SignedSum {
  width: number;
  a: bigint;
  b: bigint;
  aBits: string;
  bBits: string;
  sum: Sum;
  carryOut: boolean;
  bits: string;
  /** What the bits read as, in 2's complement. */
  reads: bigint;
  overflow: boolean;
  outOfRange: string | null;
}

export const twosBits = (x: bigint, width: number) => (((x % 2n ** BigInt(width)) + 2n ** BigInt(width)) % 2n ** BigInt(width)).toString(2).padStart(width, '0');
export const readTwos = (bits: string) => (bits[0] === '1' ? BigInt(`0b${bits}`) - 2n ** BigInt(bits.length) : BigInt(`0b${bits}`));

/** Two signed numbers added in 2's complement, with overflow when the signs say it went wrong. */
export function signedAdd(a: bigint, b: bigint, width: number): SignedSum {
  const r = signedRange(width, 'twos');
  const bad = [a, b].filter((x) => x < r.lo || x > r.hi);
  const aBits = twosBits(a, width);
  const bBits = twosBits(b, width);
  const sum = addRows(
    [
      { digits: [...aBits], padded: [...aBits].map(() => false) },
      { digits: [...bBits], padded: [...bBits].map(() => false) },
    ],
    2,
    width,
    0,
  );
  const bits = sum.cols.map((c) => c.digit).join('');
  const reads = readTwos(bits);
  return {
    width,
    a,
    b,
    aBits,
    bBits,
    sum,
    carryOut: sum.extra === '1',
    bits,
    reads,
    overflow: reads !== a + b,
    outOfRange: bad.length ? `${bad.join(' and ')} ${bad.length === 1 ? 'is' : 'are'} outside the range for ${width} bits, ${r.lo} to ${r.hi}.` : null,
  };
}
