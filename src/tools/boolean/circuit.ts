// Logic circuits: gates on a grid joined by wires. A circuit simulates, gives back the expression
// for each output gate by gate, and can be drawn tidily from any expression, including in NAND or
// NOR gates only, as ISC asks.
import { toText, toTex, type Node } from './expr';

export type LogicKind = 'not' | 'and' | 'or' | 'nand' | 'nor' | 'xor' | 'xnor';
export type GateKind = 'input' | 'const0' | 'const1' | 'output' | LogicKind;

export interface Gate {
  id: string;
  kind: GateKind;
  /** Grid units, from the top left. */
  x: number;
  y: number;
  /** A switch's variable letter, or an output's name. */
  name?: string;
  /** Input pins on a logic gate. */
  ins: number;
}

export interface Wire {
  id: string;
  from: string;
  to: string;
  pin: number;
}

export interface Circuit {
  gates: Gate[];
  wires: Wire[];
}

export const GATE_W = 4;
export const pinsIn = (g: Gate): number => (g.kind === 'input' || g.kind === 'const0' || g.kind === 'const1' ? 0 : g.kind === 'not' || g.kind === 'output' ? 1 : g.ins);
export const hasOut = (g: Gate): boolean => g.kind !== 'output';
export const gateH = (g: Gate): number => Math.max(2, pinsIn(g));

/** Where a pin is, in grid units. Inputs down the left edge, the output in the middle of the right. */
export function pinAt(g: Gate, pin: number | 'out'): { x: number; y: number } {
  const h = gateH(g);
  if (pin === 'out') return { x: g.x + (g.kind === 'input' || g.kind === 'const0' || g.kind === 'const1' ? 2 : GATE_W), y: g.y + h / 2 };
  const k = pinsIn(g);
  return { x: g.x, y: g.y + (h / (k + 1)) * (pin + 1) };
}

export const GATE_NAMES: Record<GateKind, string> = { input: 'Input switch', const0: 'Constant 0', const1: 'Constant 1', output: 'Output lamp', not: 'NOT', and: 'AND', or: 'OR', nand: 'NAND', nor: 'NOR', xor: 'XOR', xnor: 'XNOR' };

function apply(kind: LogicKind, v: boolean[]): boolean {
  switch (kind) {
    case 'not':
      return !v[0];
    case 'and':
      return v.every(Boolean);
    case 'or':
      return v.some(Boolean);
    case 'nand':
      return !v.every(Boolean);
    case 'nor':
      return !v.some(Boolean);
    case 'xor':
      return v.filter(Boolean).length % 2 === 1;
    case 'xnor':
      return v.filter(Boolean).length % 2 === 0;
  }
}

export interface Simulation {
  /** Each gate's output, or for an output lamp what it receives. */
  value: Map<string, boolean>;
  /** Gates with an input pin left unconnected; such a pin reads 0. */
  open: Set<string>;
  /** Gates in a loop, which a combinational circuit can't have. */
  loop: Set<string>;
}

/** Evaluates every gate. Switch values are keyed by the switch's gate id. */
export function simulate(c: Circuit, switches: Record<string, boolean>): Simulation {
  const byId = new Map(c.gates.map((g) => [g.id, g]));
  const into = new Map<string, Wire[]>();
  for (const w of c.wires) into.set(w.to, [...(into.get(w.to) ?? []), w]);
  const value = new Map<string, boolean>();
  const open = new Set<string>();
  const loop = new Set<string>();
  const visiting = new Set<string>();
  const evalGate = (id: string): boolean => {
    if (value.has(id)) return value.get(id)!;
    const g = byId.get(id);
    if (!g) return false;
    if (visiting.has(id)) {
      loop.add(id);
      return false;
    }
    visiting.add(id);
    let v: boolean;
    if (g.kind === 'input') v = Boolean(switches[g.id]);
    else if (g.kind === 'const0') v = false;
    else if (g.kind === 'const1') v = true;
    else {
      const wires = into.get(id) ?? [];
      const ins: boolean[] = [];
      for (let p = 0; p < pinsIn(g); p++) {
        const w = wires.find((x) => x.pin === p);
        if (!w) {
          open.add(id);
          ins.push(false);
        } else ins.push(evalGate(w.from));
      }
      v = g.kind === 'output' ? ins[0] : apply(g.kind, ins);
    }
    visiting.delete(id);
    value.set(id, v);
    return v;
  };
  for (const g of c.gates) evalGate(g.id);
  return { value, open, loop };
}

