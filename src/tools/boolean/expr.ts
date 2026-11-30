// One Boolean expression model for every tab of the toolkit. An expression is a tree; a function is
// its truth table. Everything else (K-maps, circuits, canonical forms) is worked from these.
//
// Input follows ISC notation: A.B or AB for AND, A+B for OR, A' (or ~A, !A, ¬A) for NOT, brackets,
// ⊕ or ^ for XOR and ⊙ for XNOR. Precedence, loosest first: +, then ⊕ and ⊙, then AND, then NOT.

export type Node =
  | { k: 'var'; name: string }
  | { k: 'const'; v: 0 | 1 }
  | { k: 'not'; a: Node }
  | { k: 'and'; a: Node; b: Node }
  | { k: 'or'; a: Node; b: Node }
  | { k: 'xor'; a: Node; b: Node }
  | { k: 'xnor'; a: Node; b: Node };

export class ParseError extends Error {
  constructor(
    message: string,
    /** Index of the character that is wrong, in the text as typed. */
    readonly at: number,
  ) {
    super(message);
  }
}

/** A function of named variables. Row r has the first variable as its most significant bit. */
export interface BoolFn {
  vars: string[];
  /** Rows where F = 1. */
  ones: number[];
  /** Don't-care rows (beyond the syllabus). */
  dcs: number[];
}

export type FormKind = 'expression' | 'minterms' | 'maxterms';

export interface Parsed {
  fn: BoolFn;
  /** The tree, when the input was an expression. */
  tree: Node | null;
  kind: FormKind;
  /** The name on the left, such as F or X. */
  name: string;
}

const NOT_POST = new Set(["'", '′', '’', 'ʹ', 'ꞌ', '`']);
const NOT_PRE = new Set(['~', '!', '¬']);
const AND = new Set(['.', '·', '•', '*', '∧', '&', '⋅']);
const OR = new Set(['+', '∨', '|']);
const XOR = new Set(['⊕', '^']);
const XNOR = new Set(['⊙']);

export const MAX_VARS = 5;

interface Tok {
  t: 'var' | 'const' | 'not-pre' | 'not-post' | 'and' | 'or' | 'xor' | 'xnor' | '(' | ')' | 'end';
  v: string;
  at: number;
}

function tokenize(src: string, offset: number): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const at = offset + i;
    if (/\s/.test(c)) continue;
    if (/[A-Za-z]/.test(c)) out.push({ t: 'var', v: c, at });
    else if (c === '0' || c === '1') out.push({ t: 'const', v: c, at });
    else if (NOT_POST.has(c)) out.push({ t: 'not-post', v: c, at });
    else if (NOT_PRE.has(c)) out.push({ t: 'not-pre', v: c, at });
    else if (AND.has(c)) out.push({ t: 'and', v: c, at });
    else if (OR.has(c)) out.push({ t: 'or', v: c, at });
    else if (XOR.has(c)) out.push({ t: 'xor', v: c, at });
    else if (XNOR.has(c)) out.push({ t: 'xnor', v: c, at });
    else if (c === '(' || c === '[' || c === '{') out.push({ t: '(', v: c, at });
    else if (c === ')' || c === ']' || c === '}') out.push({ t: ')', v: c, at });
    else if (/\d/.test(c)) throw new ParseError(`Only 0 and 1 can be constants; "${c}" isn't a Boolean value.`, at);
    else throw new ParseError(`"${c}" isn't part of a Boolean expression. Use . or nothing for AND, + for OR, and ' for NOT.`, at);
  }
  out.push({ t: 'end', v: '', at: offset + src.length });
  return out;
}

