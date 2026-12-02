// Projectile motion (v10): the path with the velocity drawn at five points, split into its horizontal
// part (the same everywhere) and its vertical part (shrinking, zero at the top, growing downwards); the
// greatest height and the range marked; θ against 90° − θ; air drag as before; and the working.
import { memo, useMemo, useState } from 'react';
import { Pin, X } from 'lucide-react';
import { useClock, useSimClock, type SimClock } from './kit/clock';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from './kit/Frame';
import { sig, tex, texBase } from './kit/num';
import { useSimState } from './kit/state';
import { Canvas, drawPlot, token, type Series, type Viewport } from './lib/plot';
import { idealTrajectory, positionAt, simulate, type Trajectory } from './lib/projectile';
import { Choice, Legend, Readouts, Slider, Toggle } from './lib/ui';

const SPEC = {
  defaults: { speed: 20, angle: 45, height: 0, g: 9.8, drag: false, k: 0.1, pair: false, arrows: true },
  limits: { speed: [0.1, 500] as const, angle: [0, 90] as const, height: [0, 1000] as const, g: [1, 30] as const, k: [0.01, 2] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: '45', label: 'Greatest range', note: 'On level ground the range u² sin 2θ / g is greatest at θ = 45°, where sin 2θ = 1.', values: { speed: 20, angle: 45, height: 0, drag: false, pair: false } },
  { id: 'pair', label: 'θ and 90° − θ', note: '30° and 60° land at the same point, since sin 2θ is the same for both; the steeper one goes higher and takes longer.', values: { speed: 20, angle: 30, height: 0, drag: false, pair: true } },
  { id: 'horizontal', label: 'Thrown horizontally', note: 'From a height h with θ = 0: T = √(2h/g), and the horizontal speed stays u all the way down.', values: { speed: 10, angle: 0, height: 20, drag: false, pair: false } },
  { id: 'top', label: 'At the top', note: 'At the highest point the vertical velocity is zero; the velocity is u cos θ, horizontal. The acceleration is still g, downwards.', values: { speed: 20, angle: 60, height: 0, drag: false, pair: false, arrows: true } },
  { id: 'drag', label: 'With air drag', note: 'Beyond the syllabus. Drag shortens the range and the path is no longer a parabola: it comes down more steeply.', values: { speed: 30, angle: 45, height: 0, drag: true, k: 0.1, pair: false } },
];

const COMPARE_COLOURS = ['chemistry', 'mathematics', 'computerscience'];

interface Saved {
  label: string;
  trajectory: Trajectory;
  color: string;
}

const n = (v: number) => tex(v, 6);

