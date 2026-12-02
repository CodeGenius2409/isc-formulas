// Half and full adders (v10): bit switches for A, B and the carry in, the circuit with every wire lit
// by its value, the sum and carry, truth tables with the current row marked, and a 4-bit ripple-carry
// adder where the carry passes from stage to stage (beyond the 2028 syllabus, which stops at the
// full adder, but it is four full adders in a row).
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Label } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { useSimState } from '../kit/state';
import { BeyondSyllabus } from '../../tools/shared/ui';
import { Choice, Equation, Readouts, Slider, Toggle } from '../lib/ui';
import { fullAdd, GATE_OPS, GateBody, gateGeometry, Wire } from './gates';

const SPEC = {
  defaults: { mode: 'full', a: true, b: true, cin: false, A: 11, B: 6 },
  choices: { mode: ['half', 'full', 'ripple'] as const },
  limits: { A: [0, 15] as const, B: [0, 15] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'half', label: '1 + 1 on a half adder', note: '1 + 1 = 10 in binary: sum 0, carry 1. The sum is A ⊕ B, the carry A · B.', values: { mode: 'half', a: true, b: true } },
  { id: 'full', label: '1 + 1 + 1 on a full adder', note: '1 + 1 + 1 = 11: sum 1, carry 1. Two half adders and an OR gate.', values: { mode: 'full', a: true, b: true, cin: true } },
  { id: 'ripple', label: '11 + 6 rippling', note: '1011 + 0110 = 10001: watch the carry from the first column run along to the last.', values: { mode: 'ripple', A: 11, B: 6 } },
  { id: 'max', label: '15 + 1', note: '1111 + 0001: every stage carries, the longest ripple, and the answer needs a fifth bit.', values: { mode: 'ripple', A: 15, B: 1 } },
];

const bit = (v: boolean) => (v ? 1 : 0);


function HalfCircuit({ a, b }: { a: boolean; b: boolean }) {
  const xor = gateGeometry('XOR', 150, 60, 64);
  const and = gateGeometry('AND', 150, 150, 64);
  const s = GATE_OPS.XOR(a, b);
  const c = GATE_OPS.AND(a, b);
  return (
    <svg className="sim-figure" viewBox="0 0 340 210" role="img" aria-label={`Half adder: A = ${bit(a)}, B = ${bit(b)}; sum ${bit(s)}, carry ${bit(c)}.`}>
      <Wire pts={[[30, 44], [100, 44], [100, xor.inA[1]], xor.inA]} on={a} label={String(bit(a))} />
      <Wire pts={[[100, 44], [100, and.inA[1]], and.inA]} on={a} />
      <Wire pts={[[30, 168], [80, 168], [80, xor.inB[1]], xor.inB]} on={b} label={String(bit(b))} />
      <Wire pts={[[80, and.inB[1]], and.inB]} on={b} />
      <Wire pts={[xor.out, [300, 60]]} on={s} label={String(bit(s))} />
      <Wire pts={[and.out, [300, 150]]} on={c} label={String(bit(c))} />
      <GateBody kind="XOR" x={150} y={60} w={64} on={s} />
      <GateBody kind="AND" x={150} y={150} w={64} on={c} />
      <Label x={18} y={44} size={13} weight={700}>A</Label>
      <Label x={18} y={168} size={13} weight={700}>B</Label>
      <Label x={316} y={60} size={13} weight={700} anchor="start">S</Label>
      <Label x={316} y={150} size={13} weight={700} anchor="start">C</Label>
    </svg>
  );
}

