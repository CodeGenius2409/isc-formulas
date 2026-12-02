// Simple harmonic motion (v10): a mass on a spring or a simple pendulum, beside the reference circle
// whose projection it follows, with x, v and a graphed against time on one clock, the kinetic and
// potential energy as bars, quarter-period marks, and the working.
import { omegaOf, shmAt, shmEnergy } from '../calc/oscillations';
import { Bars } from '../kit/Bars';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { AngleArc, Arrow, Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { mode: 'spring', A: 0.1, m: 1, k: 40, L: 1, g: 9.8, phase: 0 },
  choices: { mode: ['spring', 'pendulum'] as const },
  limits: { A: [0.001, 1] as const, m: [0.01, 100] as const, k: [0.1, 1e5] as const, L: [0.01, 100] as const, g: [0.1, 100] as const, phase: [0, 360] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'stiffer', label: 'Four times as stiff', note: 'k from 40 to 160 N/m: the period halves, since T = 2π√(m/k). The amplitude makes no difference to it.', values: { mode: 'spring', A: 0.1, m: 1, k: 160, phase: 0 } },
  { id: 'wide', label: 'Twice the amplitude', note: 'The period stays the same; the greatest speed Aω doubles and the energy ½mω²A² is four times as much.', values: { mode: 'spring', A: 0.2, m: 1, k: 40, phase: 0 } },
  { id: 'extreme', label: 'Start at the extreme', note: 'With φ = 90° it starts at x = +A, at rest, with the greatest acceleration: x = A cos ωt.', values: { mode: 'spring', A: 0.1, m: 1, k: 40, phase: 90 } },
  { id: 'seconds', label: 'Seconds pendulum', note: 'L = g/π² ≈ 0.993 m gives T = 2.00 s: one second each way. The mass of the bob makes no difference.', values: { mode: 'pendulum', A: 0.05, m: 1, L: 0.993, g: 9.8, phase: 0 } },
  { id: 'long', label: 'Four times as long', note: 'L from 1 m to 4 m: the period doubles, T ∝ √L.', values: { mode: 'pendulum', A: 0.1, m: 1, L: 4, g: 9.8, phase: 0 } },
];

const RAD = Math.PI / 180;

function working(s: State, w: number, T: number): WorkingBlock[] {
  const blocks: WorkingBlock[] = [];
  const spring = s.mode === 'spring';
  blocks.push({
    heading: 'Angular frequency and period',
    steps: spring
      ? [
          { say: 'For a mass on a spring, the restoring force is −kx, so a = −(k/m)x:' },
          { tex: `\\omega=\\sqrt{\\frac{k}{m}}=\\sqrt{\\frac{${tex(s.k, 4)}}{${tex(s.m, 4)}}}=${tex(w, 3)}\\ \\text{rad s}^{-1}` },
          { tex: `T=\\frac{2\\pi}{\\omega}=2\\pi\\sqrt{\\frac{m}{k}}=${tex(T, 3)}\\ \\text{s}`, result: true },
          { tex: `f=\\frac1T=${tex(1 / T, 3)}\\ \\text{Hz}` },
        ]
      : [
          { say: 'For a simple pendulum swinging through a small angle, a = −(g/L)x:' },
          { tex: `\\omega=\\sqrt{\\frac{g}{L}}=\\sqrt{\\frac{${tex(s.g, 3)}}{${tex(s.L, 4)}}}=${tex(w, 3)}\\ \\text{rad s}^{-1}` },
          { tex: `T=2\\pi\\sqrt{\\frac{L}{g}}=${tex(T, 3)}\\ \\text{s}`, result: true },
          { tex: `f=\\frac1T=${tex(1 / T, 3)}\\ \\text{Hz}` },
        ],
  });
  blocks.push({
    heading: 'Greatest speed and acceleration',
    steps: [
      { say: 'The speed is greatest passing through the centre, x = 0; the acceleration at the ends, x = ±A.' },
      { tex: `v_{\\max}=A\\omega=${tex(s.A, 4)}\\times${tex(w, 4)}=${tex(s.A * w, 3)}\\ \\text{m s}^{-1}`, result: true },
      { tex: `a_{\\max}=\\omega^2A=${texBase(w, 4)}^2\\times${tex(s.A, 4)}=${tex(w * w * s.A, 3)}\\ \\text{m s}^{-2}`, result: true },
      { tex: `v=\\omega\\sqrt{A^2-x^2}\\quad\\text{at displacement }x` },
    ],
  });
  const E = 0.5 * s.m * w * w * s.A * s.A;
  blocks.push({
    heading: 'Energy',
    steps: [
      { say: 'The total stays the same; it passes between kinetic and potential twice each cycle.' },
      { tex: `E=\\tfrac12m\\omega^2A^2=\\tfrac12\\times${tex(s.m, 4)}\\times${texBase(w, 4)}^2\\times${texBase(s.A, 4)}^2=${tex(E, 3)}\\ \\text{J}`, result: true },
      { tex: `K=\\tfrac12m\\omega^2(A^2-x^2),\\qquad U=\\tfrac12m\\omega^2x^2` },
    ],
  });
  return blocks;
}