function working(s: State): WorkingBlock[] {
  const { speed: u, angle: th, height: h, g } = s;
  const r = idealTrajectory({ speed: u, angle: th, height: h, g, drag: 0 });
  const uy = u * Math.sin((th * Math.PI) / 180);
  const ux = u * Math.cos((th * Math.PI) / 180);
  const comps = {
    heading: 'Components of the velocity',
    steps: [
      { tex: `u_x=u\\cos\\theta=${n(u)}\\cos${texBase(th, 6)}^\\circ=${tex(ux, 4)}\\ \\text{m s}^{-1}` },
      { tex: `u_y=u\\sin\\theta=${n(u)}\\sin${texBase(th, 6)}^\\circ=${tex(uy, 4)}\\ \\text{m s}^{-1}` },
      { say: 'uₓ stays the same all the way: nothing acts horizontally. u_y falls by g every second.' },
    ],
  };
  if (h === 0) {
    return [
      comps,
      { heading: 'Time of flight', steps: [{ say: 'It lands when y = 0 again: 0 = u sin θ · T − ½gT², so' }, { tex: `T=\\frac{2u\\sin\\theta}{g}=\\frac{2\\times${n(u)}\\times\\sin${texBase(th, 6)}^\\circ}{${n(g)}}` }, { tex: `T=${tex(r.flightTime, 3)}\\ \\text{s}`, result: true }] },
      { heading: 'Greatest height', steps: [{ say: 'At the top the vertical velocity is zero: 0 = u²sin²θ − 2gH, so' }, { tex: `H=\\frac{u^2\\sin^2\\theta}{2g}=\\frac{${texBase(u, 6)}^2\\times\\sin^2${texBase(th, 6)}^\\circ}{2\\times${n(g)}}` }, { tex: `H=${tex(r.maxHeight, 3)}\\ \\text{m}`, result: true }] },
      { heading: 'Horizontal range', steps: [{ say: 'Range = horizontal speed × time of flight:' }, { tex: `R=u\\cos\\theta\\cdot T=\\frac{u^2\\sin2\\theta}{g}=\\frac{${texBase(u, 6)}^2\\times\\sin${texBase(2 * th, 6)}^\\circ}{${n(g)}}` }, { tex: `R=${tex(r.range, 3)}\\ \\text{m}`, result: true }] },
    ];
  }
  return [
    comps,
    {
      heading: 'Time of flight',
      steps: [
        { say: `It starts ${sig(h, 3)} m up and lands at y = −h. Taking upwards as positive:` },
        { tex: '-h=u\\sin\\theta\\,T-\\tfrac12gT^2' },
        { say: 'Solving this quadratic for the positive root:' },
        { tex: `T=\\frac{u\\sin\\theta+\\sqrt{u^2\\sin^2\\theta+2gh}}{g}=\\frac{${tex(uy, 4)}+\\sqrt{${texBase(uy, 4)}^2+2\\times${n(g)}\\times${n(h)}}}{${n(g)}}` },
        { tex: `T=${tex(r.flightTime, 3)}\\ \\text{s}`, result: true },
      ],
    },
    { heading: 'Greatest height', steps: [{ tex: `H=h+\\frac{u^2\\sin^2\\theta}{2g}=${n(h)}+\\frac{${texBase(uy, 4)}^2}{2\\times${n(g)}}` }, { tex: `H=${tex(r.maxHeight, 3)}\\ \\text{m above the ground}`, result: true }] },
    { heading: 'Horizontal range', steps: [{ tex: `R=u\\cos\\theta\\cdot T=${tex(ux, 4)}\\times${tex(r.flightTime, 4)}` }, { tex: `R=${tex(r.range, 3)}\\ \\text{m}`, result: true }] },
  ];
}

function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, dx: number, dy: number, color: string, dashed = false) {
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = dashed ? 1.5 : 2;
  ctx.setLineDash(dashed ? [4, 3] : []);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + dx, y0 + dy);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = Math.atan2(dy, dx);
  const h = Math.min(8, len * 0.5);
  ctx.beginPath();
  ctx.moveTo(x0 + dx, y0 + dy);
  ctx.lineTo(x0 + dx - h * Math.cos(a - 0.45), y0 + dy - h * Math.sin(a - 0.45));
  ctx.lineTo(x0 + dx - h * Math.cos(a + 0.45), y0 + dy - h * Math.sin(a + 0.45));
  ctx.closePath();
  ctx.fill();
}

