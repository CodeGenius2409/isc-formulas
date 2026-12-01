// Gate symbols for the v10 logic tools, in the usual (ANSI) shapes, with wires drawn lit when they
// carry 1: thick and in the accent colour, with "1" beside them, so colour is never the only sign.
import { Label } from '../kit/Fbd';

export type GateKind = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';

export const GATE_OPS: Record<GateKind, (a: boolean, b: boolean) => boolean> = {
  AND: (a, b) => a && b,
  OR: (a, b) => a || b,
  NOT: (a) => !a,
  NAND: (a, b) => !(a && b),
  NOR: (a, b) => !(a || b),
  XOR: (a, b) => a !== b,
  XNOR: (a, b) => a === b,
};

/** A full adder: P = A ⊕ B and G = A·B from the first half adder, then S = P ⊕ Cin and Cout = G + P·Cin. */
export function fullAdd(a: boolean, b: boolean, c: boolean): { p: boolean; g: boolean; pc: boolean; s: boolean; c: boolean } {
  const p = a !== b;
  const g = a && b;
  const pc = p && c;
  return { p, g, pc, s: p !== c, c: g || pc };
}

/** n-bit ripple-carry addition, bit by bit from the right, as the adder chain does it. */
export function rippleAdd(A: number, B: number, bits = 4): { sum: number; carries: boolean[] } {
  let c = false;
  let sum = 0;
  const carries: boolean[] = [];
  for (let k = 0; k < bits; k++) {
    const r = fullAdd(Boolean((A >> k) & 1), Boolean((B >> k) & 1), c);
    if (r.s) sum |= 1 << k;
    c = r.c;
    carries.push(c);
  }
  if (c) sum |= 1 << bits;
  return { sum, carries };
}

/** A wire from (x1, y1) to (x2, y2) through a corner at x = mid, lit when it carries 1. */
export function Wire({ pts, on, label }: { pts: [number, number][]; on: boolean; label?: string }) {
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const [lx, ly] = pts[0];
  return (
    <g>
      <path d={d} fill="none" stroke={on ? 'var(--accent)' : 'var(--ink-3)'} strokeWidth={on ? 3 : 1.5} strokeLinejoin="round" />
      {label != null && (
        <Label x={lx + 4} y={ly - 9} anchor="start" size={10} color={on ? 'var(--accent)' : 'var(--ink-3)'} weight={700} mono>
          {label}
        </Label>
      )}
    </g>
  );
}

/**
 * A gate whose body's left edge is at x, centred on y, w wide: inputs at y − w/4 and y + w/4 (one input at
 * y for NOT), the output at x + w (+ a bubble for the inverting gates). Returns the output point too.
 */
export function gateGeometry(kind: GateKind, x: number, y: number, w = 60): { inA: [number, number]; inB: [number, number]; out: [number, number] } {
  const bubble = kind === 'NAND' || kind === 'NOR' || kind === 'XNOR' || kind === 'NOT';
  const outX = x + w + (bubble ? 10 : 0);
  const back = kind === 'OR' || kind === 'NOR' || kind === 'XOR' || kind === 'XNOR' ? w * 0.18 : 0;
  return { inA: [x + back, kind === 'NOT' ? y : y - w / 4], inB: [x + back, y + w / 4], out: [outX, y] };
}

export function GateBody({ kind, x, y, w = 60, on }: { kind: GateKind; x: number; y: number; w?: number; on?: boolean }) {
  const h = w * 0.8;
  const top = y - h / 2;
  const stroke = on ? 'var(--accent)' : 'var(--ink)';
  const bubble = kind === 'NAND' || kind === 'NOR' || kind === 'XNOR' || kind === 'NOT';
  let body: string;
  if (kind === 'AND' || kind === 'NAND') body = `M${x},${top} H${x + w / 2} A${w / 2},${h / 2} 0 0 1 ${x + w / 2},${top + h} H${x} Z`;
  else if (kind === 'NOT') body = `M${x},${top + h * 0.12} L${x + w},${y} L${x},${top + h * 0.88} Z`;
  else body = `M${x},${top} Q${x + w * 0.35},${y} ${x},${top + h} Q${x + w * 0.7},${top + h} ${x + w},${y} Q${x + w * 0.7},${top} ${x},${top} Z`;
  return (
    <g>
      <path d={body} fill="var(--paper)" stroke={stroke} strokeWidth={1.75} strokeLinejoin="round" />
      {(kind === 'XOR' || kind === 'XNOR') && <path d={`M${x - w * 0.12},${top} Q${x + w * 0.23},${y} ${x - w * 0.12},${top + h}`} fill="none" stroke={stroke} strokeWidth={1.75} />}
      {bubble && <circle cx={x + w + 5} cy={y} r={5} fill="var(--paper)" stroke={stroke} strokeWidth={1.75} />}
      <Label x={x + w * (kind === 'NOT' ? 0.32 : 0.42)} y={y + 1} size={Math.max(9, w / 6)} color="var(--ink-2)" weight={700}>
        {kind}
      </Label>
    </g>
  );
}
