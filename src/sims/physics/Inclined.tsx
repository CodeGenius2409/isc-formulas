// The inclined plane (v10): a block on a rough slope with its free-body diagram drawn on it (mg, N,
// friction, an optional push F, and mg sin θ and mg cos θ dashed), friction turning with the motion,
// the angle of repose on the angle slider, the motion played with its true acceleration, and the working.
import { memo } from 'react';
import { slope, slidesFromRest, type SlopeMotion, type SlopeResult } from '../calc/mechanics';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { AngleArc, Arrow, dir, ForceArrows, Label, type Force } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider, Toggle } from '../lib/ui';

const SPEC = {
  defaults: { deg: 30, mu: 0.2, m: 2, motion: 'down', u: 0, F: 0, phi: 0, g: 9.8, parts: true },
  choices: { motion: ['down', 'up', 'rest'] as const },
  limits: { deg: [0, 80] as const, mu: [0, 2] as const, m: [0.1, 500] as const, u: [0, 50] as const, F: [0, 5000] as const, phi: [0, 80] as const, g: [1, 30] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'smooth', label: 'Smooth slope', note: 'No friction: a = g sin θ, the same for any mass.', values: { deg: 30, mu: 0, motion: 'down', u: 0, F: 0 } },
  { id: 'repose', label: 'Too rough to slide', note: 'tan θ < μ: static friction holds the block. It would start to slide at the angle of repose, tan⁻¹ μ.', values: { deg: 30, mu: 0.6, motion: 'down', u: 0, F: 0 } },
  { id: 'projected', label: 'Projected up', note: 'Going up, friction and mg sin θ both act down the slope: it slows at g(sin θ + μ cos θ) and stops.', values: { deg: 30, mu: 0.2, motion: 'up', u: 6, F: 0 } },
  { id: 'pull', label: 'Pulled up', note: 'A pull along the slope larger than mg sin θ + μN makes the block speed up the slope.', values: { deg: 30, mu: 0.2, m: 2, motion: 'up', u: 0.5, F: 20, phi: 0 } },
  { id: 'hold', label: 'Held by friction', note: 'At rest, friction is only as large as it needs to be, up to μN: here it makes up what F does not.', values: { deg: 40, mu: 0.3, m: 2, motion: 'rest', u: 0, F: 6, phi: 0 } },
];

/** The slope in metres, for the motion. */
const LENGTH = 2.5;
const MARGIN = 0.7;

interface Motion {
  /** The forces as they act now: from rest, or moving the chosen way. */
  r: SlopeResult;
  /** Signed velocity up the slope at the start, and acceleration. */
  v0: number;
  a: number;
  start: number;
  end: number;
  /** When it stops, if it does before the edge. */
  stops: number | null;
}

function motionOf(s: State): Motion {
  const base = { deg: s.deg, mu: s.mu, m: s.m, g: s.g, F: s.F, phi: s.phi };
  const fromRest = slope({ ...base, motion: 'rest' });
  const moving = s.motion !== 'rest' && s.u > 0;
  const r = moving ? slope({ ...base, motion: s.motion as SlopeMotion }) : fromRest;
  const v0 = moving ? (s.motion === 'up' ? s.u : -s.u) : 0;
  const a = r.moving ? r.a : 0;
  const goingUp = v0 > 0 || (v0 === 0 && a > 0);
  const start = goingUp ? MARGIN : LENGTH * 0.72;
  let stops: number | null = null;
  if (v0 !== 0 && a !== 0 && Math.sign(a) !== Math.sign(v0)) stops = -v0 / a;
  // When it reaches an end of the drawn slope.
  const target = (v0 > 0 || (v0 === 0 && a > 0) ? LENGTH * 0.88 : MARGIN) - start;
  let edge = Infinity;
  if (Math.abs(a) < 1e-12) edge = v0 !== 0 ? target / v0 : Infinity;
  else {
    const disc = v0 * v0 + 2 * a * target;
    if (disc >= 0) {
      const roots = [(-v0 + Math.sqrt(disc)) / a, (-v0 - Math.sqrt(disc)) / a].filter((t) => t > 1e-9);
      if (roots.length) edge = Math.min(...roots);
    }
  }
  let end = Math.min(edge, stops ?? Infinity, 8);
  if (!Number.isFinite(end) || end <= 0) end = 2;
  return { r, v0, a, start, end, stops: stops != null && stops <= edge ? stops : null };
}

