// DC circuits (v10): build a loop of cells and resistors in series and parallel, or set up a Wheatstone
// bridge, a metre bridge or a potentiometer. Current arrows move at a speed in proportion to the
// current, each part shows its V and I, the meters read, and the working is Kirchhoff's laws.
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { labelBlocks, solveCircuit, toNetlist, type Block, type ElementResult } from './lib/circuit';
import { blockCurrent, encodeBlock, equivalentSteps, parallelGroups, parseBlock, pathTerms, potentiometer, wheatstone, type LoopTerm } from './lib/circuit-v10';
import { Label } from './kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from './kit/Frame';
import { sig, tex, texSub } from './kit/num';
import { useSimState } from './kit/state';
import { Choice, Readouts, Slider, Toggle } from './lib/ui';

let counter = 0;
const uid = () => `n${++counter}`;
const R = (r: number): Block => ({ type: 'resistor', id: uid(), r });
const E = (emf: number, r = 0): Block => ({ type: 'cell', id: uid(), emf, r });
const S = (...items: Block[]): Block => ({ type: 'series', id: uid(), items });
const P = (...items: Block[]): Block => ({ type: 'parallel', id: uid(), items });

const CIRCUITS: { id: string; label: string; c: string }[] = [
  { id: 'mixed', label: 'Series and parallel', c: encodeBlock(S(E(12, 0.5), R(2), P(S(R(3)), S(R(6))), R(4))) },
  { id: 'ohm', label: "Ohm's law: one resistor", c: encodeBlock(S(E(12), R(100))) },
  { id: 'series', label: 'Resistors in series', c: encodeBlock(S(E(12), R(10), R(20), R(30))) },
  { id: 'parallel', label: 'Resistors in parallel', c: encodeBlock(S(E(12), P(S(R(6)), S(R(3))))) },
  { id: 'internal', label: 'Cell with internal resistance', c: encodeBlock(S(E(9, 1), R(8))) },
  { id: 'kirchhoff', label: 'Two cells in parallel branches', c: encodeBlock(S(P(S(E(12), R(2)), S(E(6), R(1))), R(4))) },
  { id: 'opposing', label: 'Two cells opposing', c: encodeBlock(S(E(12, 1), E(-6, 1), R(4))) },
];

const SPEC = {
  defaults: {
    mode: 'build',
    c: CIRCUITS[0].c,
    vm: 'R2',
    P: 10,
    Q: 20,
    R: 15,
    S: 30,
    G: 50,
    E: 6,
    r: 1,
    mR: 4,
    mS: 6,
    ml: 50,
    pTask: 'compare',
    pCell: 'E1',
    pE0: 2,
    pRh: 2,
    pE1: 1.5,
    pE2: 1.1,
    pr: 1,
    pR: 5,
    key: true,
    pl: 50,
  },
  choices: { mode: ['build', 'wheatstone', 'metre', 'pot'] as const, pTask: ['compare', 'internal'] as const, pCell: ['E1', 'E2'] as const },
  limits: {
    P: [0.01, 1e6] as const,
    Q: [0.01, 1e6] as const,
    R: [0.01, 1e6] as const,
    S: [0.01, 1e6] as const,
    G: [0.01, 1e6] as const,
    E: [0.01, 1e4] as const,
    r: [0, 1e4] as const,
    mR: [0.01, 1e4] as const,
    mS: [0.01, 1e4] as const,
    ml: [0.5, 99.5] as const,
    pE0: [0.1, 100] as const,
    pRh: [0, 1e4] as const,
    pE1: [0.01, 100] as const,
    pE2: [0.01, 100] as const,
    pr: [0, 1e4] as const,
    pR: [0.01, 1e4] as const,
    pl: [0.5, 99.5] as const,
  },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'mixed', label: 'Series and parallel', note: 'The 3 Ω and 6 Ω share the current 2 : 1, so the 3 Ω carries twice as much; both have the same p.d. across them.', values: { mode: 'build', c: CIRCUITS[0].c } },
  { id: 'kirchhoff', label: "Kirchhoff's laws", note: 'Two cells in parallel branches: no series–parallel shortcut works, so the working writes a junction equation and two loop equations.', values: { mode: 'build', c: CIRCUITS[5].c } },
  { id: 'balanced', label: 'Balanced Wheatstone bridge', note: 'P/Q = R/S = 0.5: C and D are at the same potential, so no current flows through the galvanometer. Change S to unbalance it.', values: { mode: 'wheatstone', P: 10, Q: 20, R: 15, S: 30 } },
  { id: 'metre', label: 'Metre bridge', note: 'Slide the jockey until the galvanometer reads zero: at 40.0 cm, so the unknown S = R(100 − l)/l = 6 Ω.', values: { mode: 'metre', mR: 4, mS: 6, ml: 50 } },
  { id: 'pot', label: 'Potentiometer: internal resistance', note: 'Balance with the key open (l₁, the emf), then closed (l₂, the terminal p.d.): r = R(l₁ − l₂)/l₂.', values: { mode: 'pot', pTask: 'internal', key: false, pl: 50 } },
];

/** Part labels in KaTeX: R1 → R_{1}. */
const texName = (label: string) => label.replace(/^([A-Za-z]+)(\d+)$/, '$1_{$2}');

/* ---------- Moving current arrows ---------- */

/**
 * Chevrons along a wire, moving with the conventional current at a speed in proportion to it (the
 * largest current in the circuit moves at 48 px/s). They stand still under reduced motion or when
 * paused, still showing the direction.
 */
function Flow({ x1, y1, x2, y2, I, Imax }: { x1: number; y1: number; x2: number; y2: number; I: number; Imax: number }) {
  const id = `flow${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (!(Math.abs(I) > Imax * 1e-6) || !(Imax > 0)) return null;
  const [ax, ay, bx, by] = I > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 8) return null;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const gap = 20;
  const speed = (48 * Math.abs(I)) / Imax;
  const n = Math.floor(len / gap) + 2;
  const d: string[] = [];
  for (let k = -1; k < n; k++) {
    const px = ax + ux * (k * gap + gap / 2);
    const py = ay + uy * (k * gap + gap / 2);
    d.push(`M${px - ux * 4 - uy * 4},${py - uy * 4 + ux * 4} L${px + ux * 2},${py + uy * 2} L${px - ux * 4 + uy * 4},${py - uy * 4 - ux * 4}`);
  }
  const pad = 7;
  const style = { '--dx': `${ux * gap}px`, '--dy': `${uy * gap}px`, animationDuration: `${gap / Math.max(speed, 0.05)}s` } as CSSProperties;
  return (
    <g clipPath={`url(#${id})`} aria-hidden="true">
      <clipPath id={id}>
        <rect x={Math.min(x1, x2) - pad} y={Math.min(y1, y2) - pad} width={Math.abs(x2 - x1) + pad * 2} height={Math.abs(y2 - y1) + pad * 2} />
      </clipPath>
      <path className="flow-dots" d={d.join(' ')} fill="none" stroke="var(--accent)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" style={style} />
    </g>
  );
}