// Gate trees ------------------------------------------------------------------------------------

/** A circuit's logic as a tree: gates with any number of inputs, and the variables at its leaves. */
export type GNode = { kind: 'var'; name: string } | { kind: 'const'; v: 0 | 1 } | { kind: LogicKind; ins: GNode[] };

/** From an expression: chains of AND or OR become one gate with several inputs, up to four. */
export function gnodeOf(node: Node): GNode {
  const flat = (n: Node, k: 'and' | 'or'): Node[] => (n.k === k ? [...flat(n.a, k), ...flat(n.b, k)] : [n]);
  switch (node.k) {
    case 'var':
      return { kind: 'var', name: node.name };
    case 'const':
      return { kind: 'const', v: node.v };
    case 'not':
      return { kind: 'not', ins: [gnodeOf(node.a)] };
    case 'xor':
    case 'xnor':
      return { kind: node.k, ins: [gnodeOf(node.a), gnodeOf(node.b)] };
    case 'and':
    case 'or':
      return group(node.k, flat(node, node.k).map(gnodeOf));
  }
}

function group(kind: 'and' | 'or' | 'nand' | 'nor', ins: GNode[]): GNode {
  if (ins.length <= 4) return { kind, ins };
  // Wider than four: split, so no gate is drawn with more than four inputs.
  const inner = kind === 'nand' ? 'and' : kind === 'nor' ? 'or' : kind;
  const half = Math.ceil(ins.length / 2);
  return { kind, ins: [group(inner, ins.slice(0, half)), group(inner, ins.slice(half))] };
}

/** Back to an expression tree, keeping NAND and NOR as the complement of AND and OR. */
export function nodeOf(g: GNode): Node {
  if (g.kind === 'var') return { k: 'var', name: g.name };
  if (g.kind === 'const') return { k: 'const', v: g.v };
  const ins = g.ins.map(nodeOf);
  const chain = (k: 'and' | 'or' | 'xor') => ins.reduce((a, b) => ({ k, a, b }));
  switch (g.kind) {
    case 'not':
      return { k: 'not', a: ins[0] };
    case 'and':
      return chain('and');
    case 'or':
      return chain('or');
    case 'nand':
      return { k: 'not', a: ins.length === 1 ? ins[0] : chain('and') };
    case 'nor':
      return { k: 'not', a: ins.length === 1 ? ins[0] : chain('or') };
    case 'xor':
      return chain('xor');
    case 'xnor':
      return ins.length === 2 ? { k: 'xnor', a: ins[0], b: ins[1] } : { k: 'not', a: chain('xor') };
  }
}

export const gText = (g: GNode): string => toText(nodeOf(g));
export const gTex = (g: GNode): string => toTex(nodeOf(g));

/** The tree each output gate computes. A pin left open reads as 0. */
export function treesOf(c: Circuit): { output: Gate; tree: GNode }[] {
  const byId = new Map(c.gates.map((g) => [g.id, g]));
  const into = new Map<string, Wire[]>();
  for (const w of c.wires) into.set(w.to, [...(into.get(w.to) ?? []), w]);
  const memo = new Map<string, GNode>();
  const build = (id: string, depth: number): GNode => {
    if (memo.has(id)) return memo.get(id)!;
    const g = byId.get(id);
    if (!g || depth > 200) return { kind: 'const', v: 0 };
    let t: GNode;
    if (g.kind === 'input') t = { kind: 'var', name: g.name ?? '?' };
    else if (g.kind === 'const0') t = { kind: 'const', v: 0 };
    else if (g.kind === 'const1') t = { kind: 'const', v: 1 };
    else {
      const wires = into.get(id) ?? [];
      const ins = Array.from({ length: pinsIn(g) }, (_, p) => {
        const w = wires.find((x) => x.pin === p);
        return w ? build(w.from, depth + 1) : ({ kind: 'const', v: 0 } as GNode);
      });
      t = g.kind === 'output' ? ins[0] : { kind: g.kind, ins };
    }
    memo.set(id, t);
    return t;
  };
  return c.gates.filter((g) => g.kind === 'output').map((output) => ({ output, tree: build(output.id, 0) }));
}

