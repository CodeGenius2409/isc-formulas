// Rate laws (v10): zero, first and second order side by side as [A]–t, ln[A]–t and 1/[A]–t, the
// straight one telling you the order, the half-lives marked, and the working for k, t½ and [A] at t.
// Integrated rate laws in the 2028 syllabus are zero and first order only; second order is labelled.
import { concAt, halfLife, type Order } from '../calc/chem';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { BeyondSyllabus } from '../../tools/shared/ui';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { order: '1', A0: 1, k: 0.1, t: 10 },
  choices: { order: ['0', '1', '2'] as const },
  limits: { A0: [0.001, 100] as const, k: [1e-6, 1e3] as const, t: [0, 1e6] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'first', label: 'First order: halves every t½', note: 'k = 0.1 s⁻¹: t½ = 0.693/k = 6.93 s, whatever the starting concentration. ln[A] against t is straight.', values: { order: '1', A0: 1, k: 0.1, t: 6.93 } },
  { id: 'zero', label: 'Zero order: a straight fall', note: 'The rate does not depend on [A]: [A] falls by k every second, and t½ = [A]₀/2k gets shorter as [A]₀ falls.', values: { order: '0', A0: 1, k: 0.05, t: 10 } },
  { id: 'ten', label: 'First order: 90% done', note: '90% reacted takes t = 2.303/k × log 10 = 2.303/k: here 23.0 s, about 3.3 half-lives.', values: { order: '1', A0: 1, k: 0.1, t: 23.03 } },
  { id: 'second', label: 'Second order (beyond)', note: 'Each half-life is twice the one before: t½ = 1/(k[A]₀). Only 1/[A] against t is straight.', values: { order: '2', A0: 1, k: 0.1, t: 10 } },
];

const K_UNITS = ['mol L⁻¹ s⁻¹', 's⁻¹', 'L mol⁻¹ s⁻¹'];
const K_TEX = ['\\text{mol L}^{-1}\\text{s}^{-1}', '\\text{s}^{-1}', '\\text{L mol}^{-1}\\text{s}^{-1}'];

function working(s: State, order: Order): WorkingBlock[] {
  const A = concAt(order, s.A0, s.k, s.t);
  const half = halfLife(order, s.A0, s.k);
  const steps: Step[] = [];
  if (order === 0) {
    steps.push({ tex: `[\\mathrm{A}]=[\\mathrm{A}]_0-kt=${tex(s.A0, 3)}-${tex(s.k, 3)}\\times${tex(s.t, 4)}=${tex(s.A0 - s.k * s.t, 3)}${s.A0 - s.k * s.t < 0 ? '\\ \\Rightarrow\\ 0\\ \\text{(all used up)}' : ''}\\ \\text{mol L}^{-1}`, result: true }, { tex: `t_{1/2}=\\frac{[\\mathrm{A}]_0}{2k}=\\frac{${tex(s.A0, 3)}}{2\\times${tex(s.k, 3)}}=${tex(half, 3)}\\ \\text{s}` });
  } else if (order === 1) {
    steps.push(
      { tex: `k=\\frac{2.303}{t}\\log\\frac{[\\mathrm{A}]_0}{[\\mathrm{A}]}\\ \\Rightarrow\\ \\log\\frac{[\\mathrm{A}]_0}{[\\mathrm{A}]}=\\frac{kt}{2.303}=\\frac{${tex(s.k, 3)}\\times${tex(s.t, 4)}}{2.303}=${tex((s.k * s.t) / 2.303, 4)}` },
      { tex: `[\\mathrm{A}]=\\frac{${tex(s.A0, 3)}}{10^{${tex((s.k * s.t) / 2.303, 4)}}}=${tex(A, 3)}\\ \\text{mol L}^{-1}`, result: true },
      { tex: `t_{1/2}=\\frac{0.693}{k}=\\frac{0.693}{${tex(s.k, 3)}}=${tex(half, 3)}\\ \\text{s}\\ \\text{(the same at any }[\\mathrm{A}]_0)` },
    );
  } else {
    steps.push({ tex: `\\frac1{[\\mathrm{A}]}=\\frac1{[\\mathrm{A}]_0}+kt=\\frac1{${tex(s.A0, 3)}}+${tex(s.k, 3)}\\times${tex(s.t, 4)}=${tex(1 / A, 4)}\\ \\Rightarrow\\ [\\mathrm{A}]=${tex(A, 3)}\\ \\text{mol L}^{-1}`, result: true }, { tex: `t_{1/2}=\\frac1{k[\\mathrm{A}]_0}=${tex(half, 3)}\\ \\text{s}` });
  }
  return [
    { heading: `${['Zero', 'First', 'Second'][order]} order`, steps },
    { heading: 'Units of k', steps: [{ tex: `k\\ \\text{in}\\ ${K_TEX[order]}` }, { say: `The fraction reacted by t = ${sig(s.t, 3)} s is ${sig((1 - A / s.A0) * 100, 3)}%.` }] },
  ];
}