function Wire({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeWidth={1.5} />;
}

/** A resistor's box along any straight wire, its middle at (x, y), at angle deg. */
function ResistorBox({ x, y, deg = 0, w = 34 }: { x: number; y: number; deg?: number; w?: number }) {
  return <rect x={x - w / 2} y={y - 7} width={w} height={14} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} transform={deg ? `rotate(${deg} ${x} ${y})` : undefined} />;
}

/** A cell, horizontal, with its + (long) plate on the side named. */
function CellSymbol({ x, y, plus }: { x: number; y: number; plus: 'left' | 'right' }) {
  const long = plus === 'left' ? x - 3 : x + 3;
  const short = plus === 'left' ? x + 3 : x - 3;
  return (
    <g>
      <rect x={x - 6} y={y - 14} width={12} height={28} fill="var(--paper)" />
      <line x1={long} y1={y - 13} x2={long} y2={y + 13} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={short} y1={y - 6} x2={short} y2={y + 6} stroke="var(--ink)" strokeWidth={3.5} />
      <Label x={long + (plus === 'left' ? -8 : 8)} y={y - 16} size={11} color="var(--ink-2)">+</Label>
    </g>
  );
}

/** A galvanometer whose needle swings with the current: none at balance. */
function Galvanometer({ x, y, ig }: { x: number; y: number; ig: number }) {
  const deflect = 55 * Math.tanh(ig / 2e-4);
  const rad = (deflect * Math.PI) / 180;
  return (
    <g>
      <circle cx={x} cy={y} r={14} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={x} y1={y + 8} x2={x + 13 * Math.sin(rad)} y2={y + 8 - 13 * Math.cos(rad)} stroke="var(--accent)" strokeWidth={1.5} strokeLinecap="round" />
      <Label x={x} y={y + 6} size={9} color="var(--ink-2)" weight={700}>G</Label>
    </g>
  );
}

function igText(ig: number): string {
  const a = Math.abs(ig);
  if (a < 1e-9) return '0 (balanced)';
  return a < 1e-3 ? `${sig(a * 1e6, 3)} μA` : `${sig(a * 1e3, 3)} mA`;
}

/* ---------- The builder ---------- */

function update(block: Block, id: string, change: (b: Block) => Block | null): Block {
  if (block.id === id) return change(block) ?? block;
  if (block.type === 'series' || block.type === 'parallel') {
    const items: Block[] = [];
    for (const item of block.items) {
      if (item.id === id) {
        const next = change(item);
        if (next) items.push(next);
      } else items.push(update(item, id, change));
    }
    return { ...block, items };
  }
  return block;
}

const ADD: { label: string; make: () => Block }[] = [
  { label: 'Resistor', make: () => R(10) },
  { label: 'Cell', make: () => E(6) },
  { label: 'Parallel group', make: () => P(S(R(10)), S(R(10))) },
];

interface EditorProps {
  block: Block;
  labels: Map<string, string>;
  depth: number;
  onChange: (id: string, change: (b: Block) => Block | null) => void;
}

/** A number box that keeps what is typed, and follows the circuit when it changes from outside. */
function NumberInput({ label, value, onCommit, width = '5rem' }: { label: string; value: number; onCommit: (v: number) => void; width?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value && t.trim() !== '' ? t : String(value)));
  }, [value]);
  return (
    <input
      className="field num"
      style={{ width }}
      aria-label={label}
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const v = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isFinite(v)) onCommit(v);
      }}
    />
  );
}

