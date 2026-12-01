// The definite integral (v10): the area under a curve shaded, solid above the axis and hatched below,
// with the signed integral and the total area; Riemann rectangles whose sum closes in on the integral
// as n grows; the area between two curves; and the working, antiderivative then limits.
import { CALC_FNS } from '../calc/maths';
import { integrate } from '../lib/calculus';
import { token } from '../lib/plot';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texSub } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const FNS = CALC_FNS.filter((f) => f.F);

const SPEC = {
  defaults: { fn: 'x2', a: 0, b: 2, mode: 'area', n: 8, rule: 'left', g: 'cubic' },
  choices: { fn: FNS.map((f) => f.id), g: FNS.map((f) => f.id), mode: ['area', 'riemann', 'between'] as const, rule: ['left', 'right', 'mid'] as const },
  limits: { a: [-10, 10] as const, b: [-10, 10] as const, n: [1, 500] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'x2', label: '∫₀² x² dx', note: '[x³/3] from 0 to 2 = 8/3 ≈ 2.67.', values: { mode: 'area', fn: 'x2', a: 0, b: 2 } },
  { id: 'sin', label: '∫ sin x over a whole wave', note: 'From 0 to 2π the area above cancels the area below: the integral is 0, though the total area is 4.', values: { mode: 'area', fn: 'sin', a: 0, b: 6.2832 } },
  { id: 'riemann', label: 'Rectangles closing in', note: 'With 8 left rectangles the sum undershoots; raise n and it closes in on 8/3.', values: { mode: 'riemann', fn: 'x2', a: 0, b: 2, n: 8, rule: 'left' } },
  { id: 'between', label: 'Between two curves', note: 'Between x² and x³ − 3x from 0 to 2: integrate the top minus the bottom.', values: { mode: 'between', fn: 'x2', g: 'cubic', a: 0, b: 2 } },
];

function riemann(f: (x: number) => number, a: number, b: number, n: number, rule: string): number {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + h * (i + (rule === 'left' ? 0 : rule === 'right' ? 1 : 0.5)));
  return s * h;
}

function working(s: State): WorkingBlock[] {
  const fn = FNS.find((f) => f.id === s.fn) ?? FNS[0];
  const F = fn.F!;
  const val = F(s.b) - F(s.a);
  const blocks: WorkingBlock[] = [
    {
      heading: 'Antiderivative, then the limits',
      steps: [
        { tex: `\\int ${fn.tex}\\,dx=${fn.FTex}+C` },
        { tex: `\\int_{${tex(s.a, 3)}}^{${tex(s.b, 3)}}${fn.tex}\\,dx=\\Big[${fn.FTex}\\Big]_{${tex(s.a, 3)}}^{${tex(s.b, 3)}}=${texSub(F(s.b), 4)}-${texSub(F(s.a), 4)}` },
        { tex: `=${tex(val, 4)}`, result: true },
      ],
    },
  ];
  if (s.mode === 'area') {
    const total = integrate((x) => Math.abs(fn.f(x)), s.a, s.b);
    blocks.push({ heading: 'Area, counting every part as positive', steps: [{ say: 'Parts below the axis count negative in the integral; for the area, take each part’s size.' }, { tex: `\\text{Area}=\\int_{${tex(s.a, 3)}}^{${tex(s.b, 3)}}|f(x)|\\,dx=${tex(total, 4)}` }] });
  }
  if (s.mode === 'riemann') {
    const sum = riemann(fn.f, s.a, s.b, s.n, s.rule);
    blocks.push({ heading: 'The rectangles', steps: [{ tex: `h=\\frac{b-a}{n}=\\frac{${tex(s.b, 3)}-${texSub(s.a, 3)}}{${s.n}}=${tex((s.b - s.a) / s.n, 4)}` }, { tex: `\\sum_{i}h\\,f(x_i)=${tex(sum, 5)}\\quad(\\text{${s.rule} ends})` }, { say: `Off by ${sig(Math.abs(sum - val), 3)}; the error shrinks as n grows, and the limit of the sum is the integral.` }] });
  }
  if (s.mode === 'between') {
    const g = FNS.find((f) => f.id === s.g) ?? FNS[1];
    const area = integrate((x) => Math.abs(fn.f(x) - g.f(x)), s.a, s.b);
    const steps: Step[] = [{ tex: `\\text{Area}=\\int_{${tex(s.a, 3)}}^{${tex(s.b, 3)}}\\left|\\left(${fn.tex}\\right)-\\left(${g.tex}\\right)\\right|dx` }, { say: 'Integrate the upper curve minus the lower; where they cross, split the interval.' }, { tex: `=\\Big[${fn.FTex}-\\left(${g.FTex}\\right)\\Big]\\ \\text{on each part}=${tex(area, 4)}`, result: true }];
    blocks.push({ heading: 'Area between the curves', steps });
  }
  return blocks;
}