export function Kinetics() {
  const [s, set, reset] = useSimState('kinetics', SPEC);
  const order = Number(s.order) as Order;
  const A = concAt(order, s.A0, s.k, s.t);
  const half = halfLife(order, s.A0, s.k);
  const span = Math.max(s.t * 1.2, order === 0 ? (s.A0 / s.k) * 1.2 : 4 * halfLife(order, s.A0, s.k));
  const halves = order === 0 ? [half] : order === 1 ? [half, 2 * half, 3 * half] : [half, 3 * half];
  const c = (t: number) => concAt(order, s.A0, s.k, t);
  const lnTop = Math.log(s.A0);
  const end = Math.max(c(span), 1e-3 * s.A0);
  const straight = ['[A]–t', 'ln[A]–t', '1/[A]–t'][order];
  return (
    <SimFrame
      id="kinetics"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Order" value={s.order} onChange={(o) => set({ order: o })} options={[{ id: '0', label: 'Zero' }, { id: '1', label: 'First' }, { id: '2', label: 'Second' }]} />
          {order === 2 && (
            <p className="slider-note">
              <BeyondSyllabus>Beyond the 2028 syllabus:</BeyondSyllabus> its integrated rate law and half-life are for zero and first order only.
            </p>
          )}
          <Slider label="Starting concentration, [A]₀" value={s.A0} min={0.1} max={5} step={0.1} typedMin={0.001} typedMax={100} unit="mol/L" onChange={(A0) => set({ A0 })} />
          <Slider label="Rate constant, k" value={s.k} min={0.005} max={1} step={0.005} typedMin={1e-6} typedMax={1e3} unit={K_UNITS[order]} onChange={(k) => set({ k })} />
          <Slider label="Time, t" value={s.t} min={0} max={Math.max(100, s.t)} step={0.1} typedMax={1e6} unit="s" onChange={(t) => set({ t })} />
          <Readouts
            items={[
              ['[A] at time t', `${sig(A, 3)} mol/L`],
              ['Half-life t½', `${sig(half, 3)} s`],
              ['Fraction reacted', `${sig((1 - A / s.A0) * 100, 3)}%`],
              ['Straight-line graph', straight],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Rate law" blocks={working(s, order)} />}
    >
      <Graph
        height={220}
        label={`[A] against time, ${order === 0 ? 'a straight fall' : 'a curve'}; half-lives marked. At t = ${sig(s.t, 3)} s, [A] = ${sig(A, 3)} mol/L.`}
        xName="t"
        xUnit="s"
        model={{ x: [0, span], y: [0, s.A0 * 1.08], series: [{ fn: c, color: 'chemistry', label: '[A]', unit: 'mol/L' }], vlines: halves.map((h, i) => ({ x: h, label: i === 0 ? 't½' : undefined, color: 'rule-2' })), markers: [{ x: s.t, y: A, color: 'accent' }], xLabel: 'Time (s)', yLabel: '[A] (mol/L)' }}
      />
      <div className="fbd-row">
        <div>
          <Graph height={170} label={`ln[A] against time: ${order === 1 ? 'straight, slope −k' : 'curved'}.`} xName="t" xUnit="s" model={{ x: [0, span], y: [Math.log(end) - 0.2, lnTop + 0.2], series: [{ fn: (t) => (c(t) > 0 ? Math.log(c(t)) : NaN), color: order === 1 ? 'accent' : 'ink-3', label: 'ln[A]' }], xLabel: 'Time (s)', yLabel: 'ln[A]' }} />
          <p className="slider-note">{order === 1 ? 'Straight: first order (slope −k).' : 'Curved.'}</p>
        </div>
        <div>
          <Graph height={170} label={`1/[A] against time: ${order === 2 ? 'straight, slope k' : 'curved'}.`} xName="t" xUnit="s" model={{ x: [0, span], y: [0, Math.min(1 / end, (1 / s.A0) * 50) * 1.05], series: [{ fn: (t) => (c(t) > 0 ? 1 / c(t) : NaN), color: order === 2 ? 'accent' : 'ink-3', label: '1/[A]' }], xLabel: 'Time (s)', yLabel: '1/[A] (L/mol)' }} />
          <p className="slider-note">{order === 2 ? 'Straight: second order (slope k).' : 'Curved.'}</p>
        </div>
      </div>
      <p className="slider-note">{order === 0 ? 'Straight: [A]–t, zero order (slope −k).' : ''}</p>
    </SimFrame>
  );
}

export default Kinetics;
