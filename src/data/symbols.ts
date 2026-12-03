// The symbols a formula uses, read from its LaTeX: what its "Where" list must explain. Pure, with no
// imports, so the data scripts, the tests and the app can all use it.
//
// A symbol is a letter or Greek letter with what belongs to it: a decoration (\vec p, \hat n, \bar x),
// a subscript (v_{rms}), primes (R'), a standard-state mark (E^\circ), or a Δ in front (\Delta H). A
// power is not part of it. In chemistry a symbol may also be a species (H₂SO₄), a concentration
// ([H⁺]) or a nuclide (²³⁸₉₂U). Units, words and function names are not symbols.

export type SymbolKind = 'sym' | 'species' | 'conc' | 'nuclide';

export interface SymbolHit {
  /** Normalised, so the same symbol written two ways matches: \vec{p} and \vec p are one key. */
  key: string;
  /** As written in the formula, for display. */
  tex: string;
  kind: SymbolKind;
  /** A bound variable: a sum's index, a limit's or a definite integral's variable. It may go unexplained. */
  dummy?: true;
}

export interface SymbolOptions {
  /** Read \text{H}_2\text{O} and the like as species. On for chemistry. */
  chemistry?: boolean;
  /** Physics nuclear equations: read {}^{A}_{Z}\text{X} as nuclides. On for every subject. */
  nuclides?: boolean;
}

type Tok =
  | { t: 'cmd'; v: string; s: number; e: number }
  | { t: 'ch'; v: string; s: number; e: number }
  | { t: 'open'; s: number; e: number }
  | { t: 'close'; s: number; e: number }
  | { t: 'sup'; s: number; e: number }
  | { t: 'sub'; s: number; e: number }
  | { t: 'sp'; s: number; e: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+)/.exec(src.slice(i));
      if (m) {
        out.push({ t: 'cmd', v: m[1], s: i, e: i + m[0].length });
        i += m[0].length;
      } else {
        // \\[4pt]: a line break with extra space; the length is not a symbol.
        const gap = /^\\\\\s*\[[^\]]*\]/.exec(src.slice(i));
        out.push({ t: 'cmd', v: src[i + 1] ?? '', s: i, e: gap ? i + gap[0].length : i + 2 });
        i += gap ? gap[0].length : 2;
      }
    } else if (c === '{') {
      out.push({ t: 'open', s: i, e: i + 1 });
      i++;
    } else if (c === '}') {
      out.push({ t: 'close', s: i, e: i + 1 });
      i++;
    } else if (c === '^') {
      out.push({ t: 'sup', s: i, e: i + 1 });
      i++;
    } else if (c === '_') {
      out.push({ t: 'sub', s: i, e: i + 1 });
      i++;
    } else if (/\s/.test(c)) {
      const m = /^\s+/.exec(src.slice(i))!;
      out.push({ t: 'sp', s: i, e: i + m[0].length });
      i += m[0].length;
    } else {
      // Keep surrogate pairs together.
      const cp = src.codePointAt(i)!;
      const ch = String.fromCodePoint(cp);
      out.push({ t: 'ch', v: ch, s: i, e: i + ch.length });
      i += ch.length;
    }
  }
  return out;
}

export const GREEK_NAMES = new Set([
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'omicron', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
  'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega', 'ell', 'hbar', 'pi',
]);

/** Commands that decorate the symbol after them. */
const DECOR = new Set(['vec', 'hat', 'bar', 'dot', 'ddot', 'tilde', 'overline', 'overrightarrow', 'overleftrightarrow', 'widehat', 'widetilde', 'underline', 'mathbf', 'boldsymbol', 'bm', 'mathcal', 'mathbb', 'mathit', 'breve', 'check', 'acute', 'grave']);
/** Commands whose argument is text: a unit, a word, or (in chemistry) a species. */
const TEXTUAL = new Set(['text', 'mathrm', 'textrm', 'textbf', 'textit', 'mbox', 'operatorname', 'textsf', 'mathsf', 'texttt', 'mathtt', 'textnormal', 'ce']);
/** Commands whose argument should be skipped entirely. */
const SKIP_ARG = new Set(['color', 'hspace', 'vspace', 'label', 'tag', 'textcolor', 'kern', 'mkern', 'hskip', 'rule', 'raisebox']);
/** Big operators whose limits bind a variable. */
const BINDERS = new Set(['sum', 'prod', 'lim', 'bigcup', 'bigcap', 'coprod', 'limsup', 'liminf']);
const INTEGRALS = new Set(['int', 'iint', 'iiint', 'oint']);

/** Superscripts that are part of a symbol's name, not a power: E°, E^⊖, x*, f′. */
function isMarkSup(raw: string): boolean {
  const s = raw.replace(/[{}\s]/g, '');
  return /^(\\circ|\\ominus|\\minuso|\\theta|\*|\\ast|\\star|\\prime+|'+|\\dagger|o|\\text\{o\}|\\mathrm\{o\}|\\circ\\prime)$/.test(s);
}

/** Letter runs in plain maths that are one name, not a product. */
const WORD_SYMBOLS = ['mol', 'pOH', 'pH', 'pKa', 'pKb', 'pKw', 'pK', 'emf', 'MSD', 'VSD', 'MSR', 'VSR', 'VSC', 'PSR', 'CSR'];
/** Words inside \text that are a quantity's name, so they count as symbols. */
/** Units written in \text that read like element symbols (K, C, Pa): a unit when a number or ( comes just before. */
const UNIT_WORDS = new Set(['K', 'L', 'mL', 'dL', 'Pa', 'kPa', 'bar', 'atm', 'torr', 'mmHg', 'C', 'J', 'kJ', 'cal', 'kcal', 'g', 'kg', 'mg', 'mol', 'mmol', 's', 'min', 'h', 'm', 'cm', 'mm', 'nm', 'pm', 'V', 'mV', 'A', 'W', 'Hz', 'eV', 'u', 'amu', 'M', 'D', 'S', 'F', 'N', 'BM']);
const TEXT_SYMBOLS = new Set(['pH', 'pOH', 'pK', 'pK_a', 'pK_b', 'pK_w', 'emf', 'KE', 'PE', 'MSD', 'VSD', 'MSR', 'VSR', 'VSC', 'PSR', 'CSR', 'LC', 'RMS', 'Re', 'Im', 'arg', 'R_f', 'Rf', 'PI', 'TE', 'O.N.']);

const ELEMENTS = new Set(
  ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og D T').split(' '),
);
/** Groups written in formulas: R an alkyl group, X a halogen, Ar an aryl group, Ph phenyl, Me, Et and so on. */
const GROUPS = ['Ph', 'Ar', 'Me', 'Et', 'Pr', 'Bu', 'Ac', 'Ts', 'R', 'X', 'Z', 'Y', 'L', 'M', 'E', 'G', 'Nu', 'A', 'Q'];

/** True when a run of text reads as chemical formula parts: element symbols, groups, digits, brackets and bonds. */
export function isFormulaText(text: string): boolean {
  const s = text.trim();
  if (!s || /\s/.test(s)) return false;
  if (!/[A-Z]/.test(s)) return false;
  let i = 0;
  let parts = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const two = rest.slice(0, 2);
    const one = rest[0];
    if (/^[a-z]/.test(two) === false && ELEMENTS.has(two) && /^[A-Z][a-z]$/.test(two)) {
      i += 2;
      parts++;
      continue;
    }
    const group = GROUPS.find((g) => rest.startsWith(g) && !(g.length === 1 && /^[A-Z][a-z]/.test(rest) && !ELEMENTS.has(rest.slice(0, 1))));
    if (/^[A-Z][a-z]/.test(two) && !ELEMENTS.has(two)) {
      const g2 = GROUPS.find((g) => g.length === 2 && rest.startsWith(g));
      if (g2) {
        i += 2;
        parts++;
        continue;
      }
      // A capital then a small letter that isn't an element: a word, not a formula.
      return false;
    }
    if (/^[A-Z]$/.test(one) && (ELEMENTS.has(one) || group)) {
      i += 1;
      parts++;
      continue;
    }
    if (/^[0-9()[\]=≡·.\-−+–'′*•]$/.test(one) || one === '′') {
      i += 1;
      continue;
    }
    if (/^[a-z]$/.test(one) && /^(aq|s|l|g)\)/.test(rest) && s[i - 1] === '(') {
      // A state symbol: (aq), (s), (l), (g).
      i += rest.indexOf(')');
      continue;
    }
    if (/^[nmxyo]$/.test(one) && i > 0) {
      // A count in a general formula: CnH2n+2, (CH2)n, CxHy, MOx.
      i += 1;
      continue;
    }
    return false;
  }
  return parts > 0;
}

