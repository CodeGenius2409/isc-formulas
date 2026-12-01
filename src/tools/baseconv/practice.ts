// Practice: random conversions of the kinds ISC asks, in the ranges the papers use, checked as the
// student types, and, when an answer is wrong, the step that most likely went wrong.
import { baseName, DIGITS, num, parseNumber, sameNum, written, type Num } from './numbers';
import { methodFor } from './working';

export interface Question {
  /** The number, in its base, as the question shows it. */
  text: string;
  from: number;
  to: number;
  /** The answer's digits. */
  answer: string;
  /** Fraction digits to give, when the answer doesn't end. */
  places: number;
}

/** A small seeded generator, so a question can be made again from its seed. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)],
  };
}

/** Fractions that end in binary within 3 or 4 places, as the papers use. */
const FRACTIONS = ['5', '25', '75', '125', '375', '625', '875', '0625', '1875'];

type Kind = [from: number, to: number, fraction: boolean];
const KINDS: Kind[] = [
  [10, 2, false],
  [10, 2, true],
  [10, 8, false],
  [10, 16, false],
  [2, 10, false],
  [2, 10, true],
  [8, 10, false],
  [16, 10, false],
  [2, 8, false],
  [2, 8, true],
  [2, 16, false],
  [2, 16, true],
  [8, 2, false],
  [16, 2, false],
  [8, 16, false],
  [16, 8, false],
];

export function makeQuestion(seed: number): Question {
  const g = rng(seed);
  const [from, to, fraction] = g.pick(KINDS);
  // The size of the papers' numbers: two to four hex digits, up to about 11 bits.
  const whole = BigInt(from === 10 && to === 16 ? g.int(100, 4095) : from === 10 ? g.int(20, 999) : g.int(20, 2047));
  let value: Num = { neg: false, whole, num: 0n, den: 1n };
  if (fraction) {
    const f = g.pick(FRACTIONS);
    value = num(`${whole}.${f}`, 10);
    // From binary, the fraction comes from the bits: up to 4 of them.
    if (from === 2) value = num(`${whole.toString(2)}.${g.int(1, 15).toString(2).padStart(4, '0').replace(/0+$/, '')}`, 2);
  }
  const text = written(value, from, 8);
  return { text, from, to, answer: written(value, to, 8), places: 8 };
}

export type Verdict = { right: true } | { right: false; why: string; step: string | null };

const clean = (s: string) => s.replace(/[\s  _]/g, '').toUpperCase();
const reverse = (s: string) => [...s].reverse().join('');

/** Groups taken from the wrong end: bits grouped from the left, as if no padding were needed. */
function groupedFromLeft(whole: string, frac: string | null, size: number): string {
  const wrongWhole = [];
  for (let i = 0; i < whole.length; i += size) wrongWhole.push(DIGITS[parseInt(whole.slice(i, i + size), 2)]);
  let f = '';
  if (frac) {
    // A fraction padded on the left instead of the right.
    const pad = (size - (frac.length % size)) % size;
    const full = '0'.repeat(pad) + frac;
    for (let i = 0; i < full.length; i += size) f += DIGITS[parseInt(full.slice(i, i + size), 2)];
  }
  return `${wrongWhole.join('')}${frac ? `.${f}` : ''}`;
}

