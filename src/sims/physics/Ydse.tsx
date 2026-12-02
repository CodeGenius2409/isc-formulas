// Young's double slit (v10): the slits and screen, the fringe pattern in the light's own colour with
// the fringe width β marked, the central maximum and the nth bright and dark fringes, the intensity
// graph beside it, and the working.
import { useId } from 'react';
import { wavelengthColor, ydse, ydseIntensity } from '../calc/optics';
import { Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { nm: 600, dmm: 0.5, L: 1, n: 2 },
  limits: { nm: [100, 1000] as const, dmm: [0.001, 100] as const, L: [0.01, 100] as const, n: [1, 10] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'red', label: 'Red light', note: 'Red, 700 nm: the longest visible wavelength, so the widest fringes (β ∝ λ).', values: { nm: 700, dmm: 0.5, L: 1 } },
  { id: 'blue', label: 'Blue light', note: 'Blue, 450 nm: the fringes close up, β = λD/d.', values: { nm: 450, dmm: 0.5, L: 1 } },
  { id: 'slits', label: 'Slits twice as far apart', note: 'd from 0.5 mm to 1 mm halves the fringe width: β ∝ 1/d.', values: { nm: 600, dmm: 1, L: 1 } },
  { id: 'screen', label: 'Screen twice as far', note: 'D from 1 m to 2 m doubles the fringe width: β ∝ D.', values: { nm: 600, dmm: 0.5, L: 2 } },
];