const SUP_DIGITS: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ', x: 'ˣ', '•': '•', '·': '•' };
const SUB_DIGITS: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', n: 'ₙ', x: 'ₓ', m: 'ₘ', y: 'ᵧ' };

/** Plain text of a LaTeX fragment: commands that stand for characters become them, the rest go. */
function plainText(raw: string): string {
  return raw
    .replace(/\\(?:text|mathrm|textrm|mathbf|textbf|ce)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\(?:bullet|cdot)/g, '•')
    .replace(/\\equiv/g, '≡')
    .replace(/\\(?:,|;|:|!|quad|qquad| )/g, '')
    .replace(/\\(?:minus)/g, '−')
    .replace(/\\(?:prime)/g, '′')
    .replace(/\\[A-Za-z]+/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, '');
}

function supText(raw: string): string {
  const s = plainText(raw);
  if (s === '•') return '•';
  return [...s].map((c) => SUP_DIGITS[c] ?? c).join('');
}
function subText(raw: string): string {
  return [...plainText(raw)].map((c) => SUB_DIGITS[c] ?? c).join('');
}

/** Normalises a key: no spaces, every sub/superscript braced, decorations braced. */
export function normaliseKey(raw: string): string {
  let s = raw.replace(/\\(?:,|;|:|!| )/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/\\(text|mathrm|textrm|operatorname)\s*\{([^{}]*)\}/g, '$2');
  // K_{\max} and K_{max} are the same symbol.
  s = s.replace(/\\(max|min)(?![A-Za-z])/g, '$1');
  // \vec p → \vec{p}
  s = s.replace(/\\(vec|hat|bar|dot|ddot|tilde|mathbf|boldsymbol|bm|mathbb|mathcal|overline|overrightarrow|widehat|underline)\s*([A-Za-z]|\\[A-Za-z]+)/g, '\\$1{$2}');
  // _x → _{x}, ^x → ^{x}
  s = s.replace(/([_^])\s*([A-Za-z0-9*'+-]|\\[A-Za-z]+)/g, '$1{$2}');
  s = s.replace(/'/g, '\\prime ').replace(/\\prime\s*/g, '\\prime ');
  s = s.replace(/\^\{\\prime \}/g, '\\prime ');
  s = s.replace(/\\circ\b/g, '\\circ').replace(/\\ominus\b/g, '\\circ').replace(/\\minuso\b/g, '\\circ');
  s = s.replace(/\\varepsilon/g, '\\epsilon').replace(/\\varphi/g, '\\phi').replace(/\\vartheta/g, '\\theta');
  s = s.replace(/\s+/g, '');
  s = s.replace(/\\prime/g, "'");
  // Wrapped single braces: {{x}} → {x}
  for (let i = 0; i < 3; i++) s = s.replace(/\{\{([^{}]*)\}\}/g, '{$1}');
  return s;
}

/** A species' display text: CH₃COOH, MnO₄⁻, Cr₂O₇²⁻. Also its key. */
function speciesName(parts: string[]): string {
  return parts.join('').replace(/\((aq|s|l|g)\)$/, '').replace(/^\d+(?=[A-Z([])/, '');
}

interface Ctx {
  src: string;
  toks: Tok[];
  opts: SymbolOptions;
  out: (SymbolHit & { at?: [number, number] })[];
  /** Integration variables still to be found after the integrand: d x. */
  integrating: number;
}

function skipSpace(c: Ctx, i: number): number {
  while (i < c.toks.length && c.toks[i].t === 'sp') i++;
  return i;
}

/** The index just past a group or single token starting at i, and its inner range. */
function argument(c: Ctx, i: number): { start: number; end: number; next: number; raw: string } {
  i = skipSpace(c, i);
  const tok = c.toks[i];
  if (!tok) return { start: i, end: i, next: i, raw: '' };
  if (tok.t === 'open') {
    let depth = 0;
    for (let j = i; j < c.toks.length; j++) {
      if (c.toks[j].t === 'open') depth++;
      else if (c.toks[j].t === 'close') {
        depth--;
        if (depth === 0) return { start: i + 1, end: j, next: j + 1, raw: c.src.slice(tok.e, c.toks[j].s) };
      }
    }
    return { start: i + 1, end: c.toks.length, next: c.toks.length, raw: c.src.slice(tok.e) };
  }
  if (tok.t === 'cmd' && DECOR.has(tok.v)) {
    // \vec\omega style: decoration of a decoration's argument is rare; take the next token too.
    const inner = argument(c, i + 1);
    return { start: i, end: inner.next, next: inner.next, raw: c.src.slice(tok.s, c.toks[inner.next - 1]?.e ?? tok.e) };
  }
  return { start: i, end: i + 1, next: i + 1, raw: c.src.slice(tok.s, tok.e) };
}

/** An optional [..] argument, as in \sqrt[3]{x}. */
function optionalArg(c: Ctx, i: number): { start: number; end: number; next: number } | null {
  const j = skipSpace(c, i);
  const tok = c.toks[j];
  if (!tok || tok.t !== 'ch' || tok.v !== '[') return null;
  let depth = 0;
  for (let k = j; k < c.toks.length; k++) {
    const t = c.toks[k];
    if (t.t === 'ch' && t.v === '[') depth++;
    if (t.t === 'ch' && t.v === ']') {
      depth--;
      if (depth === 0) return { start: j + 1, end: k, next: k + 1 };
    }
  }
  return null;
}

const isLetter = (tok: Tok | undefined): boolean => Boolean(tok && tok.t === 'ch' && /^[A-Za-z]$/.test(tok.v));
const isGreekCmd = (tok: Tok | undefined): boolean => Boolean(tok && tok.t === 'cmd' && GREEK_NAMES.has(tok.v) && tok.v !== 'pi');
const isAtomStart = (tok: Tok | undefined): boolean => isLetter(tok) || isGreekCmd(tok) || Boolean(tok && tok.t === 'cmd' && DECOR.has(tok.v));

/** Reads the marks after a symbol's base: subscripts, primes, standard-state marks. Powers are parsed for their own symbols. */
function suffixes(c: Ctx, i: number): { next: number; keyTail: string; texEnd: number } {
  let keyTail = '';
  let texEnd = c.toks[i - 1]?.e ?? 0;
  for (;;) {
    const tok = c.toks[i];
    if (!tok) break;
    if (tok.t === 'ch' && (tok.v === "'" || tok.v === '′')) {
      keyTail += "'";
      texEnd = tok.e;
      i++;
      continue;
    }
    if (tok.t === 'cmd' && tok.v === 'prime') {
      keyTail += "'";
      texEnd = tok.e;
      i++;
      continue;
    }
    if (tok.t === 'sub') {
      const arg = argument(c, i + 1);
      keyTail += `_{${normaliseKey(arg.raw)}}`;
      texEnd = c.toks[arg.next - 1]?.e ?? texEnd;
      i = arg.next;
      continue;
    }
    if (tok.t === 'sup') {
      const arg = argument(c, i + 1);
      // C_v^{mix}: a word of three or more letters as a superscript is a label, part of the name (a^{mn} stays a power).
      if (/^\{?\s*[A-Za-z]{3,}\s*\}?$/.test(arg.raw)) {
        keyTail += `^{${arg.raw.replace(/[{}\s]/g, '')}}`;
        texEnd = c.toks[arg.next - 1]?.e ?? texEnd;
        i = arg.next;
        continue;
      }
      if (isMarkSup(arg.raw)) {
        const mark = normaliseKey(arg.raw.replace(/[{}]/g, '')).replace(/\\ominus|\\minuso|\\text\{o\}|\\mathrm\{o\}|^o$|^0$/, '\\circ').replace(/\\theta/, '\\circ');
        keyTail += mark === "'" || mark === "''" ? mark : `^{${mark}}`;
        texEnd = c.toks[arg.next - 1]?.e ?? texEnd;
        i = arg.next;
        continue;
      }
      break;
    }
    break;
  }
  return { next: i, keyTail, texEnd };
}

/** Where a symbol is written: its text and its place in the source. */
/** C_{6}, Cl_{2}: a subscript that counts atoms, so the letters before it are a formula, not a unit. */
function numberedSub(c: Ctx, k: number): boolean {
  return c.toks[k]?.t === 'sub' && /^\s*\{?\s*[0-9n]/.test(c.src.slice(c.toks[k].e));
}

/** 298 K, dil., 4-7 atm, (o): words that set the conditions of a reaction, with no formula among them. */
function isConditions(raw: string): boolean {
  const words = raw.replace(/[(),;:]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.some((w) => /^[0-9]/.test(w))) return false;
  return words.every((w) => /^[0-9][0-9.,\u2013-]*$/.test(w) || UNIT_WORDS.has(w) || /^[a-z]+\.?,?$/.test(w));
}

function span(c: Ctx, start: number, end: number): { tex: string; at: [number, number] } {
  return { tex: c.src.slice(start, end), at: [start, end] };
}

function emit(c: Ctx, hit: SymbolHit & { at?: [number, number] }): void {
  c.out.push(hit);
}

const count = (s: string, ch: string): number => s.split(ch).length - 1;

/** Reads a chemical species made of \text runs with subscripts and charges between them. */
function readSpecies(c: Ctx, i: number, end: number, pre?: { mass: string; atomic: string; start: number }, seed?: string): number | null {
  const parts: string[] = [];
  let j = i;
  let lastEnd = c.toks[i].s;
  const start = pre?.start ?? c.toks[i].s;
  let any = false;
  let bracketDepth = 0;
  // (CH₃)₃C–, Ca(OH)₂: a bracket the species opens; undone if it never closes.
  const parenSaves: { len: number; j: number; lastEnd: number }[] = [];
  while (j < end) {
    const tok = c.toks[j];
    // -\text{NO}_2 in a list of groups: the bond line is part of the group's name (–NO₂, not NO₂).
    if (j === i && tok.t === 'ch' && tok.v === '-') {
      parts.push('-');
      j = skipSpace(c, j + 1);
      continue;
    }
    if (tok.t === 'ch' && tok.v === '(' && (j === i || any) && parts[parts.length - 1] !== ']' && !(parts[parts.length - 1] ?? '').includes('.')) {
      const k = skipSpace(c, j + 1);
      const nt = c.toks[k];
      const inner = nt && nt.t === 'cmd' && TEXTUAL.has(nt.v) ? argument(c, k + 1) : null;
      const innerText = inner ? plainText(inner.raw) : '';
      const closesNow = inner && c.toks[skipSpace(c, inner.next)]?.t === 'ch' && (c.toks[skipSpace(c, inner.next)] as { v: string }).v === ')';
      // (\text{L}), (\text{kg}): a unit in brackets, not a group.
      if (inner && isFormulaText(innerText) && !(UNIT_WORDS.has(innerText) && closesNow)) {
        parenSaves.push({ len: parts.length, j, lastEnd });
        parts.push('(');
        j = k;
        continue;
      }
      break;
    }
    if (tok.t === 'cmd' && TEXTUAL.has(tok.v)) {
      const arg = argument(c, j + 1);
      const text = plainText(arg.raw);
      if (!text) {
        j = arg.next;
        continue;
      }
      const lead = parts.length === 0;
      if (lead && seed) {
        parts.push(seed);
        any = true;
        lastEnd = c.toks[arg.next - 1].e;
        j = arg.next;
        continue;
      }
      if (!(lead ? isFormulaText(text) || /^[(\[]/.test(text) : isFormulaText(text.replace(/^[-–=≡]+/, 'C')) || /^[-–=≡()[\]0-9]+$/.test(text) || /^\((aq|s|l|g)\)$/.test(text))) break;
      if (text.includes(' ')) break;
      parts.push(text);
      any = true;
      lastEnd = c.toks[arg.next - 1].e;
      j = arg.next;
      continue;
    }
    if (any && (tok.t === 'sub' || tok.t === 'sup')) {
      const arg = argument(c, j + 1);
      // [HI]^{2}, [A]_0: after a closing bracket a number is a power and a subscript names the concentration.
      if (parts[parts.length - 1] === ']' && parts[0] === '[' && (tok.t === 'sub' || !/[+\-−]/.test(arg.raw))) break;
      const text = tok.t === 'sub' ? subText(arg.raw) : supText(arg.raw);
      parts.push(text);
      lastEnd = c.toks[arg.next - 1].e;
      j = arg.next;
      continue;
    }
    if (any && tok.t === 'cmd' && (tok.v === 'equiv' || tok.v === 'bullet')) {
      parts.push(tok.v === 'equiv' ? '≡' : '•');
      lastEnd = tok.e;
      j++;
      continue;
    }
    if (tok.t === 'ch' && tok.v === '[' && (!any || (parts[parts.length - 1] !== ']' && parts[0] !== '['))) {
      bracketDepth++;
      parts.push('[');
      j++;
      continue;
    }
    if (any && tok.t === 'ch' && tok.v === ']' && (bracketDepth > 0 || count(parts.join(''), '[') > count(parts.join(''), ']'))) {
      bracketDepth--;
      parts.push(']');
      lastEnd = tok.e;
      j++;
      continue;
    }
    if (any && tok.t === 'ch' && tok.v === ')') {
      // Only a bracket the species opened itself, as in [Co(NH₃)₆]³⁺.
      const joined = parts.join('');
      if ((joined.match(/\(/g) ?? []).length <= (joined.match(/\)/g) ?? []).length) break;
      parenSaves.pop();
      parts.push(')');
      lastEnd = tok.e;
      j++;
      continue;
    }
    break;
  }
  if (parenSaves.length) {
    const save = parenSaves[0];
    parts.length = save.len;
    j = save.j;
    lastEnd = save.lastEnd;
    any = parts.some((x) => /[A-Za-z]/.test(x));
  }
  if (!any) return null;
  // A closing bracket we never opened belongs to the formula around us.
  let name = speciesName(parts);
  while (bracketDepth > 0 && name.startsWith('[')) {
    name = name.slice(1);
    bracketDepth--;
  }
  // (H₂O) on its own: the brackets only group it.
  if (/^\([^()]*\)$/.test(name)) name = name.slice(1, -1);
  // (e.g. CrO₃ > Cr₂O₃ > CrO): a bracket written inside the text that the species never opened.
  while (name.endsWith(')') && count(name, '(') < count(name, ')')) name = name.slice(0, -1);
  if (!name || !/[A-Z]/.test(name)) return null;
  if (pre) {
    const key = `${supText(pre.mass)}${subText(pre.atomic)}${name}`;
    emit(c, { key, ...span(c, start, lastEnd), kind: 'nuclide' });
  } else {
    emit(c, { key: name, ...span(c, start, lastEnd), kind: 'species' });
  }
  return j;
}

/** Walks tokens [i, end) and records every symbol. */
function walk(c: Ctx, i: number, end: number, bound: Set<string> = new Set()): void {
  while (i < end) {
    const tok = c.toks[i];
    if (tok.t === 'sp' || tok.t === 'close') {
      i++;
      continue;
    }
    if (tok.t === 'open') {
      const arg = argument(c, i);
      // {}^{n}C_{r}, {}^{9}_{4}\text{Be}: a prescript.
      if (arg.end === arg.start) {
        const pre = prescript(c, arg.next, end, bound);
        if (pre !== null) {
          i = pre;
          continue;
        }
      }
      walk(c, arg.start, arg.end, bound);
      i = arg.next;
      continue;
    }
    if (tok.t === 'sup' || tok.t === 'sub') {
      // A power or a lone script: its contents may hold symbols. A leading ^{n}C_r is a prescript.
      if (tok.t === 'sup' && (i === 0 || c.toks[i - 1].t === 'sp' || (c.toks[i - 1].t === 'ch' && /[=+\-(,:]/.test((c.toks[i - 1] as { v: string }).v)))) {
        const pre = prescript(c, i, end, bound);
        if (pre !== null) {
          i = pre;
          continue;
        }
      }
      const arg = argument(c, i + 1);
      // (dP/dV)_{iso}: a label after a bracket is a word. (dU/dT)_V names the constant quantity, a symbol.
      const prev = c.toks[i - 1];
      if (tok.t === 'sub' && prev && prev.t === 'ch' && (prev.v === ')' || prev.v === ']') && /^[A-Za-z]{2,}$/.test(plainText(arg.raw))) {
        i = arg.next;
        continue;
      }
      // A^{T}: the transpose mark, not a symbol T.
      if (tok.t === 'sup' && !c.opts.chemistry && /^\s*(?:T|\\top)\s*$/.test(arg.raw)) {
        i = arg.next;
        continue;
      }
      walk(c, arg.start, arg.end, bound);
      i = arg.next;
      continue;
    }
    if (tok.t === 'cmd') {
      const v = tok.v;
      if (TEXTUAL.has(v)) {
        const arg = argument(c, i + 1);
        const text = plainText(arg.raw);
        // \operatorname{Re}, \operatorname{arg}: the name of a function, not a symbol.
        if (v === 'operatorname') {
          i = arg.next;
          continue;
        }
        if (TEXT_SYMBOLS.has(text)) {
          const after = suffixes(c, arg.next);
          emit(c, { key: normaliseKey(text) + after.keyTail, ...span(c, tok.s, after.texEnd), kind: 'sym' });
          i = after.next;
          continue;
        }
        // 22.4\ \text{L}, (\text{kg}), ^\circ\text{C}: a unit, not a species.
        // A number written straight against a formula (2\text{C}) is a coefficient, so a unit needs a space before it.
        const unitWords = arg.raw.trim().replace(/^\(/, '').replace(/\)$/, '').split(/\s+/);
        // 2\,\text{C}_{6}\text{H}_{6}: a unit never takes a subscript, so that C is carbon.
        if (c.opts.chemistry && !numberedSub(c, arg.next) && (UNIT_WORDS.has(text) || unitWords.every((w) => UNIT_WORDS.has(w.replace(/\^.*$/, ''))))) {
          const before = c.src.slice(0, tok.s);
          const close = c.src.slice(arg.next < c.toks.length ? c.toks[arg.next].s : c.src.length).trimStart();
          // \text{J g}^{-1}\text{K}^{-1}: a negative power marks a unit; (kJ g⁻¹) is a unit in brackets.
          if (/(?:[\d}](?:\s|\\[ ,;:]|~)+|\\circ\s*\}?(?:\s|\\[ ,;:]|~)*)$/.test(before) || (/\(\s*$/.test(before) && close.startsWith(')')) || /^\^\s*\{\s*-\s*\d/.test(close) || /^\(\S+\s/.test(arg.raw.trim()) || (unitWords.length > 1 && /\(\s*$/.test(before))) {
            i = arg.next;
            continue;
          }
        }
        // \text{343 K}, \text{dil., 298 K}: reaction conditions, not a formula.
        if (c.opts.chemistry && isConditions(arg.raw)) {
          i = arg.next;
          continue;
        }
        if (c.opts.chemistry && (isFormulaText(text) || (/^[(\[]/.test(text) && !/^\([ivx]+\)/.test(text) && !/\s[a-z]{2,}/.test(arg.raw)))) {
          const save = c.out.length;
          const next = readSpecies(c, i, end);
          // 2,4,6\text{-Br}_{3}\text{C}_{6}\text{H}_{2}\text{OH}: the ring positions go with the formula.
          const hit = c.out[save] as (SymbolHit & { at?: [number, number] }) | undefined;
          const locants = /(\d(?:,\d)*)$/.exec(c.src.slice(0, tok.s));
          if (next !== null && hit && hit.at && hit.key.startsWith('-') && locants) {
            c.out[save] = { ...hit, key: locants[1] + hit.key, ...span(c, tok.s - locants[1].length, hit.at[1]) };
          }
          if (next !== null) {
            i = next;
            continue;
          }
        }
        // \text{conc. H}_2\text{SO}_4, \text{m-C}_6\text{H}_4(\text{NO}_2)_2: a formula that starts at the end of a phrase.
        if (c.opts.chemistry && /\s|-|\//.test(arg.raw.trim())) {
          // Zn/H_2O: only the part after the slash runs on into the next group.
          const tail = (arg.raw.trim().split(/\s+/).pop() ?? '').split('/').pop() ?? '';
          const lastWord = tail.replace(/^[([]+/, '').replace(/^(?:o|m|p|cis|trans|n|iso|sec|tert)-/, '');
          const nt = c.toks[arg.next];
          if (lastWord && (!UNIT_WORDS.has(lastWord) || numberedSub(c, arg.next)) && lastWord !== plainText(arg.raw) && isFormulaText(lastWord) && nt && (nt.t === 'sub' || nt.t === 'sup' || (nt.t === 'cmd' && TEXTUAL.has(nt.v)) || (nt.t === 'ch' && nt.v === '('))) {
            const save = c.out.length;
            const next = readSpecies(c, i, end, undefined, lastWord);
            if (next !== null && c.out.length > save) {
              // (COOH)_2 split across \text groups: put back the opening bracket.
              const hit = c.out[save];
              const opens = (hit.key.match(/\(/g) ?? []).length;
              const closes = (hit.key.match(/\)/g) ?? []).length;
              const reopen = tail.startsWith('(') && closes > opens;
              // Show only the formula, not the words before it: \text{conc. H}_2… shows as H₂SO₄.
              const at = (hit as { at?: [number, number] }).at;
              const braceEnd = c.toks[arg.next - 1].e;
              const word = (reopen ? '(' : '') + tail.replace(/^[([]+/, '');
              const tex = at && at[1] >= braceEnd ? `\\text{${word}}${c.src.slice(braceEnd, at[1])}` : hit.tex;
              c.out[save] = { ...hit, ...(reopen ? { key: `(${hit.key}` } : {}), tex };
              i = next;
              continue;
            }
          }
        }
        // A quantity's name written as text: pH, emf, R_f.
        const after = suffixes(c, arg.next);
        const name = text + (after.keyTail ? after.keyTail.replace(/[{}]/g, '') : '');
        if (TEXT_SYMBOLS.has(text) || TEXT_SYMBOLS.has(name)) {
          emit(c, { key: normaliseKey(text) + after.keyTail, ...span(c, tok.s, after.texEnd), kind: 'sym' });
          i = after.next;
          continue;
        }
        i = arg.next;
        continue;
      }
      if (v === 'begin' || v === 'end') {
        const arg = argument(c, i + 1);
        i = arg.next;
        if (v === 'begin' && /array|tabular/.test(arg.raw)) i = argument(c, i).next;
        continue;
      }
      if (SKIP_ARG.has(v)) {
        i = argument(c, i + 1).next;
        continue;
      }
      if (v === 'frac' || v === 'dfrac' || v === 'tfrac' || v === 'cfrac' || v === 'binom' || v === 'dbinom' || v === 'tbinom') {
        const a = argument(c, i + 1);
        const b = argument(c, a.next);
        walk(c, a.start, a.end, bound);
        walk(c, b.start, b.end, bound);
        i = b.next;
        continue;
      }
      if (v === 'sqrt') {
        const opt = optionalArg(c, i + 1);
        const from = opt ? opt.next : i + 1;
        if (opt) walk(c, opt.start, opt.end, bound);
        const a = argument(c, from);
        walk(c, a.start, a.end, bound);
        i = a.next;
        continue;
      }
      if (v === 'xrightarrow' || v === 'xleftarrow' || v === 'xrightleftharpoons' || v === 'xLeftrightarrow' || v === 'xleftrightarrow') {
        const opt = optionalArg(c, i + 1);
        if (opt) walk(c, opt.start, opt.end, bound);
        const a = argument(c, opt ? opt.next : i + 1);
        walk(c, a.start, a.end, bound);
        i = a.next;
        continue;
      }
      if (v === 'overset' || v === 'underset' || v === 'stackrel') {
        const a = argument(c, i + 1);
        const b = argument(c, a.next);
        walk(c, a.start, a.end, bound);
        walk(c, b.start, b.end, bound);
        i = b.next;
        continue;
      }
      if (BINDERS.has(v) || INTEGRALS.has(v)) {
        i = binder(c, i, end, bound);
        continue;
      }
      if (v === 'Delta' || v === 'delta') {
        // Δx, ΔH, Δ_r H°: Δ joined to the symbol after it. Alone, Δ is a symbol itself (an area, a determinant).
        let j = i + 1;
        let mid = '';
        if (c.toks[j]?.t === 'sub') {
          const arg = argument(c, j + 1);
          mid = `_{${normaliseKey(arg.raw)}}`;
          j = arg.next;
        }
        const k = skipSpace(c, j);
        // Δ(K + U): an operator on what follows, not a symbol.
        if (c.toks[k] && ((c.toks[k].t === 'ch' && ((c.toks[k] as { v: string }).v === '(' || (c.opts.chemistry && (c.toks[k] as { v: string }).v === '['))) || (c.toks[k].t === 'cmd' && (c.toks[k] as { v: string }).v === 'left'))) {
          i = k;
          continue;
        }
        if (isAtomStart(c.toks[k]) && !(c.toks[k].t === 'ch' && c.toks[k].v === 'd' && false)) {
          const atom = readAtom(c, k);
          if (atom) {
            emit(c, { key: `\\${v}${mid}{${atom.key}}`, ...span(c, tok.s, atom.texEnd), kind: 'sym' });
            i = atom.next;
            continue;
          }
        }
        if (c.opts.chemistry && c.toks[k]?.t === 'cmd' && TEXTUAL.has((c.toks[k] as { v: string }).v)) {
          // Δ_f H written with H in \text, or Δn_g.
          const arg = argument(c, k + 1);
          const text = plainText(arg.raw);
          if (/^[A-Za-z]$/.test(text)) {
            const after = suffixes(c, arg.next);
            emit(c, { key: `\\${v}${mid}{${text}${after.keyTail}}`, ...span(c, tok.s, after.texEnd), kind: 'sym' });
            i = after.next;
            continue;
          }
        }
        const after = suffixes(c, j);
        emit(c, { key: `\\${v}${mid}${after.keyTail}`, ...span(c, tok.s, Math.max(after.texEnd, c.toks[j - 1].e)), kind: 'sym' });
        i = after.next;
        continue;
      }
      if (GREEK_NAMES.has(v) || DECOR.has(v)) {
        // π is the number, except in chemistry where it stands alone: osmotic pressure (π = CRT), a π bond.
        // After a number (2π, h/4π) it is still the number.
        if (v === 'pi' && !(c.opts.chemistry && !/[\d.]\s*(?:\\[,;]\s*)?$/.test(c.src.slice(0, tok.s)))) {
          i = suffixes(c, i + 1).next;
          continue;
        }
        if (DECOR.has(v)) {
          const arg = argument(c, i + 1);
          const inner = plainText(arg.raw);
          const simple = /^([A-Za-z]|\\[A-Za-z]+)(_\{?[^{}]*\}?)?$/.test(arg.raw.trim()) || (/^[A-Za-z]{1,3}$/.test(inner) && v !== 'overline' && v !== 'bar') || v === 'mathbb';
          if (!simple) {
            walk(c, arg.start, arg.end, bound);
            i = arg.next;
            continue;
          }
        }
        const atom = readAtom(c, i);
        if (atom) {
          emit(c, { key: atom.key, ...span(c, tok.s, atom.texEnd), kind: 'sym', ...(bound.has(atom.key) ? { dummy: true as const } : {}) });
          i = atom.next;
          continue;
        }
      }
      if (v === 'partial') {
        // ∂ is an operator, like d.
        i++;
        continue;
      }
      // Anything else (\sin, \cdot, \le, \quad, \left, …) is not a symbol. Its group arguments, if any, are read as they come.
      i++;
      continue;
    }
    // A plain character.
    if (tok.t === 'ch') {
      const ch = tok.v;
      // -\text{OH},\ -\text{CN}: a group written with its bond, at the start or after >, < or a comma.
      if (c.opts.chemistry && ch === '-' && /(?:^|[><,(]|\\quad)(?:\s|\\[ ,;:])*$/.test(c.src.slice(0, tok.s))) {
        const k = skipSpace(c, i + 1);
        const nt = c.toks[k];
        if (nt && nt.t === 'cmd' && TEXTUAL.has(nt.v) && isFormulaText(plainText(argument(c, k + 1).raw))) {
          const save = c.out.length;
          const next = readSpecies(c, i, end);
          if (next !== null && c.out.length > save) {
            i = next;
            continue;
          }
        }
      }
      // (s), (l), (g), (aq), (g, 1 bar): a state symbol, not symbols s, l, g, a, q.
      if (c.opts.chemistry && ch === '(') {
        const state = /^\(\s*(?:s|l|g|aq)\s*([,)])/.exec(c.src.slice(tok.s));
        if (state) {
          let depth = 0;
          let j = i;
          for (; j < end; j++) {
            const t = c.toks[j];
            if (t.t === 'ch' && t.v === '(') depth++;
            else if (t.t === 'ch' && t.v === ')' && --depth === 0) break;
          }
          i = j + 1;
          continue;
        }
      }
      if (c.opts.chemistry && ch === '(') {
        const save = c.out.length;
        const next = readSpecies(c, i, end);
        if (next !== null && c.out.length > save) {
          i = next;
          continue;
        }
      }
      if (c.opts.chemistry && ch === '[') {
        const conc = concentration(c, i, end);
        if (conc !== null) {
          i = conc;
          continue;
        }
      }
      if (/^[A-Za-z]$/.test(ch)) {
        // A name of several letters: pH, emf.
        const word = WORD_SYMBOLS.find((w) => i + w.length <= end && matchesWord(c, i, w));
        if (word) {
          const j = i + word.length;
          const after = suffixes(c, j);
          emit(c, { key: word + after.keyTail, ...span(c, tok.s, Math.max(after.texEnd, c.toks[j - 1].e)), kind: 'sym' });
          i = after.next;
          continue;
        }
        if (ch === 'd' && isDifferential(c, i)) {
          i = differential(c, i, bound);
          continue;
        }
        if (ch === 'e' && c.toks[i + 1]?.t === 'sup' && exponentIsExpression(c, i + 1)) {
          // e^{…}: the exponential, not a symbol.
          i++;
          continue;
        }
        // p\text{-ClC}_{6}\text{H}_{4}\ldots, o/p\text{-}\ldots: a ring position written in maths before a formula.
        if (c.opts.chemistry && /^[omp]$/.test(ch) && !isLetter(c.toks[i - 1])) {
          let k = i + 1;
          let prefix = ch;
          const slash = c.toks[k];
          const other = c.toks[k + 1];
          if (slash?.t === 'ch' && slash.v === '/' && other?.t === 'ch' && /^[omp]$/.test(other.v)) {
            prefix += `/${other.v}`;
            k += 2;
          }
          const t = c.toks[k];
          if (t?.t === 'cmd' && TEXTUAL.has(t.v) && /^\s*-/.test(argument(c, k + 1).raw)) {
            const save = c.out.length;
            const next = readSpecies(c, k, end);
            const hit = c.out[save] as (SymbolHit & { at?: [number, number] }) | undefined;
            if (next !== null && hit && hit.key.startsWith('-') && hit.at) {
              c.out[save] = { ...hit, key: prefix + hit.key, ...span(c, tok.s, hit.at[1]) };
              i = next;
              continue;
            }
            c.out.length = save;
          }
        }
        // dsp^{2}: a hybridisation is a label.
        if (c.opts.chemistry && ch === 'd' && !isLetter(c.toks[i - 1]) && c.toks[i + 1]?.t === 'ch' && (c.toks[i + 1] as { v: string }).v === 's' && c.toks[i + 2]?.t === 'ch' && (c.toks[i + 2] as { v: string }).v === 'p' && !isLetter(c.toks[i + 3])) {
          let j = i + 3;
          if (c.toks[j]?.t === 'sup') j = argument(c, j + 1).next;
          i = j;
          continue;
        }
        // sp, sp^{2}, sp^{3}d^{2}: a hybridisation is a label.
        if (c.opts.chemistry && ch === 's' && c.toks[i + 1]?.t === 'ch' && (c.toks[i + 1] as { v: string }).v === 'p' && !isLetter(c.toks[i - 1]) && !isLetter(c.toks[i + 2])) {
          let j = i + 2;
          if (c.toks[j]?.t === 'sup') j = argument(c, j + 1).next;
          if (c.toks[j]?.t === 'ch' && (c.toks[j] as { v: string }).v === 'd' && !isLetter(c.toks[j + 1])) {
            j++;
            if (c.toks[j]?.t === 'sup') j = argument(c, j + 1).next;
          }
          i = j;
          continue;
        }
        // 3d^{5}4s^{1}, (n-1)d, ns^{2}: a subshell's letter in an electron configuration is a label.
        if (c.opts.chemistry && /^[spdf]$/.test(ch)) {
          const prev = c.toks[i - 1];
          const next = c.toks[i + 1];
          const afterNumber = prev && prev.t === 'ch' && /^[0-9n)]$/.test(prev.v) && prev.e === tok.s;
          const filled = next && next.t === 'sup' && /^\s*\{?\s*[0-9]/.test(c.src.slice(next.e));
          if (afterNumber || filled) {
            // 2p_x, 3d^{5}: the orbital's subscript and the filling go with it.
            let j = i + 1;
            if (c.toks[j]?.t === 'sub') j = argument(c, j + 1).next;
            if (c.toks[j]?.t === 'sup') j = argument(c, j + 1).next;
            i = j;
            continue;
          }
        }
        const atom = readAtom(c, i);
        if (atom) {
          emit(c, { key: atom.key, ...span(c, tok.s, atom.texEnd), kind: 'sym', ...(bound.has(atom.key) ? { dummy: true as const } : {}) });
          i = atom.next;
          continue;
        }
      }
      i++;
      continue;
    }
    i++;
  }
}

function matchesWord(c: Ctx, i: number, word: string): boolean {
  for (let k = 0; k < word.length; k++) {
    const t = c.toks[i + k];
    if (!t || t.t !== 'ch' || t.v !== word[k]) return false;
  }
  const before = c.toks[i - 1];
  const after = c.toks[i + word.length];
  if (before && before.t === 'ch' && /[A-Za-z]/.test(before.v)) return false;
  if (after && after.t === 'ch' && /[A-Za-z]/.test(after.v)) return false;
  return true;
}

/** e^{…} with letters in the power is the exponential function. e^{2} could be a charge squared. */
function exponentIsExpression(c: Ctx, supAt: number): boolean {
  const arg = argument(c, supAt + 1);
  return /[A-Za-z\\]/.test(arg.raw.replace(/\\(?:frac|left|right|cdot|times|,|;|!)/g, ''));
}

/** Reads one symbol from i: a letter or Greek letter, or a decorated one, with its marks. */
function readAtom(c: Ctx, i: number): { key: string; next: number; texEnd: number } | null {
  const tok = c.toks[i];
  if (!tok) return null;
  let base: string;
  let j: number;
  if (tok.t === 'ch' && /^[A-Za-z]$/.test(tok.v)) {
    base = tok.v;
    j = i + 1;
  } else if (tok.t === 'cmd' && GREEK_NAMES.has(tok.v)) {
    base = `\\${tok.v}`;
    j = i + 1;
  } else if (tok.t === 'cmd' && DECOR.has(tok.v)) {
    const arg = argument(c, i + 1);
    base = `\\${tok.v === 'boldsymbol' || tok.v === 'bm' ? 'mathbf' : tok.v}{${normaliseKey(arg.raw.replace(/^\{|\}$/g, ''))}}`;
    j = arg.next;
  } else return null;
  const after = suffixes(c, j);
  const texEnd = Math.max(after.texEnd, c.toks[j - 1]?.e ?? tok.e);
  return { key: normaliseKey(base) + after.keyTail, next: after.next, texEnd };
}

/** {}^{n}C_{r} and ^{n}P_{r}: the letters are operators. {}^{A}_{Z}\text{X}: a nuclide. */
function prescript(c: Ctx, i: number, end: number, bound: Set<string>): number | null {
  // {}_1n_2: a relative refractive index, medium 2 relative to medium 1. One symbol, with its left script.
  if (c.toks[i]?.t === 'sub') {
    const pre = argument(c, i + 1);
    const k = skipSpace(c, pre.next);
    const tok = c.toks[k];
    if (!tok || !(tok.t === 'ch' && /^[A-Za-z]$/.test(tok.v))) return null;
    const atom = readAtom(c, k);
    if (!atom) return null;
    const s = c.toks[i].s;
    emit(c, { key: `{}_{${pre.raw.replace(/[{}\s]/g, '')}}${atom.key}`, ...span(c, c.src.slice(s - 2, s) === '{}' ? s - 2 : s, atom.texEnd), kind: 'sym' });
    return atom.next;
  }
  if (c.toks[i]?.t !== 'sup') return null;
  const sup = argument(c, i + 1);
  let j = sup.next;
  let subArg: ReturnType<typeof argument> | null = null;
  if (c.toks[j]?.t === 'sub') {
    subArg = argument(c, j + 1);
    j = subArg.next;
  }
  const k = skipSpace(c, j);
  const tok = c.toks[k];
  // Combinations and permutations.
  if (!subArg && tok && ((tok.t === 'ch' && (tok.v === 'C' || tok.v === 'P')) || (tok.t === 'cmd' && TEXTUAL.has(tok.v) && /^[CP]$/.test(plainText(argument(c, k + 1).raw))))) {
    walk(c, sup.start, sup.end, bound);
    let m = tok.t === 'ch' ? k + 1 : argument(c, k + 1).next;
    if (c.toks[m]?.t === 'sub') {
      const r = argument(c, m + 1);
      walk(c, r.start, r.end, bound);
      m = r.next;
    }
    return m;
  }
  // A nuclide: mass number up, atomic number down, then the element.
  if (subArg && tok && tok.t === 'cmd' && TEXTUAL.has(tok.v) && c.opts.nuclides !== false) {
    const start = c.toks[i].s;
    const next = readSpecies(c, k, end, { mass: sup.raw, atomic: subArg.raw, start });
    if (next !== null) return next;
    // n, p, e, β written in text: a particle.
    const arg = argument(c, k + 1);
    const text = plainText(arg.raw);
    if (/^[a-zA-Z]{1,2}$/.test(text)) {
      const after = suffixes(c, arg.next);
      emit(c, { key: `${supText(sup.raw)}${subText(subArg.raw)}${text}${after.keyTail ? after.keyTail : ''}`, ...span(c, start, Math.max(after.texEnd, c.toks[arg.next - 1].e)), kind: 'nuclide' });
      return after.next;
    }
  }
  if (subArg && tok && (tok.t === 'ch' && /^[A-Za-z]$/.test(tok.v) || (tok.t === 'cmd' && GREEK_NAMES.has(tok.v)))) {
    // ^{0}_{-1}e, ^{4}_{2}\alpha written without \text.
    const start = c.toks[i].s;
    const atom = readAtom(c, k)!;
    emit(c, { key: `${supText(sup.raw)}${subText(subArg.raw)}${plainText(atom.key.replace(/\\([a-z]+)/i, (m) => GREEK_CHAR[m.slice(1)] ?? m))}`, ...span(c, start, atom.texEnd), kind: 'nuclide' });
    return atom.next;
  }
  return null;
}

const GREEK_CHAR: Record<string, string> = { alpha: 'α', beta: 'β', gamma: 'γ', nu: 'ν', mu: 'μ', pi: 'π', tau: 'τ' };

/** [H⁺], [\text{CH}_3\text{COO}^-]: a concentration in chemistry. */
function concentration(c: Ctx, i: number, end: number): number | null {
  const save = c.out.length;
  const next = readSpecies(c, i, end);
  if (next === null) return plainConcentration(c, i, end);
  const hit = c.out[save];
  if (!hit || !hit.key.startsWith('[')) {
    // Not bracketed after all: leave it as a species.
    return next;
  }
  // Expect the closing bracket right after the species.
  if (hit.key.endsWith(']')) {
    const inner = hit.key.slice(1, -1);
    // [Ni(CO)₄], [Pt(NH₃)₂Cl₂] outside a fraction (a reaction or a list): a neutral complex, not a concentration.
    if (/^[A-Z][a-z]?(?:[A-Z][a-z]?[0-9₀-₉]*)*\(/.test(inner) && !/frac/.test(c.src)) return next;
    const after = concSuffix(c, next, hit.tex, (hit as { at?: [number, number] }).at);
    c.out[save] = { key: `[${inner}]${after.tail}`, tex: after.tex, kind: 'conc', ...(after.at ? { at: after.at } : {}) } as SymbolHit;
    return after.next;
  }
  // [Co(NH3)6]3+ is a complex ion, a species.
  return next;
}

/** [A]_0, [A]_{eq}: which concentration, written after the bracket. */
function concSuffix(c: Ctx, next: number, tex: string, at?: [number, number]): { tail: string; tex: string; at?: [number, number]; next: number } {
  if (c.toks[next]?.t !== 'sub') return { tail: '', tex, at, next };
  const arg = argument(c, next + 1);
  const endPos = c.toks[arg.next - 1].e;
  const start = at ? at[0] : c.src.indexOf(tex);
  return { tail: `_{${normaliseKey(arg.raw.replace(/\s/g, ''))}}`, tex: c.src.slice(start, endPos), at: [start, endPos], next: arg.next };
}

/** [A], [H^{+}], [OH^{-}], [A^{n+}]: a concentration written in plain letters. */
function plainConcentration(c: Ctx, i: number, end: number): number | null {
  let j = i + 1;
  let name = '';
  let base = '';
  while (j < end) {
    const tok = c.toks[j];
    if (tok.t === 'ch' && /^[A-Za-z0-9]$/.test(tok.v)) {
      name += tok.v;
      base += tok.v;
      j++;
      continue;
    }
    if ((tok.t === 'sub' || tok.t === 'sup') && name) {
      const arg = argument(c, j + 1);
      name += tok.t === 'sub' ? subText(arg.raw) : supText(arg.raw);
      j = arg.next;
      continue;
    }
    break;
  }
  const close = c.toks[j];
  if (!name || !close || close.t !== 'ch' || close.v !== ']') return null;
  const letters = base.replace(/[^A-Za-z]/g, '');
  // One letter ([A], [i]) or a formula ([OH⁻]); not a word.
  if (!(letters.length === 1 || isFormulaText(letters))) return null;
  const start = c.toks[i].s;
  const after = concSuffix(c, j + 1, c.src.slice(start, close.e), [start, close.e]);
  emit(c, { key: `[${name}]${after.tail}`, ...span(c, start, after.at ? after.at[1] : close.e), kind: 'conc' });
  return after.next;
}

/** Is the d at i an operator (dx, d/dt, d²y), not a symbol d? */
function isDifferential(c: Ctx, i: number): boolean {
  const src = c.src;
  // A derivative is d over d: \frac{dy}{dx}, \frac{d}{dt}, \frac{d^2x}{dt^2}. \frac{d}{2h} is a distance.
  // dW = F·ds, dQ, d\vec r: a differential written on its own.
  const calculus = /\\(?:int|iint|oint)(?![A-Za-z])|\\(?:[,;]|pm)\s*d(?:[A-Za-z]|\\(?:tau|theta|phi|omega|lambda|sigma|Omega))(?![a-z])|(?:^|[=({/]\s*)d(?:\\vec\s*\{?)?[A-Za-z](?![A-Za-z])|d[A-Z]\s*=/.test(src) || (/\\[dt]?frac\s*\{\s*(?:\\mathrm\{)?d/.test(src) && /\}\s*\{\s*(?:\\mathrm\{)?d\s*\}?\s*[A-Za-z\\(]/.test(src));
  if (!calculus) return false;
  if (c.toks[i + 1]?.t === 'ch' && (c.toks[i + 1] as { v: string }).v === '(' && /\{\s*d\s*\(/.test(src)) return true; // d(pH)
  const next = c.toks[i + 1];
  const prev = c.toks[i - 1];
  if (prev && prev.t === 'ch' && /[A-Za-z]/.test(prev.v)) return false;
  if (!next) return false;
  if (next.t === 'close') return true; // \frac{d}{dx}
  if (next.t === 'sup') return true; // d^2y
  if (next.t === 'sub') return false; // d_1 is a symbol
  if (next.t === 'ch' && /[A-Za-z]/.test(next.v)) return true;
  if (next.t === 'ch' && next.v === '[' && c.opts.chemistry) return true; // d[R]/dt
  if (next.t === 'cmd' && (GREEK_NAMES.has(next.v) || DECOR.has(next.v))) return true;
  return false;
}

/** Skips the d of a differential and reads what it acts on, marking an integration variable as bound when it is one. */
function differential(c: Ctx, i: number, bound: Set<string>): number {
  let j = i + 1;
  if (c.toks[j]?.t === 'sup') j = argument(c, j + 1).next;
  if (c.toks[j]?.t === 'close') return j;
  const atom = readAtom(c, j);
  if (!atom) return j;
  const isBound = c.integrating > 0;
  if (isBound) c.integrating--;
  emit(c, { key: atom.key, ...span(c, c.toks[j].s, atom.texEnd), kind: 'sym', ...(isBound || bound.has(atom.key) ? { dummy: true as const } : {}) });
  return atom.next;
}

/** \sum_{i=1}^{n}, \lim_{x\to a}, \int_a^b: limits, with the variable they bind. */
function binder(c: Ctx, i: number, end: number, bound: Set<string>): number {
  const v = (c.toks[i] as { v: string }).v;
  let j = i + 1;
  const inner = new Set(bound);
  let definite = false;
  for (let k = 0; k < 2; k++) {
    if (c.toks[j]?.t === 'cmd' && /^(limits|nolimits)$/.test((c.toks[j] as { v: string }).v)) j++;
    const tok = c.toks[j];
    if (!tok || (tok.t !== 'sub' && tok.t !== 'sup')) break;
    const arg = argument(c, j + 1);
    if (tok.t === 'sub') {
      definite = true;
      // The bound variable is the symbol before = or \to, if there is one.
      // \sum_{i=1}, \lim_{x\to a}, \sum_i, \sum_{i<j}: the letters before =, \to, \in or <, or a lone letter.
      const lone = /^\s*([A-Za-z])\s*$/.exec(arg.raw);
      const pair = /^\s*([A-Za-z])\s*<\s*([A-Za-z])\s*$/.exec(arg.raw);
      if (pair && !INTEGRALS.has(v)) {
        inner.add(pair[1]);
        inner.add(pair[2]);
        const before = c.out.length;
        walk(c, arg.start, arg.end, inner);
        for (let n = before; n < c.out.length; n++) if (inner.has(c.out[n].key)) c.out[n] = { ...c.out[n], dummy: true };
        j = arg.next;
        continue;
      }
      const m = lone ? [lone[0], lone[1]] : /^\s*([A-Za-z](?:_\{?[A-Za-z0-9]+\}?)?|\\[a-z]+)\s*(=|\\to|\\rightarrow|\\in|\\neq?(?![a-z]))/.exec(arg.raw);
      if (m && !INTEGRALS.has(v)) {
        const key = normaliseKey(m[1]);
        inner.add(key);
        const before = c.out.length;
        walk(c, arg.start, arg.end, inner);
        for (let n = before; n < c.out.length; n++) if (c.out[n].key === key) c.out[n] = { ...c.out[n], dummy: true };
      } else walk(c, arg.start, arg.end, inner);
    } else {
      definite = true;
      walk(c, arg.start, arg.end, inner);
    }
    j = arg.next;
  }
  if (INTEGRALS.has(v) && definite) c.integrating++;
  else if (INTEGRALS.has(v)) {
    // An indefinite integral's variable is free: it is the variable of the answer too.
  }
  // The body that follows is read by the caller as usual, with the bound names known for sums and limits.
  if (!INTEGRALS.has(v) && inner.size > bound.size) {
    // Read the summand up to the next relation at this level, with the index bound.
    let k = j;
    let depth = 0;
    for (; k < end; k++) {
      const t = c.toks[k];
      if (t.t === 'open') depth++;
      else if (t.t === 'close') depth--;
      if (depth < 0) break;
      if (depth === 0 && t.t === 'ch' && (t.v === '=' || t.v === '<' || t.v === '>' || t.v === ',')) break;
      if (depth === 0 && t.t === 'cmd' && /^(le|ge|leq|geq|ne|neq|approx|quad|qquad|iff|Rightarrow|implies|text)$/.test(t.v)) break;
    }
    walk(c, j, k, inner);
    return k;
  }
  return j;
}

function run(latex: string, opts: SymbolOptions): Ctx {
  // In chemistry, "Na, H" in one \text is a list of species.
  const src = opts.chemistry ? latex.replace(/\\(text|mathrm)\{([^{}]*,[^{}]*)\}/g, (_m, cmd: string, body: string) => body.split(/,\s*/).map((p) => `\\${cmd}{${p}}`).join(',\\ ')) : latex;
  const c: Ctx = { src, toks: tokenize(src), opts: { nuclides: true, ...opts }, out: [], integrating: 0 };
  walk(c, 0, c.toks.length);
  return c;
}

/** A key that keeps a species (F, fluorine) apart from a symbol written the same way (F, a force). */
export const symbolKey = (h: { key: string; kind: SymbolKind }): string => (h.kind === 'sym' ? h.key : `${h.kind}:${h.key}`);

/** Every symbol in a formula, in order, each key once (its first appearance). */
export function symbolsOfLatex(latex: string, opts: SymbolOptions = {}): SymbolHit[] {
  const c = run(latex, opts);
  const seen = new Map<string, SymbolHit>();
  for (const hit of c.out) {
    const prev = seen.get(symbolKey(hit));
    if (!prev) seen.set(symbolKey(hit), hit);
    // A symbol bound in one place and free in another is free.
    else if (prev.dummy && !hit.dummy) seen.set(symbolKey(hit), { ...prev, dummy: undefined } as SymbolHit);
  }
  return [...seen.values()].map((h) => (h.dummy ? { key: h.key, tex: h.tex, kind: h.kind, dummy: true } : { key: h.key, tex: h.tex, kind: h.kind }));
}

/** Every place a symbol is written, in order, with its position in `src` (the LaTeX as read). For checking units. */
export function symbolSpans(latex: string, opts: SymbolOptions = {}): { src: string; hits: (SymbolHit & { at: [number, number] })[] } {
  const c = run(latex, opts);
  return { src: c.src, hits: c.out.filter((h): h is SymbolHit & { at: [number, number] } => Boolean(h.at)) };
}

/** The words written in code in a Computer Science body, for its Terms. */
export function codeSpans(body: string): string[] {
  return [...body.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
}
