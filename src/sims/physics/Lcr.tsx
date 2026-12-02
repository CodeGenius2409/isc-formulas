// Series LCR circuit (v10): the phasor diagram (V_R, V_L, V_C and the supply, with φ), the impedance
// triangle, the resonance curve with f₀, the supply frequency and the half-power band, whether the
// circuit is inductive, capacitive or resistive, and the working for Z, I, φ, f₀ and Q.
import { lcr, type LcrResult } from '../calc/electric';
import { AngleArc, Arrow, Label, pen, Sub } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { R: 50, Lm: 100, Cu: 10, V: 10, f: 120 },
  limits: { R: [0.1, 1e5] as const, Lm: [0.01, 1e5] as const, Cu: [1e-4, 1e5] as const, V: [0.01, 1e4] as const, f: [0.1, 1e6] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'resonance', label: 'At resonance', note: 'f = f₀ ≈ 159 Hz: the two reactances are equal, so they cancel; Z = R, the current is greatest and in phase with the voltage.', values: { R: 50, Lm: 100, Cu: 10, f: 159.15 } },
  { id: 'low', label: 'Below resonance', note: 'At 60 Hz, the capacitive reactance is bigger than the inductive: the circuit is capacitive and the current leads the voltage.', values: { R: 50, Lm: 100, Cu: 10, f: 60 } },
  { id: 'high', label: 'Above resonance', note: 'At 400 Hz, the inductive reactance is bigger: the circuit is inductive and the voltage leads the current.', values: { R: 50, Lm: 100, Cu: 10, f: 400 } },
  { id: 'sharp', label: 'Sharp resonance', note: 'A small R (10 Ω) makes Q large (10): a tall, narrow peak and a small bandwidth.', values: { R: 10, Lm: 100, Cu: 10, f: 159.15 } },
  { id: 'big', label: 'Voltages bigger than the supply', note: 'At resonance with a high Q, the p.d.s across L and C are each far bigger than the supply voltage, yet they cancel.', values: { R: 10, Lm: 200, Cu: 5, f: 159.15 } },
];

const DEG = 180 / Math.PI;

function natureText(r: LcrResult): string {
  return r.nature === 'resistive' ? 'Resistive: at resonance, V and I in phase' : r.nature === 'inductive' ? 'Inductive: V leads I' : 'Capacitive: I leads V';
}

function working(s: State, r: LcrResult): WorkingBlock[] {
  const L = s.Lm * 1e-3;
  const C = s.Cu * 1e-6;
  return [
    {
      heading: 'Reactances and impedance',
      steps: [
        { tex: `X_L=2\\pi fL=2\\pi\\times${tex(s.f, 4)}\\times${tex(L, 4)}=${tex(r.XL, 4)}\\ \\Omega` },
        { tex: `X_C=\\frac{1}{2\\pi fC}=\\frac{1}{2\\pi\\times${tex(s.f, 4)}\\times${tex(C, 4)}}=${tex(r.XC, 4)}\\ \\Omega` },
        { tex: `Z=\\sqrt{R^2+(X_L-X_C)^2}=\\sqrt{${texBase(s.R, 4)}^2+(${tex(r.XL - r.XC, 4)})^2}=${tex(r.Z, 4)}\\ \\Omega`, result: true },
      ],
    },
    {
      heading: 'Current and phase',
      steps: [
        { tex: `I=\\frac{V}{Z}=\\frac{${tex(s.V, 4)}}{${tex(r.Z, 4)}}=${tex(r.I, 3)}\\ \\text{A}`, result: true },
        { tex: `\\tan\\phi=\\frac{X_L-X_C}{R}=\\frac{${tex(r.XL - r.XC, 4)}}{${tex(s.R, 4)}}\\ \\Rightarrow\\ \\phi=${texBase(r.phi * DEG, 3)}^\\circ`, result: true },
        { say: r.nature === 'resistive' ? 'φ = 0: the circuit behaves as a pure resistance.' : r.nature === 'inductive' ? 'φ > 0: the voltage leads the current.' : 'φ < 0: the current leads the voltage.' },
        { tex: `\\cos\\phi=\\frac{R}{Z}=${tex(r.powerFactor, 3)},\\qquad P=VI\\cos\\phi=${tex(r.power, 3)}\\ \\text{W}` },
      ],
    },
    {
      heading: 'Resonance, Q and bandwidth',
      steps: [
        { tex: `f_0=\\frac{1}{2\\pi\\sqrt{LC}}=\\frac{1}{2\\pi\\sqrt{${tex(L, 4)}\\times${tex(C, 4)}}}=${tex(r.f0, 4)}\\ \\text{Hz}`, result: true },
        { tex: `Q=\\frac{1}{R}\\sqrt{\\frac{L}{C}}=\\frac{1}{${tex(s.R, 4)}}\\sqrt{\\frac{${tex(L, 4)}}{${tex(C, 4)}}}=${tex(r.Q, 3)}`, result: true },
        { tex: `\\Delta f=\\frac{f_0}{Q}=\\frac{${tex(r.f0, 4)}}{${tex(r.Q, 4)}}=${tex(r.bandwidth, 3)}\\ \\text{Hz}` },
        { say: 'The bandwidth is the width of the curve where the current is at least I₀/√2 (half the greatest power).' },
      ],
    },
  ];
}