/** Recursive descent over the tokens, with implicit AND between neighbouring factors. */
function parseTokens(toks: Tok[]): Node {
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];

  const startsFactor = (t: Tok) => t.t === 'var' || t.t === 'const' || t.t === '(' || t.t === 'not-pre';

  function orExpr(): Node {
    let left = xorExpr();
    while (peek().t === 'or') {
      const op = next();
      if (!startsFactor(peek())) throw new ParseError(peek().t === 'end' ? 'Something is missing after the last +.' : `Something is missing after "${op.v}".`, peek().at);
      left = { k: 'or', a: left, b: xorExpr() };
    }
    return left;
  }

  function xorExpr(): Node {
    let left = andExpr();
    while (peek().t === 'xor' || peek().t === 'xnor') {
      const op = next();
      if (!startsFactor(peek())) throw new ParseError(`Something is missing after "${op.v}".`, peek().at);
      const right = andExpr();
      left = { k: op.t === 'xor' ? 'xor' : 'xnor', a: left, b: right };
    }
    return left;
  }

  function andExpr(): Node {
    let left = unary();
    for (;;) {
      const t = peek();
      if (t.t === 'and') {
        next();
        if (!startsFactor(peek())) throw new ParseError(`Something is missing after "${t.v}".`, peek().at);
        left = { k: 'and', a: left, b: unary() };
      } else if (startsFactor(t)) {
        left = { k: 'and', a: left, b: unary() };
      } else return left;
    }
  }

  function unary(): Node {
    const t = peek();
    if (t.t === 'not-pre') {
      next();
      if (!startsFactor(peek())) throw new ParseError(`"${t.v}" needs something to complement after it.`, peek().at);
      return postfix({ k: 'not', a: unary() });
    }
    return postfix(primary());
  }

  function postfix(node: Node): Node {
    let n = node;
    while (peek().t === 'not-post') {
      next();
      n = { k: 'not', a: n };
    }
    return n;
  }

  function primary(): Node {
    const t = next();
    if (t.t === 'var') return { k: 'var', name: t.v };
    if (t.t === 'const') return { k: 'const', v: t.v === '1' ? 1 : 0 };
    if (t.t === '(') {
      if (peek().t === ')') throw new ParseError('These brackets are empty.', peek().at);
      const inner = orExpr();
      const close = next();
      if (close.t !== ')') throw new ParseError(close.t === 'end' ? `The bracket opened here is never closed.` : `Expected ")" here.`, close.t === 'end' ? t.at : close.at);
      return inner;
    }
    if (t.t === 'end') throw new ParseError('The expression ends too soon.', t.at);
    if (t.t === ')') throw new ParseError('This ")" has no "(" to match.', t.at);
    if (t.t === 'not-post') throw new ParseError(`"${t.v}" complements what comes before it, and nothing does.`, t.at);
    throw new ParseError(`"${t.v}" can't start a term here.`, t.at);
  }

  if (peek().t === 'end') throw new ParseError('Type an expression, such as A.B′ + C.', peek().at);
  const tree = orExpr();
  const rest = peek();
  if (rest.t !== 'end') throw new ParseError(rest.t === ')' ? 'This ")" has no "(" to match.' : `Unexpected "${rest.v}".`, rest.at);
  return tree;
}

export function parseExpression(src: string, offset = 0): Node {
  return parseTokens(tokenize(src, offset));
}

/** Variables in the order they first appear, then sorted, so F = C + A gives A, C. */
export function variablesOf(node: Node): string[] {
  const seen = new Set<string>();
  const walk = (n: Node) => {
    if (n.k === 'var') seen.add(n.name);
    else if (n.k === 'not') walk(n.a);
    else if (n.k !== 'const') {
      walk(n.a);
      walk(n.b);
    }
  };
  walk(node);
  return [...seen].sort();
}

export function evaluate(node: Node, env: Record<string, boolean>): boolean {
  switch (node.k) {
    case 'var':
      return env[node.name] ?? false;
    case 'const':
      return node.v === 1;
    case 'not':
      return !evaluate(node.a, env);
    case 'and':
      return evaluate(node.a, env) && evaluate(node.b, env);
    case 'or':
      return evaluate(node.a, env) || evaluate(node.b, env);
    case 'xor':
      return evaluate(node.a, env) !== evaluate(node.b, env);
    case 'xnor':
      return evaluate(node.a, env) === evaluate(node.b, env);
  }
}

export function rowEnv(vars: string[], row: number): Record<string, boolean> {
  const n = vars.length;
  const env: Record<string, boolean> = {};
  vars.forEach((v, i) => (env[v] = Boolean(row & (1 << (n - 1 - i)))));
  return env;
}

export function bitsOf(row: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => (row >> (n - 1 - i)) & 1);
}

export function fnOfTree(tree: Node, vars: string[]): BoolFn {
  const ones: number[] = [];
  for (let r = 0; r < 2 ** vars.length; r++) if (evaluate(tree, rowEnv(vars, r))) ones.push(r);
  return { vars, ones, dcs: [] };
}