function FullCircuit({ a, b, cin }: { a: boolean; b: boolean; cin: boolean }) {
  const r = fullAdd(a, b, cin);
  const x1 = gateGeometry('XOR', 90, 60, 54);
  const a1 = gateGeometry('AND', 90, 200, 54);
  const x2 = gateGeometry('XOR', 200, 80, 54);
  const a2 = gateGeometry('AND', 200, 150, 54);
  const o = gateGeometry('OR', 290, 180, 54);
  return (
    <svg className="sim-figure" viewBox="0 0 380 250" role="img" aria-label={`Full adder: A = ${bit(a)}, B = ${bit(b)}, carry in ${bit(cin)}; sum ${bit(r.s)}, carry out ${bit(r.c)}.`}>
      {/* A and B into the first half adder. */}
      <Wire pts={[[20, 46], [60, 46], [60, x1.inA[1]], x1.inA]} on={a} label={String(bit(a))} />
      <Wire pts={[[60, 46], [60, a1.inA[1]], a1.inA]} on={a} />
      <Wire pts={[[20, 74], [45, 74], [45, x1.inB[1]], x1.inB]} on={b} label={String(bit(b))} />
      <Wire pts={[[45, 74], [45, a1.inB[1]], a1.inB]} on={b} />
      {/* Its sum and the carry in into the second. */}
      <Wire pts={[x1.out, [170, x1.out[1]], [170, x2.inA[1]], x2.inA]} on={r.p} />
      <Wire pts={[[170, x2.inA[1]], [170, a2.inA[1]], a2.inA]} on={r.p} />
      <Wire pts={[[20, 120], [180, 120], [180, x2.inB[1]], x2.inB]} on={cin} label={String(bit(cin))} />
      <Wire pts={[[180, 120], [180, a2.inB[1]], a2.inB]} on={cin} />
      {/* The two carries into the OR. */}
      <Wire pts={[a2.out, [276, a2.out[1]], [276, o.inA[1]], o.inA]} on={r.pc} />
      <Wire pts={[a1.out, [276, a1.out[1]], [276, o.inB[1]], o.inB]} on={r.g} />
      <Wire pts={[x2.out, [360, x2.out[1]]]} on={r.s} label={String(bit(r.s))} />
      <Wire pts={[o.out, [360, o.out[1]]]} on={r.c} label={String(bit(r.c))} />
      <GateBody kind="XOR" x={90} y={60} w={54} on={r.p} />
      <GateBody kind="AND" x={90} y={200} w={54} on={r.g} />
      <GateBody kind="XOR" x={200} y={80} w={54} on={r.s} />
      <GateBody kind="AND" x={200} y={150} w={54} on={r.pc} />
      <GateBody kind="OR" x={290} y={180} w={54} on={r.c} />
      <Label x={10} y={46} size={12} weight={700}>A</Label>
      <Label x={10} y={74} size={12} weight={700}>B</Label>
      <Label x={10} y={120} size={12} weight={700}>Cᵢₙ</Label>
      <Label x={368} y={x2.out[1]} size={12} weight={700} anchor="start">S</Label>
      <Label x={368} y={o.out[1]} size={12} weight={700} anchor="start">Cₒᵤₜ</Label>
      <Label x={117} y={18} size={10} color="var(--ink-3)">half adder 1</Label>
      <Label x={227} y={36} size={10} color="var(--ink-3)">half adder 2</Label>
    </svg>
  );
}