const n = (v: number) => tex(v, 6);
const N3 = (v: number) => tex(v, 3);
const AU = '\\ \\text{m s}^{-2}';

function working(s: State, mo: Motion): WorkingBlock[] {
  const { deg, mu, m, g, F, phi } = s;
  const r = mo.r;
  const hasF = F > 0;
  const resolve: Step[] = [
    { say: 'Resolve the weight along and across the slope:' },
    { tex: `mg\\sin\\theta=${n(m)}\\times${n(g)}\\times\\sin${texBase(deg, 6)}^\\circ=${N3(r.along)}\\ \\text{N}` },
    { tex: `mg\\cos\\theta=${n(m)}\\times${n(g)}\\times\\cos${texBase(deg, 6)}^\\circ=${N3(r.across)}\\ \\text{N}` },
    hasF
      ? { say: 'Nothing moves across the slope, so N balances mg cos θ less the part of F that lifts the block:', tex: `N=mg\\cos\\theta-F\\sin\\phi=${N3(r.across)}-${n(F)}\\sin${texBase(phi, 6)}^\\circ=${N3(r.N)}\\ \\text{N}` }
      : { say: 'Nothing moves across the slope, so', tex: `N=mg\\cos\\theta=${N3(r.N)}\\ \\text{N}` },
    { say: 'The most friction can be:', tex: `\\mu N=${n(mu)}\\times${N3(r.N)}=${N3(r.limit)}\\ \\text{N}` },
  ];
  const along = hasF ? `F\\cos\\phi-mg\\sin\\theta` : `-mg\\sin\\theta`;
  const blocks: WorkingBlock[] = [{ heading: 'Forces', steps: resolve }];
  const movingStart = s.motion !== 'rest' && s.u > 0;

  if (!movingStart) {
    // From rest: does friction hold it?
    const need = r.needed;
    const steps: Step[] = [
      hasF ? { say: 'Without friction, the force along the slope (up the slope positive) would be', tex: `F\\cos\\phi-mg\\sin\\theta=${n(F)}\\cos${texBase(phi, 6)}^\\circ-${N3(r.along)}=${N3(-need)}\\ \\text{N}` } : { say: 'Without friction, mg sin θ would pull it down the slope.' },
      { say: 'To stay at rest, friction would have to be', tex: `f=${N3(Math.abs(need))}\\ \\text{N}\\ ${Math.abs(need) < 1e-9 ? '' : need > 0 ? '\\text{up the slope}' : '\\text{down the slope}'}` },
    ];
    if (!hasF && s.F === 0) steps.push({ say: `Equivalently, compare tan θ with μ: tan ${sig(deg, 3)}° = ${sig(Math.tan((deg * Math.PI) / 180), 3)} ${slidesFromRest(deg, mu) ? '>' : '≤'} μ = ${sig(mu, 3)}.` });
    if (!r.moving) {
      steps.push({ say: 'This is no more than μN, so static friction holds it:', tex: `a=0,\\quad f=${N3(Math.abs(need))}\\ \\text{N}`, result: true });
      return [...blocks, { heading: 'Does it move?', steps }];
    }
    const down = r.a < 0;
    steps.push({ say: `This is more than μN, so it slides ${down ? 'down' : 'up'} the slope, with friction μN ${down ? 'up' : 'down'} the slope.` });
    blocks.push({ heading: 'Does it move?', steps });
    blocks.push({
      heading: 'Acceleration',
      steps: [
        { say: `Newton's second law along the slope, taking ${down ? 'down' : 'up'} the slope as positive:` },
        down
          ? { tex: hasF ? `ma=mg\\sin\\theta-F\\cos\\phi-\\mu N` : `ma=mg\\sin\\theta-\\mu mg\\cos\\theta\\ \\Rightarrow\\ a=g(\\sin\\theta-\\mu\\cos\\theta)` }
          : { tex: `ma=F\\cos\\phi-mg\\sin\\theta-\\mu N` },
        hasF ? { tex: `a=\\frac{${down ? `${N3(r.along)}-${n(F)}\\cos${texBase(phi, 6)}^\\circ-${N3(r.limit)}` : `${n(F)}\\cos${texBase(phi, 6)}^\\circ-${N3(r.along)}-${N3(r.limit)}`}}{${n(m)}}` } : { tex: `a=${n(g)}(\\sin${texBase(deg, 6)}^\\circ-${n(mu)}\\cos${texBase(deg, 6)}^\\circ)` },
        { tex: `a=${N3(Math.abs(r.a))}${AU}\\ \\text{${down ? 'down' : 'up'} the slope}`, result: true },
      ],
    });
    return blocks;
  }

  const up = s.motion === 'up';
  const steps: Step[] = [
    { say: `The block is moving ${up ? 'up' : 'down'} the slope at ${sig(s.u, 3)} m/s, so kinetic friction μN acts ${up ? 'down' : 'up'} the slope, against the motion.` },
    { say: `Newton's second law along the slope, taking up the slope as positive:` },
    { tex: `ma=${along}${up ? '-' : '+'}\\mu N` },
    { tex: `a=\\frac{${hasF ? `${n(F)}\\cos${texBase(phi, 6)}^\\circ` : ''}-${N3(r.along)}${up ? '-' : '+'}${N3(r.limit)}}{${n(m)}}=${N3(r.a)}${AU}` },
  ];
  if (!hasF && up) steps.splice(3, 0, { say: 'With no push, this is a deceleration of g(sin θ + μ cos θ):', tex: `a=-${n(g)}(\\sin${texBase(deg, 6)}^\\circ+${n(mu)}\\cos${texBase(deg, 6)}^\\circ)` });
  const signWord = r.a > 0 ? 'up' : 'down';
  steps.push({ tex: `|a|=${N3(Math.abs(r.a))}${AU}\\ \\text{${signWord} the slope}`, result: true });
  blocks.push({ heading: 'Acceleration', steps });
  if (mo.stops != null) {
    const dec = Math.abs(r.a);
    blocks.push({
      heading: 'Until it stops',
      steps: [
        { say: 'It slows to rest. From v² = u² − 2as with v = 0:' },
        { tex: `s=\\frac{u^2}{2a}=\\frac{${texBase(s.u, 6)}^2}{2\\times${N3(dec)}}=${N3((s.u * s.u) / (2 * dec))}\\ \\text{m}`, result: true },
        { tex: `t=\\frac{u}{a}=\\frac{${n(s.u)}}{${N3(dec)}}=${N3(s.u / dec)}\\ \\text{s}`, result: true },
        { say: afterStop(s) },
      ],
    });
  }
  return blocks;
}

