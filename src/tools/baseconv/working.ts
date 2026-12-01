// The working for a conversion, laid out as an ISC answer is written: the division ladder, the
// multiplication table for a fraction, digits under their place values, bits in groups. Each block
// knows its own plain text, for Copy working. The screen draws the blocks; see Work.tsx.
import {
  BaseName,
  baseName,
  DIGITS,
  decimalText,
  fracDigits,
  groupBits,
  ladder,
  plain,
  repeatingTex,
  repeatingText,
  sameNum,
  spaced,
  splitDigits,
  subscript,
  toBase,
  valueOf,
  bitsOf,
  type FracDigits,
  type Group,
  type InBase,
  type LadderRow,
  type Num,
} from './numbers';

export type Method = 'same' | 'division' | 'expansion' | 'grouping' | 'via-binary' | 'via-decimal';
export type Via = 'binary' | 'decimal';

export function methodFor(from: number, to: number, via: Via = 'binary'): Method {
  if (from === to) return 'same';
  if (from === 10) return 'division';
  if (to === 10) return 'expansion';
  const pair = [from, to].sort((a, b) => a - b).join(',');
  if (pair === '2,8' || pair === '2,16') return 'grouping';
  if (pair === '8,16') return via === 'decimal' ? 'via-decimal' : 'via-binary';
  return 'via-decimal';
}

/** Whether the syllabus covers a conversion: only bases 2, 8, 10 and 16. */
export const inSyllabus = (from: number, to: number) => [2, 8, 10, 16].includes(from) && [2, 8, 10, 16].includes(to);

export type Block =
  | { kind: 'say'; text: string; tone?: 'note' | 'warn' }
  | { kind: 'stage'; text: string }
  | { kind: 'math'; say?: string; tex: string; text: string; result?: boolean }
  | { kind: 'ladder'; base: number; rows: LadderRow[]; digits: string }
  | { kind: 'mult'; base: number; f: FracDigits; places: number }
  | { kind: 'expand'; base: number; whole: string; frac: string | null }
  | { kind: 'groups'; size: 3 | 4; dir: 'collect' | 'split'; whole: Group[]; frac: Group[]; other: number };