/** Marks an answer, and when it's wrong, finds the slip it most likely came from. */
export function check(q: Question, typed: string): Verdict {
  const t = clean(typed);
  if (!t) return { right: false, why: 'Type your answer first.', step: null };
  const parsed = parseNumber(typed, q.to);
  if (!parsed) return { right: false, why: 'Type your answer first.', step: null };
  if (!parsed.ok) return { right: false, why: parsed.message, step: null };
  const want = num(q.answer, q.to);
  const value = num(q.text, q.from);
  if (sameNum(parsed.value, want)) return { right: true };
  const answer = clean(q.answer);
  const [aw, af = ''] = answer.split('.');
  const got = `${parsed.whole}${parsed.frac !== null ? `.${parsed.frac}` : ''}`;
  const [gw, gf = ''] = got.split('.');
  const method = methodFor(q.from, q.to);

  if (method === 'division' && gw === reverse(aw) && aw !== reverse(aw)) return { right: false, why: 'You read the remainders from the top down.', step: 'Read the remainders from the bottom up: the last remainder is the first digit.' };
  if (method === 'expansion') {
    const digitSum = [...q.text.replace('.', '')].reduce((s, c) => s + DIGITS.indexOf(c), 0);
    if (gw === String(digitSum) && !af) return { right: false, why: 'You added the digits without their place values.', step: `Multiply each digit by its power of ${q.from} first.` };
    const rev = written(num(reverse(q.text), q.from), 10, 8);
    if (got === rev && !q.text.includes('.')) return { right: false, why: 'You gave the place values from the wrong end.', step: `The rightmost digit is worth ${q.from}⁰ = 1, the next ${q.from}¹ = ${q.from}, and so on leftwards.` };
  }
  if (q.from === 2 && (q.to === 8 || q.to === 16)) {
    const size = q.to === 8 ? 3 : 4;
    const [bw, bf = null] = q.text.split('.');
    const wrong = groupedFromLeft(bw, bf, size);
    if (got === wrong) return { right: false, why: 'Your groups start from the wrong end.', step: 'Group from the point: the whole part leftwards, padding its first group with zeros on the left; the fraction rightwards, padding its last group on the right.' };
  }
  if (q.to === 16 && /^[0-9]+$/.test(gw)) {
    const asNumbers = [...aw].map((c) => String(DIGITS.indexOf(c))).join('');
    if (gw === asNumbers && /[A-F]/.test(aw)) return { right: false, why: 'Each place holds one hexadecimal digit.', step: 'Write 10 to 15 as the letters A to F: 10 → A, 11 → B, 12 → C, 13 → D, 14 → E, 15 → F.' };
  }
  if (q.from === 16 && method === 'expansion' && /[A-F]/.test(q.text)) {
    // A letter read as a number of the wrong size.
    const misread = [...q.text].map((c) => (/[A-F]/.test(c) ? 1 : DIGITS.indexOf(c)));
    let total = 0;
    for (const d of misread) total = total * 16 + d;
    if (gw === String(total)) return { right: false, why: 'A letter was read as 1.', step: 'In hexadecimal A = 10, B = 11, C = 12, D = 13, E = 14 and F = 15.' };
  }
  if (gw === aw && af && gf && af.startsWith(gf) && gf.length < af.length) return { right: false, why: 'Your fraction stops too early.', step: `Keep multiplying until the fraction part becomes 0. Here that takes ${af.length} places.` };
  if (gw === aw && af !== gf) return { right: false, why: 'The whole part is right; the fraction isn’t.', step: method === 'division' ? 'Check each multiplication in the fraction table, and read the carried digits from the top down.' : 'Check the fraction’s digits: they count place values ½, ¼, ⅛… of the base.' };
  if (gw !== aw && af === gf && af) return { right: false, why: 'The fraction is right; the whole part isn’t.', step: method === 'division' ? 'Check each division and its remainder.' : 'Check the whole part’s digits and place values.' };
  for (const other of [2, 8, 10, 16].filter((b) => b !== q.to && b !== q.from)) {
    const there = parseNumber(got, other);
    if (there?.ok && sameNum(there.value, value) && written(value, other, 8) === got) return { right: false, why: `That is the number in ${baseName(other)}, not ${baseName(q.to)}.`, step: `Divide by ${q.to}, not ${other}.` };
  }
  if (parsed.value.num === 0n && want.num === 0n) {
    const B = BigInt(q.to);
    if (parsed.value.whole === want.whole * B) return { right: false, why: 'One digit too many.', step: 'Check for an extra 0 at the end, or one remainder written twice.' };
    if (parsed.value.whole * B === want.whole || parsed.value.whole === want.whole / B) return { right: false, why: 'One digit too few.', step: method === 'division' ? 'The last division leaves a quotient of 0, and its remainder is the first digit. Don’t leave it out.' : 'Check that every digit was counted.' };
  }
  return { right: false, why: 'Not quite.', step: null };
}

/** The question as the papers write it: (1011.01)₂ = (?)₁₀. */
export function questionText(q: Question): string {
  return `Convert (${q.text}) in ${baseName(q.from)} to ${baseName(q.to)}.`;
}