function BlockEditor({ block, labels, depth, onChange }: EditorProps) {
  const remove = () => onChange(block.id, () => null);
  const removeButton = (name: string) => (
    <button type="button" className="btn btn-quiet flex-none" aria-label={`Remove ${name}`} onClick={remove}>
      <Trash2 size={15} aria-hidden />
    </button>
  );

  if (block.type === 'resistor') {
    const name = labels.get(block.id) ?? 'R';
    return (
      <div className="flex flex-wrap items-center gap-2 py-1">
        <span className="num w-8 flex-none font-bold">{name}</span>
        <NumberInput label={`${name} in ohms`} value={block.r} onCommit={(r) => onChange(block.id, (b) => ({ ...b, r }) as Block)} />
        <span className="text-ink-2">Ω</span>
        <span className="flex-1" />
        {removeButton(name)}
      </div>
    );
  }

  if (block.type === 'cell') {
    const name = labels.get(block.id) ?? 'E';
    return (
      <div className="flex flex-wrap items-center gap-2 py-1">
        <span className="num w-8 flex-none font-bold">{name}</span>
        <NumberInput label={`${name} emf in volts`} value={block.emf} width="4.5rem" onCommit={(emf) => onChange(block.id, (b) => ({ ...b, emf }) as Block)} />
        <span className="text-ink-2">V</span>
        <NumberInput label={`${name} internal resistance in ohms`} value={block.r} width="4rem" onCommit={(r) => onChange(block.id, (b) => ({ ...b, r }) as Block)} />
        <span className="text-ink-2">Ω inside</span>
        <span className="flex-1" />
        {removeButton(name)}
      </div>
    );
  }

  if (block.type === 'parallel') {
    return (
      <div className="my-1 border border-rule-2 p-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold">In parallel</span>
          {removeButton('this parallel group')}
        </div>
        {block.items.map((branch, i) => (
          <div key={branch.id} className="mt-1 border-t border-rule pt-1">
            <div className="flex items-center justify-between text-step--1 text-ink-2">
              Branch {i + 1}
              {block.items.length > 2 && (
                <button type="button" className="btn btn-quiet" aria-label={`Remove branch ${i + 1}`} onClick={() => onChange(branch.id, () => null)}>
                  <Minus size={14} aria-hidden />
                </button>
              )}
            </div>
            <BlockEditor block={branch} labels={labels} depth={depth + 1} onChange={onChange} />
          </div>
        ))}
        <button type="button" className="btn btn-quiet mt-1" onClick={() => onChange(block.id, (b) => ({ ...(b as typeof block), items: [...(b as typeof block).items, S(R(10))] }))}>
          <Plus size={14} aria-hidden /> Add a branch
        </button>
      </div>
    );
  }

  return (
    <div>
      {block.items.map((item) => (
        <BlockEditor key={item.id} block={item} labels={labels} depth={depth} onChange={onChange} />
      ))}
      <div className="mt-1 flex flex-wrap gap-1">
        {ADD.filter((a) => depth < 2 || a.label !== 'Parallel group').map((a) => (
          <button key={a.label} type="button" className="btn btn-quiet" onClick={() => onChange(block.id, (b) => ({ ...(b as typeof block), items: [...(b as typeof block).items, a.make()] }))}>
            <Plus size={14} aria-hidden /> {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const PART_W = 92;
const PART_H = 84;

function measure(b: Block): { w: number; h: number } {
  if (b.type === 'resistor' || b.type === 'cell') return { w: PART_W, h: PART_H };
  const sizes = b.items.map(measure);
  if (b.type === 'series') return { w: Math.max(sizes.reduce((n, s) => n + s.w, 0), 24), h: Math.max(...sizes.map((s) => s.h), PART_H) };
  return { w: Math.max(...sizes.map((s) => s.w), PART_W) + 28, h: sizes.reduce((n, s) => n + s.h, 0) };
}

interface DrawCtx {
  labels: Map<string, string>;
  results: Map<string, ElementResult>;
  Imax: number;
  vm: string;
}

function Schematic({ block, x, y, ctx }: { block: Block; x: number; y: number; ctx: DrawCtx }) {
  const size = measure(block);
  if (block.type === 'resistor' || block.type === 'cell') {
    const name = ctx.labels.get(block.id) ?? '';
    const res = ctx.results.get(block.id);
    const cx = x + PART_W / 2;
    const I = res?.current ?? 0;
    return (
      <g>
        <Wire x1={x} y1={y} x2={x + PART_W} y2={y} />
        <Flow x1={x} y1={y} x2={x + PART_W} y2={y} I={I} Imax={ctx.Imax} />
        {block.type === 'resistor' ? <ResistorBox x={cx} y={y} /> : <CellSymbol x={cx} y={y} plus={block.emf >= 0 ? 'right' : 'left'} />}
        {name === ctx.vm && <rect x={x + 6} y={y - 34} width={PART_W - 12} height={70} fill="none" stroke="var(--accent)" strokeDasharray="3 3" />}
        <Label x={cx} y={y - 24} size={12} weight={700}>
          {block.type === 'resistor' ? `${name}  ${sig(block.r, 3)} Ω` : `${name}  ${sig(Math.abs(block.emf), 3)} V`}
        </Label>
        {res && (
          <>
            <Label x={cx} y={y + 20} size={11} color="var(--ink-2)" mono>{`${sig(Math.abs(I), 3)} A`}</Label>
            <Label x={cx} y={y + 33} size={11} color="var(--ink-2)" mono>{`${sig(Math.abs(res.voltage), 3)} V`}</Label>
          </>
        )}
      </g>
    );
  }
  if (block.type === 'series') {
    let cx = x;
    const sizes = block.items.map(measure);
    if (!block.items.length) return <Wire x1={x} y1={y} x2={x + size.w} y2={y} />;
    return (
      <g>
        {block.items.map((item, i) => {
          const el = <Schematic key={item.id} block={item} x={cx} y={y} ctx={ctx} />;
          cx += sizes[i].w;
          return el;
        })}
      </g>
    );
  }
  const sizes = block.items.map(measure);
  const innerW = size.w - 28;
  let top = y - size.h / 2;
  const centres: number[] = [];
  const rows = block.items.map((item, i) => {
    const cy = top + sizes[i].h / 2;
    centres.push(cy);
    top += sizes[i].h;
    const I = blockCurrent(item, ctx.results);
    return (
      <g key={item.id}>
        <Schematic block={item} x={x + 14} y={cy} ctx={ctx} />
        {sizes[i].w < innerW && (
          <>
            <Wire x1={x + 14 + sizes[i].w} y1={cy} x2={x + 14 + innerW} y2={cy} />
            <Flow x1={x + 14 + sizes[i].w} y1={cy} x2={x + 14 + innerW} y2={cy} I={I} Imax={ctx.Imax} />
          </>
        )}
      </g>
    );
  });
  return (
    <g>
      <Wire x1={x} y1={y} x2={x + 14} y2={y} />
      <Wire x1={x + 14 + innerW} y1={y} x2={x + size.w} y2={y} />
      {centres.length > 0 && <Wire x1={x + 14} y1={centres[0]} x2={x + 14} y2={centres[centres.length - 1]} />}
      {centres.length > 0 && <Wire x1={x + 14 + innerW} y1={centres[0]} x2={x + 14 + innerW} y2={centres[centres.length - 1]} />}
      {centres.map((cy, i) => {
        // The vertical wires: current from the junction into (or out of) each branch.
        const below = block.items.slice(i).reduce((n, item) => n + blockCurrent(item, ctx.results), 0);
        if (i === 0 || Math.abs(cy - y) < 1) return null;
        const above = i < centres.length;
        return above ? (
          <g key={`v${i}`}>
            <Flow x1={x + 14} y1={centres[i - 1]} x2={x + 14} y2={cy} I={below} Imax={ctx.Imax} />
            <Flow x1={x + 14 + innerW} y1={cy} x2={x + 14 + innerW} y2={centres[i - 1]} I={below} Imax={ctx.Imax} />
          </g>
        ) : null;
      })}
      {rows}
    </g>
  );
}

function kirchhoffWorking(root: Block, labels: Map<string, string>, results: Map<string, ElementResult>): WorkingBlock[] {
  const blocks: WorkingBlock[] = [];
  const cells = [...results.values()].filter((e) => e.kind === 'cell');
  const reduce = equivalentSteps(root, labels);
  if (reduce && cells.length === 1) {
    const cell = root.type === 'series' ? (root.items.find((b) => b.type === 'cell') as Extract<Block, { type: 'cell' }>) : null;
    const steps: Step[] = [{ say: 'One cell, so the resistors can be combined step by step:' }];
    for (const st of reduce.steps) {
      const names = st.parts.map(texName);
      if (st.kind === 'series') steps.push({ tex: `${st.name}=${names.join('+')}=${st.values.map((v) => tex(v, 4)).join('+')}=${tex(st.value, 4)}\\ \\Omega` });
      else steps.push({ tex: `\\frac1{${st.name}}=${names.map((n) => `\\frac1{${n}}`).join('+')}=${st.values.map((v) => `\\frac1{${tex(v, 4)}}`).join('+')}\\ \\Rightarrow\\ ${st.name}=${tex(st.value, 4)}\\ \\Omega` });
    }
    if (cell) {
      const I = Math.abs(cell.emf) / (reduce.total + cell.r);
      steps.push({ tex: `I=\\frac{E}{R+r}=\\frac{${tex(Math.abs(cell.emf), 4)}}{${tex(reduce.total, 4)}+${tex(cell.r, 4)}}=${tex(I, 3)}\\ \\text{A}`, result: true });
      if (cell.r > 0) steps.push({ say: 'The terminal p.d. is less than the emf by the drop inside the cell:' }, { tex: `V=E-Ir=${tex(Math.abs(cell.emf), 4)}-${tex(I, 4)}\\times${tex(cell.r, 4)}=${tex(Math.abs(cell.emf) - I * cell.r, 3)}\\ \\text{V}`, result: true });
    }
    blocks.push({ heading: 'Equivalent resistance and current', steps });
  }

  const groups = parallelGroups(root);
  if (groups.length) {
    const steps: Step[] = [{ say: "Junction law: the current into a junction equals the current out of it." }];
    for (const g of groups.slice(0, 3)) {
      const parts = g.items.map((item) => blockCurrent(item, results));
      const names = g.items.map((item) => pathTerms(item, labels, results)[0]?.label ?? '');
      const total = parts.reduce((a, b) => a + b, 0);
      steps.push({ tex: `I=${names.map((n) => `I_{${n}}`).join('+')}:\\quad ${tex(total, 3)}=${parts.map((p) => texSub(p, 3)).join('+')}\\ \\text{A}` });
    }
    blocks.push({ heading: "Kirchhoff's first law", steps });
  }

  const loops: { name: string; forward: LoopTerm[]; back: LoopTerm[] }[] = [{ name: 'the outer loop', forward: pathTerms(root, labels, results), back: [] }];
  for (const g of groups) {
    for (let k = 1; k < g.items.length && loops.length < 4; k++) loops.push({ name: `the loop of branches 1 and ${k + 1}`, forward: pathTerms(g.items[0], labels, results), back: pathTerms(g.items[k], labels, results) });
  }
  const steps: Step[] = [{ say: 'Loop law: round any closed loop, the sum of the emfs equals the sum of the IR drops (I measured left to right, negative if it flows the other way).' }];
  for (const loop of loops) {
    const emfs = [...loop.forward.filter((t) => t.cell).map((t) => t.emf), ...loop.back.filter((t) => t.cell).map((t) => -t.emf)];
    const drops = [...loop.forward.filter((t) => t.r > 0).map((t) => [t.current, t.r]), ...loop.back.filter((t) => t.r > 0).map((t) => [-t.current, t.r])];
    const lhs = emfs.reduce((a, b) => a + b, 0);
    const rhs = drops.reduce((a, [i, r]) => a + i * r, 0);
    const emfText = emfs.length ? emfs.map((e, i) => (i === 0 ? tex(e, 4) : e < 0 ? `-${tex(-e, 4)}` : `+${tex(e, 4)}`)).join('') : '0';
    const dropText = drops.length ? drops.map(([i, r]) => `${texSub(i, 3)}\\times${tex(r, 4)}`).join('+') : '0';
    steps.push({ say: `Round ${loop.name}:` }, { tex: `${emfText}=${dropText}` }, { tex: `${tex(lhs, 3)}\\ \\text{V}=${tex(rhs, 3)}\\ \\text{V}\\ \\checkmark` });
  }
  blocks.push({ heading: "Kirchhoff's second law", steps });
  return blocks;
}

/** The builder's parts of the page. A hook: it runs on every render, whichever circuit is showing. */
function useBuilder(s: State, set: (p: Partial<State>) => void) {
  const root = useMemo(() => parseBlock(s.c) ?? parseBlock(CIRCUITS[0].c)!, [s.c]);
  const labels = useMemo(() => labelBlocks(root), [root]);
  const solution = useMemo(() => solveCircuit(toNetlist(root)), [root]);
  const results = useMemo(() => new Map(solution.elements.map((e) => [e.id, e])), [solution]);
  const onChange = (id: string, change: (b: Block) => Block | null) => set({ c: encodeBlock(update(root, id, change)) });
  const parts = solution.elements;
  const Imax = Math.max(0, ...parts.map((e) => Math.abs(e.current)));
  const names = [...labels.values()];
  const vm = names.includes(s.vm) ? s.vm : (names.find((n) => n.startsWith('R')) ?? names[0] ?? '');
  const meter = parts.find((e) => e.label === vm);
  const loopI = blockCurrent(root, results);
  const size = measure(root);
  const W = size.w + 28;
  const H = size.h + 70;
  const midY = size.h / 2 + 14;
  const bottom = H - 22;
  const ctx: DrawCtx = { labels, results, Imax, vm };
  const total = parts.filter((e) => e.kind === 'resistor').reduce((n, e) => n + Math.abs(e.power), 0);
  const startFrom = CIRCUITS.find((c) => c.c === s.c)?.id ?? '';
  return {
    controls: (
      <>
        <div>
          <label className="lbl" htmlFor="cir-start">
            Start from
          </label>
          <select id="cir-start" className="field" value={startFrom} onChange={(e) => e.target.value && set({ c: CIRCUITS.find((c) => c.id === e.target.value)!.c })}>
            {!startFrom && <option value="">Your circuit</option>}
            {CIRCUITS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="lbl">Around the loop, in order</span>
          <BlockEditor block={root} labels={labels} depth={0} onChange={onChange} />
        </div>
        {names.length > 0 && <Choice label="Voltmeter across" value={vm} onChange={(v) => set({ vm: v })} options={names.map((n) => ({ id: n, label: n }))} />}
      </>
    ),
    figure: (
      <>
        <div className="plot scrollable overflow-x-auto p-2" tabIndex={0} role="group" aria-label="Circuit diagram, scrollable">
          <svg role="img" aria-label={solution.ok ? `A circuit with ${parts.filter((e) => e.kind === 'resistor').length} resistors and ${parts.filter((e) => e.kind === 'cell').length} cells; the ammeter reads ${sig(Math.abs(loopI), 3)} amperes.` : 'Circuit diagram. The circuit cannot be solved yet.'} width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', maxWidth: 'none' }}>
            <Schematic block={root} x={14} y={midY} ctx={ctx} />
            <polyline points={`14,${midY} 4,${midY} 4,${bottom} ${W - 4},${bottom} ${W - 4},${midY} ${W - 14},${midY}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
            <Flow x1={W - 4} y1={bottom} x2={W / 2 + 14} y2={bottom} I={loopI} Imax={Imax} />
            <Flow x1={W / 2 - 14} y1={bottom} x2={4} y2={bottom} I={loopI} Imax={Imax} />
            <circle cx={W / 2} cy={bottom} r={12} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
            <Label x={W / 2} y={bottom + 1} size={11} weight={700}>A</Label>
          </svg>
        </div>
        {!solution.ok && (
          <p className="notice" data-tone="bad" role="alert">
            {solution.message}
          </p>
        )}
        {solution.ok && (
          <>
            <Readouts
              items={[
                ['Ammeter (main loop)', `${sig(Math.abs(loopI), 3)} A`],
                [`Voltmeter across ${vm}`, meter ? `${sig(Math.abs(meter.voltage), 3)} V` : '—'],
                ['Power used in the resistors', `${sig(total, 3)} W`],
              ]}
            />
            <div className="table-scroll mt-3" style={{ maxHeight: 'none' }} tabIndex={0} role="region" aria-label="Current, voltage and power in each part">
              <table className="trace-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Part</th>
                    <th>I (A)</th>
                    <th>V (V)</th>
                    <th>Power (W)</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((e) => (
                    <tr key={e.id}>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{e.label}</td>
                      <td>{sig(Math.abs(e.current), 3)}</td>
                      <td>{sig(Math.abs(e.voltage), 3)}</td>
                      <td>{sig(e.kind === 'cell' ? e.power : Math.abs(e.power), 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="slider-note">For a cell, V is its terminal p.d. and a negative power means it is being charged. The ammeter and voltmeter are ideal.</p>
          </>
        )}
      </>
    ),
    working: solution.ok ? kirchhoffWorking(root, labels, results) : [],
  };
}

/* ---------- Wheatstone bridge and metre bridge ---------- */

function WheatstoneFigure({ s }: { s: State }) {
  const { solution, ig, current } = wheatstone({ P: s.P, Q: s.Q, R: s.R, S: s.S, G: s.G, E: s.E, r: s.r });
  const Imax = Math.max(0, ...solution.elements.map((e) => Math.abs(e.current)));
  const A = [50, 130];
  const C = [180, 44];
  const B = [310, 130];
  const D = [180, 216];
  const arm = (from: number[], to: number[], id: string, name: string, value: number, side: 1 | -1) => {
    const mx = (from[0] + to[0]) / 2;
    const my = (from[1] + to[1]) / 2;
    const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    return (
      <g>
        <Wire x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
        <Flow x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} I={current(id)} Imax={Imax} />
        <ResistorBox x={mx} y={my} deg={deg} />
        <Label x={mx + (mx < 180 ? -30 : 30)} y={my + side * 26} size={12} weight={700}>{`${name} = ${sig(value, 3)} Ω`}</Label>
      </g>
    );
  };
  return (
    <svg className="sim-figure" viewBox="0 0 360 300" role="img" aria-label={`A Wheatstone bridge with P = ${s.P}, Q = ${s.Q}, R = ${s.R} and S = ${s.S} ohms; the galvanometer current is ${igText(ig)}.`}>
      {arm(A, C, 'P', 'P', s.P, -1)}
      {arm(C, B, 'Q', 'Q', s.Q, -1)}
      {arm(A, D, 'R', 'R', s.R, 1)}
      {arm(D, B, 'S', 'S', s.S, 1)}
      <Wire x1={C[0]} y1={C[1]} x2={D[0]} y2={D[1]} />
      <Flow x1={C[0]} y1={C[1] + 4} x2={D[0]} y2={D[1] - 4} I={ig} Imax={Imax} />
      <Galvanometer x={180} y={130} ig={ig} />
      <polyline points={`${A[0]},${A[1]} ${A[0]},270 ${B[0]},270 ${B[0]},${B[1]}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={B[0]} y1={B[1]} x2={B[0]} y2={270} I={current('E')} Imax={Imax} />
      <Flow x1={B[0]} y1={270} x2={A[0]} y2={270} I={current('E')} Imax={Imax} />
      <Flow x1={A[0]} y1={270} x2={A[0]} y2={A[1]} I={current('E')} Imax={Imax} />
      <CellSymbol x={180} y={270} plus="left" />
      <Label x={180} y={292} size={12} color="var(--ink-2)">{`E = ${sig(s.E, 3)} V`}</Label>
      {[
        ['A', A, -12, 0],
        ['B', B, 12, 0],
        ['C', C, 0, -14],
        ['D', D, 0, 16],
      ].map(([n, p, dx, dy]) => (
        <g key={n as string}>
          <circle cx={(p as number[])[0]} cy={(p as number[])[1]} r={3} fill="var(--ink)" />
          <Label x={(p as number[])[0] + (dx as number)} y={(p as number[])[1] + (dy as number)} size={12} weight={700} color="var(--ink-2)">{n as string}</Label>
        </g>
      ))}
    </svg>
  );
}

function wheatstoneWorking(s: State): WorkingBlock[] {
  const { ig, current } = wheatstone({ P: s.P, Q: s.Q, R: s.R, S: s.S, G: s.G, E: s.E, r: s.r });
  const left = s.P / s.Q;
  const right = s.R / s.S;
  const balanced = Math.abs(left - right) < 1e-9 * Math.max(left, right);
  return [
    {
      heading: 'Balance condition',
      steps: [
        { say: 'No current flows through the galvanometer when C and D are at the same potential, which needs' },
        { tex: `\\frac{P}{Q}=\\frac{R}{S}` },
        { tex: `\\frac{P}{Q}=\\frac{${tex(s.P, 4)}}{${tex(s.Q, 4)}}=${tex(left, 4)},\\qquad \\frac{R}{S}=\\frac{${tex(s.R, 4)}}{${tex(s.S, 4)}}=${tex(right, 4)}` },
        balanced ? { say: 'They are equal: the bridge is balanced and the galvanometer reads zero.' } : { say: `They differ, so current flows through the galvanometer: ${igText(ig)}, from ${ig > 0 ? 'C to D' : 'D to C'}.` },
        { tex: `S_{\\text{balance}}=\\frac{QR}{P}=\\frac{${tex(s.Q, 4)}\\times${tex(s.R, 4)}}{${tex(s.P, 4)}}=${tex((s.Q * s.R) / s.P, 4)}\\ \\Omega`, result: true },
      ],
    },
    {
      heading: "Kirchhoff's laws at C and round ACDA",
      steps: [
        { tex: `I_P=I_Q+I_g:\\quad ${tex(current('P'), 3)}=${tex(current('Q'), 3)}+${texSub(ig, 3)}\\ \\text{A}` },
        { tex: `I_PP+I_gG-I_RR=0:\\quad ${tex(current('P'), 3)}\\times${tex(s.P, 4)}+${texSub(ig, 3)}\\times${tex(s.G, 4)}-${tex(current('R'), 3)}\\times${tex(s.R, 4)}=${tex(current('P') * s.P + ig * s.G - current('R') * s.R, 2)}\\ \\checkmark` },
      ],
    },
  ];
}

const MB = { x0: 40, x1: 320, wire: 2 };

function MetreFigure({ s }: { s: State }) {
  const l = s.ml;
  const { solution, ig, current } = wheatstone({ P: s.mR, Q: s.mS, R: (MB.wire * l) / 100, S: (MB.wire * (100 - l)) / 100, G: 50, E: 2, r: 1 });
  const Imax = Math.max(0, ...solution.elements.map((e) => Math.abs(e.current)));
  const { x0, x1 } = MB;
  const xJ = x0 + ((x1 - x0) * l) / 100;
  const wy = 170;
  const ty = 60;
  const cx = 180;
  return (
    <svg className="sim-figure" viewBox="0 0 360 290" role="img" aria-label={`A metre bridge: R = ${s.mR} ohms in the left gap, S = ${s.mS} ohms in the right gap, the jockey at ${sig(l, 3)} centimetres; the galvanometer reads ${igText(ig)}.`}>
      <polyline points={`${x0},${wy} ${x0},${ty} ${x1},${ty} ${x1},${wy}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={x0} y1={wy} x2={x0} y2={ty} I={current('P')} Imax={Imax} />
      <Flow x1={x0} y1={ty} x2={cx} y2={ty} I={current('P')} Imax={Imax} />
      <Flow x1={cx} y1={ty} x2={x1} y2={ty} I={current('Q')} Imax={Imax} />
      <Flow x1={x1} y1={ty} x2={x1} y2={wy} I={current('Q')} Imax={Imax} />
      <ResistorBox x={105} y={ty} />
      <ResistorBox x={255} y={ty} />
      <Label x={105} y={ty - 20} size={12} weight={700}>{`R = ${sig(s.mR, 3)} Ω`}</Label>
      <Label x={255} y={ty - 20} size={12} weight={700}>{`S = ${sig(s.mS, 3)} Ω`}</Label>
      {/* The wire, one metre, with its scale. */}
      <line x1={x0} y1={wy} x2={x1} y2={wy} stroke="var(--ink)" strokeWidth={2.5} />
      <Flow x1={x0} y1={wy} x2={xJ} y2={wy} I={current('R')} Imax={Imax} />
      <Flow x1={xJ} y1={wy} x2={x1} y2={wy} I={current('S')} Imax={Imax} />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i}>
          <line x1={x0 + ((x1 - x0) * i) / 10} y1={wy + 4} x2={x0 + ((x1 - x0) * i) / 10} y2={wy + (i % 5 === 0 ? 12 : 8)} stroke="var(--ink-3)" />
          {i % 5 === 0 && <Label x={x0 + ((x1 - x0) * i) / 10} y={wy + 22} size={10} color="var(--ink-3)" mono>{`${i * 10}`}</Label>}
        </g>
      ))}
      <Label x={x0 - 12} y={wy} size={12} weight={700} color="var(--ink-2)">A</Label>
      <Label x={x1 + 12} y={wy} size={12} weight={700} color="var(--ink-2)">B</Label>
      {/* Galvanometer from the gaps' junction to the jockey. */}
      <line x1={cx} y1={ty} x2={cx} y2={104} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={cx} y1={132} x2={xJ} y2={wy - 6} stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={cx} y1={132} x2={xJ} y2={wy - 6} I={ig} Imax={Imax} />
      <Galvanometer x={cx} y={118} ig={ig} />
      <path d={`M${xJ},${wy - 1} l-5,-9 h10 z`} fill="var(--accent)" />
      <Label x={xJ} y={wy - 18} size={11} color="var(--accent)" weight={700} anchor={xJ > cx ? 'start' : 'end'}>{`  J, l = ${sig(l, 3)} cm  `}</Label>
      {/* The cell and key below. */}
      <polyline points={`${x0},${wy} ${x0},250 ${x1},250 ${x1},${wy}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={x1} y1={wy} x2={x1} y2={250} I={current('E')} Imax={Imax} />
      <Flow x1={x1} y1={250} x2={x0} y2={250} I={current('E')} Imax={Imax} />
      <Flow x1={x0} y1={250} x2={x0} y2={wy} I={current('E')} Imax={Imax} />
      <CellSymbol x={180} y={250} plus="left" />
      <Label x={180} y={274} size={11} color="var(--ink-2)">2 V cell</Label>
    </svg>
  );
}

function metreWorking(s: State): WorkingBlock[] {
  const l0 = (100 * s.mR) / (s.mR + s.mS);
  const { ig } = wheatstone({ P: s.mR, Q: s.mS, R: (MB.wire * s.ml) / 100, S: (MB.wire * (100 - s.ml)) / 100, G: 50, E: 2, r: 1 });
  return [
    {
      heading: 'Balance point',
      steps: [
        { say: 'The wire is uniform, so the two lengths of it act as P and Q in a Wheatstone bridge, in the ratio of their lengths:' },
        { tex: `\\frac{R}{S}=\\frac{l}{100-l}` },
        { tex: `l=\\frac{100R}{R+S}=\\frac{100\\times${tex(s.mR, 4)}}{${tex(s.mR, 4)}+${tex(s.mS, 4)}}=${tex(l0, 3)}\\ \\text{cm}`, result: true },
        Math.abs(s.ml - l0) < 0.25 ? { say: 'The jockey is at the balance point: the galvanometer reads zero.' } : { say: `With the jockey at ${sig(s.ml, 3)} cm the galvanometer reads ${igText(ig)}. Move it ${s.ml > l0 ? 'towards A' : 'towards B'}.` },
      ],
    },
    {
      heading: 'Finding the unknown resistance',
      steps: [
        { say: 'In the laboratory, S is unknown and l is read at balance:' },
        { tex: `S=\\frac{R(100-l)}{l}=\\frac{${tex(s.mR, 4)}\\times(100-${tex(l0, 4)})}{${tex(l0, 4)}}=${tex((s.mR * (100 - l0)) / l0, 3)}\\ \\Omega`, result: true },
      ],
    },
  ];
}

/* ---------- Potentiometer ---------- */

const POT = { Rw: 10, L: 100, G: 20 };

function potValues(s: State, l = s.pl) {
  const internal = s.pTask === 'internal';
  const E1 = internal || s.pCell === 'E1' ? s.pE1 : s.pE2;
  return potentiometer({ E0: s.pE0, Rh: s.pRh, Rw: POT.Rw, L: POT.L, E1, r1: s.pr, shunt: internal && s.key ? s.pR : 0, G: POT.G, l });
}

function PotFigure({ s }: { s: State }) {
  const { solution, ig } = potValues(s);
  const current = (id: string) => solution.elements.find((e) => e.id === id)?.current ?? 0;
  const Imax = Math.max(0, ...solution.elements.map((e) => Math.abs(e.current)));
  const x0 = 40;
  const x1 = 320;
  const wy = 120;
  const xJ = x0 + ((x1 - x0) * s.pl) / POT.L;
  const internal = s.pTask === 'internal';
  const name = internal || s.pCell === 'E1' ? 'E₁' : 'E₂';
  return (
    <svg className="sim-figure" viewBox="0 0 360 300" role="img" aria-label={`A potentiometer wire ${POT.L} centimetres long; the cell ${name} through the galvanometer to the jockey at ${sig(s.pl, 3)} centimetres; the galvanometer reads ${igText(ig)}.`}>
      {/* Driver circuit above. */}
      <polyline points={`${x0},${wy} ${x0},40 ${x1},40 ${x1},${wy}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={x1} y1={wy} x2={x1} y2={40} I={current('E0')} Imax={Imax} />
      <Flow x1={x1} y1={40} x2={x0} y2={40} I={current('E0')} Imax={Imax} />
      <Flow x1={x0} y1={40} x2={x0} y2={wy} I={current('E0')} Imax={Imax} />
      <CellSymbol x={110} y={40} plus="left" />
      <Label x={110} y={64} size={11} color="var(--ink-2)">{`E₀ = ${sig(s.pE0, 3)} V`}</Label>
      <ResistorBox x={240} y={40} />
      <path d="M222,52 L258,28" stroke="var(--ink)" strokeWidth={1.25} />
      <Label x={240} y={64} size={11} color="var(--ink-2)">{`Rh = ${sig(s.pRh, 3)} Ω`}</Label>
      {/* The wire. */}
      <line x1={x0} y1={wy} x2={x1} y2={wy} stroke="var(--ink)" strokeWidth={2.5} />
      <Flow x1={x0} y1={wy} x2={xJ} y2={wy} I={current('AJ')} Imax={Imax} />
      <Flow x1={xJ} y1={wy} x2={x1} y2={wy} I={current('JB')} Imax={Imax} />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i}>
          <line x1={x0 + ((x1 - x0) * i) / 10} y1={wy - 4} x2={x0 + ((x1 - x0) * i) / 10} y2={wy - (i % 5 === 0 ? 12 : 8)} stroke="var(--ink-3)" />
          {i % 5 === 0 && <Label x={x0 + ((x1 - x0) * i) / 10} y={wy - 20} size={10} color="var(--ink-3)" mono>{`${(i * POT.L) / 10}`}</Label>}
        </g>
      ))}
      <Label x={x0 - 12} y={wy} size={12} weight={700} color="var(--ink-2)">A</Label>
      <Label x={x1 + 12} y={wy} size={12} weight={700} color="var(--ink-2)">B</Label>
      {/* The cell under test, the galvanometer and the jockey. */}
      <polyline points={`${x0},${wy} ${x0},200 ${226},200`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={254} y1={200} x2={270} y2={200} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={270} y1={200} x2={xJ} y2={wy + 6} stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={x0} y1={200} x2={x0} y2={wy} I={current('E1')} Imax={Imax} />
      <Flow x1={150} y1={200} x2={226} y2={200} I={ig} Imax={Imax} />
      <Flow x1={270} y1={200} x2={xJ} y2={wy + 6} I={ig} Imax={Imax} />
      <CellSymbol x={100} y={200} plus="left" />
      <Label x={100} y={226} size={11} color="var(--ink-2)">{`${name} = ${sig(internal || s.pCell === 'E1' ? s.pE1 : s.pE2, 3)} V`}</Label>
      <Galvanometer x={240} y={200} ig={ig} />
      <path d={`M${xJ},${wy + 1} l-5,9 h10 z`} fill="var(--accent)" />
      <Label x={xJ} y={wy + 20} size={11} color="var(--accent)" weight={700} anchor={xJ > 270 ? 'end' : 'start'}>{`  J, ${sig(s.pl, 3)} cm  `}</Label>
      {internal && (
        <g>
          <polyline points={`${x0},200 ${x0},262 ${150},262 ${150},200`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
          {s.key && <Flow x1={x0} y1={262} x2={150} y2={262} I={solution.elements.find((e) => e.id === 'Rs')?.current ?? 0} Imax={Imax} />}
          <ResistorBox x={80} y={262} />
          <Label x={80} y={284} size={11} color="var(--ink-2)">{`R = ${sig(s.pR, 3)} Ω`}</Label>
          {/* The key: a gap when it is open. */}
          <rect x={114} y={254} width={22} height={16} fill="var(--paper)" />
          <circle cx={116} cy={262} r={2.5} fill="var(--ink)" />
          <circle cx={134} cy={262} r={2.5} fill="var(--ink)" />
          {s.key ? <line x1={116} y1={262} x2={134} y2={262} stroke="var(--ink)" strokeWidth={2} /> : <line x1={116} y1={262} x2={132} y2={252} stroke="var(--ink)" strokeWidth={2} />}
          <Label x={125} y={284} size={11} color="var(--ink-2)">{s.key ? 'K closed' : 'K open'}</Label>
        </g>
      )}
      <circle cx={150} cy={200} r={2.5} fill="var(--ink)" />
    </svg>
  );
}

function potWorking(s: State): WorkingBlock[] {
  const { wireCurrent, gradient, balance, ig } = potValues(s);
  const internal = s.pTask === 'internal';
  const steps: Step[] = [
    { say: 'With no current in the galvanometer, the driver sends a steady current along the uniform wire, so the p.d. per cm is the same everywhere:' },
    { tex: `I=\\frac{E_0}{R_w+R_h}=\\frac{${tex(s.pE0, 4)}}{${tex(POT.Rw, 4)}+${tex(s.pRh, 4)}}=${tex(wireCurrent, 3)}\\ \\text{A}` },
    { tex: `k=\\frac{IR_w}{L}=\\frac{${tex(wireCurrent, 4)}\\times${tex(POT.Rw, 4)}}{${POT.L}}=${tex(gradient, 3)}\\ \\text{V cm}^{-1}`, result: true },
  ];
  const blocks: WorkingBlock[] = [{ heading: 'Potential gradient', steps }];
  const reach = balance <= POT.L;
  if (!internal) {
    const l1 = potValues({ ...s, pCell: 'E1' }).balance;
    const l2 = potValues({ ...s, pCell: 'E2' }).balance;
    blocks.push({
      heading: 'Comparing the two emfs',
      steps: [
        { say: 'At balance the emf equals the p.d. across the length AJ: E = kl.' },
        { tex: `l_1=\\frac{E_1}{k}=\\frac{${tex(s.pE1, 4)}}{${tex(gradient, 4)}}=${tex(l1, 3)}\\ \\text{cm},\\qquad l_2=\\frac{E_2}{k}=${tex(l2, 3)}\\ \\text{cm}` },
        { tex: `\\frac{E_1}{E_2}=\\frac{l_1}{l_2}=\\frac{${tex(l1, 4)}}{${tex(l2, 4)}}=${tex(l1 / l2, 3)}`, result: true },
        { say: reach ? (Math.abs(s.pl - balance) < 0.25 ? 'The jockey is at the balance point: no deflection.' : `The jockey is at ${sig(s.pl, 3)} cm, so the galvanometer reads ${igText(ig)}; the balance point is ${sig(balance, 3)} cm.`) : 'This emf is more than the whole wire can balance: lower Rh or raise E₀.' },
      ],
    });
  } else {
    const l1 = potValues({ ...s, key: false }).balance;
    const l2 = potValues({ ...s, key: true }).balance;
    blocks.push({
      heading: 'Internal resistance of the cell',
      steps: [
        { say: 'Key open: no current is drawn, so the balance length l₁ measures the emf. Key closed: the cell drives current through R, so l₂ measures the terminal p.d.' },
        { tex: `l_1=\\frac{E}{k}=${tex(l1, 3)}\\ \\text{cm},\\qquad l_2=\\frac{V}{k}=\\frac{1}{k}\\cdot\\frac{ER}{R+r}=${tex(l2, 3)}\\ \\text{cm}` },
        { tex: `r=R\\left(\\frac{l_1-l_2}{l_2}\\right)=${tex(s.pR, 4)}\\times\\frac{${tex(l1, 4)}-${tex(l2, 4)}}{${tex(l2, 4)}}=${tex((s.pR * (l1 - l2)) / l2, 3)}\\ \\Omega`, result: true },
        { say: reach ? (Math.abs(s.pl - balance) < 0.25 ? 'The jockey is at the balance point: no deflection.' : `Key ${s.key ? 'closed' : 'open'}: the balance point is ${sig(balance, 3)} cm; the jockey at ${sig(s.pl, 3)} cm gives ${igText(ig)}.`) : 'The emf is more than the whole wire can balance: lower Rh or raise E₀.' },
      ],
    });
  }
  return blocks;
}

/* ---------- The tool ---------- */

export function Circuits() {
  const [s, set, reset] = useSimState('circuits', SPEC);
  const [moving, setMoving] = useState(true);
  const built = useBuilder(s, set);
  const builder = s.mode === 'build' ? built : null;
  let controls = builder?.controls;
  let figure = builder?.figure;
  let working: WorkingBlock[] = builder?.working ?? [];
  let title = "Kirchhoff's laws";
  if (s.mode === 'wheatstone') {
    const { ig } = wheatstone({ P: s.P, Q: s.Q, R: s.R, S: s.S, G: s.G, E: s.E, r: s.r });
    title = 'Wheatstone bridge';
    controls = (
      <>
        <Slider label="P" value={s.P} min={1} max={100} typedMin={0.01} typedMax={1e6} unit="Ω" onChange={(P) => set({ P })} />
        <Slider label="Q" value={s.Q} min={1} max={100} typedMin={0.01} typedMax={1e6} unit="Ω" onChange={(Q) => set({ Q })} />
        <Slider label="R" value={s.R} min={1} max={100} typedMin={0.01} typedMax={1e6} unit="Ω" onChange={(R) => set({ R })} />
        <Slider label="S" value={s.S} min={1} max={100} typedMin={0.01} typedMax={1e6} unit="Ω" onChange={(S) => set({ S })} marks={[{ value: (s.Q * s.R) / s.P, label: 'balance' }]} />
        <Slider label="Galvanometer resistance, G" value={s.G} min={1} max={200} typedMin={0.01} typedMax={1e6} unit="Ω" onChange={(G) => set({ G })} />
        <Slider label="Cell emf, E" value={s.E} min={1} max={12} step={0.5} typedMin={0.01} typedMax={1e4} unit="V" onChange={(E) => set({ E })} />
        <Readouts items={[['P/Q', sig(s.P / s.Q, 4)], ['R/S', sig(s.R / s.S, 4)], ['Galvanometer', igText(ig)]]} />
      </>
    );
    figure = <WheatstoneFigure s={s} />;
    working = wheatstoneWorking(s);
  } else if (s.mode === 'metre') {
    const { ig } = wheatstone({ P: s.mR, Q: s.mS, R: (MB.wire * s.ml) / 100, S: (MB.wire * (100 - s.ml)) / 100, G: 50, E: 2, r: 1 });
    const l0 = (100 * s.mR) / (s.mR + s.mS);
    title = 'Metre bridge';
    controls = (
      <>
        <Slider label="Known resistance, R (left gap)" value={s.mR} min={0.5} max={20} step={0.5} typedMin={0.01} typedMax={1e4} unit="Ω" onChange={(mR) => set({ mR })} />
        <Slider label="Unknown resistance, S (right gap)" value={s.mS} min={0.5} max={20} step={0.5} typedMin={0.01} typedMax={1e4} unit="Ω" onChange={(mS) => set({ mS })} />
        <Slider label="Jockey position, l" value={s.ml} min={1} max={99} step={0.1} typedMin={0.5} typedMax={99.5} unit="cm" onChange={(ml) => set({ ml })} note="Slide it until the galvanometer reads zero." />
        <Readouts items={[['Galvanometer', igText(ig)], ['Balance point', `${sig(l0, 3)} cm`]]} />
      </>
    );
    figure = <MetreFigure s={s} />;
    working = metreWorking(s);
  } else if (s.mode === 'pot') {
    const { ig, balance, gradient } = potValues(s);
    title = 'Potentiometer';
    controls = (
      <>
        <Choice label="Experiment" value={s.pTask} onChange={(pTask) => set({ pTask })} options={[{ id: 'compare', label: 'Compare two emfs' }, { id: 'internal', label: 'Internal resistance' }]} />
        {s.pTask === 'compare' ? (
          <>
            <Choice label="Cell in the circuit" value={s.pCell} onChange={(pCell) => set({ pCell })} options={[{ id: 'E1', label: 'E₁' }, { id: 'E2', label: 'E₂' }]} />
            <Slider label="E₁" value={s.pE1} min={0.5} max={2} step={0.05} typedMin={0.01} typedMax={100} unit="V" onChange={(pE1) => set({ pE1 })} />
            <Slider label="E₂" value={s.pE2} min={0.5} max={2} step={0.05} typedMin={0.01} typedMax={100} unit="V" onChange={(pE2) => set({ pE2 })} />
          </>
        ) : (
          <>
            <Toggle label="Key K closed (R across the cell)" checked={s.key} onChange={(key) => set({ key })} />
            <Slider label="Cell emf, E" value={s.pE1} min={0.5} max={2} step={0.05} typedMin={0.01} typedMax={100} unit="V" onChange={(pE1) => set({ pE1 })} />
            <Slider label="Internal resistance, r" value={s.pr} min={0} max={5} step={0.1} typedMax={1e4} unit="Ω" onChange={(pr) => set({ pr })} />
            <Slider label="Resistance, R" value={s.pR} min={1} max={20} step={0.5} typedMin={0.01} typedMax={1e4} unit="Ω" onChange={(pR) => set({ pR })} />
          </>
        )}
        <Slider label="Rheostat, Rh" value={s.pRh} min={0} max={20} step={0.5} typedMax={1e4} unit="Ω" onChange={(pRh) => set({ pRh })} />
        <Slider label="Jockey position, l" value={s.pl} min={1} max={99} step={0.1} typedMin={0.5} typedMax={99.5} unit="cm" onChange={(pl) => set({ pl })} />
        <Readouts items={[['Potential gradient k', `${sig(gradient, 3)} V/cm`], ['Balance point', balance <= POT.L ? `${sig(balance, 3)} cm` : 'off the wire'], ['Galvanometer', igText(ig)]]} />
      </>
    );
    figure = <PotFigure s={s} />;
    working = potWorking(s);
  }
  return (
    <SimFrame
      id="circuits"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice
            label="Circuit"
            value={s.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { id: 'build', label: 'Build' },
              { id: 'wheatstone', label: 'Wheatstone' },
              { id: 'metre', label: 'Metre bridge' },
              { id: 'pot', label: 'Potentiometer' },
            ]}
          />
          {controls}
          <Toggle label="Moving current arrows" checked={moving} onChange={setMoving} />
        </>
      }
      below={working.length > 0 && <ShowWorking title={title} blocks={working} note={<>Arrows show the conventional current, + to −, moving faster where the current is larger.</>} />}
    >
      <div className="circuit-figure" data-still={moving ? undefined : ''}>
        {figure}
      </div>
    </SimFrame>
  );
}

export default Circuits;