/** Value of a function at a row: 1, 0, or 'X' for don't care. */
export function valueAt(fn: BoolFn, row: number): 0 | 1 | 'X' {
  if (fn.dcs.includes(row)) return 'X';
  return fn.ones.includes(row) ? 1 : 0;
}

export function zerosOf(fn: BoolFn): number[] {
  const out: number[] = [];
  for (let r = 0; r < 2 ** fn.vars.length; r++) if (!fn.ones.includes(r) && !fn.dcs.includes(r)) out.push(r);
  return out;
}

export function sameFunction(a: BoolFn, b: BoolFn): boolean {
  if (a.vars.length !== b.vars.length) return false;
  const key = (f: BoolFn) => `${[...f.ones].sort((x, y) => x - y).join(',')}|${[...f.dcs].sort((x, y) => x - y).join(',')}`;
  return key(a) === key(b);
}

// Printing --------------------------------------------------------------------------------------

const PREC: Record<Node['k'], number> = { or: 1, xor: 2, xnor: 2, and: 3, not: 4, var: 5, const: 5 };

/** Plain text the way an ISC answer writes it: AB′ + C, (A + B)′. */
export function toText(node: Node, parentPrec = 0): string {
  const p = PREC[node.k];
  let s: string;
  switch (node.k) {
    case 'var':
      s = node.name;
      break;
    case 'const':
      s = String(node.v);
      break;
    case 'not': {
      const inner = node.a;
      s = inner.k === 'var' || inner.k === 'const' ? `${toText(inner)}′` : inner.k === 'not' ? `${toText(inner, 4)}′` : `(${toText(inner)})′`;
      break;
    }
    case 'and': {
      const l = toText(node.a, 3);
      const r = toText(node.b, 3);
      // Single letters run together, as ISC writes them; anything bracketed takes a dot.
      s = l.endsWith(')') || l.endsWith(')′') || r.startsWith('(') || /[01]$/.test(l) || /^[01]/.test(r) ? `${l}.${r}` : `${l}${r}`;
      break;
    }
    case 'or':
      s = `${toText(node.a, 1)} + ${toText(node.b, 1.5)}`;
      break;
    case 'xor':
      s = `${toText(node.a, 2)} ⊕ ${toText(node.b, 2.5)}`;
      break;
    case 'xnor':
      s = `${toText(node.a, 2)} ⊙ ${toText(node.b, 2.5)}`;
      break;
  }
  return p < parentPrec ? `(${s})` : s;
}

/** LaTeX with complements as overlines, as the papers print them. */
export function toTex(node: Node, parentPrec = 0): string {
  const p = PREC[node.k];
  let s: string;
  switch (node.k) {
    case 'var':
      s = node.name;
      break;
    case 'const':
      s = String(node.v);
      break;
    case 'not':
      s = `\\overline{${toTex(node.a, 0)}}`;
      break;
    case 'and': {
      const l = toTex(node.a, 3);
      const r = toTex(node.b, 3);
      s = l.endsWith(')') || r.startsWith('(') ? `${l}\\cdot ${r}` : `${l}${r}`;
      break;
    }
    case 'or':
      s = `${toTex(node.a, 1)}+${toTex(node.b, 1.5)}`;
      break;
    case 'xor':
      s = `${toTex(node.a, 2)}\\oplus ${toTex(node.b, 2.5)}`;
      break;
    case 'xnor':
      s = `${toTex(node.a, 2)}\\odot ${toTex(node.b, 2.5)}`;
      break;
  }
  return p < parentPrec ? `\\left(${s}\\right)` : s;
}

/** Sub-expressions in the order a student builds the columns of a truth table: B′, then AB′, then F. */
export function columnsOf(tree: Node): Node[] {
  const out: Node[] = [];
  const seen = new Set<string>();
  const walk = (n: Node) => {
    if (n.k === 'var' || n.k === 'const') return;
    if (n.k === 'not') walk(n.a);
    else {
      walk(n.a);
      walk(n.b);
    }
    const key = toText(n);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(n);
    }
  };
  walk(tree);
  return out;
}

// Whole inputs: F(A,B,C,D) = Σ(…) + d(…), F = π(…), or an expression -------------------------

const SIGMA = /^(?:Σ|∑|Ʃ|sum|m|Σm|∑m)$/i;
const PI = /^(?:π|Π|∏|𝝅|𝛑|pi|prod|M|πM|ΠM)$/;