function working(s: State): WorkingBlock[] {
  const lam = s.nm * 1e-9;
  const d = s.dmm * 1e-3;
  const r = ydse(lam, d, s.L, s.n);
  return [
    {
      heading: 'Fringe width',
      steps: [
        { say: 'Neighbouring bright fringes are where the path difference changes by one wavelength:' },
        { tex: `\\beta=\\frac{\\lambda D}{d}=\\frac{${tex(lam, 3)}\\times${tex(s.L, 3)}}{${tex(d, 3)}}=${tex(r.beta, 3)}\\ \\text{m}=${tex(r.beta * 1e3, 3)}\\ \\text{mm}`, result: true },
        { tex: `\\text{Angular width }\\theta=\\frac{\\lambda}{d}=${tex(r.angular, 3)}\\ \\text{rad}` },
      ],
    },
    {
      heading: `The ${ordinal(s.n)} bright and dark fringes`,
      steps: [
        { say: 'Bright where the path difference is nλ, dark where it is (2n − 1)λ/2:' },
        { tex: `y_n=\\frac{n\\lambda D}{d}=${s.n}\\times${tex(r.beta * 1e3, 3)}\\ \\text{mm}=${tex(r.bright * 1e3, 3)}\\ \\text{mm}`, result: true },
        { tex: `y'_n=\\frac{(2n-1)\\lambda D}{2d}=\\frac{${2 * s.n - 1}}{2}\\times${tex(r.beta * 1e3, 3)}\\ \\text{mm}=${tex(r.dark * 1e3, 3)}\\ \\text{mm}`, result: true },
        { say: 'Both measured from the central maximum, on either side of it.' },
      ],
    },
  ];
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** The pattern on the screen, seen face on, with β and the chosen fringes marked. */
function Pattern({ s, colour, span }: { s: State; colour: string; span: number }) {
  const id = `ydse${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const lam = s.nm * 1e-9;
  const d = s.dmm * 1e-3;
  const r = ydse(lam, d, s.L, s.n);
  const x0 = 20;
  const x1 = 340;
  const toX = (y: number) => x0 + ((y + span) / (2 * span)) * (x1 - x0);
  const stops = Array.from({ length: 161 }, (_, i) => {
    const y = -span + (2 * span * i) / 160;
    return <stop key={i} offset={`${(i / 160) * 100}%`} stopColor={colour} stopOpacity={ydseIntensity(y, lam, d, s.L)} />;
  });
  const b0 = toX(0);
  const b1 = toX(r.beta);
  const nB = toX(r.bright);
  const nD = toX(-r.dark);
  const inView = (x: number) => x >= x0 && x <= x1;
  return (
    <svg className="sim-figure sim-figure-wide" viewBox="0 0 360 150" role="img" aria-label={`The fringes on the screen: bright and dark bands ${sig(r.beta * 1e3, 3)} millimetres apart, the central maximum in the middle.`} style={{ maxWidth: '40rem' }}>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          {stops}
        </linearGradient>
      </defs>
      <rect x={x0} y={30} width={x1 - x0} height={60} fill="#000" />
      <rect x={x0} y={30} width={x1 - x0} height={60} fill={`url(#${id})`} />
      {/* The central maximum, and β between it and the next bright fringe. */}
      <line x1={b0} y1={24} x2={b0} y2={96} stroke="var(--ink)" strokeWidth={1} />
      <Label x={b0} y={14} size={11} weight={700}>central maximum</Label>
      {inView(b1) && (
        <g>
          <Arrow x1={b0} y1={106} x2={b1} y2={106} color="var(--ink-2)" width={1.25} head={5} />
          <Arrow x1={b1} y1={106} x2={b0} y2={106} color="var(--ink-2)" width={1.25} head={5} />
          <Label x={(b0 + b1) / 2} y={120} size={12} weight={700} color="var(--ink-2)">{`β = ${sig(r.beta * 1e3, 3)} mm`}</Label>
        </g>
      )}
      {inView(nB) && (
        <g>
          <line x1={nB} y1={90} x2={nB} y2={134} stroke={pen(2)} strokeDasharray="3 2" />
          <Label x={nB} y={142} size={11} color={pen(2)} weight={600}>{`${ordinal(s.n)} bright`}</Label>
        </g>
      )}
      {inView(nD) && (
        <g>
          <line x1={nD} y1={90} x2={nD} y2={134} stroke={pen(4)} strokeDasharray="3 2" />
          <Label x={nD} y={142} size={11} color={pen(4)} weight={600}>{`${ordinal(s.n)} dark`}</Label>
        </g>
      )}
    </svg>
  );
}

/** The set-up from the side: source, two slits, and the screen (not to scale). */
function Setup({ s, colour }: { s: State; colour: string }) {
  const cy = 90;
  const gap = 18 + Math.min(40, s.dmm * 30);
  const screenX = 160 + Math.min(150, s.L * 70);
  return (
    <svg className="sim-figure" viewBox="0 0 360 210" role="img" aria-label={`Light from a single slit falls on two slits ${sig(s.dmm, 3)} millimetres apart; the screen is ${sig(s.L, 3)} metres away.`}>
      <line x1={30} y1={cy - 30} x2={30} y2={cy - 4} stroke="var(--ink)" strokeWidth={3} />
      <line x1={30} y1={cy + 4} x2={30} y2={cy + 30} stroke="var(--ink)" strokeWidth={3} />
      <Label x={30} y={cy + 46} size={11} color="var(--ink-2)">S</Label>
      <line x1={110} y1={cy - 60} x2={110} y2={cy - gap / 2 - 3} stroke="var(--ink)" strokeWidth={3} />
      <line x1={110} y1={cy - gap / 2 + 3} x2={110} y2={cy + gap / 2 - 3} stroke="var(--ink)" strokeWidth={3} />
      <line x1={110} y1={cy + gap / 2 + 3} x2={110} y2={cy + 60} stroke="var(--ink)" strokeWidth={3} />
      <Label x={100} y={cy - gap / 2} anchor="end" size={11} color="var(--ink-2)">S₁</Label>
      <Label x={100} y={cy + gap / 2} anchor="end" size={11} color="var(--ink-2)">S₂</Label>
      {/* Waves spreading from the slits, in the light's colour. */}
      {[-1, 1].flatMap((side) =>
        [14, 28, 42].map((R) => {
          const ys = cy + (side * gap) / 2;
          const a = (50 * Math.PI) / 180;
          return <path key={`${side}${R}`} d={`M${110 + R * Math.cos(a)},${ys - R * Math.sin(a)} A${R},${R} 0 0 1 ${110 + R * Math.cos(a)},${ys + R * Math.sin(a)}`} fill="none" stroke={colour} strokeWidth={1} opacity={0.55} />;
        }),
      )}
      <line x1={30} y1={cy} x2={110} y2={cy - gap / 2} stroke={colour} strokeWidth={1} />
      <line x1={30} y1={cy} x2={110} y2={cy + gap / 2} stroke={colour} strokeWidth={1} />
      <line x1={110} y1={cy - gap / 2} x2={screenX} y2={cy - 40} stroke={colour} strokeWidth={1} />
      <line x1={110} y1={cy + gap / 2} x2={screenX} y2={cy - 40} stroke={colour} strokeWidth={1} />
      <line x1={screenX} y1={cy - 70} x2={screenX} y2={cy + 70} stroke="var(--ink)" strokeWidth={2.5} />
      <Label x={screenX + 6} y={cy - 74} anchor="start" size={11} color="var(--ink-2)">screen</Label>
      <line x1={110} y1={cy} x2={screenX} y2={cy} stroke="var(--ink-3)" strokeDasharray="4 4" />
      {/* d and D. */}
      <line x1={116} y1={cy - gap / 2} x2={116} y2={cy + gap / 2} stroke={pen(1)} />
      <Label x={100} y={cy + gap / 2 + 18} anchor="end" size={11} color={pen(1)}>{`d = ${sig(s.dmm, 3)} mm`}</Label>
      <Arrow x1={110} y1={cy + 76} x2={screenX} y2={cy + 76} color={pen(1)} width={1} head={5} />
      <Arrow x1={screenX} y1={cy + 76} x2={110} y2={cy + 76} color={pen(1)} width={1} head={5} />
      <Label x={(110 + screenX) / 2} y={cy + 88} size={11} color={pen(1)}>{`D = ${sig(s.L, 3)} m`}</Label>
      <Label x={180} y={202} size={10} color="var(--ink-3)">not to scale: d is far smaller than D</Label>
    </svg>
  );
}

export function Ydse() {
  const [s, set, reset] = useSimState('ydse', SPEC);
  const lam = s.nm * 1e-9;
  const d = s.dmm * 1e-3;
  const r = ydse(lam, d, s.L, s.n);
  const visible = wavelengthColor(s.nm);
  const colour = visible ?? 'var(--ink-2)';
  const spanM = Math.max(5.5 * r.beta, r.bright * 1.15, r.dark * 1.15);
  return (
    <SimFrame
      id="ydse"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Wavelength, λ" value={s.nm} min={380} max={750} step={5} typedMin={100} typedMax={1000} unit="nm" onChange={(nm) => set({ nm })} note={visible ? undefined : 'Outside the visible range: the pattern is drawn in grey.'} />
          <Slider label="Slit separation, d" value={s.dmm} min={0.1} max={2} step={0.05} typedMin={0.001} typedMax={100} unit="mm" onChange={(dmm) => set({ dmm })} />
          <Slider label="Slits to screen, D" value={s.L} min={0.2} max={3} step={0.1} typedMin={0.01} typedMax={100} unit="m" onChange={(L) => set({ L })} />
          <Slider label="Fringe to mark, n" value={s.n} min={1} max={5} step={1} typedMax={10} onChange={(n) => set({ n: Math.round(n) })} />
          <Readouts
            items={[
              ['Fringe width β', `${sig(r.beta * 1e3, 3)} mm`],
              [`${ordinal(s.n)} bright fringe`, `${sig(r.bright * 1e3, 3)} mm`],
              [`${ordinal(s.n)} dark fringe`, `${sig(r.dark * 1e3, 3)} mm`],
              ['Angular fringe width', `${sig(r.angular, 3)} rad`],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Young's double slit" blocks={working(s)} />}
    >
      <Setup s={s} colour={colour} />
      <Pattern s={s} colour={visible ?? '#9a9a9a'} span={spanM} />
      <Graph
        height={220}
        label={`Intensity across the screen: equal bright peaks ${sig(r.beta * 1e3, 3)} millimetres apart, with zero between them.`}
        xName="y"
        xUnit="mm"
        model={{
          x: [-spanM * 1e3, spanM * 1e3],
          y: [0, 1.15],
          series: [{ fn: (y) => ydseIntensity(y * 1e-3, lam, d, s.L), color: 'physics', label: 'relative I' }],
          vlines: [
            { x: 0, label: 'centre', color: 'ink-3' },
            { x: r.bright * 1e3, label: `${ordinal(s.n)} bright`, color: 'pencil-2' },
            { x: -r.dark * 1e3, label: `${ordinal(s.n)} dark`, color: 'pencil-4' },
          ],
          xLabel: 'Distance from the centre of the screen, y (mm)',
          yLabel: 'Relative intensity',
        }}
      />
    </SimFrame>
  );
}

export default Ydse;