/** Each gate's own sub-expression, to label the wire leaving it, as ISC answers do. */
export function wireLabels(c: Circuit): Map<string, string> {
  const out = new Map<string, string>();
  const byId = new Map(c.gates.map((g) => [g.id, g]));
  const into = new Map<string, Wire[]>();
  for (const w of c.wires) into.set(w.to, [...(into.get(w.to) ?? []), w]);
  const memo = new Map<string, GNode>();
  const build = (id: string, depth: number): GNode => {
    if (memo.has(id)) return memo.get(id)!;
    const g = byId.get(id)!;
    let t: GNode;
    if (g.kind === 'input') t = { kind: 'var', name: g.name ?? '?' };
    else if (g.kind === 'const0' || depth > 200) t = { kind: 'const', v: 0 };
    else if (g.kind === 'const1') t = { kind: 'const', v: 1 };
    else {
      const wires = into.get(id) ?? [];
      const ins = Array.from({ length: pinsIn(g) }, (_, p) => {
        const w = wires.find((x) => x.pin === p);
        return w && byId.has(w.from) ? build(w.from, depth + 1) : ({ kind: 'const', v: 0 } as GNode);
      });
      t = g.kind === 'output' ? ins[0] : { kind: g.kind, ins };
    }
    memo.set(id, t);
    return t;
  };
  for (const g of c.gates) if (g.kind !== 'output' && g.kind !== 'input' && g.kind !== 'const0' && g.kind !== 'const1') out.set(g.id, gText(build(g.id, 0)));
  return out;
}

// Drawing a circuit from trees ---------------------------------------------------------------

const COL = 7;

/**
 * A tidy circuit, left to right: switches in a column, then each gate one column past its furthest
 * input, so signals flow one way. Shared sub-expressions are drawn once.
 */
export function circuitOf(outputs: { name: string; tree: GNode }[], vars: string[]): Circuit {
  const gates: Gate[] = [];
  const wires: Wire[] = [];
  let next = 0;
  const id = (p: string) => `${p}${next++}`;
  const inputs = new Map<string, Gate>();
  vars.forEach((v, i) => {
    const g: Gate = { id: id('in'), kind: 'input', x: 0, y: 1 + i * 3, name: v, ins: 0 };
    inputs.set(v, g);
    gates.push(g);
  });
  const consts = new Map<number, Gate>();
  const memo = new Map<string, Gate>();
  const level = new Map<string, number>();
  const order: Gate[] = [];

  const place = (t: GNode): Gate => {
    if (t.kind === 'var') {
      let g = inputs.get(t.name);
      if (!g) {
        g = { id: id('in'), kind: 'input', x: 0, y: 1 + inputs.size * 3, name: t.name, ins: 0 };
        inputs.set(t.name, g);
        gates.push(g);
      }
      level.set(g.id, 0);
      return g;
    }
    if (t.kind === 'const') {
      let g = consts.get(t.v);
      if (!g) {
        g = { id: id('k'), kind: t.v ? 'const1' : 'const0', x: 0, y: 0, ins: 0 };
        consts.set(t.v, g);
        gates.push(g);
      }
      level.set(g.id, 0);
      return g;
    }
    const key = `${t.kind}(${t.ins.map(gText).join('|')})`;
    const hit = memo.get(key);
    if (hit) return hit;
    const ins = t.ins.map(place);
    const g: Gate = { id: id('g'), kind: t.kind, x: 0, y: 0, ins: t.kind === 'not' ? 1 : Math.max(2, ins.length) };
    // A gate given one signal twice (NAND as NOT) shows both pins tied to it.
    const wired = t.kind !== 'not' && ins.length === 1 ? [ins[0], ins[0]] : ins;
    wired.forEach((src, pin) => wires.push({ id: id('w'), from: src.id, to: g.id, pin }));
    level.set(g.id, 1 + Math.max(...wired.map((s) => level.get(s.id) ?? 0)));
    memo.set(key, g);
    gates.push(g);
    order.push(g);
    return g;
  };

  const outs = outputs.map((o) => ({ ...o, src: place(o.tree) }));
  const depth = Math.max(1, ...[...level.values()]);
  outs.forEach((o, i) => {
    const g: Gate = { id: id('out'), kind: 'output', x: 0, y: 0, name: o.name, ins: 1 };
    level.set(g.id, depth + 1);
    wires.push({ id: id('w'), from: o.src.id, to: g.id, pin: 0 });
    gates.push(g);
    order.push(g);
    void i;
  });

  // Rows: each gate sits level with the middle of its inputs, then columns are spread so no two overlap.
  const into = new Map<string, Wire[]>();
  for (const w of wires) into.set(w.to, [...(into.get(w.to) ?? []), w]);
  const byId = new Map(gates.map((g) => [g.id, g]));
  for (const g of gates) g.x = (level.get(g.id) ?? 0) * COL;
  const byLevel = new Map<number, Gate[]>();
  for (const g of order) byLevel.set(level.get(g.id)!, [...(byLevel.get(level.get(g.id)!) ?? []), g]);
  [...consts.values()].forEach((k, i) => (k.y = 1 + (inputs.size + i) * 3));
  for (const lv of [...byLevel.keys()].sort((a, b) => a - b)) {
    const column = byLevel.get(lv)!;
    for (const g of column) {
      const srcs = (into.get(g.id) ?? []).map((w) => byId.get(w.from)!);
      const mid = srcs.reduce((s, x) => s + x.y + gateH(x) / 2, 0) / Math.max(1, srcs.length);
      g.y = Math.max(0, Math.round(mid - gateH(g) / 2));
    }
    column.sort((a, b) => a.y - b.y);
    let floor = 0;
    for (const g of column) {
      g.y = Math.max(g.y, floor);
      floor = g.y + gateH(g) + 1;
    }
  }
  return { gates, wires };
}