/** The reference circle and the body, drawn at one moment. */
function Scene({ s, w, clock }: { s: State; w: number; clock: SimClock }) {
  const { t } = useClock(clock);
  const phi = s.phase * RAD;
  const th = w * t + phi;
  const R = 56; // the circle's radius in px stands for A
  const sinT = Math.sin(th);
  const cosT = Math.cos(th);
  const spring = s.mode === 'spring';
  const theta0 = s.A / s.L;
  if (spring) {
    // The circle on the left; P's height is the mass's displacement on the right.
    const cx = 92;
    const cy = 150;
    const Px = cx + R * cosT;
    const Py = cy - R * sinT;
    const mx = 280;
    const my = cy - R * sinT;
    const top = 26;
    const box = 34;
    return (
      <svg className="sim-figure" viewBox="0 0 380 270" role="img" aria-label={`The reference circle, with point P moving round it at ${sig(w, 3)} radians per second; the mass on the spring moves up and down level with P, displacement ${sig(s.A * sinT, 3)} metres.`}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--ink-3)" strokeWidth={1.25} />
        <line x1={cx - R - 10} y1={cy} x2={cx + R + 10} y2={cy} stroke="var(--rule-2)" />
        <line x1={cx} y1={cy - R - 10} x2={cx} y2={cy + R + 10} stroke="var(--rule-2)" />
        <line x1={cx} y1={cy} x2={Px} y2={Py} stroke="var(--ink-2)" strokeWidth={1.25} />
        <AngleArc cx={cx} cy={cy} r={18} from={0} to={(((th / RAD) % 360) + 360) % 360} color="var(--accent)" />
        <circle cx={Px} cy={Py} r={5} fill="var(--accent)" />
        <Label x={Px + (cosT >= 0 ? 12 : -12)} y={Py - 10} anchor={cosT >= 0 ? 'start' : 'end'} color="var(--accent)" weight={600}>P</Label>
        <Label x={cx} y={cy + R + 26} size={12} color="var(--ink-2)">reference circle, radius A</Label>
        {/* P's projection, level with the mass. */}
        <line x1={Px} y1={Py} x2={mx - box / 2} y2={my} stroke="var(--accent)" strokeDasharray="4 4" strokeWidth={1} />
        {/* The spring from the ceiling. */}
        <line x1={mx - 40} y1={top} x2={mx + 40} y2={top} stroke="var(--ink)" strokeWidth={2.5} />
        {Array.from({ length: 8 }, (_, i) => <line key={i} x1={mx - 36 + i * 10} y1={top} x2={mx - 44 + i * 10} y2={top - 8} stroke="var(--ink-3)" />)}
        <path d={vcoil(mx, top, my - box / 2)} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
        <rect x={mx - box / 2} y={my - box / 2} width={box} height={box} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={mx} y={my} size={12}>m</Label>
        {/* Equilibrium and the two ends. */}
        <line x1={mx + 26} y1={cy} x2={mx + 70} y2={cy} stroke="var(--ink-3)" strokeDasharray="3 3" />
        <Label x={mx + 72} y={cy} anchor="start" size={11} color="var(--ink-3)">x = 0</Label>
        <line x1={mx + 26} y1={cy - R} x2={mx + 56} y2={cy - R} stroke="var(--rule-2)" />
        <Label x={mx + 58} y={cy - R} anchor="start" size={11} color="var(--ink-3)">+A</Label>
        <line x1={mx + 26} y1={cy + R} x2={mx + 56} y2={cy + R} stroke="var(--rule-2)" />
        <Label x={mx + 58} y={cy + R} anchor="start" size={11} color="var(--ink-3)">−A</Label>
        {Math.abs(sinT) > 0.08 && <Arrow x1={mx + 40} y1={cy} x2={mx + 40} y2={my} color={pen(1)} width={1.75} head={6} />}
      </svg>
    );
  }
  // Pendulum: the circle below the bob; P's sideways position is the bob's.
  const px = 190;
  const py = 22;
  const len = 150;
  const ang = theta0 * sinT; // radians, drawn true
  const bx = px + len * Math.sin(ang);
  const by = py + len * Math.cos(ang);
  const ccx = px;
  const ccy = py + len + 30 + R;
  const scale = R / (len * Math.sin(Math.max(theta0, 1e-6)));
  const Px = ccx + R * sinT;
  const Py = ccy + R * cosT;
  return (
    <svg className="sim-figure" viewBox="0 0 380 352" role="img" aria-label={`A simple pendulum ${sig(s.L, 3)} metres long, swinging through ${sig(theta0 / RAD, 2)} degrees each side; the reference circle below it has point P directly under the bob.`}>
      <line x1={px - 50} y1={py} x2={px + 50} y2={py} stroke="var(--ink)" strokeWidth={2.5} />
      {Array.from({ length: 10 }, (_, i) => <line key={i} x1={px - 46 + i * 10} y1={py} x2={px - 54 + i * 10} y2={py - 8} stroke="var(--ink-3)" />)}
      <line x1={px} y1={py} x2={px} y2={py + len + 14} stroke="var(--ink-3)" strokeDasharray="3 3" />
      <line x1={px} y1={py} x2={bx} y2={by} stroke="var(--ink)" strokeWidth={1.5} />
      <circle cx={bx} cy={by} r={12} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
      <Label x={px + 8} y={py + 50} anchor="start" size={12} color="var(--ink-2)">{`L = ${sig(s.L, 3)} m`}</Label>
      <circle cx={ccx} cy={ccy} r={R} fill="none" stroke="var(--ink-3)" strokeWidth={1.25} />
      <line x1={ccx - R - 10} y1={ccy} x2={ccx + R + 10} y2={ccy} stroke="var(--rule-2)" />
      <line x1={ccx} y1={ccy - R - 10} x2={ccx} y2={ccy + R + 10} stroke="var(--rule-2)" />
      <line x1={ccx} y1={ccy} x2={Px} y2={Py} stroke="var(--ink-2)" strokeWidth={1.25} />
      <circle cx={Px} cy={Py} r={5} fill="var(--accent)" />
      <Label x={Px + (sinT >= 0 ? 12 : -12)} y={Py + 8} anchor={sinT >= 0 ? 'start' : 'end'} color="var(--accent)" weight={600}>P</Label>
      <line x1={Px} y1={Py} x2={Px} y2={by + 12} stroke="var(--accent)" strokeDasharray="4 4" strokeWidth={1} />
      <Label x={ccx + R + 14} y={ccy + R - 6} anchor="start" size={11} color="var(--ink-3)">reference</Label>
      <Label x={ccx + R + 14} y={ccy + R + 8} anchor="start" size={11} color="var(--ink-3)">circle</Label>
      {scale > 1.5 && <Label x={px} y={ccy + R + 26} size={11} color="var(--ink-3)">The swing is drawn true; the circle is enlarged to match it.</Label>}
    </svg>
  );
}

