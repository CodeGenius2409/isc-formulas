// Exact minimisation. Quine–McCluskey finds every prime implicant; the essential ones are taken, and
// Petrick's method finds every way of covering what's left. The answers kept are the true minimum:
// fewest groups first, then fewest literals. Every one of them is reported, so a student whose K-map
// can be read two ways sees both.
import { bitsOf, type BoolFn, type Node, zerosOf } from './expr';

export interface Implicant {
  /** Bits that are fixed, from the first variable down. */
  value: number;
  /** Bits that are free: the variables this group eliminates. */
  mask: number;
  /** Every row it covers, don't cares included. */
  cells: number[];
}

export type Form = 'sop' | 'pos';

const popcount = (x: number): number => {
  let n = 0;
  for (let v = x; v; v &= v - 1) n++;
  return n;
};

export const literalsOf = (p: Implicant, n: number): number => n - popcount(p.mask);

function cellsOf(value: number, mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < 2 ** n; r++) if ((r & ~mask) === (value & ~mask)) out.push(r);
  return out;
}

/** Every prime implicant of the given rows, don't cares allowed in a group but not needed to be covered. */
export function primeImplicants(n: number, rows: number[], dcs: number[] = []): Implicant[] {
  let layer = new Map<string, { value: number; mask: number }>();
  for (const m of [...rows, ...dcs]) layer.set(`${m}/0`, { value: m, mask: 0 });
  const primes: { value: number; mask: number }[] = [];
  while (layer.size) {
    const items = [...layer.values()];
    const merged = new Set<string>();
    const next = new Map<string, { value: number; mask: number }>();
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.mask !== b.mask) continue;
        const diff = a.value ^ b.value;
        if (popcount(diff) !== 1) continue;
        const c = { value: a.value & ~diff, mask: a.mask | diff };
        next.set(`${c.value}/${c.mask}`, c);
        merged.add(`${a.value}/${a.mask}`);
        merged.add(`${b.value}/${b.mask}`);
      }
    }
    for (const item of items) if (!merged.has(`${item.value}/${item.mask}`)) primes.push(item);
    layer = next;
  }
  const wanted = new Set(rows);
  return primes
    .map((p) => ({ value: p.value & ~p.mask, mask: p.mask, cells: cellsOf(p.value, p.mask, n) }))
    // A group of nothing but don't cares is never worth drawing.
    .filter((p) => p.cells.some((c) => wanted.has(c)))
    .sort(orderImplicants);
}

/** Bigger groups first, then by the first cell, so answers come out in a steady order. */
export function orderImplicants(a: Implicant, b: Implicant): number {
  return b.cells.length - a.cells.length || a.cells[0] - b.cells[0] || a.mask - b.mask;
}

export interface Minimised {
  form: Form;
  n: number;
  /** The rows being grouped: the 1s for SOP, the 0s for POS. */
  targets: number[];
  primes: Implicant[];
  essential: Implicant[];
  /** Every minimal answer. Each lists its groups, essential ones included. */
  solutions: Implicant[][];
  /** Groups in no minimal answer, with why. */
  redundant: { group: Implicant; why: string }[];
  /** The function is constant: every target, or none. */
  constant: 0 | 1 | null;
}

const solutionCost = (s: Implicant[], n: number) => s.length * 1000 + s.reduce((sum, p) => sum + literalsOf(p, n), 0);