/** A circuit for an expression, its single output named F. */
export function circuitOfTree(tree: Node, vars: string[], name = 'F'): Circuit {
  return circuitOf([{ name, tree: gnodeOf(tree) }], vars);
}

// Universal gates ------------------------------------------------------------------------------

/** NAND and NOR met in the source, as the complement of AND and OR, which the rules below know. */
function basic(g: GNode): GNode {
  if (g.kind === 'nand') return { kind: 'not', ins: [{ kind: 'and', ins: g.ins }] };
  if (g.kind === 'nor') return { kind: 'not', ins: [{ kind: 'or', ins: g.ins }] };
  return g;
}

/**
 * NAND-only or NOR-only, by the standard substitutions: NOT A = (A.A)′, A.B = ((A.B)′)′,
 * A + B = (A′.B′)′, and their duals for NOR. A complement is carried down rather than built and
 * then undone, so a sum of products comes out as the usual two levels of NAND.
 */
export function universal(g: GNode, gate: 'nand' | 'nor'): GNode {
  const one = (x: GNode): GNode => ({ kind: gate, ins: [x] });
  const many = (xs: GNode[]): GNode => group(gate, xs);
  // XOR and XNOR have their own well-known four-gate forms, which ISC answers use:
  // A ⊕ B = ((A.(A.B)′)′.(B.(A.B)′)′)′ in NAND, and A ⊙ B the same shape in NOR.
  const pair = (a: GNode, b: GNode): GNode => {
    const m = many([a, b]);
    return many([many([a, m]), many([b, m])]);
  };
  const xorLike = (t: GNode & { ins: GNode[] }, want: 'xor' | 'xnor'): GNode => {
    // pair() gives XOR in NAND and XNOR in NOR; a gate used as NOT turns one into the other.
    const native = gate === 'nand' ? 'xor' : 'xnor';
    let acc = pos(t.ins[0]);
    const rest = t.ins.slice(1);
    if (!rest.length) return want === 'xor' ? acc : one(acc);
    // Fold pairwise, A ⊕ B ⊕ C = (A ⊕ B) ⊕ C, keeping XOR between steps and the wanted form at the end.
    rest.forEach((x, i) => {
      const p = pair(acc, pos(x));
      const goal = i === rest.length - 1 ? want : 'xor';
      acc = goal === native ? p : one(p);
    });
    return acc;
  };
  const pos = (t: GNode): GNode => {
    if (t.kind === 'var' || t.kind === 'const') return t;
    if (t.kind === 'xor') return xorLike(t, 'xor');
    if (t.kind === 'xnor') return xorLike(t, 'xnor');
    if (t.kind === 'not') return neg(t.ins[0]);
    if (t.kind === 'and') return gate === 'nand' ? one(many(t.ins.map(pos))) : many(t.ins.map(neg));
    if (t.kind === 'or') return gate === 'nand' ? many(t.ins.map(neg)) : one(many(t.ins.map(pos)));
    return pos(basic(t));
  };
  const neg = (t: GNode): GNode => {
    if (t.kind === 'var' || t.kind === 'const') return one(t);
    if (t.kind === 'xor') return xorLike(t, 'xnor');
    if (t.kind === 'xnor') return xorLike(t, 'xor');
    if (t.kind === 'not') return pos(t.ins[0]);
    if (t.kind === 'and') return gate === 'nand' ? many(t.ins.map(pos)) : one(many(t.ins.map(neg)));
    if (t.kind === 'or') return gate === 'nand' ? one(many(t.ins.map(neg))) : many(t.ins.map(pos));
    return neg(basic(t));
  };
  return pos(g);
}