/** The phasors, with the current along the reference direction. */
function Phasors({ r }: { r: LcrResult }) {
  const cx = 130;
  const cy = 130;
  const big = Math.max(r.VR, r.VL, r.VC, Math.hypot(r.VR, r.VL - r.VC));
  const k = 100 / big;
  const vr = r.VR * k;
  const vl = r.VL * k;
  const vc = r.VC * k;
  const net = (r.VL - r.VC) * k;
  const deg = r.phi * DEG;
  return (
    <svg className="sim-figure" viewBox="0 0 300 270" role="img" aria-label={`Phasor diagram: V R ${sig(r.VR, 3)} volts along the current, V L ${sig(r.VL, 3)} volts up, V C ${sig(r.VC, 3)} volts down, and the supply voltage at ${sig(deg, 3)} degrees to the current.`}>
      <Label x={150} y={12} size={12} weight={700} color="var(--ink-2)">Phasor diagram</Label>
      <line x1={cx - 20} y1={cy} x2={cx + 150} y2={cy} stroke="var(--rule-2)" />
      <Arrow x1={cx} y1={cy} x2={cx + 150} y2={cy} color="var(--ink-3)" width={1} head={6} />
      <Label x={cx + 150} y={cy + 14} size={11} color="var(--ink-3)" anchor="end">I (reference)</Label>
      {vl > 1 && <Arrow x1={cx} y1={cy} x2={cx} y2={cy - vl} color={pen(2)} width={2} />}
      {vl > 1 && <Label x={cx - 8} y={cy - vl} size={12} color={pen(2)} anchor="end" weight={600}><>V<Sub>L</Sub> {sig(r.VL, 3)} V</></Label>}
      {vc > 1 && <Arrow x1={cx} y1={cy} x2={cx} y2={cy + vc} color={pen(3)} width={2} />}
      {vc > 1 && <Label x={cx - 8} y={cy + vc} size={12} color={pen(3)} anchor="end" weight={600}><>V<Sub>C</Sub> {sig(r.VC, 3)} V</></Label>}
      <Arrow x1={cx} y1={cy} x2={cx + vr} y2={cy} color={pen(1)} width={2.25} />
      <Label x={cx + 8} y={cy + (net >= 0 ? 15 : -13)} anchor="start" size={12} color={pen(1)} weight={600}><>V<Sub>R</Sub> {sig(r.VR, 3)} V</></Label>
      {Math.abs(net) > 1 && <Arrow x1={cx + vr} y1={cy} x2={cx + vr} y2={cy - net} color="var(--ink-3)" width={1.25} dashed head={6} />}
      {Math.abs(net) > 30 && <Label x={cx + vr + 8} y={cy - net / 2} size={11} color="var(--ink-3)" anchor="start">V<Sub>L</Sub> − V<Sub>C</Sub></Label>}
      <Arrow x1={cx} y1={cy} x2={cx + vr} y2={cy - net} color="var(--ink)" width={2.5} />
      <Label x={cx + vr + 6} y={cy - net + (net >= 0 ? -10 : 12)} size={12} weight={700} anchor="start">{`V ${sig(Math.hypot(r.VR, r.VL - r.VC), 3)} V`}</Label>
      {Math.abs(deg) > 2 && <AngleArc cx={cx} cy={cy} r={22} from={0} to={deg} label="φ" color="var(--accent)" labelR={32} />}
    </svg>
  );
}

