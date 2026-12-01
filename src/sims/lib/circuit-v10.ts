// v10 additions to the circuit solver: the builder's circuit in the address, Kirchhoff's laws written
// out, series and parallel steps, and the bridges (Wheatstone, metre bridge, potentiometer).
import { solveCircuit, type Block, type CircuitSolution, type Element, type ElementResult } from './circuit';

const numText = (n: number) => String(Number(n.toPrecision(6)));

/** A circuit as a short text for the address: S(E12r0.5,R2,P(S(R3),S(R6)),R4). */
export function encodeBlock(b: Block): string {
  if (b.type === 'resistor') return `R${numText(b.r)}`;
  if (b.type === 'cell') return `E${numText(b.emf)}${b.r ? `r${numText(b.r)}` : ''}`;
  return `${b.type === 'series' ? 'S' : 'P'}(${b.items.map(encodeBlock).join(',')})`;
}

/** Gives every part an id from its place in the tree, so the same circuit always has the same ids. */
export function withPathIds(b: Block, id = 'c'): Block {
  if (b.type === 'resistor' || b.type === 'cell') return { ...b, id };
  return { ...b, id, items: b.items.map((item, i) => withPathIds(item, `${id}.${i}`)) };
}

const NUM = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i;

/** Reads `encodeBlock`'s text; null when it isn't one. The root is always a series loop. */
export function parseBlock(text: string): Block | null {
  let i = 0;
  const number = (): number | null => {
    const m = NUM.exec(text.slice(i));
    if (!m) return null;
    i += m[0].length;
    const v = Number(m[0]);
    return Number.isFinite(v) ? v : null;
  };
  const block = (depth: number): Block | null => {
    if (depth > 6) return null;
    const c = text[i++];
    if (c === 'R') {
      const r = number();
      return r == null ? null : { type: 'resistor', id: '', r };
    }
    if (c === 'E') {
      const emf = number();
      if (emf == null) return null;
      let r = 0;
      if (text[i] === 'r') {
        i++;
        const v = number();
        if (v == null) return null;
        r = v;
      }
      return { type: 'cell', id: '', emf, r };
    }
    if (c === 'S' || c === 'P') {
      if (text[i++] !== '(') return null;
      const items: Block[] = [];
      while (i < text.length && text[i] !== ')') {
        const item = block(depth + 1);
        if (!item) return null;
        items.push(item);
        if (text[i] === ',') i++;
        else if (text[i] !== ')') return null;
      }
      if (text[i] !== ')') return null;
      i++;
      return { type: c === 'S' ? 'series' : 'parallel', id: '', items };
    }
    return null;
  };
  const root = block(0);
  if (!root || i !== text.length) return null;
  return withPathIds(root.type === 'series' ? root : { type: 'series', id: '', items: [root] });
}

/** The current through a block, left to right: a series group carries its parts' current, a parallel group the sum of its branches'. */
export function blockCurrent(b: Block, results: Map<string, ElementResult>): number {
  if (b.type === 'resistor' || b.type === 'cell') return results.get(b.id)?.current ?? 0;
  if (b.type === 'series') return b.items.length ? blockCurrent(b.items[0], results) : 0;
  return b.items.reduce((n, item) => n + blockCurrent(item, results), 0);
}

export interface LoopTerm {
  label: string;
  /** The emf met going left to right (negative for a cell turned round), or 0 for a resistor. */
  emf: number;
  /** The current left to right, and the resistance it flows through (a cell's internal r). */
  current: number;
  r: number;
  cell: boolean;
}

/** The parts met going left to right through a block, taking the first branch of each parallel group. */
export function pathTerms(b: Block, labels: Map<string, string>, results: Map<string, ElementResult>): LoopTerm[] {
  if (b.type === 'resistor') return [{ label: labels.get(b.id) ?? 'R', emf: 0, current: results.get(b.id)?.current ?? 0, r: b.r, cell: false }];
  if (b.type === 'cell') return [{ label: labels.get(b.id) ?? 'E', emf: b.emf, current: results.get(b.id)?.current ?? 0, r: b.r, cell: true }];
  if (b.type === 'series') return b.items.flatMap((item) => pathTerms(item, labels, results));
  return b.items.length ? pathTerms(b.items[0], labels, results) : [];
}

/** Every parallel group in the circuit, outermost first. */
export function parallelGroups(b: Block): Extract<Block, { type: 'parallel' }>[] {
  if (b.type === 'resistor' || b.type === 'cell') return [];
  const inner = b.items.flatMap(parallelGroups);
  return b.type === 'parallel' ? [b, ...inner] : inner;
}

export interface ReduceStep {
  name: string;
  parts: string[];
  values: number[];
  kind: 'series' | 'parallel';
  value: number;
}

/**
 * The external resistance of a circuit with one cell, in the main loop, by series and parallel steps.
 * Null when there are cells anywhere else (then only Kirchhoff's laws will do).
 */