function afterStop(s: State): string {
  const rest = slope({ deg: s.deg, mu: s.mu, m: s.m, g: s.g, F: s.F, phi: s.phi, motion: 'rest' });
  if (!rest.moving) return 'Once stopped, static friction is enough to hold it there.';
  return `Once stopped, friction can't hold it, so it then slides ${rest.a < 0 ? 'back down' : 'up'} the slope.`;
}

const Scene = memo(function Scene({ clock, s, mo }: { clock: SimClock; s: State; mo: Motion }) {
  const { t } = useClock(clock);
  const W = 340;
  const H = 250;
  const th = (s.deg * Math.PI) / 180;
  const x0 = 40;
  const yb = H - 34;
  const Lpx = Math.min((W - 76) / Math.max(Math.cos(th), 0.2), (H - 70) / Math.max(Math.sin(th), 0.05), 330);
  const k = Lpx / LENGTH;
  const tt = Math.min(t, mo.end);
  const pos = mo.start + mo.v0 * tt + 0.5 * mo.a * tt * tt;
  const [ux, uy] = dir(s.deg);
  const [nx, ny] = dir(s.deg + 90);
  const half = 17;
  // The block's centre, on the slope.
  const bx = x0 + ux * pos * k + nx * half;
  const by = yb + uy * pos * k + ny * half;
  const top: [number, number] = [x0 + ux * Lpx, yb + uy * Lpx];
  const r = mo.r;
  const forces: Force[] = [
    { id: 'W', label: 'mg', value: s.m * s.g, angle: 270, pen: 1 },
    { id: 'N', label: 'N', value: Math.max(0, r.N), angle: 90 + s.deg, pen: 2 },
    { id: 'f', label: 'f', value: Math.abs(r.f), angle: r.f >= 0 ? s.deg : 180 + s.deg, pen: 3 },
  ];
  if (s.F > 0) forces.push({ id: 'F', label: 'F', value: s.F, angle: s.deg + s.phi, pen: 4 });
  if (s.parts) {
    forces.push({ id: 'Wx', label: 'mg sin θ', value: r.along, angle: 180 + s.deg, pen: 1, dashed: true });
    forces.push({ id: 'Wy', label: 'mg cos θ', value: r.across, angle: 270 + s.deg, pen: 1, dashed: true });
  }
  const big = Math.max(...forces.map((f) => f.value), 1e-9);
  const scale = 64 / big;
  const moving = Math.abs(mo.a) > 1e-9 || mo.v0 !== 0;
  const aDir = mo.a >= 0 ? s.deg : 180 + s.deg;
  const [adx, ady] = dir(aDir);
  // Ahead of the block along the surface, the way it accelerates, just above the slope.
  // On the side of the block that faces the middle of the slope, so it stays in the picture.
  const toward = pos < LENGTH / 2 ? 1 : -1;
  const ax = bx + ux * 80 * toward + nx * 6;
  const ay = by + uy * 80 * toward + ny * 6;
  const aText = `a = ${sig(Math.abs(mo.a), 3)} m s⁻²`;
  const lx = ax + nx * 22;
  const ly = ay + ny * 22;
  const aw = aText.length * 7;
  const avoid = moving ? [{ x0: lx - aw / 2, y0: ly - 9, x1: lx + aw / 2, y1: ly + 9 }] : [];
  return (
    <svg className="sim-figure sim-figure-wide" viewBox={`-34 -30 ${W + 60} ${H + 44}`} role="img" aria-label={`A ${s.m} kilogram block on a slope at ${s.deg} degrees.`} style={{ maxWidth: '34rem' }}>
      <path d={`M${x0},${yb} L${top[0]},${yb} L${top[0]},${top[1]} Z`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      {s.mu > 0 && <line x1={x0} y1={yb} x2={top[0]} y2={top[1]} stroke="var(--ink)" strokeWidth={3} strokeDasharray="1 5" strokeLinecap="round" />}
      <line x1={0} y1={yb} x2={W + 20} y2={yb} stroke="var(--ink)" strokeWidth={1.5} />
      <AngleArc cx={x0} cy={yb} r={40} from={0} to={s.deg} label={`θ = ${sig(s.deg, 3)}°`} labelR={66} />
      <g transform={`translate(${bx} ${by}) rotate(${-s.deg})`}>
        <rect x={-half} y={-half} width={half * 2} height={half * 2} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={0} y={0} size={12} weight={600}>
          m
        </Label>
      </g>
      <ForceArrows cx={bx} cy={by} forces={forces} scale={scale} minLen={16} avoid={avoid} />
      <circle cx={bx} cy={by} r={3} fill="var(--ink)" />
      {moving && (
        <g>
          <Arrow x1={ax - adx * 22} y1={ay - ady * 22} x2={ax + adx * 22} y2={ay + ady * 22} color="var(--accent)" width={1.75} head={7} />
          <Label x={lx} y={ly} color="var(--accent)" size={13} weight={600}>
            {aText}
          </Label>
        </g>
      )}
    </svg>
  );
});

export function Inclined() {
  const [s, set, reset] = useSimState('inclined', SPEC);
  const mo = motionOf(s);
  const r = mo.r;
  const { clock, watch } = useSimClock({ end: mo.end, stepSize: mo.end / 20 }, JSON.stringify(s));
  const repose = Math.atan(s.mu) * (180 / Math.PI);
  const still = !r.moving && !(s.motion !== 'rest' && s.u > 0);
  const verdict = still
    ? s.F === 0
      ? `tan θ = ${sig(Math.tan((s.deg * Math.PI) / 180), 3)} ≤ μ = ${sig(s.mu, 3)}: the block doesn't slide. Friction holds it with ${sig(Math.abs(r.f), 3)} N.`
      : `Friction (${sig(Math.abs(r.f), 3)} N, at most μN = ${sig(r.limit, 3)} N) holds the block at rest.`
    : mo.stops != null
      ? `It slows at ${sig(Math.abs(mo.a), 3)} m s⁻² and stops after ${sig((mo.v0 * mo.v0) / (2 * Math.abs(mo.a)), 3)} m. ${afterStop(s)}`
      : `It ${mo.a > 0 ? 'speeds up the slope' : mo.v0 > 0 && mo.a < 0 ? 'slows going up' : 'slides down'} at ${sig(Math.abs(mo.a), 3)} m s⁻².`;
  return (
    <SimFrame
      id="inclined"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice
            label="The block is"
            value={s.motion}
            onChange={(motion) => set({ motion, u: motion === 'up' && s.u === 0 ? 5 : motion === 'rest' ? 0 : s.u })}
            options={[
              { id: 'down', label: 'Sliding down' },
              { id: 'up', label: 'Pushed up' },
              { id: 'rest', label: 'At rest' },
            ]}
          />
          <Slider
            label="Angle of the slope, θ"
            value={s.deg}
            min={0}
            max={60}
            step={0.5}
            typedMax={80}
            unit="°"
            onChange={(deg) => set({ deg })}
            marks={s.mu > 0 && repose <= 60 ? [{ value: repose, label: `repose ${sig(repose, 3)}°` }] : []}
            note={s.mu > 0 ? `The angle of repose is tan⁻¹ μ = ${sig(repose, 3)}°: steeper than this, a block let go slides.` : undefined}
          />
          <Slider label="Coefficient of friction, μ" value={s.mu} min={0} max={1} step={0.01} typedMax={2} onChange={(mu) => set({ mu })} />
          <Slider label="Mass, m" value={s.m} min={0.5} max={20} step={0.1} typedMin={0.1} typedMax={500} unit="kg" onChange={(m) => set({ m })} />
          {s.motion !== 'rest' && <Slider label={s.motion === 'up' ? 'Speed up the slope, u' : 'Speed down the slope, u'} value={s.u} min={0} max={15} step={0.1} typedMax={50} unit="m/s" onChange={(u) => set({ u })} />}
          <Slider label="Applied force, F" value={s.F} min={0} max={60} step={0.5} typedMax={5000} unit="N" onChange={(F) => set({ F })} />
          {s.F > 0 && <Slider label="Angle of F above the slope, φ" value={s.phi} min={0} max={60} unit="°" typedMax={80} onChange={(phi) => set({ phi })} />}
          <Choice
            label="Take g as"
            value={String(s.g)}
            onChange={(g) => set({ g: Number(g) })}
            options={[
              { id: '9.8', label: '9.8 m s⁻²' },
              { id: '10', label: '10 m s⁻²' },
            ]}
          />
          <Toggle label="Show mg sin θ and mg cos θ" checked={s.parts} onChange={(parts) => set({ parts })} />
          <Readouts
            items={[
              ['mg sin θ, along', `${sig(r.along, 3)} N`],
              ['mg cos θ, across', `${sig(r.across, 3)} N`],
              ['Normal reaction N', `${sig(Math.max(0, r.N), 3)} N`],
              ['Friction f', `${sig(Math.abs(r.f), 3)} N ${Math.abs(r.f) < 1e-9 ? '' : r.f > 0 ? 'up the slope' : 'down the slope'}`],
              ['Acceleration a', still ? '0, at rest' : `${sig(Math.abs(mo.a), 3)} m s⁻² ${mo.a > 0 ? 'up' : 'down'} the slope`],
            ]}
          />
          {r.liftsOff && <p className="tool-error">F sin φ is more than mg cos θ: the push would lift the block off the slope. Make F or φ smaller.</p>}
        </>
      }
      below={<ShowWorking title="Block on an inclined plane" blocks={working(s, mo)} note={`Taking g = ${s.g} m s⁻², and one μ for both static and kinetic friction, as ISC problems give.`} />}
    >
      <div ref={watch}>
        <Scene clock={clock} s={s} mo={mo} />
      </div>
      <AnimControls clock={clock} label="Motion" />
      <p className="sim-verdict" role="status">
        {verdict}
      </p>
    </SimFrame>
  );
}

export default Inclined;