/** Exact minimal SOP (grouping the 1s) or POS (grouping the 0s). n is at most 5. */
export function minimise(fn: BoolFn, form: Form): Minimised {
  const n = fn.vars.length;
  const targets = form === 'sop' ? [...fn.ones] : zerosOf(fn);
  const size = 2 ** n;
  const base = { form, n, targets, primes: [] as Implicant[], essential: [] as Implicant[], redundant: [] as { group: Implicant; why: string }[] };
  if (!targets.length) return { ...base, solutions: [[]], constant: form === 'sop' ? 0 : 1 };
  if (targets.length + fn.dcs.length === size) {
    const all = { value: 0, mask: size - 1, cells: Array.from({ length: size }, (_, i) => i) };
    return { ...base, primes: [all], essential: [all], solutions: [[all]], constant: form === 'sop' ? 1 : 0 };
  }
  const primes = primeImplicants(n, targets, fn.dcs);
  const coverOf = (p: Implicant) => p.cells.filter((c) => targets.includes(c));

  // Essential: the only group covering some target.
  const essential: Implicant[] = [];
  for (const t of targets) {
    const covering = primes.filter((p) => p.cells.includes(t));
    if (covering.length === 1 && !essential.includes(covering[0])) essential.push(covering[0]);
  }
  const covered = new Set(essential.flatMap(coverOf));
  const left = targets.filter((t) => !covered.has(t));
  const rest = primes.filter((p) => !essential.includes(p));

  // Petrick: a product of sums, one sum per target left, multiplied out with absorption.
  let products: number[] = [0];
  for (const t of left) {
    const clause = rest.map((p, i) => (p.cells.includes(t) ? 1 << i : 0)).filter(Boolean);
    const next = new Set<number>();
    for (const prod of products) for (const bit of clause) next.add(prod | bit);
    // Absorption: drop any product that contains another.
    const list = [...next].sort((a, b) => popcount(a) - popcount(b));
    products = list.filter((p, i) => !list.slice(0, i).some((q) => (p & q) === q));
  }
  const candidates = products.map((prod) => [...essential, ...rest.filter((_, i) => prod & (1 << i))]);
  const best = Math.min(...candidates.map((s) => solutionCost(s, n)));
  const solutions = candidates
    .filter((s) => solutionCost(s, n) === best)
    .map((s) => [...s].sort(orderImplicants))
    .sort((a, b) => a.map((p) => `${p.cells[0]}.${p.mask}`).join(',').localeCompare(b.map((p) => `${p.cells[0]}.${p.mask}`).join(',')));

  const inSome = new Set(solutions.flat());
  const essentialCover = new Set(essential.flatMap(coverOf));
  const redundant = primes
    .filter((p) => !inSome.has(p))
    .map((group) => {
      const own = coverOf(group);
      const why = own.every((c) => essentialCover.has(c))
        ? 'Every cell it covers is already in an essential group, so it adds nothing.'
        : 'Its cells are covered by the groups chosen, and taking it instead would need more groups or more literals.';
      return { group, why };
    });
  return { ...base, primes, essential, solutions, redundant, constant: null };
}

// Terms ------------------------------------------------------------------------------------------

/** The product term of a group of 1s: AB′. */
export function productText(p: Implicant, vars: string[]): string {
  const n = vars.length;
  let out = '';
  for (let i = 0; i < n; i++) {
    const bit = 1 << (n - 1 - i);
    if (p.mask & bit) continue;
    out += p.value & bit ? vars[i] : `${vars[i]}′`;
  }
  return out || '1';
}

export function productTex(p: Implicant, vars: string[]): string {
  const n = vars.length;
  let out = '';
  for (let i = 0; i < n; i++) {
    const bit = 1 << (n - 1 - i);
    if (p.mask & bit) continue;
    out += p.value & bit ? vars[i] : `\\overline{${vars[i]}}`;
  }
  return out || '1';
}

/** The sum term of a group of 0s: (A + B′). A 0 in the group's fixed bits gives the plain variable. */
export function sumText(p: Implicant, vars: string[], brackets = true): string {
  const n = vars.length;
  const lits: string[] = [];
  for (let i = 0; i < n; i++) {
    const bit = 1 << (n - 1 - i);
    if (p.mask & bit) continue;
    lits.push(p.value & bit ? `${vars[i]}′` : vars[i]);
  }
  if (!lits.length) return '0';
  return brackets && lits.length > 1 ? `(${lits.join(' + ')})` : lits.join(' + ');
}