export interface Working {
  title: string;
  method: Method;
  blocks: Block[];
  answer: InBase;
  answerTex: string;
  answerText: string;
  check: Block[];
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
export const sup = (n: number) => [...String(n)].map((c) => SUP[c]).join('');

/** Digits for KaTeX. Binary digits are spaced in groups of `group` (3 or 4) when it isn't 0. */
export function digitsTex(whole: string, frac: string | null, base: number, group: number): string {
  const size = base === 2 ? group : 0;
  const body = size ? spaced(whole, frac, size, '\\,') : `${whole}${frac !== null ? `.${frac}` : ''}`;
  return `\\mathrm{${body}}`;
}

/** (digits)₍base₎ in KaTeX. */
export const numTex = (whole: string, frac: string | null, base: number, group = 0, neg = false) => `${neg ? '-' : ''}(${digitsTex(whole, frac, base, group)})_{${base}}`;
export const numText = (whole: string, frac: string | null, base: number, neg = false) => `${neg ? '−' : ''}(${whole}${frac !== null ? `.${frac}` : ''})${subscript(base)}`;

const inBaseTex = (x: InBase, base: number, group: number) => numTex(x.whole, x.frac ? x.frac.digits : null, base, group, x.neg);
const inBaseText = (x: InBase, base: number) => numText(x.whole, x.frac ? x.frac.digits : null, base, x.neg);

/** "11 → B": a remainder or digit above 9 as its letter. */
export const digitName = (d: number) => (d > 9 ? `${d} → ${DIGITS[d]}` : String(d));

/** The plain text of a block, line by line, for Copy working. */
export function blockText(b: Block): string[] {
  switch (b.kind) {
    case 'say':
      return [b.text];
    case 'stage':
      return [b.text];
    case 'math':
      return [[b.say, b.text].filter(Boolean).join(' ')];
    case 'ladder':
      return [
        ...b.rows.map((r) => `${b.base} | ${r.n}   remainder ${digitName(r.r)}`),
        `    0`,
        `Reading the remainders upwards: ${b.digits}`,
      ];
    case 'mult':
      return [...b.f.rows.map((r) => `${fracLine(r.num, r.den)} × ${b.base} = ${productText(r.num, r.den, b.base)} → ${DIGITS[r.digit]}`), `Reading the whole-number parts downwards: .${b.f.digits}`];
    case 'expand': {
      const cols = expandCols(b.whole, b.frac);
      return [`${cols.map((c) => `${c.digit}×${b.base}${sup(c.place)}`).join(' + ')}`];
    }
    case 'groups': {
      const all = [...b.whole, ...b.frac];
      const point = b.frac.length ? ` . ` : '';
      if (b.dir === 'collect') return [`${b.whole.map((g) => g.bits).join(' ')}${point}${b.frac.map((g) => g.bits).join(' ')}`, `${b.whole.map((g) => g.digit).join(' ')}${point}${b.frac.map((g) => g.digit).join(' ')}`].filter(() => all.length > 0);
      return [`${b.whole.map((g) => `${g.digit}→${g.bits}`).join(' ')}${point}${b.frac.map((g) => `${g.digit}→${g.bits}`).join(' ')}`];
    }
  }
}

export function workingText(w: Working): string {
  return [w.title, ...w.blocks.flatMap(blockText), ...w.check.flatMap(blockText)].join('\n');
}

/** A fraction for display: as a decimal (0.625) when it ends, otherwise as a fraction. */
function fracLine(n: bigint, d: bigint): string {
  return decimalText({ neg: false, whole: 0n, num: n, den: d }, 6).exact ? decimalText({ neg: false, whole: 0n, num: n, den: d }).text : `${n}/${d}`;
}

function productText(n: bigint, d: bigint, base: number): string {
  const p = n * BigInt(base);
  const v = { neg: false, whole: p / d, num: p % d, den: d };
  const t = decimalText(v, 6);
  return t.exact ? t.text : `${v.whole} ${v.num}/${d}`;
}

export interface ExpandCol {
  digit: string;
  value: number;
  place: number;
}

export function expandCols(whole: string, frac: string | null): ExpandCol[] {
  return [
    ...[...whole].map((d, i) => ({ digit: d, value: DIGITS.indexOf(d), place: whole.length - 1 - i })),
    ...[...(frac ?? '')].map((d, i) => ({ digit: d, value: DIGITS.indexOf(d), place: -(i + 1) })),
  ];
}

/** A product digit × base^place as text: whole numbers, or a decimal/fraction for negative places. */
export function placeValueText(base: number, place: number): string {
  if (place >= 0) return String(BigInt(base) ** BigInt(place));
  const den = BigInt(base) ** BigInt(-place);
  return decimalText({ neg: false, whole: 0n, num: 1n, den }, 6).exact ? decimalText({ neg: false, whole: 0n, num: 1n, den }).text : `1/${den}`;
}

export function productValue(c: ExpandCol, base: number): Num {
  if (c.place >= 0) return { neg: false, whole: BigInt(c.value) * BigInt(base) ** BigInt(c.place), num: 0n, den: 1n };
  const den = BigInt(base) ** BigInt(-c.place);
  const n = BigInt(c.value);
  return { neg: false, whole: n / den, num: n % den, den };
}

export function numValueTex(v: Num, places = 6): string {
  const t = decimalText(v, places);
  if (t.exact) return t.text.replace('−', '-');
  return `${t.text.replace('−', '-')}\\ldots`;
}

const valueTex = (v: Num) => {
  const t = decimalText(v, 6);
  if (t.exact) return t.text;
  // A fraction that doesn't end in decimal, such as one third: as a fraction.
  const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a);
  const k = g(v.num, v.den);
  return `${v.whole ? `${v.whole}` : ''}\\tfrac{${v.num / k}}{${v.den / k}}`;
};

interface Source {
  whole: string;
  frac: string | null;
  value: Num;
}

/**
 * The working for converting a number from one base to another, with `places` places for a
 * fraction that doesn't end.
 */