export function equivalentSteps(root: Block, labels: Map<string, string>): { steps: ReduceStep[]; total: number } | null {
  if (root.type !== 'series') return null;
  if (root.items.filter((b) => b.type === 'cell').length !== 1) return null;
  const steps: ReduceStep[] = [];
  let n = 0;
  const walk = (b: Block): { name: string; value: number } | null => {
    if (b.type === 'resistor') return { name: labels.get(b.id) ?? 'R', value: b.r };
    if (b.type === 'cell') return null;
    const parts = b.items.map(walk);
    if (parts.some((p) => p == null)) return null;
    const ps = parts as { name: string; value: number }[];
    if (ps.length === 0) return null;
    if (ps.length === 1) return ps[0];
    const value = b.type === 'series' ? ps.reduce((s, p) => s + p.value, 0) : 1 / ps.reduce((s, p) => s + 1 / p.value, 0);
    const name = `R_{${String.fromCharCode(96 + ++n)}}`;
    steps.push({ name, parts: ps.map((p) => p.name), values: ps.map((p) => p.value), kind: b.type, value });
    return { name, value };
  };
  const reduced = root.items.filter((b) => b.type !== 'cell').map(walk);
  if (reduced.length === 0 || reduced.some((p) => p == null)) return null;
  const ps = reduced as { name: string; value: number }[];
  const total = ps.reduce((s, p) => s + p.value, 0);
  if (ps.length > 1) steps.push({ name: 'R', parts: ps.map((p) => p.name), values: ps.map((p) => p.value), kind: 'series', value: total });
  return { steps, total };
}

export interface BridgeValues {
  P: number;
  Q: number;
  R: number;
  S: number;
  /** The galvanometer's resistance. */
  G: number;
  E: number;
  /** The cell's internal resistance, with anything in series with it. */
  r: number;
}

/**
 * A Wheatstone bridge: A (left) to C (top) through P, C to B (right) through Q, A to D (bottom)
 * through R, D to B through S, the galvanometer from C to D, and the cell from B back to A.
 * `ig` is the galvanometer current from C to D.
 */
export function wheatstone(v: BridgeValues): { solution: CircuitSolution; ig: number; current: (id: string) => number } {
  // Nodes: B = 0, A = 1, C = 2, D = 3.
  const els: Element[] = [
    { kind: 'cell', id: 'E', label: 'E', a: 1, b: 0, emf: v.E, r: v.r },
    { kind: 'resistor', id: 'P', label: 'P', a: 1, b: 2, r: v.P },
    { kind: 'resistor', id: 'Q', label: 'Q', a: 2, b: 0, r: v.Q },
    { kind: 'resistor', id: 'R', label: 'R', a: 1, b: 3, r: v.R },
    { kind: 'resistor', id: 'S', label: 'S', a: 3, b: 0, r: v.S },
    { kind: 'resistor', id: 'G', label: 'G', a: 2, b: 3, r: v.G },
  ];
  const solution = solveCircuit(els);
  const current = (id: string) => solution.elements.find((e) => e.id === id)?.current ?? 0;
  return { solution, ig: current('G'), current };
}

export interface PotValues {
  /** The driver cell's emf, and the rheostat in series with it (with the driver's internal resistance). */
  E0: number;
  Rh: number;
  /** The wire's resistance, and its length in cm. */
  Rw: number;
  L: number;
  /** The cell being tested: emf and internal resistance. */
  E1: number;
  r1: number;
  /** A resistance across the tested cell when its key is closed (for internal resistance); 0 for none. */
  shunt: number;
  G: number;
  /** The jockey's distance from A, in cm. */
  l: number;
}

/**
 * A potentiometer: the driver cell's + terminal at A, the wire from A to B, and the tested cell's +
 * terminal at A too, through the galvanometer to the jockey J. `ig` is the galvanometer current
 * towards the jockey.
 */
export function potentiometer(v: PotValues): { solution: CircuitSolution; ig: number; wireCurrent: number; gradient: number; balance: number; terminal: number } {
  const rho = v.Rw / v.L;
  const l = Math.min(v.L - 1e-3, Math.max(1e-3, v.l));
  // Nodes: B = 0, A = 1, J = 2, the driver's − terminal 3, the tested cell's − terminal 4.
  const els: Element[] = [
    { kind: 'cell', id: 'E0', label: 'E₀', a: 1, b: 3, emf: v.E0, r: 0 },
    { kind: 'resistor', id: 'Rh', label: 'Rh', a: 3, b: 0, r: Math.max(v.Rh, 1e-9) },
    { kind: 'resistor', id: 'AJ', label: 'AJ', a: 1, b: 2, r: rho * l },
    { kind: 'resistor', id: 'JB', label: 'JB', a: 2, b: 0, r: rho * (v.L - l) },
    { kind: 'cell', id: 'E1', label: 'E₁', a: 1, b: 4, emf: v.E1, r: v.r1 },
    { kind: 'resistor', id: 'G', label: 'G', a: 4, b: 2, r: v.G },
  ];
  if (v.shunt > 0) els.push({ kind: 'resistor', id: 'Rs', label: 'R', a: 1, b: 4, r: v.shunt });
  const solution = solveCircuit(els);
  const current = (id: string) => solution.elements.find((e) => e.id === id)?.current ?? 0;
  // At balance no current flows in the galvanometer, so the wire carries E₀/(Rw + Rh) alone.
  const wireCurrent = v.E0 / (v.Rw + Math.max(v.Rh, 0));
  const gradient = wireCurrent * rho;
  const terminal = v.shunt > 0 ? (v.E1 * v.shunt) / (v.shunt + v.r1) : v.E1;
  return { solution, ig: current('G'), wireCurrent, gradient, balance: terminal / gradient, terminal };
}