function readList(text: string, offset: number, limit: number): number[] {
  const out: number[] = [];
  const re = /[^,\s]+/g;
  for (const m of text.matchAll(re)) {
    const at = offset + (m.index ?? 0);
    const v = Number(m[0]);
    if (!Number.isInteger(v) || v < 0) throw new ParseError(`"${m[0]}" isn't a row number. Use whole numbers from 0, separated by commas.`, at);
    if (v >= limit) throw new ParseError(`Row ${v} is too big: ${Math.log2(limit)} variables have rows 0 to ${limit - 1}.`, at);
    if (out.includes(v)) throw new ParseError(`${v} is listed twice.`, at);
    out.push(v);
  }
  return out;
}

/** The variables a list needs when the input doesn't name them: enough bits for its largest row. */
function varsForRows(rows: number[], letters: string[]): string[] {
  const top = Math.max(0, ...rows);
  const n = Math.max(2, Math.ceil(Math.log2(top + 1)));
  return letters.slice(0, Math.min(n, MAX_VARS));
}

/**
 * Letters for a list that doesn't name its variables. XYZW is the order the ISC papers use (the 2025
 * paper reduces F(X, Y, Z, W)); WXYZ, with W the most significant, is the textbooks' order.
 */
export const LETTER_SETS: Record<string, string[]> = {
  ABCD: ['A', 'B', 'C', 'D', 'E'],
  PQRS: ['P', 'Q', 'R', 'S', 'T'],
  XYZW: ['X', 'Y', 'Z', 'W', 'V'],
  WXYZ: ['W', 'X', 'Y', 'Z', 'V'],
};

/**
 * Reads any input form. `letters` names the variables when a Σ or π list doesn't; `count` fixes how
 * many there are when the list alone can't tell (Σ(0,1) could be 2, 3 or 4 variables).
 */
export function parseInput(raw: string, letters: string[] = LETTER_SETS.ABCD, count?: number): Parsed {
  const src = raw.replace(/\s+$/, '');
  let name = 'F';
  let vars: string[] | null = null;
  let body = src;
  let bodyAt = 0;

  // Left side: F(A,B,C,D) =, or just F =.
  const lhs = /^\s*([A-Za-z])\s*(?:\(([^)]*)\))?\s*=\s*/.exec(src);
  if (lhs) {
    name = lhs[1];
    if (lhs[2] !== undefined) {
      const listAt = src.indexOf('(') + 1;
      const names = lhs[2].split(',').map((s) => s.trim());
      names.forEach((v, i) => {
        if (!/^[A-Za-z]$/.test(v)) {
          const pos = listAt + lhs[2].indexOf(v);
          throw new ParseError(v === '' ? 'A variable name is missing in the brackets.' : `"${v}" isn't a single letter. Name each variable with one letter.`, pos);
        }
        if (names.indexOf(v) !== i) throw new ParseError(`${v} is named twice.`, listAt + lhs[2].lastIndexOf(v));
      });
      if (names.length < 1 || names.length > MAX_VARS) throw new ParseError(`Use between 1 and ${MAX_VARS} variables.`, listAt);
      vars = names;
    }
    body = src.slice(lhs[0].length);
    bodyAt = lhs[0].length;
  }

  // Σ(…) [+ d(…)] or π(…) [. d(…)]
  const listForm = /^\s*([^\s(]+)\s*\(([^)]*)\)\s*(?:[+.·•]?\s*(?:d|D|dc|Σd|∑d)\s*\(([^)]*)\))?\s*$/u.exec(body);
  if (listForm && (SIGMA.test(listForm[1]) || PI.test(listForm[1]))) {
    const isSum = SIGMA.test(listForm[1]);
    const listAt = bodyAt + body.indexOf('(') + 1;
    const provisional = readList(listForm[2], listAt, 2 ** MAX_VARS);
    const dcAt = listForm[3] !== undefined ? bodyAt + body.lastIndexOf('(') + 1 : 0;
    const dcProvisional = listForm[3] !== undefined ? readList(listForm[3], dcAt, 2 ** MAX_VARS) : [];
    const all = [...provisional, ...dcProvisional];
    const useVars = vars ?? (count ? letters.slice(0, count) : varsForRows(all, letters));
    // A row too big for the chosen count is an error to show, never one to ignore.
    if (!vars && count && Math.max(0, ...all) >= 2 ** count) {
      const big = Math.max(...all);
      throw new ParseError(`Row ${big} is too big for ${count} variables, which have rows 0 to ${2 ** count - 1}. Remove it, or choose more variables.`, listAt + listForm[2].indexOf(String(big)));
    }
    const limit = 2 ** useVars.length;
    const rows = readList(listForm[2], listAt, limit);
    const dcs = listForm[3] !== undefined ? readList(listForm[3], dcAt, limit) : [];
    const clash = dcs.find((d) => rows.includes(d));
    if (clash !== undefined) throw new ParseError(`${clash} is in both lists. A row is either a ${isSum ? 'minterm' : 'maxterm'} or a don't care.`, dcAt + listForm[3]!.indexOf(String(clash)));
    let ones = rows;
    if (!isSum) {
      ones = [];
      for (let r = 0; r < limit; r++) if (!rows.includes(r) && !dcs.includes(r)) ones.push(r);
    }
    return { fn: { vars: useVars, ones: ones.sort((a, b) => a - b), dcs: dcs.sort((a, b) => a - b) }, tree: null, kind: isSum ? 'minterms' : 'maxterms', name };
  }
  if (/^\s*(?:Σ|∑|Ʃ|π|Π|∏)/u.test(body)) {
    const at = bodyAt + body.search(/\S/);
    throw new ParseError('Write the list in brackets after the sign, such as Σ(0, 2, 5).', at);
  }

  const tree = parseExpression(body, bodyAt);
  const used = variablesOf(tree);
  if (vars) {
    const stray = used.find((v) => !vars!.includes(v));
    if (stray) throw new ParseError(`${stray} isn't one of the variables in F(${vars.join(', ')}).`, bodyAt + body.indexOf(stray));
  }
  const useVars = vars ?? (used.length ? used : letters.slice(0, 2));
  if (useVars.length > MAX_VARS) throw new ParseError(`This uses ${useVars.length} variables; the toolkit handles up to ${MAX_VARS}.`, bodyAt);
  return { fn: fnOfTree(tree, useVars), tree, kind: 'expression', name };
}

