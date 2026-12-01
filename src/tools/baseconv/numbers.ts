// Numbers in any base from 2 to 16, held exactly: a whole part and a fraction as a ratio of big
// integers, so 0.1 in decimal stays one tenth however it is converted. Everything the converter's
// working shows (the division ladder, the multiplication table, the place values, the groups of
// bits) is worked out here, and the tests check it against hand-worked answers.

export const DIGITS = '0123456789ABCDEF';

/** The four bases the syllabus names. */
export const NAMED = [2, 8, 10, 16] as const;

export function baseName(b: number): string {
  return ({ 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' } as Record<number, string>)[b] ?? `base ${b}`;
}

/** "Binary", "Base 5": the name at the start of a sentence. */
export const BaseName = (b: number) => baseName(b)[0].toUpperCase() + baseName(b).slice(1);

export function digitsAllowed(b: number): string {
  if (b === 2) return 'only 0 and 1';
  if (b <= 10) return `only 0 to ${b - 1}`;
  if (b === 11) return 'only 0 to 9 and A';
  return `only 0 to 9 and A to ${DIGITS[b - 1]}`;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
export const subscript = (n: number) => [...String(n)].map((d) => SUB[Number(d)]).join('');

/** A value: sign, whole part, and a fraction num/den in lowest terms with 0 ≤ num < den. */
export interface Num {
  neg: boolean;
  whole: bigint;
  num: bigint;
  den: bigint;
}

export interface Parsed {
  ok: true;
  value: Num;
  /** The digits as typed, in capitals, without grouping spaces, sign or prefix. */
  whole: string;
  frac: string | null;
}

export interface ParseError {
  ok: false;
  message: string;
  /** Where in the typed text the problem is, so the box can point at it. */
  at: number;
  length: number;
}

export type ParseResult = Parsed | ParseError;

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};

export function makeNum(neg: boolean, whole: bigint, num: bigint, den: bigint): Num {
  const g = gcd(num, den) || 1n;
  num /= g;
  den /= g;
  if (num === 0n) den = 1n;
  return { neg: neg && (whole !== 0n || num !== 0n), whole, num, den };
}

export const isZero = (v: Num) => v.whole === 0n && v.num === 0n;
export const sameNum = (a: Num, b: Num) => a.neg === b.neg && a.whole === b.whole && a.num === b.num && a.den === b.den;

/** Spaces, thin spaces and underscores group digits; they are not part of the number. */
const GROUPING = /[\s  _]/;
const SUBDIGIT = /[₀-₉]/;
const PREFIX: Record<number, string> = { 2: 'b', 8: 'o', 16: 'x' };

/**
 * Reads a number typed in a base's box. Letters in either case; a leading 0b, 0o or 0x for that
 * base; the base written after it, as (1011)₂ or (1011)2. Null for an empty box.
 */
export function parseNumber(raw: string, base: number): ParseResult | null {
  let toks = [...raw].map((ch, i) => ({ ch, i })).filter((t) => !GROUPING.test(t.ch));
  if (!toks.length) return null;
  const fail = (message: string, at: number, length = 1): ParseError => ({ ok: false, message, at, length });
  const name = baseName(base);

  // The base written after the number: subscript digits, or plain digits after a closing bracket.
  let end = toks.length;
  while (end > 0 && SUBDIGIT.test(toks[end - 1].ch)) end--;
  let marked: number | null = null;
  let markAt = -1;
  if (end < toks.length) {
    marked = Number(toks.slice(end).map((t) => SUB.indexOf(t.ch)).join(''));
    markAt = toks[end].i;
    toks = toks.slice(0, end);
  }
  if (toks[0]?.ch === '(') {
    const close = toks.findIndex((t) => t.ch === ')');
    if (close < 0) return fail('This bracket is never closed.', toks[0].i);
    const after = toks.slice(close + 1);
    if (after.length) {
      if (marked !== null || !after.every((t) => /\d/.test(t.ch))) return fail('After the bracket, write only the base, as in (1011)₂.', after[0].i);
      marked = Number(after.map((t) => t.ch).join(''));
      markAt = after[0].i;
    }
    toks = toks.slice(1, close);
  }
  if (marked !== null && marked !== base) {
    return fail(`This says base ${marked}, but this box is for ${name} numbers (base ${base}).`, markAt, String(marked).length);
  }

  let neg = false;
  if (toks[0] && (toks[0].ch === '-' || toks[0].ch === '−')) {
    neg = true;
    toks = toks.slice(1);
  }
  const p = PREFIX[base];
  if (p && toks.length > 2 && toks[0].ch === '0' && toks[1].ch.toLowerCase() === p) toks = toks.slice(2);

  let whole = '';
  let frac: string | null = null;
  for (const [k, t] of toks.entries()) {
    if (t.ch === '.') {
      if (frac !== null) return fail('A number has only one point.', t.i);
      frac = '';
      continue;
    }
    const d = DIGITS.indexOf(t.ch.toUpperCase());
    if (d < 0 || d >= base) {
      const shown = t.ch;
      let hint = '';
      const lower = t.ch.toLowerCase();
      if (k === 1 && toks[0].ch === '0' && ['b', 'o', 'x'].includes(lower) && lower !== PREFIX[base]) {
        hint = ` (0${lower} marks a${lower === 'o' ? 'n' : ''} ${baseName({ b: 2, o: 8, x: 16 }[lower as 'b' | 'o' | 'x'])} number: type it in that box.)`;
      } else if (t.ch === ',') {
        hint = ' Use a point for a fraction, and leave out commas.';
      }
      return fail(`${shown} isn’t ${base === 8 ? 'an' : 'a'} ${name} digit: ${name} uses ${digitsAllowed(base)}.${hint}`, t.i);
    }
    if (frac === null) whole += DIGITS[d];
    else frac += DIGITS[d];
  }
  if (!whole && !frac) return fail('Type some digits.', toks[0]?.i ?? 0);
  if (frac === '') frac = null;

  const B = BigInt(base);
  let w = 0n;
  for (const ch of whole) w = w * B + BigInt(DIGITS.indexOf(ch));
  let num = 0n;
  let den = 1n;
  for (const ch of frac ?? '') {
    num = num * B + BigInt(DIGITS.indexOf(ch));
    den *= B;
  }
  return { ok: true, value: makeNum(neg, w, num, den), whole: whole || '0', frac };
}

/** Parses, throwing on a bad number: for tests and generated questions. */
export function num(text: string, base: number): Num {
  const r = parseNumber(text, base);
  if (!r || !r.ok) throw new Error(`Not a base-${base} number: ${text}`);
  return r.value;
}

export function wholeToBase(n: bigint, base: number): string {
  if (n === 0n) return '0';
  const B = BigInt(base);
  let s = '';
  while (n > 0n) {
    s = DIGITS[Number(n % B)] + s;
    n /= B;
  }
  return s;
}

export interface LadderRow {
  /** The number divided. */
  n: bigint;
  /** What it leaves. */
  r: number;
}

/** Repeated division: each row is the number divided and its remainder; the last quotient is 0. */
export function ladder(n: bigint, base: number): LadderRow[] {
  const B = BigInt(base);
  const rows: LadderRow[] = [];
  do {
    rows.push({ n, r: Number(n % B) });
    n /= B;
  } while (n > 0n);
  return rows;
}

export interface FracRow {
  /** The fraction multiplied, num/den. */
  num: bigint;
  den: bigint;
  /** The product's whole part: the digit carried out. */
  digit: number;
  /** The fraction left over. */
  restNum: bigint;
}

export interface FracDigits {
  rows: FracRow[];
  /** The digits to the number of places asked for. */
  digits: string;
  /** 'exact' when the fraction became 0 within the places; 'limit' when the places ran out first. */
  ended: 'exact' | 'limit';
  /** When the digits repeat: where the repeating block starts and how long it is. */
  repeat: { start: number; length: number; head: string; digits: string } | null;
  /** When it ends, but only after more places than were asked for. */
  endsAfter: number | null;
}

/** How far to look for a repeat or an end beyond the places shown. */
const SEARCH = 800;

/** Repeated multiplication of the fraction num/den by the base. */
export function fracDigits(num: bigint, den: bigint, base: number, places: number): FracDigits {
  const B = BigInt(base);
  const rows: FracRow[] = [];
  const all: number[] = [];
  const seen = new Map<bigint, number>();
  let repeat: FracDigits['repeat'] = null;
  let endsAt: number | null = null;
  let n = num;
  for (let i = 0; i < Math.max(places, SEARCH); i++) {
    if (n === 0n) {
      endsAt = i;
      break;
    }
    if (!repeat) {
      const before = seen.get(n);
      if (before !== undefined) {
        const text = all.map((d) => DIGITS[d]).join('');
        repeat = { start: before, length: i - before, head: text.slice(0, before), digits: text.slice(before, i) };
      } else seen.set(n, i);
    }
    // Once the repeat is known, only the places asked for are still needed.
    if (repeat && i >= places) break;
    const p = n * B;
    const digit = Number(p / den);
    const rest = p % den;
    if (i < places) rows.push({ num: n, den, digit, restNum: rest });
    all.push(digit);
    n = rest;
  }
  const exact = endsAt !== null && endsAt <= places;
  return {
    rows,
    digits: all.slice(0, places).map((d) => DIGITS[d]).join(''),
    ended: exact ? 'exact' : 'limit',
    repeat,
    endsAfter: endsAt !== null && endsAt > places ? endsAt : null,
  };
}

export interface InBase {
  neg: boolean;
  whole: string;
  /** Null for a whole number. */
  frac: FracDigits | null;
}

export function toBase(v: Num, base: number, places: number): InBase {
  return { neg: v.neg, whole: wholeToBase(v.whole, base), frac: v.num === 0n ? null : fracDigits(v.num, v.den, base, places) };
}

/** The digits as plain text, to the places shown. */
export function plain(x: InBase): string {
  return `${x.neg ? '−' : ''}${x.whole}${x.frac ? `.${x.frac.digits}` : ''}`;
}

/** The value of digits in a base, exactly. */
export function valueOf(whole: string, frac: string | null, base: number, neg = false): Num {
  const B = BigInt(base);
  let w = 0n;
  for (const ch of whole) w = w * B + BigInt(DIGITS.indexOf(ch));
  let n = 0n;
  let d = 1n;
  for (const ch of frac ?? '') {
    n = n * B + BigInt(DIGITS.indexOf(ch));
    d *= B;
  }
  return makeNum(neg, w, n, d);
}

/** A value written in a base, to `places` places: what goes in each box. */
export function written(v: Num, base: number, places: number): string {
  return plain(toBase(v, base, places));
}

/** The digits with a repeating block marked by an overline (combining U+0305 on each digit). */
export function repeatingText(x: InBase): string | null {
  const r = x.frac?.repeat;
  if (!r) return null;
  return `${x.neg ? '−' : ''}${x.whole}.${r.head}${[...r.digits].map((d) => `${d}̅`).join('')}…`;
}

export function repeatingTex(x: InBase): string | null {
  const r = x.frac?.repeat;
  if (!r) return null;
  return `${x.neg ? '-' : ''}${x.whole}.${r.head}\\overline{${r.digits}}`;
}

/** Digits split into groups of `size` with thin spaces: whole parts from the point leftwards, fractions rightwards. */
export function spaced(whole: string, frac: string | null, size: number, sep = ' '): string {
  const w: string[] = [];
  for (let end = whole.length; end > 0; end -= size) w.unshift(whole.slice(Math.max(0, end - size), end));
  const f: string[] = [];
  for (let start = 0; frac && start < frac.length; start += size) f.push(frac.slice(start, start + size));
  return `${w.join(sep)}${frac !== null ? `.${f.join(sep)}` : ''}`;
}

export interface Group {
  /** The bits of the group, padding included. */
  bits: string;
  /** How many zeros were added to fill it: on the left of a whole part's first group, the right of a fraction's last. */
  pad: number;
  /** Its digit in the other base. */
  digit: string;
}

const stripLeading = (s: string) => s.replace(/^0+(?=.)/, '');

/**
 * Bits collected into groups of 3 (octal) or 4 (hexadecimal): the whole part from the point
 * leftwards, the fraction from the point rightwards, with zeros added to fill the end groups.
 */
export function groupBits(whole: string, frac: string | null, size: 3 | 4): { whole: Group[]; frac: Group[] } {
  const w = stripLeading(whole);
  const wPad = (size - (w.length % size)) % size;
  const wFull = '0'.repeat(wPad) + w;
  const wholeGroups: Group[] = [];
  for (let i = 0; i < wFull.length; i += size) {
    const bits = wFull.slice(i, i + size);
    wholeGroups.push({ bits, pad: i === 0 ? wPad : 0, digit: DIGITS[parseInt(bits, 2)] });
  }
  const fracGroups: Group[] = [];
  if (frac) {
    const fPad = (size - (frac.length % size)) % size;
    const fFull = frac + '0'.repeat(fPad);
    for (let i = 0; i < fFull.length; i += size) {
      const bits = fFull.slice(i, i + size);
      fracGroups.push({ bits, pad: i + size >= fFull.length ? fPad : 0, digit: DIGITS[parseInt(bits, 2)] });
    }
  }
  return { whole: wholeGroups, frac: fracGroups };
}

/** Each octal or hexadecimal digit written as its 3 or 4 bits: the reverse of grouping. */
export function splitDigits(whole: string, frac: string | null, size: 3 | 4): { whole: Group[]; frac: Group[] } {
  const g = (d: string): Group => ({ bits: DIGITS.indexOf(d).toString(2).padStart(size, '0'), pad: 0, digit: d });
  return { whole: [...whole].map(g), frac: [...(frac ?? '')].map(g) };
}

/** The bits that groups make, with the zeros at the far ends dropped. */
export function bitsOf(groups: { whole: Group[]; frac: Group[] }): { whole: string; frac: string | null } {
  const whole = stripLeading(groups.whole.map((x) => x.bits).join('')) || '0';
  const f = groups.frac.map((x) => x.bits).join('').replace(/0+$/, '');
  return { whole, frac: groups.frac.length ? f || null : null };
}

/** A fraction num/den as a decimal, exactly when it ends within 12 places; otherwise null. */
export function exactDecimal(n: bigint, d: bigint): string | null {
  let digits = '';
  let r = n % d;
  for (let i = 0; i < 12 && r !== 0n; i++) {
    r *= 10n;
    digits += String(r / d);
    r %= d;
  }
  if (r !== 0n) return null;
  return `${n / d}${digits ? `.${digits}` : ''}`;
}

/** A value as a decimal, to `places` places when it doesn't end. */
export function decimalText(v: Num, places = 6): { text: string; exact: boolean } {
  const exact = exactDecimal(v.num, v.den);
  const sign = v.neg ? '−' : '';
  if (v.num === 0n) return { text: `${sign}${v.whole}`, exact: true };
  if (exact !== null) return { text: `${sign}${v.whole}${exact.slice(1)}`, exact: true };
  const f = fracDigits(v.num, v.den, 10, places);
  return { text: `${sign}${v.whole}.${f.digits}`, exact: false };
}

/** A fraction num/den for KaTeX: as a decimal when it ends, else as a fraction. */
export function fracTex(n: bigint, d: bigint): string {
  const exact = exactDecimal(n, d);
  if (exact !== null) return exact;
  const whole = n / d;
  const r = n % d;
  return `${whole ? `${whole}` : ''}\\tfrac{${r}}{${d}}`;
}

export function fracText(n: bigint, d: bigint): string {
  const exact = exactDecimal(n, d);
  if (exact !== null) return exact;
  const whole = n / d;
  const r = n % d;
  return `${whole ? `${whole} ` : ''}${r}/${d}`;
}

/** Whether a value can be written exactly in a base: every prime of its denominator divides the base. */
export function endsIn(v: Num, base: number): boolean {
  let d = v.den;
  const B = BigInt(base);
  for (;;) {
    const g = gcd(d, B);
    if (g === 1n) return d === 1n;
    d /= g;
  }
}