/** Four full adders in a row; the carry reaches stage k after k steps of the clock. */
function Ripple({ A, B, clock }: { A: number; B: number; clock: SimClock }) {
  const { t } = useClock(clock);
  const reached = Math.floor(t / 0.8);
  const stages: { a: boolean; b: boolean; cin: boolean; s: boolean; c: boolean }[] = [];
  let c = false;
  for (let k = 0; k < 4; k++) {
    const a = Boolean((A >> k) & 1);
    const b = Boolean((B >> k) & 1);
    const r = fullAdd(a, b, c);
    stages.push({ a, b, cin: c, s: r.s, c: r.c });
    c = r.c;
  }
  const W = 360;
  const bx = (k: number) => W - 70 - k * 82;
  return (
    <svg className="sim-figure sim-figure-wide" viewBox={`0 0 ${W} 200`} role="img" aria-label={`Four full adders: ${A} + ${B} = ${A + B}, the carry passing from the right-hand stage to the left.`} style={{ maxWidth: '38rem' }}>
      {stages.map((st, k) => {
        const x = bx(k);
        const settled = k <= reached;
        const cinOn = settled && st.cin;
        return (
          <g key={k}>
            <rect x={x} y={70} width={60} height={60} fill="var(--paper)" stroke={settled ? 'var(--ink)' : 'var(--rule-2)'} strokeWidth={1.75} />
            <Label x={x + 30} y={92} size={11} weight={700}>FA</Label>
            <Label x={x + 30} y={110} size={10} color="var(--ink-3)">{`bit ${k}`}</Label>
            <Wire pts={[[x + 18, 30], [x + 18, 70]]} on={st.a} label={String(bit(st.a))} />
            <Wire pts={[[x + 42, 30], [x + 42, 70]]} on={st.b} label={String(bit(st.b))} />
            <Wire pts={[[x + 30, 130], [x + 30, 166]]} on={settled && st.s} />
            <Label x={x + 30} y={180} size={14} weight={700} color={settled ? 'var(--ink)' : 'var(--rule-2)'} mono>
              {settled ? String(bit(st.s)) : '?'}
            </Label>
            {/* The carry in, from the stage to the right. */}
            <Wire pts={[[x + 82, 100], [x + 60, 100]]} on={cinOn} />
          </g>
        );
      })}
      <Wire pts={[[bx(3), 100], [14, 100], [14, 166]]} on={reached >= 4 && stages[3].c} />
      <Label x={14} y={180} size={14} weight={700} color={reached >= 4 ? 'var(--ink)' : 'var(--rule-2)'} mono>
        {reached >= 4 ? String(bit(stages[3].c)) : '?'}
      </Label>
    </svg>
  );
}

