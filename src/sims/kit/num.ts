// Numbers as an ISC answer writes them: a sensible number of significant figures, scientific
// notation as "1.00 × 10⁻¹²" in text and 1.00\times10^{-12} in LaTeX, never "1e-12" or "10^-12".

const SUPER: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** Superscript digits, for "10⁻¹²" in plain text. */
export function superscript(n: number | string): string {
  return String(n)
    .split('')
    .map((c) => SUPER[c] ?? c)
    .join('');
}

interface Parts {
  /** The digits before "× 10ⁿ", with a minus sign as "-". */
  mantissa: string;
  /** The power of ten, or 0 when the number is written out in full. */
  exp: number;
}

/**
 * Splits a number into what is written: plain for 0.001 ≤ |x| < 10⁶ (and 0), scientific otherwise.
 * `sf` significant figures; trailing zeros are kept in scientific form (1.00 × 10⁻¹²) and in plain form
 * only when `keepZeros` is set, as a measured value is written (2.50 m).
 */
function parts(x: number, sf: number, keepZeros: boolean): Parts {
  if (x === 0) return { mantissa: '0', exp: 0 };
  const abs = Math.abs(x);
  if (abs >= 1e-3 && abs < 1e6) {
    let s = x.toPrecision(sf);
    // toPrecision gives "1.23e+5" for some large values with few figures; write them out.
    if (s.includes('e')) s = String(Number(s));
    if (!keepZeros && s.includes('.')) s = s.replace(/\.?0+$/, '');
    return { mantissa: s, exp: 0 };
  }
  const [raw, e] = x.toExponential(Math.max(sf - 1, 0)).split('e');
  let m = raw;
  // Past three figures, trailing zeros go (a given 1.000 × 10⁻⁵ reads as 1.00 × 10⁻⁵), unless asked for.
  if (!keepZeros && sf > 3) m = m.replace(/(\.\d\d\d*?)0+$/, '$1');
  return { mantissa: m, exp: Number(e) };
}

/** Plain text: "0.25", "−3.4", "1.00 × 10⁻¹²". */
export function sig(x: number, sf = 3, keepZeros = false): string {
  if (Number.isNaN(x)) return 'undefined';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  const { mantissa, exp } = parts(x, sf, keepZeros);
  const m = mantissa.replace('-', '−');
  return exp === 0 ? m : `${m} × 10${superscript(exp)}`;
}

/** LaTeX: "0.25", "-3.4", "1.00\times10^{-12}". */
export function tex(x: number, sf = 3, keepZeros = false): string {
  if (Number.isNaN(x)) return '\\text{undefined}';
  if (!Number.isFinite(x)) return x > 0 ? '\\infty' : '-\\infty';
  const { mantissa, exp } = parts(x, sf, keepZeros);
  return exp === 0 ? mantissa : `${mantissa}\\times10^{${exp}}`;
}

/** A value in LaTeX with its unit, such as 4.9\ \text{m s}^{-2}. The unit is LaTeX already. */
export function texQ(x: number, unit: string, sf = 3, keepZeros = false): string {
  return unit ? `${tex(x, sf, keepZeros)}\\ ${unit}` : tex(x, sf, keepZeros);
}

/** A value in brackets when negative, for substituting into a formula: (−3). */
export function texSub(x: number, sf = 4): string {
  const t = tex(x, sf);
  return x < 0 ? `(${t})` : t;
}

/**
 * A value about to be raised to a power: in brackets when negative or in standard form, since
 * 1.5\times10^{13}^2 is not LaTeX (and would mean the wrong thing if it were): (1.5\times10^{13})^2.
 */
export function texBase(x: number, sf = 4): string {
  const t = tex(x, sf);
  return x < 0 || t.includes('\\times') ? `(${t})` : t;
}

/** Plain text with a unit: "4.9 m/s²" style is the caller's; this only joins with a space. */
export function sigQ(x: number, unit: string, sf = 3): string {
  return unit ? `${sig(x, sf)} ${unit}` : sig(x, sf);
}

/** Rounds to `sf` significant figures, as a number. */
export function round(x: number, sf = 3): number {
  if (!Number.isFinite(x) || x === 0) return x;
  return Number(x.toPrecision(sf));
}

/** Text a number box shows: up to `places` decimals, no trailing zeros, no exponent for ordinary sizes. */
export function boxText(x: number, places = 4): string {
  if (!Number.isFinite(x)) return '';
  const abs = Math.abs(x);
  if (abs !== 0 && (abs < 1e-4 || abs >= 1e9)) return x.toExponential(3).replace(/\.?0+e/, 'e');
  return String(Number(x.toFixed(places)));
}