export function sumTex(p: Implicant, vars: string[], brackets = true): string {
  const n = vars.length;
  const lits: string[] = [];
  for (let i = 0; i < n; i++) {
    const bit = 1 << (n - 1 - i);
    if (p.mask & bit) continue;
    lits.push(p.value & bit ? `\\overline{${vars[i]}}` : vars[i]);
  }
  if (!lits.length) return '0';
  return brackets && lits.length > 1 ? `(${lits.join('+')})` : lits.join('+');
}

export function termText(p: Implicant, vars: string[], form: Form): string {
  return form === 'sop' ? productText(p, vars) : sumText(p, vars);
}

export function termTex(p: Implicant, vars: string[], form: Form): string {
  return form === 'sop' ? productTex(p, vars) : sumTex(p, vars);
}

export function answerText(m: Minimised, s: Implicant[], vars: string[]): string {
  if (m.constant !== null) return String(m.constant);
  return m.form === 'sop' ? s.map((p) => productText(p, vars)).join(' + ') : s.map((p) => sumText(p, vars)).join('.');
}

export function answerTex(m: Minimised, s: Implicant[], vars: string[]): string {
  if (m.constant !== null) return String(m.constant);
  return m.form === 'sop' ? s.map((p) => productTex(p, vars)).join('+') : s.map((p) => sumTex(p, vars)).join('\\cdot ');
}

/** ISC's names for group sizes. The papers write "octal, quads and pairs". */
export function groupName(size: number): string {
  return ({ 1: 'Single', 2: 'Pair', 4: 'Quad', 8: 'Octet', 16: 'Whole map', 32: 'Whole map' } as Record<number, string>)[size] ?? `Group of ${size}`;
}

/** Which variables change across a group, and so drop out, and which stay. */
export function eliminated(p: Implicant, vars: string[]): { gone: string[]; kept: string[] } {
  const n = vars.length;
  const gone: string[] = [];
  const kept: string[] = [];
  bitsOf(p.mask, n).forEach((b, i) => (b ? gone : kept).push(vars[i]));
  return { gone, kept };
}

/** The tree of an answer, so it can be drawn as a circuit. */
export function answerTree(m: Minimised, s: Implicant[], vars: string[]): Node {
  if (m.constant !== null) return { k: 'const', v: m.constant };
  const n = vars.length;
  const lit = (i: number, positive: boolean): Node => (positive ? { k: 'var', name: vars[i] } : { k: 'not', a: { k: 'var', name: vars[i] } });
  const term = (p: Implicant): Node => {
    const lits: Node[] = [];
    for (let i = 0; i < n; i++) {
      const bit = 1 << (n - 1 - i);
      if (p.mask & bit) continue;
      const one = Boolean(p.value & bit);
      lits.push(m.form === 'sop' ? lit(i, one) : lit(i, !one));
    }
    if (!lits.length) return { k: 'const', v: m.form === 'sop' ? 1 : 0 };
    return lits.reduce((a, b) => ({ k: m.form === 'sop' ? 'and' : 'or', a, b }));
  };
  const terms = s.map(term);
  return terms.reduce((a, b) => ({ k: m.form === 'sop' ? 'or' : 'and', a, b }));
}

/** Whether a set of groups gives exactly the function (don't cares either way). */
export function coversExactly(groups: Implicant[], fn: BoolFn, form: Form): boolean {
  const n = fn.vars.length;
  const targets = new Set(form === 'sop' ? fn.ones : zerosOf(fn));
  const dcs = new Set(fn.dcs);
  for (let r = 0; r < 2 ** n; r++) {
    if (dcs.has(r)) continue;
    const inGroup = groups.some((g) => g.cells.includes(r));
    if (inGroup !== targets.has(r)) return false;
  }
  return true;
}

export function implicantOf(value: number, mask: number, n: number): Implicant {
  return { value: value & ~mask, mask, cells: cellsOf(value, mask, n) };
}
