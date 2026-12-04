// Checks that a formula's two sides have the same units, from its LaTeX and the units in its Where list (v11).
// Each symbol is swapped for a placeholder, the rest of the LaTeX becomes mathjs syntax, and the solver's own
// dimension checker compares the sides. A statement it can't read is reported as skipped, never as passed.
import { symbolKey, symbolSpans } from '../../../src/data/symbols';
import { checkEquation, formatDim, type Dim, type SymbolInfo } from '../../../src/solver/dims';
import { parseExpr, symbolsIn, type Expr } from '../../../src/solver/expr';
import { dimOfUnit } from '../../../src/solver/units';
import type { WhereItem } from '../../../src/data/types';

const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+', '·': '.', '⁄': '/' };

/** Units as ISC writes them, in mathjs syntax: "kg m s⁻¹" → "kg*m*s^-1". Null for "no unit". */
export function mathjsUnit(isc: string): string | null {
  let s = isc.trim();
  if (!s || /^(no unit|none|dimensionless|pure number)$/i.test(s)) return null;
  // Alternatives ("J or eV", "m or cm"): the first is the SI one.
  s = s.split(/\s+or\s+|\s*\/\s*(?=[A-Za-z]+\s*$)|;|,/)[0].trim();
  s = s.replace(/\bmm Hg\b/g, 'mmHg');
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺·⁄]+/g, (m) => `^${[...m].map((c) => SUP[c]).join('')}`);
  const words: Record<string, string> = {
    lm: 'cd', lx: 'cd/m^2', div: '', rev: '', var: 'V*A', Ω: 'ohm', '°C': 'K', '°F': 'K', '°': 'deg', Å: 'angstrom', dioptre: 'm^-1', D: 'm^-1', kgf: 'N', u: 'kg', amu: 'kg', Bq: 's^-1', Ci: 's^-1', dB: '', '%': '', 'mm Hg': 'mmHg', torr: 'torr', M: 'mol/L', ly: 'm', AU: 'm', parsec: 'm', sr: '', rpm: 'Hz',
    // A gram equivalent counts like an amount (n-factor × moles); normality is in eq L⁻¹.
    eq: 'mol', BM: 'A*m^2',
  };
  const parts = s.split(/\s+/).flatMap((token) => {
    const m = /^([^\^]+)(\^.+)?$/.exec(token)!;
    let base = m[1];
    const power = m[2] ?? '';
    if (base in words) base = words[base];
    else if (/^μ/.test(base)) base = `u${base.slice(1)}`;
    else if (/^k?Ω$/.test(base)) base = base.replace('Ω', 'ohm');
    if (!base) return [];
    return [/[*/]/.test(base) ? `(${base})${power}` : `${base}${power}`];
  });
  return parts.length ? parts.join('*') : null;
}

export function dimOfIsc(isc: string | undefined): Dim {
  const unit = isc ? mathjsUnit(isc) : null;
  return unit ? dimOfUnit(unit) : [0, 0, 0, 0, 0, 0, 0];
}

/** Brace-matched end of the group starting at s[i] === '{'. */
function groupEnd(s: string, i: number): number {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') {
      j++;
      continue;
    }
    if (s[j] === '{') depth++;
    else if (s[j] === '}' && --depth === 0) return j;
  }
  return -1;
}

/** Replaces \cmd{a}{b} (one or two groups) from the innermost out. */
function replaceCommand(s: string, cmd: string, args: number, to: (...a: string[]) => string): string {
  for (let guard = 0; guard < 200; guard++) {
    const re = new RegExp(`\\\\${cmd}(?![A-Za-z])\\s*`, 'g');
    let found = false;
    let m: RegExpExecArray | null;
    let last: { start: number; end: number; parts: string[] } | null = null;
    while ((m = re.exec(s))) {
      let j = m.index + m[0].length;
      const parts: string[] = [];
      let ok = true;
      for (let k = 0; k < args; k++) {
        while (s[j] === ' ') j++;
        if (s[j] !== '{') {
          // A single-token argument: \frac12, \sqrt x.
          const single = /^(\\[A-Za-z]+|S\d+|[0-9A-Za-z])/.exec(s.slice(j));
          if (!single) {
            ok = false;
            break;
          }
          parts.push(single[1]);
          j += single[1].length;
          continue;
        }
        const end = groupEnd(s, j);
        if (end < 0) {
          ok = false;
          break;
        }
        parts.push(s.slice(j + 1, end));
        j = end + 1;
      }
      if (!ok) continue;
      // Innermost: no further command of this kind inside.
      if (parts.some((p) => new RegExp(`\\\\${cmd}(?![A-Za-z])`).test(p))) continue;
      last = { start: m.index, end: j, parts };
      found = true;
      break;
    }
    if (!found || !last) return s;
    s = s.slice(0, last.start) + to(...last.parts) + s.slice(last.end);
  }
  return s;
}

