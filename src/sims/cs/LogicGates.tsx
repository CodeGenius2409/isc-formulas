// Logic gates (v10): each gate in its symbol with its expression, wires that light up when they carry
// 1, and a truth table you can step through (or play) row by row, the inputs and output following;
// with a link to build the same function in the Boolean algebra toolkit.
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Label } from '../kit/Fbd';
import { AnimControls, SimFrame, type Preset } from '../kit/Frame';
import { useSimState } from '../kit/state';
import { Equation, Readouts, Toggle } from '../lib/ui';
import { href } from '../../lib/router';
import { GATE_OPS, GateBody, gateGeometry, Wire, type GateKind } from './gates';

const KINDS: GateKind[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'];

const TEX: Record<GateKind, string> = {
  AND: 'Y=A\\cdot B',
  OR: 'Y=A+B',
  NOT: "Y=A'",
  NAND: "Y=(A\\cdot B)'",
  NOR: "Y=(A+B)'",
  XOR: "Y=A\\oplus B=A\\cdot B'+A'\\cdot B",
  XNOR: "Y=A\\odot B=A\\cdot B+A'\\cdot B'",
};

/** The same function for the Boolean toolkit, in its ISC notation. */
const TOOLKIT: Record<GateKind, string> = { AND: 'A.B', OR: 'A+B', NOT: "A'", NAND: "(A.B)'", NOR: "(A+B)'", XOR: "A.B'+A'.B", XNOR: "A.B+A'.B'" };

const WORDS: Record<GateKind, string> = {
  AND: 'Y is 1 only when A and B are both 1.',
  OR: 'Y is 1 when A or B (or both) is 1.',
  NOT: 'Y is the opposite of A.',
  NAND: 'NOT AND: Y is 0 only when both inputs are 1. NAND alone can make every other gate (it is universal).',
  NOR: 'NOT OR: Y is 1 only when both inputs are 0. NOR is universal too.',
  XOR: 'Exclusive OR: Y is 1 when the inputs differ.',
  XNOR: 'Y is 1 when the inputs are the same: an equality detector.',
};

const SPEC = {
  defaults: { gate: 'AND', a: false, b: false },
  choices: { gate: KINDS },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'and', label: 'AND', note: 'Only the last row, A = 1 and B = 1, gives 1.', values: { gate: 'AND', a: true, b: true } },
  { id: 'xor', label: 'XOR', note: 'XOR is the sum bit of a half adder: 1 + 1 = 10, so the sum digit is 0.', values: { gate: 'XOR', a: true, b: false } },
  { id: 'nand', label: 'NAND is universal', note: 'With both inputs tied together, NAND is a NOT gate: (A·A)′ = A′.', values: { gate: 'NAND', a: true, b: true } },
];

const bit = (v: boolean) => (v ? 1 : 0);

function rowsOf(kind: GateKind): [boolean, boolean][] {
  return kind === 'NOT' ? [[false, false], [true, false]] : [[false, false], [false, true], [true, false], [true, true]];
}

function Diagram({ kind, a, b }: { kind: GateKind; a: boolean; b: boolean }) {
  const y = 80;
  const x = 110;
  const w = 80;
  const g = gateGeometry(kind, x, y, w);
  const out = GATE_OPS[kind](a, b);
  return (
    <svg className="sim-figure" viewBox="0 0 340 160" role="img" aria-label={`${kind} gate: A = ${bit(a)}${kind === 'NOT' ? '' : `, B = ${bit(b)}`}, so Y = ${bit(out)}.`}>
      <Wire pts={[[24, g.inA[1]], g.inA]} on={a} label={String(bit(a))} />
      {kind !== 'NOT' && <Wire pts={[[24, g.inB[1]], g.inB]} on={b} label={String(bit(b))} />}
      <Wire pts={[g.out, [316, y]]} on={out} label={String(bit(out))} />
      <GateBody kind={kind} x={x} y={y} w={w} on={out} />
      <Label x={14} y={g.inA[1]} size={14} weight={700}>A</Label>
      {kind !== 'NOT' && <Label x={14} y={g.inB[1]} size={14} weight={700}>B</Label>}
      <Label x={326} y={y} size={14} weight={700}>Y</Label>
    </svg>
  );
}

/** While the table is being stepped or played, its row sets the inputs; otherwise the switches do. */
function Live({ s, set, clock }: { s: State; set: (p: Partial<State>) => void; clock: SimClock }) {
  const { t, playing } = useClock(clock);
  const kind = (KINDS.includes(s.gate as GateKind) ? s.gate : 'AND') as GateKind;
  const rows = rowsOf(kind);
  const stepping = playing || t > 0;
  const idx = Math.min(rows.length - 1, Math.floor(t));
  const [a, b] = stepping ? rows[idx] : [s.a, s.b];
  const out = GATE_OPS[kind](a, b);
  const manual = (patch: Partial<State>) => {
    clock.pause();
    clock.seek(0);
    set(patch);
  };
  return (
    <>
      <Diagram kind={kind} a={a} b={b} />
      <div className="fbd-row">
        <Toggle label="Input A" checked={a} onChange={(v) => manual({ a: v, b })} />
        {kind !== 'NOT' && <Toggle label="Input B" checked={b} onChange={(v) => manual({ b: v, a })} />}
      </div>
      <table className="truth mt-2" aria-label={`Truth table for ${kind}`}>
        <thead>
          <tr>
            <th scope="col">A</th>
            {kind !== 'NOT' && <th scope="col">B</th>}
            <th scope="col">Y</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([x, y]) => {
            const current = x === a && (kind === 'NOT' || y === b);
            return (
              <tr key={`${x}${y}`} style={current ? { background: 'var(--mark)' } : undefined} aria-current={current ? 'true' : undefined}>
                <td>{bit(x)}</td>
                {kind !== 'NOT' && <td>{bit(y)}</td>}
                <td style={{ fontWeight: 700 }}>{bit(GATE_OPS[kind](x, y))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Readouts items={[[`${kind}(${bit(a)}${kind === 'NOT' ? '' : `, ${bit(b)}`})`, String(bit(out))]]} />
    </>
  );
}

export function LogicGates() {
  const [s, set, reset] = useSimState('logic', SPEC);
  const kind = (KINDS.includes(s.gate as GateKind) ? s.gate : 'AND') as GateKind;
  const rows = rowsOf(kind).length;
  const { clock, watch } = useSimClock({ end: rows - 0.001, stepSize: 1, loop: true, autoplay: false }, kind);
  return (
    <SimFrame
      id="logic"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <span className="lbl">Gate</span>
            <div className="seg flex-wrap" role="group" aria-label="Gate">
              {KINDS.map((g) => (
                <button key={g} type="button" aria-pressed={kind === g} onClick={() => set({ gate: g })}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <Equation latex={TEX[kind]} />
          <p className="sim-verdict">{WORDS[kind]}</p>
          <p className="sim-link-out">
            <a href={href('tools/boolean', { e: TOOLKIT[kind], t: 'circuit' })}>Build this in the Boolean algebra toolkit</a>
          </p>
        </>
      }
    >
      <div ref={watch}>
        <Live s={s} set={set} clock={clock} />
      </div>
      <AnimControls clock={clock} label="Step through the table" />
      <p className="slider-note">Play or Step runs down the truth table, one row a second; touching a switch takes over again.</p>
    </SimFrame>
  );
}

export default LogicGates;