export function buildWorking(src: Source, from: number, to: number, places: number, via: Via = 'binary', group = 0): Working {
  const method = methodFor(from, to, via);
  const v = src.value;
  const mag: Num = { ...v, neg: false };
  const answer = toBase(v, to, places);
  const blocks: Block[] = [];
  const startTex = numTex(src.whole, src.frac, from, group, v.neg);
  const startText = numText(src.whole, src.frac, from, v.neg);
  const title = `${startText} in ${baseName(to)}`;

  if (v.neg && method !== 'same') blocks.push({ kind: 'say', text: `Work with the number without its minus sign, then put the sign back on the answer.` });

  const division = (value: Num, target: number, out: Block[]) => {
    const rows = ladder(value.whole, target);
    const wDigits = toBase({ ...value, num: 0n, den: 1n }, target, places).whole;
    if (value.whole === 0n) {
      // Nothing to divide: straight on to the fraction.
      out.push({ kind: 'say', text: 'The whole part is 0, and 0 is 0 in every base.' });
    } else {
      out.push({ kind: 'say', text: `Whole part: divide by ${target} again and again, writing each remainder beside it, until the quotient is 0.` });
      out.push({ kind: 'ladder', base: target, rows, digits: wDigits });
      if (target > 10 && rows.some((r) => r.r > 9)) out.push({ kind: 'say', text: `Remainders above 9 are written as letters: ${rows.filter((r) => r.r > 9).map((r) => digitName(r.r)).filter((x, i, a) => a.indexOf(x) === i).join(', ')}.`, tone: 'note' });
      out.push({ kind: 'math', say: 'Reading the remainders from the bottom up:', tex: `(${value.whole})_{10}=${numTex(wDigits, null, target, group)}`, text: `(${value.whole})₁₀ = ${numText(wDigits, null, target)}` });
    }
    if (value.num !== 0n) {
      const f = fracDigits(value.num, value.den, target, places);
      const part: Num = { neg: false, whole: 0n, num: value.num, den: value.den };
      out.push({ kind: 'say', text: `Fraction part: multiply by ${target} again and again. Each time, the whole-number part of the product is the next digit, and its fraction is multiplied next.` });
      out.push({ kind: 'mult', base: target, f, places });
      if (f.ended === 'exact') out.push({ kind: 'say', text: 'The fraction part became 0, so the multiplying stops there.', tone: 'note' });
      else if (f.repeat) out.push({ kind: 'say', text: `It stops at ${places} places, the limit set above. The fraction part never becomes 0: the digits repeat, ${repeatingText({ neg: false, whole: '0', frac: f })}`, tone: 'note' });
      else if (f.endsAfter) out.push({ kind: 'say', text: `It stops at ${places} places, the limit set above. It would end after ${f.endsAfter} places.`, tone: 'note' });
      else out.push({ kind: 'say', text: `It stops at ${places} places, the limit set above. The fraction part hasn’t become 0.`, tone: 'note' });
      const exact = decimalText(part, places).exact;
      out.push({
        kind: 'math',
        say: 'Reading the whole-number parts from the top down:',
        tex: `${exact ? `(${valueTex(part)})_{10}` : valueTex(part)}${f.ended === 'exact' ? '=' : '\\approx'}${numTex('0', f.digits, target, group)}`,
        text: `${exact ? `(${decimalOrFrac(part)})₁₀` : decimalOrFrac(part)} ${f.ended === 'exact' ? '=' : '≈'} ${numText('0', f.digits, target)}`,
      });
    }
  };

  const expansion = (whole: string, frac: string | null, base: number, value: Num, out: Block[]) => {
    const cols = expandCols(whole, frac);
    if (base > 10 && cols.some((c) => c.value > 9)) out.push({ kind: 'say', text: 'In hexadecimal, A = 10, B = 11, C = 12, D = 13, E = 14 and F = 15.', tone: 'note' });
    out.push({ kind: 'say', text: `Write each digit under its place value, a power of ${base}, and multiply.` });
    out.push({ kind: 'expand', base, whole, frac });
    const terms = cols.map((c) => `${c.value}\\times${base}^{${c.place}}`).join('+');
    const nonzero = cols.filter((c) => c.value !== 0);
    const prods = nonzero.map((c) => valueTex(productValue(c, base)));
    out.push({ kind: 'math', tex: `${numTex(whole, frac, base)}=${terms}`, text: `${numText(whole, frac, base)} = ${cols.map((c) => `${c.value}×${base}${sup(c.place)}`).join(' + ')}` });
    if (nonzero.length > 1) out.push({ kind: 'math', tex: `=${prods.join('+')}`, text: `= ${nonzero.map((c) => decimalOrFrac(productValue(c, base))).join(' + ')}` });
    const exact = decimalText(value, places);
    out.push({ kind: 'math', tex: `${exact.exact ? '=' : '\\approx'}${numValueTex(value, places)}`, text: `${exact.exact ? '=' : '≈'} ${exact.text}` });
    if (!exact.exact) out.push({ kind: 'say', text: `This fraction doesn’t end in decimal, so it is shown to ${places} places.`, tone: 'note' });
  };

  const size = (b: number) => (b === 8 ? 3 : 4) as 3 | 4;

  switch (method) {
    case 'same':
      blocks.push({ kind: 'say', text: `The number is already in ${baseName(to)}: there is nothing to convert. Choose another base under “To”.` });
      break;
    case 'division':
      division(mag, to, blocks);
      break;
    case 'expansion':
      expansion(src.whole, src.frac, from, mag, blocks);
      break;
    case 'grouping': {
      if (from === 2) {
        const s = size(to);
        const g = groupBits(src.whole, src.frac, s);
        blocks.push({ kind: 'say', text: `Each ${baseName(to)} digit stands for ${s} bits, because ${to} = 2${sup(s)}. Group the bits in ${s}s from the point: the whole part leftwards, the fraction rightwards.` });
        blocks.push({ kind: 'groups', size: s, dir: 'collect', whole: g.whole, frac: g.frac, other: to });
        blocks.push(...padNotes(g));
        blocks.push({ kind: 'say', text: `Write each group as its ${baseName(to)} digit.` });
      } else {
        const s = size(from);
        const g = splitDigits(src.whole, src.frac, s);
        blocks.push({ kind: 'say', text: `Each ${baseName(from)} digit stands for ${s} bits, because ${from} = 2${sup(s)}. Write each digit as its ${s} bits.` });
        blocks.push({ kind: 'groups', size: s, dir: 'split', whole: g.whole, frac: g.frac, other: from });
        blocks.push({ kind: 'say', text: 'Join the bits. Zeros at the far left of the whole part, and at the far right of the fraction, can be dropped.', tone: 'note' });
      }
      break;
    }
    case 'via-binary': {
      const s1 = size(from);
      const s2 = size(to);
      const g1 = splitDigits(src.whole, src.frac, s1);
      const bits = bitsOf(g1);
      blocks.push({ kind: 'say', text: `Convert to binary first, then regroup. ${BaseName(from)} digits are ${s1} bits each, ${baseName(to)} digits ${s2} bits each.` });
      blocks.push({ kind: 'stage', text: `Step 1: ${baseName(from)} to binary` });
      blocks.push({ kind: 'groups', size: s1, dir: 'split', whole: g1.whole, frac: g1.frac, other: from });
      blocks.push({ kind: 'math', tex: `${numTex(src.whole, src.frac, from)}=${numTex(bits.whole, bits.frac, 2, group)}`, text: `${numText(src.whole, src.frac, from)} = ${numText(bits.whole, bits.frac, 2)}` });
      const g2 = groupBits(bits.whole, bits.frac, s2);
      blocks.push({ kind: 'stage', text: `Step 2: binary to ${baseName(to)}, in groups of ${s2}` });
      blocks.push({ kind: 'groups', size: s2, dir: 'collect', whole: g2.whole, frac: g2.frac, other: to });
      blocks.push(...padNotes(g2));
      break;
    }
    case 'via-decimal': {
      blocks.push({ kind: 'say', text: from === 10 || to === 10 ? '' : `Go through decimal: first find the number’s value in decimal, then write that value in ${baseName(to)}.` });
      blocks.push({ kind: 'stage', text: `Step 1: ${baseName(from)} to decimal` });
      expansion(src.whole, src.frac, from, mag, blocks);
      blocks.push({ kind: 'stage', text: `Step 2: decimal to ${baseName(to)}` });
      division(mag, to, blocks);
      break;
    }
  }

  const answerTex = `${startTex}${answerEnds(answer) ? '=' : '\\approx'}${inBaseTex(answer, to, group)}`;
  const answerText = `${startText} ${answerEnds(answer) ? '=' : '≈'} ${inBaseText(answer, to)}`;
  if (method !== 'same') {
    blocks.push({ kind: 'math', say: 'Therefore,', tex: answerTex, text: answerText, result: true });
    const rep = repeatingTex(answer);
    if (rep && answer.frac?.repeat) blocks.push({ kind: 'math', say: 'Exactly, with the repeating digits marked:', tex: `${startTex}=(\\mathrm{${rep}})_{${to}}`, text: `${startText} = (${repeatingText(answer)})${subscript(to)}` });
  } else {
    blocks.push({ kind: 'math', tex: answerTex, text: answerText, result: true });
  }
  return { title, method, blocks: blocks.filter((b) => b.kind !== 'say' || b.text), answer, answerTex, answerText, check: method === 'same' ? [] : checkBlocks(src, answer, from, to, places) };
}