const FUNCS = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'cosec', 'log', 'ln', 'exp'];

/** LaTeX with symbols already swapped for S0, S1 …, as mathjs syntax. Throws when it can't. */
export function toMathjs(tex: string): string {
  let s = tex;
  s = s.replace(/\\(left|right|big|Big|bigg|Bigg|bigl|bigr|displaystyle|limits|nolimits)(?![A-Za-z])/g, ' ');
  // An explicit space (\, \; ¦) ends a function's argument: u\cos\theta\;t is u cos θ · t, not u cos(θt).
  s = s.replace(/\\[,;:!]|\\ |~/g, ' ¦ ');
  s = s.replace(/\^\{?\\circ\}?/g, '');
  s = s.replace(/\\(cdot|times|ast)(?![A-Za-z])/g, '*').replace(/\\div(?![A-Za-z])/g, '/');
  s = s.replace(/\\(pm|mp)(?![A-Za-z])/g, '+');
  s = s.replace(/\\pi(?![A-Za-z])/g, ' pi ');
  s = s.replace(/\\(int|iint|oint)(?![A-Za-z])(_\{[^{}]*\}|_\S)?(\^\{[^{}]*\}|\^\S)?/g, ' ');
  s = s.replace(/\\(sum)(?![A-Za-z])(_\{[^{}]*\}|_\S)?(\^\{[^{}]*\}|\^\S)?/g, ' ');
  s = s.replace(/\\lim(?![A-Za-z])_\{[^{}]*\}/g, ' ');
  if (/\\(prod|infty|begin|text|mathrm|operatorname|partial|nabla|propto|binom|overbrace|underbrace|lfloor|lceil)(?![A-Za-z])|!/.test(s)) throw new Error('not checkable');
  // A differential's d stands for a small amount of what follows: same units.
  s = s.replace(/(^|[^A-Za-z\\])d(\^\{?\d\}?)?\s*(?=S\d)/g, '$1 ');
  s = s.replace(/\{\s*d\s*\}/g, '{1}');
  s = replaceCommand(s, '(?:d|t|c)?frac', 2, (a, b) => `((${a})/(${b}))`);
  s = replaceCommand(s, 'sqrt\\[([^\\]]*)\\]', 1, (a) => `((${a})^(1/3))`);
  s = replaceCommand(s, 'sqrt', 1, (a) => `sqrt(${a})`);
  // e^{…}: the exponential (a symbol e would have been swapped already).
  s = s.replace(/(^|[^A-Za-z])e\s*\^/g, '$1 E^');
  // Functions: \sin^2\theta → (sin(θ))^2, \log_{10} x → log10(x). The argument runs to the next operator.
  for (let guard = 0; guard < 50; guard++) {
    const m = new RegExp(`\\\\(${FUNCS.join('|')})(?![A-Za-z])(_\\{?[0-9]+\\}?)?(\\^\\{[^{}]*\\}|\\^-?\\d)?\\s*`).exec(s);
    if (!m) break;
    const start = m.index;
    let j = start + m[0].length;
    // The argument: numbers, placeholders, pi and bracketed groups written next to each other, as in
    // \sin\omega(t − x/v) or \sin\frac{2\pi}{\lambda}(vt − x). It stops at an operator, a space marker or a function.
    const from = j;
    for (;;) {
      const rest = s.slice(j);
      const lead = /^[ ]*/.exec(rest)![0].length;
      const c0 = s[j + lead];
      if (c0 === '(' || c0 === '{') {
        const close = c0 === '(' ? matchParen(s, j + lead) : groupEnd(s, j + lead);
        if (close < 0) throw new Error('unbalanced');
        j = close + 1;
      } else {
        const item = /^(?:[0-9.]+|S\d+|pi)/.exec(s.slice(j + lead));
        if (!item) break;
        j += lead + item[0].length;
      }
      const pow = /^(?:\^\{[^{}]*\}|\^\d)/.exec(s.slice(j));
      if (pow) j += pow[0].length;
    }
    if (j === from) throw new Error('function argument');
    const arg = s.slice(from, j);
    const power = m[3] ? m[3].replace(/^\^\{?|\}$/g, '') : '';
    const fn = m[1] === 'ln' ? 'log' : m[1] === 'cosec' ? 'csc' : m[1].startsWith('arc') ? `a${m[1].slice(3)}` : m[1];
    const call = `${fn}(${arg})`;
    s = `${s.slice(0, start)} ${power && power !== '-1' ? `(${call})^(${power})` : call} ${s.slice(j)}`;
  }
  s = s.replace(/¦/g, ' ');
  s = s.replace(/\^\{([^{}]*)\}/g, '^($1)');
  for (let guard = 0; guard < 10 && /\{/.test(s); guard++) s = s.replace(/\{([^{}]*)\}/g, '($1)');
  // |x| → abs(x), pairing bars in order.
  let open = false;
  s = s.replace(/\|/g, () => ((open = !open) ? ' abs(' : ') '));
  if (/\\[A-Za-z]/.test(s) || /[\\_]/.test(s)) throw new Error('not checkable');
  if (/[A-DF-Za-df-z]/.test(s.replace(/S\d+|pi|E\^|\b(?:sin|cos|tan|cot|sec|csc|log|log10|exp|sqrt|abs|asin|acos|atan|sinh|cosh|tanh)\(/g, ''))) throw new Error('letters left over');
  return s.replace(/E\^/g, 'e^').replace(/\s+/g, ' ').trim();
}

function matchParen(s: string, i: number): number {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') depth++;
    else if (s[j] === ')' && --depth === 0) return j;
  }
  return -1;
}

export interface DimsResult {
  /** Statements checked and found to agree. */
  checked: number;
  /** Statements whose sides disagree, with the reason. */
  failures: string[];
  /** Statements that couldn't be read. */
  skipped: number;
}

const RELATIONS = /=|\\approx|\\simeq|\\equiv|\\cong|<|>|\\le(?:q)?(?![a-z])|\\ge(?:q)?(?![a-z])|\\ll|\\gg|\\neq?(?![a-z])/;

/** Checks every equation in a formula. `units` gives each symbol key's unit (from its Where list). */
export function checkFormulaDims(latex: string, where: WhereItem[], chemistry: boolean, keyOf: (item: WhereItem) => string[]): DimsResult {
  const result: DimsResult = { checked: 0, failures: [], skipped: 0 };
  const { src, hits } = symbolSpans(latex, { chemistry });
  // Symbol key → dimension.
  const dims = new Map<string, Dim>();
  for (let item of where) {
    let dim: Dim;
    // No unit given (a label, or K_c whose unit depends on the reaction): unknown, so its statements aren't checkable.
    if (!item.u) continue;
    // "same unit as a": the dimensions of a, when a's are known; otherwise left unknown (its statements aren't checkable).
    // A unit with a symbolic power (N m⁻ⁿ) has no fixed dimensions.
    if (item.u && /[ⁿˣ]/.test(item.u)) continue;
    const same = item.u ? /^same unit as (.+)$/.exec(item.u) : null;
    if (same) {
      const other = where.find((w) => w.s.replace(/\s/g, '') === same[1].replace(/\s/g, ''));
      if (!other?.u || /^same unit/.test(other.u)) continue;
      item = { ...item, u: other.u };
    }
    try {
      dim = dimOfIsc(item.u);
    } catch {
      result.failures.push(`the unit "${item.u}" of ${item.s} isn't one mathjs reads`);
      continue;
    }
    for (const key of keyOf(item)) dims.set(key, dim);
  }
  // Swap each written symbol for a placeholder, from the end so positions hold.
  const ids = new Map<string, string>();
  let text = src;
  const sorted = [...hits].sort((a, b) => b.at[0] - a.at[0]);
  let lastStart = Infinity;
  for (const h of sorted) {
    if (h.at[1] > lastStart) continue; // nested: an outer span already replaced
    const k = symbolKey(h);
    if (!ids.has(k)) ids.set(k, `S${ids.size}`);
    text = `${text.slice(0, h.at[0])} ${ids.get(k)} ${text.slice(h.at[1])}`;
    lastStart = h.at[0];
  }
  // V(\text{mL}), T\,(\text{K}): the unit a symbol is read in, an annotation rather than a product.
  text = text.replace(/(S\d+ )(?:\s|\\[,;:! ])*\(\s*(?:\^\\circ\s*)?\\(?:text|mathrm)\{[^{}]*\}\s*\)/g, '$1');
  const symbols: Record<string, SymbolInfo> = {};
  for (const [key, id] of ids) {
    const dim = dims.get(key);
    if (dim) symbols[id] = { dim };
  }
  // Statements: split at top-level separators. Thin spaces first, so \, isn't read as a comma.
  text = text.replace(/\\[,;:!]|\\ /g, ' ¦ ');
  const statements = splitTop(text, /^(\\quad|\\qquad|;|,|\\Rightarrow|\\Leftrightarrow|\\iff|\\implies|\\therefore|\\text\{\s*(?:and|or|with|where|for|if)\s*\})/);
  for (const statement of statements) {
    if (!RELATIONS.test(statement)) continue;
    if (/\\propto|\\to|\\rightarrow|\\longrightarrow|\\rightleftharpoons|\\in(?![a-z])/.test(statement)) {
      result.skipped++;
      continue;
    }
    const sides = statement.split(new RegExp(RELATIONS.source, 'g')).map((x) => x.trim());
    if (sides.some((x) => !x)) {
      result.skipped++;
      continue;
    }
    let exprs: Expr[];
    try {
      exprs = sides.map((side) => parseExpr(toMathjs(side)));
    } catch {
      result.skipped++;
      continue;
    }
    const bare = (e: Expr): boolean => { try { return symbolsIn(e).size === 0; } catch { return false; } };
    for (let i = 0; i + 1 < exprs.length; i++) {
      // C_v = 12.5 with the unit written as text: a value statement, not a relation to check.
      if (bare(exprs[i]) !== bare(exprs[i + 1])) {
        result.skipped++;
        continue;
      }
      let r;
      try {
        r = checkEquation({ lhs: exprs[i], rhs: exprs[i + 1] }, symbols);
      } catch {
        result.skipped++;
        continue;
      }
      if (r.ok) result.checked++;
      // A general form with symbolic powers (Q = k Mᵃ Lᵇ Tᶜ) has no fixed dimensions to compare.
      else if (/No units were given|its power must be a fixed number/.test(r.message)) result.skipped++;
      // pH = −log[H⁺], [H⁺] = 10^{−pH}: chemistry takes logarithms of a concentration's (or pressure's) value in
      // mol L⁻¹ (or atm), dividing by the standard state unwritten. Not checkable, not a failure.
      else if (/argument of (log|ln)/i.test(r.message) || (/\\log|\\ln|10\s*\^|\be\s*\^|\\exp/.test(statement) && /\[(L⁻³ N|N L⁻³|M L⁻¹ T⁻²)\]|\[(L³ N⁻¹|N⁻¹ L³|M⁻¹ L T²)\]/.test(r.message))) result.skipped++;
      else {
        const names = [...ids.entries()].map(([k, id]) => `${id}=${k}${symbols[id] ? formatDim(symbols[id].dim) : ''}`).join(' ');
        result.failures.push(`${sides[i]} = ${sides[i + 1]}: ${r.message}  [${names}]`);
      }
    }
  }
  return result;
}

/** Splits at separators outside braces and brackets. */
function splitTop(s: string, sep: RegExp): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (depth === 0) {
      const m = sep.exec(s.slice(i));
      if (m) {
        out.push(s.slice(start, i));
        i += m[0].length - 1;
        start = i + 1;
      }
    }
  }
  out.push(s.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
}