export function countGates(g: GNode, seen = new Set<string>()): number {
  if (g.kind === 'var' || g.kind === 'const') return 0;
  const key = gText(g) + g.kind;
  if (seen.has(key)) return 0;
  seen.add(key);
  return 1 + g.ins.reduce((s, x) => s + countGates(x, seen), 0);
}

// Ready-made circuits from the syllabus ----------------------------------------------------------

export interface ReadyMade {
  id: string;
  title: string;
  vars: string[];
  /** What each letter stands for, when the papers name it differently. */
  key?: string;
  outputs: { name: string; expr: string }[];
}

export const READY_MADE: ReadyMade[] = [
  { id: 'half-adder', title: 'Half adder', vars: ['A', 'B'], outputs: [{ name: 'S', expr: 'A ⊕ B' }, { name: 'C', expr: 'A.B' }], key: 'S is the sum and C the carry.' },
  { id: 'full-adder', title: 'Full adder', vars: ['A', 'B', 'C'], outputs: [{ name: 'S', expr: 'A ⊕ B ⊕ C' }, { name: 'Cout', expr: 'A.B + C.(A ⊕ B)' }], key: 'C is the carry in; S the sum and Cout the carry out.' },
  { id: 'half-subtractor', title: 'Half subtractor', vars: ['A', 'B'], outputs: [{ name: 'D', expr: 'A ⊕ B' }, { name: 'Bo', expr: "A'.B" }], key: 'A − B: D is the difference and Bo the borrow.' },
  { id: 'full-subtractor', title: 'Full subtractor', vars: ['A', 'B', 'C'], outputs: [{ name: 'D', expr: 'A ⊕ B ⊕ C' }, { name: 'Bout', expr: "A'.B + C.(A ⊕ B)'" }], key: 'A − B − C, with C the borrow in: D is the difference and Bout the borrow out.' },
  { id: 'majority', title: 'Majority circuit', vars: ['A', 'B', 'C'], outputs: [{ name: 'F', expr: 'A.B + B.C + C.A' }], key: 'F is 1 when two or more inputs are 1.' },
  { id: 'decoder-2-4', title: '2-to-4 decoder', vars: ['A', 'B'], outputs: [{ name: 'D0', expr: "A'B'" }, { name: 'D1', expr: "A'B" }, { name: 'D2', expr: "AB'" }, { name: 'D3', expr: 'AB' }], key: 'A is the more significant input; exactly one output is 1.' },
  { id: 'decoder-3-8', title: '3-to-8 decoder', vars: ['A', 'B', 'C'], outputs: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ name: `D${i}`, expr: [4, 2, 1].map((bit, j) => ('ABC'[j] + (i & bit ? '' : "'"))).join('') })), key: 'A is the most significant input; output Dn is 1 for input n.' },
  { id: 'encoder-8-3', title: 'Octal to binary encoder', vars: ['A', 'B', 'C', 'D', 'E', 'G', 'H', 'I'], outputs: [{ name: 'X', expr: 'E + G + H + I' }, { name: 'Y', expr: 'C + D + H + I' }, { name: 'Z', expr: 'B + D + G + I' }], key: 'Inputs A to I (F is left out, as F names a function) stand for octal digits 0 to 7, one at a time; XYZ is the binary code, X the most significant.' },
  { id: 'mux-2-1', title: '2 : 1 multiplexer', vars: ['S', 'A', 'B'], outputs: [{ name: 'Y', expr: "S'.A + S.B" }], key: 'S is the select line: Y is A when S = 0 and B when S = 1.' },
  { id: 'mux-4-1', title: '4 : 1 multiplexer', vars: ['S', 'T', 'A', 'B', 'C', 'D'], outputs: [{ name: 'Y', expr: "S'T'A + S'TB + ST'C + STD" }], key: 'S and T are the select lines S₁ and S₀; A to D are the data inputs I₀ to I₃.' },
];