function halo(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = "12px 'Atkinson Hyperlegible Next Variable', system-ui, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = token('paper');
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const Path = memo(function Path({ clock, s, trajectory, pairTraj, saved, summary }: { clock: SimClock; s: State; trajectory: Trajectory; pairTraj: Trajectory | null; saved: Saved[]; summary: string }) {
  const { t } = useClock(clock);
  const all = [trajectory, ...(pairTraj ? [pairTraj] : []), ...saved.map((x) => x.trajectory)];
  const maxX = Math.max(...all.map((x) => x.range), 1) * 1.08;
  const maxY = Math.max(...all.map((x) => x.maxHeight), 1) * 1.22;
  const series: Series[] = [...saved.map((x) => ({ points: x.trajectory.points, color: x.color, dash: true })), ...(pairTraj ? [{ points: pairTraj.points, color: 'pencil-4', dash: true }] : []), { points: trajectory.points, color: 'physics' }];
  if (s.drag) series.unshift({ points: simulate({ speed: s.speed, angle: s.angle, height: s.height, g: s.g, drag: 0 }).points, color: 'ink-3', dash: true, width: 1 });
  const [bx, by] = positionAt(trajectory, Math.min(t, trajectory.flightTime));
  return (
    <Canvas
      height={360}
      label={summary}
      draw={(ctx, w, h) => {
        const v: Viewport = drawPlot(ctx, w, h, { x: [0, maxX], y: [0, maxY], series, xLabel: 'Distance (m)', yLabel: 'Height (m)' });
        const ideal = idealTrajectory({ speed: s.speed, angle: s.angle, height: s.height, g: s.g, drag: 0 });
        const tr = s.drag ? trajectory : { ...trajectory, ...ideal };
        // Greatest height and range, marked as a student draws them.
        const topI = trajectory.points.reduce((best, p, i, arr) => (p[1] > arr[best][1] ? i : best), 0);
        const [hx, hy] = trajectory.points[topI];
        ctx.save();
        ctx.strokeStyle = token('accent');
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(v.toPx(hx), v.toPy(hy));
        ctx.lineTo(v.toPx(hx), v.toPy(0));
        ctx.stroke();
        ctx.setLineDash([]);
        const yR = v.toPy(0) - 10;
        arrow(ctx, v.toPx(0) + 2, yR, v.toPx(tr.range) - v.toPx(0) - 4, 0, token('accent'));
        arrow(ctx, v.toPx(tr.range) - 2, yR, -(v.toPx(tr.range) - v.toPx(0) - 4), 0, token('accent'));
        halo(ctx, `R = ${sig(tr.range, 3)} m`, (v.toPx(0) + v.toPx(tr.range)) / 2, yR - 10, token('accent'), 'center');
        halo(ctx, `H = ${sig(tr.maxHeight, 3)} m`, v.toPx(hx) + 6, (v.toPy(hy) + v.toPy(0)) / 2, token('accent'));
        ctx.restore();

        // The velocity at five moments, with its parts: uₓ the same, v_y shrinking then growing downwards.
        if (s.arrows && !s.drag) {
          const th = (s.angle * Math.PI) / 180;
          const ux = s.speed * Math.cos(th);
          const uy = s.speed * Math.sin(th);
          // The same scale as the axes in each direction, so the velocity lies along the path.
          const sx = (v.right - v.left) / maxX;
          const sy = (v.bottom - v.top) / maxY;
          const vEnd = uy - s.g * tr.flightTime;
          const c = 58 / Math.max(Math.hypot(ux * sx, uy * sy), Math.hypot(ux * sx, vEnd * sy), 1e-9);
          for (const f of [0, 0.25, 0.5, 0.75, 1]) {
            const tt = f * tr.flightTime;
            const [x, y] = positionAt(trajectory, tt);
            const px = v.toPx(x);
            const py = v.toPy(y);
            const vy = uy - s.g * tt;
            arrow(ctx, px, py, ux * sx * c, 0, token('pencil-1'), true);
            arrow(ctx, px, py, 0, -vy * sy * c, token('pencil-2'), true);
            arrow(ctx, px, py, ux * sx * c, -vy * sy * c, token('ink'));
          }
        }
        // The ball, where the clock says it is.
        ctx.fillStyle = token('accent');
        ctx.strokeStyle = token('paper');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(v.toPx(bx), v.toPy(by), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }}
    />
  );
});

export function Projectile() {
  const [s, set, reset] = useSimState('projectile', SPEC);
  const [g, setG] = [s.g, (v: number) => set({ g: v })];
  const [saved, setSaved] = useState<Saved[]>([]);
  const params = { speed: s.speed, angle: s.angle, height: s.height, g, drag: s.drag ? s.k : 0 };
  const trajectory = useMemo(() => simulate(params), [s.speed, s.angle, s.height, g, s.drag, s.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const pairTraj = useMemo(() => (s.pair && s.angle !== 45 ? simulate({ ...params, angle: 90 - s.angle }) : null), [s.pair, s.speed, s.angle, s.height, g, s.drag, s.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const ideal = idealTrajectory({ ...params, drag: 0 });
  const shown = s.drag ? trajectory : { ...trajectory, ...ideal };
  const { clock, watch } = useSimClock({ end: trajectory.flightTime, stepSize: trajectory.flightTime / 20 }, `${s.speed}|${s.angle}|${s.height}|${g}|${s.drag}|${s.k}`);
  const summary = `Trajectory: range ${sig(shown.range, 3)} metres, greatest height ${sig(shown.maxHeight, 3)} metres, time of flight ${sig(shown.flightTime, 3)} seconds.`;
  return (
    <SimFrame
      id="projectile"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Launch speed, u" value={s.speed} min={1} max={60} step={0.5} typedMin={0.1} typedMax={500} unit="m/s" onChange={(speed) => set({ speed })} />
          <Slider label="Launch angle, θ" value={s.angle} min={0} max={90} unit="°" onChange={(angle) => set({ angle })} />
          <Slider label="Launch height, h" value={s.height} min={0} max={50} step={0.5} typedMax={1000} unit="m" onChange={(height) => set({ height })} />
          <Choice
            label="Take g as"
            value={g === 9.8 || g === 10 ? String(g) : 'other'}
            onChange={(v) => setG(v === 'other' ? 9.81 : Number(v))}
            options={[
              { id: '9.8', label: '9.8 m s⁻²' },
              { id: '10', label: '10 m s⁻²' },
              { id: 'other', label: 'Other' },
            ]}
          />
          {g !== 9.8 && g !== 10 && <Slider label="Gravity, g" value={g} min={1} max={25} step={0.01} typedMax={30} unit="m/s²" onChange={setG} />}
          <Toggle label="Velocity arrows along the path" checked={s.arrows} onChange={(arrows) => set({ arrows })} />
          <Toggle label="Also show 90° − θ" checked={s.pair} onChange={(pair) => set({ pair })} />
          <Toggle label="Air drag (beyond the syllabus)" checked={s.drag} onChange={(drag) => set({ drag })} />
          {s.drag && <Slider label="Drag rate k (a = −kv)" value={s.k} min={0.01} max={1} step={0.01} typedMax={2} unit="s⁻¹" onChange={(k) => set({ k })} />}
          <Readouts
            items={[
              ['Time of flight T', `${sig(shown.flightTime, 3)} s`],
              ['Greatest height H', `${sig(shown.maxHeight, 3)} m`],
              ['Range R', `${sig(shown.range, 3)} m`],
              ...(s.drag ? ([['Range without drag', `${sig(ideal.range, 3)} m`]] as [string, string][]) : []),
              ...(pairTraj ? ([[`Range at ${90 - s.angle}°`, `${sig(pairTraj.range, 3)} m`]] as [string, string][]) : []),
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-line" disabled={saved.length >= COMPARE_COLOURS.length} onClick={() => setSaved((list) => [...list, { label: `${s.speed} m/s at ${s.angle}°${s.drag ? ', drag' : ''}`, trajectory, color: COMPARE_COLOURS[list.length] }])}>
              <Pin size={15} aria-hidden /> Keep to compare
            </button>
            {saved.length > 0 && (
              <button type="button" className="btn btn-quiet" onClick={() => setSaved([])}>
                <X size={15} aria-hidden /> Clear
              </button>
            )}
          </div>
        </>
      }
      below={<ShowWorking title="Projectile motion" blocks={working(s)} note={s.drag ? 'The working is for the same launch without air drag, which is what ISC asks.' : `Taking g = ${g} m s⁻² and no air resistance.`} />}
    >
      <div ref={watch}>
        <Path clock={clock} s={s} trajectory={trajectory} pairTraj={pairTraj} saved={saved} summary={summary} />
      </div>
      <Legend
        items={[
          { label: `Now: ${s.speed} m/s at ${s.angle}°`, color: 'physics' },
          ...(pairTraj ? [{ label: `${90 - s.angle}°, the same speed`, color: 'pencil-4', dash: true }] : []),
          ...(s.drag ? [{ label: 'Same launch without drag', color: 'ink-3', dash: true }] : []),
          ...(s.arrows && !s.drag ? [{ label: 'Velocity v', color: 'ink' }, { label: 'Horizontal part uₓ, the same', color: 'pencil-1', dash: true }, { label: 'Vertical part v_y', color: 'pencil-2', dash: true }] : []),
          ...saved.map((x) => ({ label: x.label, color: x.color, dash: true })),
        ]}
      />
      <AnimControls clock={clock} label="Flight" />
    </SimFrame>
  );
}