// Canonical forms ------------------------------------------------------------------------------

/** The minterm for a row, every variable present: A′BC′D. */
export function mintermText(row: number, vars: string[]): string {
  return bitsOf(row, vars.length)
    .map((b, i) => (b ? vars[i] : `${vars[i]}′`))
    .join('');
}

export function mintermTex(row: number, vars: string[]): string {
  return bitsOf(row, vars.length)
    .map((b, i) => (b ? vars[i] : `\\overline{${vars[i]}}`))
    .join('');
}

/** The maxterm for a row: (A + B′ + C), a 0 in the row giving the plain variable. */
export function maxtermText(row: number, vars: string[]): string {
  return `(${bitsOf(row, vars.length)
    .map((b, i) => (b ? `${vars[i]}′` : vars[i]))
    .join(' + ')})`;
}

export function maxtermTex(row: number, vars: string[]): string {
  return `(${bitsOf(row, vars.length)
    .map((b, i) => (b ? `\\overline{${vars[i]}}` : vars[i]))
    .join('+')})`;
}

/** The cardinal form, as ISC calls it: F(A,B,C) = Σ(1, 3, 5). */
export function cardinalText(fn: BoolFn, name = 'F', form: 'sop' | 'pos' = 'sop'): string {
  const rows = form === 'sop' ? fn.ones : zerosOf(fn);
  const d = fn.dcs.length ? ` + d(${fn.dcs.join(', ')})` : '';
  return `${name}(${fn.vars.join(', ')}) = ${form === 'sop' ? 'Σ' : 'π'}(${rows.join(', ')})${d}`;
}

/** The whole function as a tree: an OR of its minterms. Used to draw a circuit from a list. */
export function treeOfMinterms(fn: BoolFn): Node {
  if (!fn.ones.length) return { k: 'const', v: 0 };
  const terms = fn.ones.map((row) =>
    bitsOf(row, fn.vars.length)
      .map((b, i): Node => (b ? { k: 'var', name: fn.vars[i] } : { k: 'not', a: { k: 'var', name: fn.vars[i] } }))
      .reduce((a, b) => ({ k: 'and', a, b })),
  );
  return terms.reduce((a, b) => ({ k: 'or', a, b }));
}