function table(mode: string, a: boolean, b: boolean, cin: boolean) {
  const rows: boolean[][] = mode === 'half' ? [[false, false], [false, true], [true, false], [true, true]] : [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [Boolean(n & 4), Boolean(n & 2), Boolean(n & 1)]);
  return (
    <table className="truth mt-2" aria-label={`Truth table, ${mode === 'half' ? 'half' : 'full'} adder`}>
      <thead>
        <tr>
          <th scope="col">A</th>
          <th scope="col">B</th>
          {mode !== 'half' && <th scope="col">Cᵢₙ</th>}
          <th scope="col">S</th>
          <th scope="col">C{mode === 'half' ? '' : 'ₒᵤₜ'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const [x, y, z = false] = r;
          const res = fullAdd(x, y, z);
          const current = x === a && y === b && (mode === 'half' || z === cin);
          return (
            <tr key={r.join('')} style={current ? { background: 'var(--mark)' } : undefined} aria-current={current ? 'true' : undefined}>
              <td>{bit(x)}</td>
              <td>{bit(y)}</td>
              {mode !== 'half' && <td>{bit(z)}</td>}
              <td style={{ fontWeight: 700 }}>{bit(res.s)}</td>
              <td style={{ fontWeight: 700 }}>{bit(res.c)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function working(s: State): WorkingBlock[] {
  if (s.mode === 'ripple') {
    const bin = (n: number, w: number) => n.toString(2).padStart(w, '0');
    return [{ heading: 'Column by column', steps: [{ say: `${bin(s.A, 4)} + ${bin(s.B, 4)}, from the right, carrying as in decimal:` }, ...[0, 1, 2, 3].map((k) => {
      let c = false;
      for (let j = 0; j < k; j++) c = fullAdd(Boolean((s.A >> j) & 1), Boolean((s.B >> j) & 1), c).c;
      const a = Boolean((s.A >> k) & 1);
      const b = Boolean((s.B >> k) & 1);
      const r = fullAdd(a, b, c);
      return { say: `bit ${k}: ${bit(a)} + ${bit(b)} + carry ${bit(c)} = ${bit(r.c)}${bit(r.s)}, so write ${bit(r.s)}, carry ${bit(r.c)}` };
    }), { tex: `${bin(s.A, 4)}_2+${bin(s.B, 4)}_2=${bin(s.A + s.B, 5)}_2=${s.A + s.B}_{10}`, result: true }] }];
  }
  const r = fullAdd(s.a, s.b, s.mode === 'half' ? false : s.cin);
  return [
    {
      heading: s.mode === 'half' ? 'Half adder' : 'Full adder',
      steps:
        s.mode === 'half'
          ? [{ tex: `S=A\\oplus B=${bit(s.a)}\\oplus ${bit(s.b)}=${bit(r.s)},\\qquad C=A\\cdot B=${bit(s.a)}\\cdot ${bit(s.b)}=${bit(r.c)}`, result: true }]
          : [
              { tex: `S=A\\oplus B\\oplus C_{in}=${bit(s.a)}\\oplus ${bit(s.b)}\\oplus ${bit(s.cin)}=${bit(r.s)}`, result: true },
              { tex: `C_{out}=A\\cdot B+(A\\oplus B)\\cdot C_{in}=${bit(r.g)}+${bit(r.pc)}=${bit(r.c)}`, result: true },
              { say: `As a sum: ${bit(s.a)} + ${bit(s.b)} + ${bit(s.cin)} = ${bit(r.c) * 2 + bit(r.s)}, which is ${bit(r.c)}${bit(r.s)} in binary.` },
            ],
    },
  ];
}

export function Adder() {
  const [s, set, reset] = useSimState('adder', SPEC);
  const { clock, watch } = useSimClock({ end: 4 * 0.8 + 0.4, stepSize: 0.8 }, `${s.mode}|${s.A}|${s.B}`);
  const r = fullAdd(s.a, s.b, s.mode === 'half' ? false : s.cin);
  return (
    <SimFrame
      id="adder"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Adder" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'half', label: 'Half adder' }, { id: 'full', label: 'Full adder' }, { id: 'ripple', label: '4-bit ripple' }]} />
          {s.mode === 'ripple' ? (
            <>
              <p className="slider-note">
                <BeyondSyllabus>Beyond the 2028 syllabus:</BeyondSyllabus> it stops at the full adder; this is four of them in a row.
              </p>
              <Slider label="A" value={s.A} min={0} max={15} step={1} onChange={(A) => set({ A: Math.round(A) })} note={`${s.A.toString(2).padStart(4, '0')} in binary`} />
              <Slider label="B" value={s.B} min={0} max={15} step={1} onChange={(B) => set({ B: Math.round(B) })} note={`${s.B.toString(2).padStart(4, '0')} in binary`} />
              <Readouts items={[['A + B', `${s.A} + ${s.B} = ${s.A + s.B}`], ['In binary', (s.A + s.B).toString(2).padStart(5, '0')]]} />
            </>
          ) : (
            <>
              <Toggle label="A" checked={s.a} onChange={(a) => set({ a })} />
              <Toggle label="B" checked={s.b} onChange={(b) => set({ b })} />
              {s.mode === 'full' && <Toggle label="Carry in" checked={s.cin} onChange={(cin) => set({ cin })} />}
              <Readouts items={[['Sum S', String(bit(r.s))], [s.mode === 'half' ? 'Carry C' : 'Carry out', String(bit(r.c))], ['As a number', `${bit(r.c)}${bit(r.s)} in binary = ${bit(r.c) * 2 + bit(r.s)}`]]} />
              <Equation latex={s.mode === 'half' ? 'S=A\\oplus B,\\quad C=A\\cdot B' : 'S=A\\oplus B\\oplus C_{in},\\quad C_{out}=AB+(A\\oplus B)C_{in}'} />
            </>
          )}
        </>
      }
      below={<ShowWorking title="Binary addition" blocks={working(s)} />}
    >
      {s.mode === 'half' && <HalfCircuit a={s.a} b={s.b} />}
      {s.mode === 'full' && <FullCircuit a={s.a} b={s.b} cin={s.cin} />}
      {s.mode === 'ripple' && (
        <>
          <div ref={watch}>
            <Ripple A={s.A} B={s.B} clock={clock} />
          </div>
          <AnimControls clock={clock} label="Carry" />
          <p className="slider-note">Each stage (FA, a full adder) takes a bit of A and of B from above and the carry from the stage on its right; a sum bit is only certain once its carry has arrived.</p>
        </>
      )}
      {s.mode !== 'ripple' && table(s.mode, s.a, s.b, s.cin)}
    </SimFrame>
  );
}

export default Adder;
