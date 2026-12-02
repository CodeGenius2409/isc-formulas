// The derivative (v10): f with a tangent you move by dragging on the graph, its slope, f′ drawn below
// (shaded where f′ > 0 so f is increasing, hatched where it is decreasing), the turning points marked,
// first principles for the simple functions, and the rule (product, quotient, chain) used.
import { CALC_FNS } from '../calc/maths';
import { roots } from '../lib/calculus';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texSub } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { fn: 'cubic', x: 0.5 },
  choices: { fn: CALC_FNS.map((f) => f.id) },
  limits: { x: [-10, 10] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'turn', label: 'A turning point', note: 'At x = 1 the tangent to x³ − 3x is flat: f′(1) = 0, a local minimum (f′ goes from − to +).', values: { fn: 'cubic', x: 1 } },
  { id: 'principles', label: 'x² from first principles', note: 'The slope of the chord, 2x + h, becomes 2x as h → 0.', values: { fn: 'x2', x: 1.5 } },
  { id: 'product', label: 'Product rule', note: 'x sin x: (uv)′ = u′v + uv′ = sin x + x cos x.', values: { fn: 'xsin', x: 2 } },
  { id: 'chain', label: 'Chain rule', note: 'sin 2x: the inside, 2x, changes twice as fast as x, so the slope doubles: 2 cos 2x.', values: { fn: 'sin2x', x: 0.4 } },
];

function domainOf(id: string): [number, number] {
  return CALC_FNS.find((f) => f.id === id)?.domain ?? [-4, 4];
}

function turning(id: string) {
  const fn = CALC_FNS.find((f) => f.id === id)!;
  const [a, b] = domainOf(id);
  return roots(fn.df, a, b).map((x) => {
    const h = 1e-4;
    const dd = (fn.df(x + h) - fn.df(x - h)) / (2 * h);
    return { x, y: fn.f(x), kind: dd > 1e-6 ? 'minimum' : dd < -1e-6 ? 'maximum' : 'neither' };
  });
}

function working(s: State): WorkingBlock[] {
  const fn = CALC_FNS.find((f) => f.id === s.fn)!;
  const y0 = fn.f(s.x);
  const m = fn.df(s.x);
  const blocks: WorkingBlock[] = [];
  if (fn.principles) blocks.push({ heading: 'From first principles', steps: [{ tex: `f'(x)=\\lim_{h\\to0}\\frac{f(x+h)-f(x)}{h}` }, ...fn.principles.map((t) => ({ tex: t }) as Step), { tex: `f'(x)=${fn.dfTex}`, result: true }] });
  blocks.push({ heading: 'By the rules', steps: [...fn.rule.map((t) => ({ tex: t }) as Step), { tex: `\\frac{d}{dx}\\left(${fn.tex}\\right)=${fn.dfTex}`, result: true }] });
  blocks.push({
    heading: `At x = ${sig(s.x, 3)}`,
    steps: [
      { tex: `f(${tex(s.x, 3)})=${tex(y0, 4)},\\qquad f'(${tex(s.x, 3)})=${tex(m, 4)}` },
      { say: 'The tangent has that slope and passes through the point:' },
      { tex: `y-${texSub(y0, 4)}=${tex(m, 4)}\\,(x-${texSub(s.x, 3)})`, result: true },
      { say: Math.abs(m) < 1e-9 ? 'f′ = 0: a stationary point.' : m > 0 ? 'f′ > 0: f is increasing here.' : 'f′ < 0: f is decreasing here.' },
    ],
  });
  const tps = turning(s.fn);
  if (tps.length) blocks.push({ heading: 'Turning points in view', steps: tps.slice(0, 4).map((t) => ({ tex: `f'(x)=0\\ \\text{at}\\ x=${tex(t.x, 4)}:\\ \\text{local ${t.kind}},\\ f=${tex(t.y, 4)}` }) as Step) });
  return blocks;
}

export function DerivativeTool() {
  const [s, set, reset] = useSimState('derivative', SPEC);
  const fn = CALC_FNS.find((f) => f.id === s.fn) ?? CALC_FNS[0];
  const [a, b] = domainOf(fn.id);
  const x = Math.min(b, Math.max(a, s.x));
  const y0 = fn.f(x);
  const m = fn.df(x);
  const ys: number[] = [];
  const dys: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const t = a + ((b - a) * i) / 200;
    ys.push(fn.f(t));
    dys.push(fn.df(t));
  }
  const range = (v: number[]) => {
    const lo = Math.max(-12, Math.min(...v));
    const hi = Math.min(12, Math.max(...v));
    const pad = (hi - lo) * 0.12 + 0.3;
    return [lo - pad, hi + pad] as [number, number];
  };
  const tps = turning(fn.id);
  return (
    <SimFrame
      id="derivative"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="der-fn">
              Function
            </label>
            <select id="der-fn" className="field" value={fn.id} onChange={(e) => set({ fn: e.target.value, x: Math.min(domainOf(e.target.value)[1], Math.max(domainOf(e.target.value)[0], s.x)) })}>
              {CALC_FNS.map((f) => (
                <option key={f.id} value={f.id}>
                  f(x) = {f.label}
                </option>
              ))}
            </select>
          </div>
          <Slider label="Point of contact, x" value={x} min={a} max={b} step={0.01} typedMin={a} typedMax={b} onChange={(v) => set({ x: v })} note="Or press and drag on either graph." />
          <Readouts
            items={[
              ['f(x)', sig(y0, 4)],
              ['Slope f′(x)', sig(m, 4)],
              ['Turning points', tps.length ? tps.map((t) => `${t.kind === 'minimum' ? 'min' : t.kind === 'maximum' ? 'max' : 'stationary'} at x = ${sig(t.x, 3)}`).join('; ') : 'none in view'],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Derivative" blocks={working({ ...s, x })} />}
    >
      <Graph
        height={260}
        label={`y = ${fn.label} with its tangent at x = ${sig(x, 3)}, slope ${sig(m, 3)}.`}
        xName="x"
        onPick={(v) => set({ x: Math.round(v * 100) / 100 })}
        model={{
          x: [a, b],
          y: range(ys),
          series: [
            { fn: fn.f, color: 'mathematics', label: 'f' },
            { fn: (t) => y0 + m * (t - x), color: 'accent', width: 1.5, label: 'tangent' },
          ],
          markers: [{ x, y: y0, color: 'accent' }, ...tps.map((t) => ({ x: t.x, y: t.y, label: t.kind === 'neither' ? 'stationary' : `local ${t.kind}`, color: 'ink' }))],
          xLabel: 'x',
          yLabel: 'f(x)',
        }}
      />
      <Graph
        height={200}
        label={`The derivative f′(x): above the axis where f increases, below where it decreases. At x = ${sig(x, 3)}, f′ = ${sig(m, 3)}.`}
        xName="x"
        onPick={(v) => set({ x: Math.round(v * 100) / 100 })}
        model={{
          x: [a, b],
          y: range(dys),
          series: [{ fn: fn.df, color: 'pencil-4', label: 'f′' }],
          signedAreas: [{ fn: fn.df, a, b, color: 'pencil-4' }],
          markers: [{ x, y: m, color: 'accent' }],
          xLabel: 'x',
          yLabel: "f'(x)",
        }}
      />
      <p className="slider-note">Lower graph: solid where f′ &gt; 0 (f increasing), hatched where f′ &lt; 0 (f decreasing).</p>
    </SimFrame>
  );
}

export default DerivativeTool;
