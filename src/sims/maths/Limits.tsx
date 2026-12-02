// Limits (v10): the function near the point with x closing in from each side, a table of values from
// the left and the right, the left and right limits, "the limit does not exist" when they differ, and
// the working for the standard ISC forms.
import { LIMITS } from '../calc/maths';
import { token } from '../lib/plot';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig } from '../kit/num';
import { useSimState } from '../kit/state';
import { Equation, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { lim: 'sinx', h: 0.5 },
  choices: { lim: LIMITS.map((l) => l.id) },
  limits: { h: [0.0001, 2] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'sinx', label: 'sin x / x', note: 'At x = 0 it is 0/0, undefined; but as x → 0 from either side the values close in on 1.', values: { lim: 'sinx', h: 0.5 } },
  { id: 'factor', label: 'Cancel a factor', note: '(x² − 4)/(x − 2) is x + 2 everywhere except x = 2, where it has a hole. The limit is 4.', values: { lim: 'factor', h: 0.5 } },
  { id: 'abs', label: 'Left ≠ right', note: '|x|/x is −1 on the left and +1 on the right: the one-sided limits differ, so the limit does not exist.', values: { lim: 'abs', h: 0.5 } },
  { id: 'recip', label: '1/x: unbounded', note: 'Near 0, 1/x grows without bound, to −∞ on the left and +∞ on the right: no limit.', values: { lim: 'recip', h: 0.5 } },
];

const fmtL = (v: number | null) => (v == null ? '—' : v === Infinity ? '+∞' : v === -Infinity ? '−∞' : sig(v, 4));

export function Limits() {
  const [s, set, reset] = useSimState('limits', SPEC);
  const c = LIMITS.find((l) => l.id === s.lim) ?? LIMITS[0];
  const exists = c.left != null && c.right != null && Number.isFinite(c.left) && c.left === c.right;
  const span = 2.5;
  const ys: number[] = [];
  for (let i = 0; i <= 200; i++) {
    const x = c.a - span + (2 * span * i) / 200;
    const y = c.f(x);
    if (Number.isFinite(y)) ys.push(y);
  }
  const lo = Math.max(-6, Math.min(...ys, c.left ?? 0));
  const hi = Math.min(6, Math.max(...ys, c.right ?? 0));
  const pad = (hi - lo) * 0.15 + 0.3;
  const steps = [0.1, 0.01, 0.001, 0.0001];
  const blocks: WorkingBlock[] = [
    {
      heading: 'Working',
      steps: [
        { say: `Putting x = ${c.a} straight in gives ${c.form}, which has no value: so look at x close to ${c.a}.` },
        ...c.steps.map((t) => ({ tex: t })),
        { say: exists ? `Left limit = right limit = ${fmtL(c.left)}, so the limit is ${fmtL(c.left)}.` : `Left limit ${fmtL(c.left)}, right limit ${fmtL(c.right)}: they differ (or are infinite), so the limit does not exist.` },
      ],
    },
  ];
  return (
    <SimFrame
      id="limits"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="lim-case">
              Limit
            </label>
            <select id="lim-case" className="field" value={c.id} onChange={(e) => set({ lim: e.target.value })}>
              {LIMITS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <Equation latex={c.tex} />
          <Slider label="Distance from the point, h" value={s.h} min={0.01} max={2} step={0.01} typedMin={0.0001} typedMax={2} onChange={(h) => set({ h })} note="Shrink it to see both sides close in." />
          <Readouts
            items={[
              [`f(${sig(c.a - s.h, 4)})`, fmtL(c.f(c.a - s.h))],
              [`f(${sig(c.a + s.h, 4)})`, fmtL(c.f(c.a + s.h))],
              ['Left-hand limit', fmtL(c.left)],
              ['Right-hand limit', fmtL(c.right)],
            ]}
          />
          <p className="sim-verdict" role="status">
            {exists ? `The limit is ${fmtL(c.left)}.` : 'The limit does not exist.'}
          </p>
        </>
      }
      below={<ShowWorking title="Limits" blocks={blocks} />}
    >
      <Graph
        height={280}
        label={`The function near x = ${c.a}, with points at x = ${sig(c.a - s.h, 3)} and ${sig(c.a + s.h, 3)} closing in. ${exists ? `Both sides approach ${fmtL(c.left)}.` : 'The two sides do not approach the same value.'}`}
        xName="x"
        model={{
          x: [c.a - span, c.a + span],
          y: [lo - pad, hi + pad],
          series: [{ fn: (x) => (Math.abs(x - c.a) < 1e-9 ? NaN : c.f(x)), color: 'mathematics', label: 'f' }],
          vlines: [{ x: c.a, label: `x = ${c.a}`, color: 'ink-3' }],
          markers: [
            { x: c.a - s.h, y: c.f(c.a - s.h), color: 'pencil-1', label: 'from the left', side: 'left' as const },
            { x: c.a + s.h, y: c.f(c.a + s.h), color: 'pencil-3', label: 'from the right', side: 'right' as const },
          ].filter((m) => Number.isFinite(m.y) && m.y > lo - pad && m.y < hi + pad),
          xLabel: 'x',
          yLabel: 'f(x)',
        }}
        draw={(ctx, v) => {
          // An open circle where the function has no value.
          for (const L of [c.left, c.right]) {
            if (L == null || !Number.isFinite(L)) continue;
            ctx.fillStyle = token('paper');
            ctx.strokeStyle = token('mathematics');
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(v.toPx(c.a), v.toPy(L), 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }}
      />
      <p className="slider-note">The open circle marks the value the function approaches but never takes at x = {c.a}.</p>
      <div className="table-scroll mt-2" tabIndex={0} role="region" aria-label="Values from the left and from the right">
        <table className="trace-table">
          <thead>
            <tr>
              <th>x (left)</th>
              <th>f(x)</th>
              <th>x (right)</th>
              <th>f(x)</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((h) => (
              <tr key={h}>
                <td>{sig(c.a - h, 5)}</td>
                <td>{fmtL(c.f(c.a - h))}</td>
                <td>{sig(c.a + h, 5)}</td>
                <td>{fmtL(c.f(c.a + h))}</td>
              </tr>
            ))}
            <tr>
              <td>→ {c.a}</td>
              <td>{fmtL(c.left)}</td>
              <td>→ {c.a}</td>
              <td>{fmtL(c.right)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </SimFrame>
  );
}

export default Limits;