export function IntegralTool() {
  const [s, set, reset] = useSimState('integral', SPEC);
  const fn = FNS.find((f) => f.id === s.fn) ?? FNS[0];
  const g = FNS.find((f) => f.id === s.g) ?? FNS[1];
  const lo = fn.domain?.[0] ?? -4;
  const hi = fn.domain?.[1] ?? 7;
  const a = Math.max(lo, Math.min(s.a, s.b));
  const b = Math.min(hi, Math.max(s.a, s.b));
  const st = { ...s, a, b };
  const val = fn.F!(b) - fn.F!(a);
  const x0 = Math.min(a, 0) - 0.5;
  const x1 = Math.max(b, 1) + 0.5;
  const sample = Array.from({ length: 101 }, (_, i) => x0 + ((x1 - x0) * i) / 100);
  const ys = sample.flatMap((x) => [fn.f(x), ...(s.mode === 'between' ? [g.f(x)] : [])]).filter(Number.isFinite);
  const yLo = Math.max(-15, Math.min(0, ...ys));
  const yHi = Math.min(15, Math.max(0, ...ys));
  const pad = (yHi - yLo) * 0.1 + 0.2;
  const sum = riemann(fn.f, a, b, Math.round(s.n), s.rule);
  return (
    <SimFrame
      id="integral"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'area', label: 'Area under' }, { id: 'riemann', label: 'Rectangles' }, { id: 'between', label: 'Between two curves' }]} />
          <div>
            <label className="lbl" htmlFor="int-fn">
              {s.mode === 'between' ? 'Upper curve f(x)' : 'f(x)'}
            </label>
            <select id="int-fn" className="field" value={fn.id} onChange={(e) => set({ fn: e.target.value })}>
              {FNS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          {s.mode === 'between' && (
            <div>
              <label className="lbl" htmlFor="int-g">
                Other curve g(x)
              </label>
              <select id="int-g" className="field" value={g.id} onChange={(e) => set({ g: e.target.value })}>
                {FNS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Slider label="Lower limit, a" value={s.a} min={-4} max={7} step={0.05} typedMin={-10} typedMax={10} onChange={(v) => set({ a: v })} />
          <Slider label="Upper limit, b" value={s.b} min={-4} max={7} step={0.05} typedMin={-10} typedMax={10} onChange={(v) => set({ b: v })} />
          {s.mode === 'riemann' && (
            <>
              <Slider label="Rectangles, n" value={s.n} min={1} max={100} step={1} typedMax={500} onChange={(n) => set({ n: Math.round(n) })} />
              <Choice label="Height from the" value={s.rule} onChange={(rule) => set({ rule })} options={[{ id: 'left', label: 'Left end' }, { id: 'mid', label: 'Middle' }, { id: 'right', label: 'Right end' }]} />
            </>
          )}
          <Readouts
            items={[
              ['Integral (signed)', sig(val, 4)],
              ...(s.mode === 'area' ? ([['Total area', sig(integrate((x) => Math.abs(fn.f(x)), a, b), 4)]] as [string, string][]) : []),
              ...(s.mode === 'riemann' ? ([['Sum of rectangles', sig(sum, 4)], ['Error', sig(sum - val, 3)]] as [string, string][]) : []),
              ...(s.mode === 'between' ? ([['Area between', sig(integrate((x) => Math.abs(fn.f(x) - g.f(x)), a, b), 4)]] as [string, string][]) : []),
            ]}
          />
        </>
      }
      below={<ShowWorking title="Definite integral" blocks={working(st)} />}
    >
      <Graph
        height={300}
        label={`y = ${fn.label} from x = ${sig(a, 3)} to ${sig(b, 3)}; the integral is ${sig(val, 3)}.`}
        xName="x"
        model={{
          x: [x0, x1],
          y: [yLo - pad, yHi + pad],
          series: [{ fn: fn.f, color: 'mathematics', label: 'f' }, ...(s.mode === 'between' ? [{ fn: g.f, color: 'pencil-3', label: 'g', dash: true }] : [])],
          signedAreas: s.mode === 'area' ? [{ fn: fn.f, a, b, color: 'mathematics' }] : [],
          vlines: [
            { x: a, label: 'a', color: 'ink-3' },
            { x: b, label: 'b', color: 'ink-3' },
          ],
          xLabel: 'x',
          yLabel: 'y',
        }}
        draw={(ctx, v) => {
          if (s.mode === 'riemann') {
            const n = Math.round(s.n);
            const h = (b - a) / n;
            ctx.strokeStyle = token('accent');
            ctx.fillStyle = token('accent');
            ctx.lineWidth = 1;
            for (let i = 0; i < n; i++) {
              const xl = a + h * i;
              const xs = xl + h * (s.rule === 'left' ? 0 : s.rule === 'right' ? 1 : 0.5);
              const y = fn.f(xs);
              const top = v.toPy(Math.max(0, y));
              const bottom = v.toPy(Math.min(0, y));
              ctx.globalAlpha = 0.18;
              ctx.fillRect(v.toPx(xl), top, v.toPx(xl + h) - v.toPx(xl), bottom - top);
              ctx.globalAlpha = 1;
              if (n <= 60) ctx.strokeRect(v.toPx(xl), top, v.toPx(xl + h) - v.toPx(xl), bottom - top);
            }
          }
          if (s.mode === 'between') {
            ctx.fillStyle = token('accent');
            ctx.globalAlpha = 0.2;
            ctx.beginPath();
            const N = 120;
            for (let i = 0; i <= N; i++) {
              const x = a + ((b - a) * i) / N;
              const px = v.toPx(x);
              const py = v.toPy(fn.f(x));
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            for (let i = N; i >= 0; i--) {
              const x = a + ((b - a) * i) / N;
              ctx.lineTo(v.toPx(x), v.toPy(g.f(x)));
            }
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }}
      />
      {s.mode === 'area' && <p className="slider-note">Solid: above the axis (counts +). Hatched: below the axis (counts −).</p>}
      {s.mode === 'riemann' && (
        <div className="table-scroll mt-2" tabIndex={0} role="region" aria-label="The sum as n grows">
          <table className="trace-table">
            <thead>
              <tr>
                <th>n</th>
                <th>Sum</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {[4, 8, 16, 32, 64, 128].map((n) => {
                const v = riemann(fn.f, a, b, n, s.rule);
                return (
                  <tr key={n} style={n === Math.round(s.n) ? { fontWeight: 700 } : undefined}>
                    <td>{n}</td>
                    <td>{sig(v, 5)}</td>
                    <td>{sig(v - val, 3)}</td>
                  </tr>
                );
              })}
              <tr>
                <td>∞</td>
                <td>{sig(val, 5)}</td>
                <td>0</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </SimFrame>
  );
}

export default IntegralTool;