const decimalOrFrac = (v: Num) => {
  const t = decimalText(v, 6);
  return t.exact ? t.text : `${v.whole ? `${v.whole} ` : ''}${v.num}/${v.den}`;
};

export const answerEnds = (x: InBase) => !x.frac || x.frac.ended === 'exact';

function padNotes(g: { whole: Group[]; frac: Group[] }): Block[] {
  const out: Block[] = [];
  const wPad = g.whole[0]?.pad ?? 0;
  const fPad = g.frac.length ? g.frac[g.frac.length - 1].pad : 0;
  if (wPad) out.push({ kind: 'say', text: `${wPad === 1 ? 'A zero was' : `${wPad} zeros were`} added at the left of the whole part to fill its first group; they are shown pale. Zeros there don’t change the value.`, tone: 'note' });
  if (fPad) out.push({ kind: 'say', text: `${fPad === 1 ? 'A zero was' : `${fPad} zeros were`} added at the right of the fraction to fill its last group; they are shown pale. Zeros there don’t change the value; zeros added at the left of a fraction would.`, tone: 'note' });
  return out;
}

/** "Check your answer": the answer converted back to the starting base. */
function checkBlocks(src: Source, answer: InBase, from: number, to: number, places: number): Block[] {
  const back = valueOf(answer.whole, answer.frac ? answer.frac.digits : null, to, answer.neg);
  const exact = sameNum(back, src.value);
  const startText = numText(src.whole, src.frac, from, src.value.neg);
  // Back to decimal is the place values summed; back to another base is the same conversion the other way.
  if (from === 10) {
    const cols = expandCols(answer.whole, answer.frac ? answer.frac.digits : null).filter((c) => c.value !== 0);
    const shown = cols.length > 12 ? null : cols;
    const total = decimalText(back, places);
    return [
      {
        kind: 'math',
        say: 'Check: add up the answer’s place values.',
        tex: `${inBaseTex(answer, to, 0)}=${shown ? shown.map((c) => valueTex(productValue(c, to))).join('+') + '=' : ''}${numValueTex(back, places)}${exact ? '\\;\\checkmark' : ''}`,
        text: `${inBaseText(answer, to)} = ${shown ? shown.map((c) => decimalOrFrac(productValue(c, to))).join(' + ') + ' = ' : ''}${total.text}${exact ? ' ✓' : ''}`,
      },
      ...(exact ? [] : [{ kind: 'say' as const, text: `That is just under ${startText}, because the answer was cut off at ${places} places. The more places, the closer it gets.`, tone: 'note' as const }]),
    ];
  }
  const backIn = toBase(back, from, places);
  return [
    {
      kind: 'math',
      say: `Check: convert the answer back to ${baseName(from)}.`,
      tex: `${inBaseTex(answer, to, 0)}${answerEnds(backIn) ? '=' : '\\approx'}${inBaseTex(backIn, from, 0)}${exact ? '\\;\\checkmark' : ''}`,
      text: `${inBaseText(answer, to)} = ${inBaseText(backIn, from)}${exact ? ' ✓' : ''}`,
    },
    ...(exact ? [{ kind: 'say' as const, text: `That is the number we started with.`, tone: 'note' as const }] : [{ kind: 'say' as const, text: `That is just under ${startText}, because the answer was cut off at ${places} places.`, tone: 'note' as const }]),
  ];
}

/** The answer's digits as plain text, for practice and tests. */
export const answerDigits = (w: Working) => plain(w.answer);