function Triangle({ r, R }: { r: LcrResult; R: number }) {
  const x0 = 90;
  const y0 = 150;
  const k = 150 / Math.max(R, Math.abs(r.XL - r.XC), r.Z);
  const w = R * k;
  const h = (r.XL - r.XC) * k;
  return (
    <svg className="sim-figure" viewBox="0 0 340 270" role="img" aria-label={`Impedance triangle: R = ${sig(R, 3)} ohms across, X L minus X C = ${sig(r.XL - r.XC, 3)} ohms ${h >= 0 ? 'up' : 'down'}, Z = ${sig(r.Z, 3)} ohms along the slope.`}>
      <Label x={170} y={12} size={12} weight={700} color="var(--ink-2)">Impedance triangle</Label>
      <g transform={`translate(0 ${h >= 0 ? 40 : -60})`}>
        <line x1={x0} y1={y0} x2={x0 + w} y2={y0} stroke={pen(1)} strokeWidth={2} />
        <line x1={x0 + w} y1={y0} x2={x0 + w} y2={y0 - h} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="4 3" />
        <line x1={x0} y1={y0} x2={x0 + w} y2={y0 - h} stroke="var(--ink)" strokeWidth={2} />
        <Label x={x0 + w / 2} y={y0 + (h >= 0 ? 14 : -14)} size={12} color={pen(1)} weight={600}>{`R = ${sig(R, 3)} Ω`}</Label>
        {Math.abs(h) > 4 && (
          <>
            <Label x={x0 + w + 8} y={y0 - h / 2 - 8} size={12} anchor="start" color="var(--ink-2)">
              X<Sub>L</Sub> − X<Sub>C</Sub>
            </Label>
            <Label x={x0 + w + 8} y={y0 - h / 2 + 9} size={12} anchor="start" color="var(--ink-2)">{`= ${sig(r.XL - r.XC, 3)} Ω`}</Label>
          </>
        )}
        <Label x={x0 + w / 2 - 10} y={y0 - h / 2 + (h >= 0 ? -14 : 14)} size={12} weight={700} anchor="end">{`Z = ${sig(r.Z, 3)} Ω`}</Label>
        {Math.abs(r.phi * DEG) > 2 && <AngleArc cx={x0} cy={y0} r={26} from={0} to={r.phi * DEG} label="φ" color="var(--accent)" labelR={38} />}
      </g>
    </svg>
  );
}

export function Lcr() {
  const [s, set, reset] = useSimState('lcr', SPEC);
  const L = s.Lm * 1e-3;
  const C = s.Cu * 1e-6;
  const r = lcr(s.R, L, C, s.V, s.f);
  const I0 = s.V / s.R;
  const curve = (f: number) => lcr(s.R, L, C, s.V, f).I;
  const fMax = Math.max(r.f0 * 3, s.f * 1.15);
  return (
    <SimFrame
      id="lcr"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Resistance, R" value={s.R} min={1} max={200} typedMin={0.1} typedMax={1e5} unit="Ω" onChange={(R) => set({ R })} />
          <Slider label="Inductance, L" value={s.Lm} min={10} max={500} typedMin={0.01} typedMax={1e5} unit="mH" onChange={(Lm) => set({ Lm })} />
          <Slider label="Capacitance, C" value={s.Cu} min={1} max={50} step={0.5} typedMin={1e-4} typedMax={1e5} unit="μF" onChange={(Cu) => set({ Cu })} />
          <Slider label="Supply voltage, V (r.m.s.)" value={s.V} min={1} max={50} typedMin={0.01} typedMax={1e4} unit="V" onChange={(V) => set({ V })} />
          <Slider label="Supply frequency, f" value={s.f} min={10} max={Math.max(1000, Math.ceil(r.f0 * 3))} typedMin={0.1} typedMax={1e6} unit="Hz" onChange={(f) => set({ f })} marks={[{ value: r.f0, label: 'f₀' }]} />
          <Readouts
            items={[
              [<>X<sub>L</sub></>, `${sig(r.XL, 3)} Ω`],
              [<>X<sub>C</sub></>, `${sig(r.XC, 3)} Ω`],
              ['Impedance Z', `${sig(r.Z, 3)} Ω`],
              ['Current I (r.m.s.)', `${sig(r.I, 3)} A`],
              ['Phase φ', `${sig(r.phi * DEG, 3)}°`],
              ['Resonant frequency f₀', `${sig(r.f0, 4)} Hz`],
              ['Quality factor Q', sig(r.Q, 3)],
            ]}
          />
          <p className="sim-verdict" role="status">
            {natureText(r)}
          </p>
        </>
      }
      below={<ShowWorking title="Series LCR circuit" blocks={working(s, r)} />}
    >
      <div className="fbd-row">
        <Phasors r={r} />
        <Triangle r={r} R={s.R} />
      </div>
      <div className="mt-2">
        <Graph
          height={260}
          label={`Current against frequency: a peak of ${sig(I0, 3)} amperes at f₀ = ${sig(r.f0, 4)} hertz. The shaded band, ${sig(r.f1, 3)} to ${sig(r.f2, 3)} hertz, is where the current is at least I₀/√2. The supply is at ${sig(s.f, 3)} hertz.`}
          xName="f"
          xUnit="Hz"
          model={{
            x: [0, fMax],
            y: [0, I0 * 1.15],
            series: [{ fn: (f) => (f > 0 ? curve(f) : 0), color: 'physics', label: 'I', unit: 'A' }],
            area: { fn: curve, a: r.f1, b: Math.min(r.f2, fMax), color: 'accent' },
            vlines: [{ x: r.f0, label: 'f₀', color: 'ink-3' }],
            markers: [{ x: s.f, y: r.I, label: `now: ${sig(r.I, 3)} A`, color: 'accent' }],
            xLabel: 'Frequency f (Hz)',
            yLabel: 'Current I (A)',
          }}
        />
        <p className="slider-note">Shaded: the bandwidth Δf = f₀/Q = {sig(r.bandwidth, 3)} Hz, between the half-power frequencies.</p>
      </div>
    </SimFrame>
  );
}

export default Lcr;