function vcoil(x: number, y0: number, y1: number, turns = 8, amp = 10): string {
  const lead = 8;
  const span = y1 - y0 - lead * 2;
  let d = `M${x},${y0} L${x},${y0 + lead}`;
  for (let i = 1; i <= turns * 2; i++) d += ` L${x + (i % 2 ? -amp : amp)},${y0 + lead + (span * (i - 0.5)) / (turns * 2)}`;
  return `${d} L${x},${y1 - lead} L${x},${y1}`;
}

/** The three graphs on one clock: a moving line marks now on each. */
function Graphs({ s, w, T, clock }: { s: State; w: number; T: number; clock: SimClock }) {
  const { t } = useClock(clock);
  const phi = s.phase * RAD;
  const now = shmAt(s.A, w, phi, t);
  const quarter = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ x: (i * T) / 4, label: i === 4 ? 'T' : i === 8 ? '2T' : i === 2 ? 'T/2' : i === 6 ? '3T/2' : undefined, color: 'rule-2' }));
  const span: [number, number] = [0, 2 * T];
  const lines = [...quarter, { x: t, color: 'accent' }];
  const E = shmEnergy(s.m, w, s.A, now.x);
  return (
    <>
      <Readouts
        items={[
          ['Time t', `${sig(t, 3)} s`],
          ['Phase ωt + φ', `${sig((((w * t + phi) / RAD) % 360 + 360) % 360, 3)}°`],
          ['Displacement x', `${sig(now.x, 3)} m`],
          ['Velocity v', `${sig(now.v, 3)} m/s`],
          ['Acceleration a', `${sig(now.a, 3)} m/s²`],
        ]}
      />
      <Bars
        title="Energy now"
        max={E.total}
        rows={[
          { label: 'Kinetic K', value: E.ke, unit: 'J', pen: 1 },
          { label: 'Potential U', value: E.pe, unit: 'J', pen: 3 },
          { label: 'Total E', value: E.total, unit: 'J', pen: 'ink-2', hatch: true },
        ]}
      />
      <div className="mt-2">
        <Graph height={150} label={`Displacement against time over two periods: a sine curve between plus and minus ${sig(s.A, 3)} metres.`} xName="t" xUnit="s" model={{ x: span, y: [-s.A * 1.2, s.A * 1.2], series: [{ fn: (u) => shmAt(s.A, w, phi, u).x, color: 'pencil-1', label: 'x', unit: 'm' }], markers: [{ x: t, y: now.x, color: 'pencil-1' }], vlines: lines, yLabel: 'x (m)' }} />
        <Graph height={150} label={`Velocity against time: a quarter of a period ahead of x, between plus and minus ${sig(s.A * w, 3)} metres per second.`} xName="t" xUnit="s" model={{ x: span, y: [-s.A * w * 1.2, s.A * w * 1.2], series: [{ fn: (u) => shmAt(s.A, w, phi, u).v, color: 'pencil-2', label: 'v', unit: 'm/s', dash: true }], markers: [{ x: t, y: now.v, color: 'pencil-2' }], vlines: lines, yLabel: 'v (m/s)' }} />
        <Graph height={170} label={`Acceleration against time: always opposite to x, between plus and minus ${sig(s.A * w * w, 3)} metres per second squared.`} xName="t" xUnit="s" model={{ x: span, y: [-s.A * w * w * 1.2, s.A * w * w * 1.2], series: [{ fn: (u) => shmAt(s.A, w, phi, u).a, color: 'pencil-4', label: 'a', unit: 'm/s²' }], markers: [{ x: t, y: now.a, color: 'pencil-4' }], vlines: lines, xLabel: 'Time t (s)', yLabel: 'a (m/s²)' }} />
      </div>
    </>
  );
}

export function Shm() {
  const [s, set, reset] = useSimState('shm', SPEC);
  const w = omegaOf(s.mode as 'spring' | 'pendulum', s);
  const T = (2 * Math.PI) / w;
  const { clock, watch } = useSimClock({ end: 2 * T, stepSize: T / 16, loop: true }, `${s.mode}|${s.A}|${s.m}|${s.k}|${s.L}|${s.g}|${s.phase}`);
  const theta0 = s.A / s.L / RAD;
  return (
    <SimFrame
      id="shm"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Oscillator" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'spring', label: 'Mass on a spring' }, { id: 'pendulum', label: 'Simple pendulum' }]} />
          <Slider label="Amplitude, A" value={s.A} min={0.01} max={s.mode === 'pendulum' ? Math.min(0.5, s.L * 0.3) : 0.3} step={0.005} typedMin={0.001} typedMax={1} unit="m" onChange={(A) => set({ A })} />
          <Slider label="Mass, m" value={s.m} min={0.1} max={5} step={0.1} typedMin={0.01} typedMax={100} unit="kg" onChange={(m) => set({ m })} />
          {s.mode === 'spring' ? (
            <Slider label="Spring constant, k" value={s.k} min={1} max={200} typedMin={0.1} typedMax={1e5} unit="N/m" onChange={(k) => set({ k })} />
          ) : (
            <>
              <Slider label="Length, L" value={s.L} min={0.1} max={5} step={0.01} typedMin={0.01} typedMax={100} unit="m" onChange={(L) => set({ L })} />
              <Choice label="g" value={String(s.g)} onChange={(g) => set({ g: Number(g) })} options={[{ id: '9.8', label: '9.8 m/s²' }, { id: '10', label: '10 m/s²' }]} />
            </>
          )}
          <Slider label="Starting phase, φ" value={s.phase} min={0} max={360} step={15} unit="°" onChange={(phase) => set({ phase })} />
          <Readouts
            items={[
              ['Angular frequency ω', `${sig(w, 3)} rad/s`],
              ['Period T', `${sig(T, 3)} s`],
              ['Greatest speed Aω', `${sig(s.A * w, 3)} m/s`],
            ]}
          />
          {s.mode === 'pendulum' && theta0 > 10 && <p className="slider-note">The swing is {sig(theta0, 2)}° each side. T = 2π√(L/g) holds for small angles, so it is only roughly right here.</p>}
        </>
      }
      below={<ShowWorking title="Simple harmonic motion" blocks={working(s, w, T)} note={<>x = A sin(ωt + φ), measured from the centre; up (or right) is positive.</>} />}
    >
      <div ref={watch}>
        <Scene s={s} w={w} clock={clock} />
      </div>
      <AnimControls clock={clock} label="Oscillation" />
      <Graphs s={s} w={w} T={T} clock={clock} />
    </SimFrame>
  );
}

export default Shm;
