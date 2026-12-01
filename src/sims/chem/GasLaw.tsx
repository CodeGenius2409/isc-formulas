// Gas laws (v10): a cylinder and piston with moving particles (faster when hotter, hitting the walls
// more often at higher pressure, the volume following V), Boyle's, Charles' and Gay-Lussac's laws, the
// combined law and PV = nRT, the matching graph with the current point, and the unit changes worked.
import { idealPressure, PRESSURE_UNITS, R_ATM } from '../calc/chem';
import { seeded } from '../calc/modern';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const MODES = [
  { id: 'boyle', label: "Boyle's law" },
  { id: 'charles', label: "Charles' law" },
  { id: 'gay', label: "Gay-Lussac's law" },
  { id: 'combined', label: 'Combined' },
  { id: 'ideal', label: 'PV = nRT' },
] as const;

const SPEC = {
  defaults: { mode: 'boyle', n: 1, T: 27, V: 24.6, P: 1, P2: 2, T2: 127, unit: 'atm' },
  choices: { mode: MODES.map((m) => m.id), unit: ['atm', 'kPa', 'mmHg'] as const },
  limits: { n: [0.01, 100] as const, T: [-273, 5000] as const, V: [0.01, 1e5] as const, P: [0.001, 1e4] as const, P2: [0.001, 1e4] as const, T2: [-273, 5000] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'halve', label: 'Halve the volume', note: "Boyle's law: at constant T, halving V doubles P. The particles hit the walls twice as often.", values: { mode: 'boyle', n: 1, T: 27, V: 12.3 } },
  { id: 'heat', label: 'Heat at constant pressure', note: "Charles' law: V ∝ T in kelvin, not °C. 27 °C to 327 °C doubles the kelvin temperature, so doubles V.", values: { mode: 'charles', n: 1, T: 327, P: 1 } },
  { id: 'can', label: 'A sealed can in a fire', note: "Gay-Lussac's law: at constant V, P ∝ T. Hot particles move faster and hit harder.", values: { mode: 'gay', n: 1, T: 327, V: 24.6 } },
  { id: 'stp', label: '1 mol at STP', note: 'At 0 °C and 1 atm, one mole of any ideal gas fills 22.4 L.', values: { mode: 'ideal', n: 1, T: 0, V: 22.4 } },
];

const K = (c: number) => c + 273;

function pressureOf(s: State): number {
  return s.mode === 'charles' ? s.P : s.mode === 'combined' ? s.P : idealPressure(s.n, K(s.T), s.V);
}
function volumeOf(s: State): number {
  return s.mode === 'charles' ? (s.n * R_ATM * K(s.T)) / s.P : s.V;
}

function showP(p: number, unit: string): string {
  return `${sig(p * PRESSURE_UNITS[unit as keyof typeof PRESSURE_UNITS], 3)} ${unit}`;
}

function working(s: State): WorkingBlock[] {
  const T = K(s.T);
  const conv: Step = { tex: `T=${tex(s.T, 4)}+273=${tex(T, 4)}\\ \\text{K}` };
  const pUnits: Step = { say: '1 atm = 101.325 kPa = 760 mmHg; 1 L = 10⁻³ m³.' };
  if (s.mode === 'combined') {
    const T2 = K(s.T2);
    const V2 = (s.P * s.V * T2) / (T * s.P2);
    return [{ heading: 'Combined gas law', steps: [conv, { tex: `T_2=${tex(s.T2, 4)}+273=${tex(T2, 4)}\\ \\text{K}` }, { tex: `\\frac{P_1V_1}{T_1}=\\frac{P_2V_2}{T_2}\\ \\Rightarrow\\ V_2=\\frac{P_1V_1T_2}{T_1P_2}=\\frac{${tex(s.P, 3)}\\times${tex(s.V, 4)}\\times${tex(T2, 4)}}{${tex(T, 4)}\\times${tex(s.P2, 3)}}=${tex(V2, 3)}\\ \\text{L}`, result: true }, pUnits] }];
  }
  if (s.mode === 'charles') {
    const V = volumeOf(s);
    return [{ heading: "Charles' law (P constant)", steps: [conv, { say: 'V is proportional to the temperature in kelvin:' }, { tex: `V=\\frac{nRT}{P}=\\frac{${tex(s.n, 3)}\\times0.0821\\times${tex(T, 4)}}{${tex(s.P, 3)}}=${tex(V, 3)}\\ \\text{L}=${tex(V / 1000, 3)}\\ \\text{m}^3`, result: true }, { tex: `\\frac{V}{T}=${tex(V / T, 4)}\\ \\text{L K}^{-1}\\ \\text{(the same at every T)}` }, pUnits] }];
  }
  const P = pressureOf(s);
  const law = s.mode === 'boyle' ? "Boyle's law (T constant): PV stays the same" : s.mode === 'gay' ? "Gay-Lussac's law (V constant): P/T stays the same" : 'The ideal gas equation';
  const extra: Step = s.mode === 'boyle' ? { tex: `PV=${tex(P, 4)}\\times${tex(s.V, 4)}=${tex(P * s.V, 4)}\\ \\text{L atm}` } : s.mode === 'gay' ? { tex: `\\frac{P}{T}=${tex(P / T, 4)}\\ \\text{atm K}^{-1}` } : { tex: `=${tex(P * 101.325, 4)}\\ \\text{kPa}=${tex(P * 760, 4)}\\ \\text{mmHg}` };
  return [{ heading: law, steps: [conv, { tex: `P=\\frac{nRT}{V}=\\frac{${tex(s.n, 3)}\\times0.0821\\times${tex(T, 4)}}{${tex(s.V, 4)}}=${tex(P, 3)}\\ \\text{atm}`, result: true }, extra, pUnits] }];
}

/** The cylinder: particles bounce inside, the piston at the volume, a gauge with the pressure. */
function Cylinder({ s, clock, V, P, vMax }: { s: State; clock: SimClock; V: number; P: number; vMax: number }) {
  const { t } = useClock(clock);
  const x0 = 40;
  const w = 150;
  const bottom = 240;
  const room = 190;
  const h = Math.max(18, (room * V) / vMax);
  const top = bottom - h;
  const count = Math.min(40, Math.max(4, Math.round(s.n * 14)));
  const speed = 14 * Math.sqrt(K(s.mode === 'combined' ? s.T : s.T) / 300);
  const rand = seeded(3);
  const bounce = (p: number, span: number) => {
    const m = ((p % (2 * span)) + 2 * span) % (2 * span);
    return m < span ? m : 2 * span - m;
  };
  return (
    <svg className="sim-figure" viewBox="0 0 330 270" role="img" aria-label={`A cylinder with ${sig(V, 3)} litres of gas at ${showP(P, s.unit)} and ${sig(K(s.T), 3)} kelvin; the particles move faster the hotter it is.`}>
      <path d={`M${x0},30 L${x0},${bottom} L${x0 + w},${bottom} L${x0 + w},30`} fill="none" stroke="var(--ink)" strokeWidth={2.5} />
      <rect x={x0 + 3} y={top - 12} width={w - 6} height={12} fill="var(--ink-3)" />
      <rect x={x0 + w / 2 - 5} y={14} width={10} height={top - 26} fill="var(--ink-3)" />
      {Array.from({ length: count }, (_, i) => {
        const a = rand() * Math.PI * 2;
        const v = speed * (0.6 + rand() * 0.8);
        const px = bounce(rand() * (w - 12) + Math.cos(a) * v * t * 6, w - 12);
        const py = bounce(rand() * (h - 10) + Math.sin(a) * v * t * 6, h - 10);
        return <circle key={i} cx={x0 + 6 + px} cy={top + 5 + py} r={3.5} fill={pen(1)} />;
      })}
      {/* Gauge. */}
      <circle cx={262} cy={110} r={34} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
      {(() => {
        const frac = Math.min(1, P / 4);
        const ang = (-210 + frac * 240) * (Math.PI / 180);
        return <line x1={262} y1={110} x2={262 + 26 * Math.cos(ang)} y2={110 + 26 * Math.sin(ang)} stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" />;
      })()}
      <line x1={x0 + w} y1={200} x2={236} y2={130} stroke="var(--ink)" strokeWidth={1.5} />
      <Label x={262} y={162} size={12} weight={700}>{showP(P, s.unit)}</Label>
      <Label x={x0 + w / 2} y={258} size={12} color="var(--ink-2)">{`V = ${sig(V, 3)} L,  T = ${sig(K(s.T), 3)} K`}</Label>
    </svg>
  );
}

export function GasLaw() {
  const [s, set, reset] = useSimState('gaslaw', SPEC);
  const { clock, watch } = useSimClock({ end: null, stepSize: 0.25 }, '');
  const V = volumeOf(s);
  const P = pressureOf(s);
  const T = K(s.T);
  const vMax = Math.max(50, V * 1.1);
  const combined = s.mode === 'combined';
  const V2 = combined ? (s.P * s.V * K(s.T2)) / (K(s.T) * s.P2) : 0;
  let graph = null;
  if (s.mode === 'boyle' || s.mode === 'ideal') {
    graph = <Graph height={240} label={`Pressure against volume at ${sig(T, 3)} K: a hyperbola, PV constant. Now V = ${sig(V, 3)} L, P = ${sig(P, 3)} atm.`} xName="V" xUnit="L" model={{ x: [0, vMax], y: [0, Math.min(idealPressure(s.n, T, vMax / 20), P * 4 + 1)], series: [{ fn: (v) => (v > 0 ? idealPressure(s.n, T, v) : NaN), color: 'chemistry', label: 'P', unit: 'atm' }], markers: [{ x: V, y: P, color: 'accent' }], xLabel: 'Volume V (L)', yLabel: 'Pressure P (atm)' }} />;
  } else if (s.mode === 'charles') {
    graph = <Graph height={240} label={`Volume against temperature in kelvin: a straight line through 0 K. Now T = ${sig(T, 3)} K, V = ${sig(V, 3)} L.`} xName="T" xUnit="K" model={{ x: [0, Math.max(700, T * 1.2)], y: [0, (s.n * R_ATM * Math.max(700, T * 1.2)) / s.P], series: [{ fn: (x) => (s.n * R_ATM * x) / s.P, color: 'chemistry', label: 'V', unit: 'L' }], markers: [{ x: T, y: V, color: 'accent' }], vlines: [{ x: 273, label: '0 °C', color: 'ink-3' }], xLabel: 'Temperature T (K)', yLabel: 'Volume V (L)' }} />;
  } else if (s.mode === 'gay') {
    graph = <Graph height={240} label={`Pressure against temperature in kelvin: a straight line through 0 K. Now T = ${sig(T, 3)} K, P = ${sig(P, 3)} atm.`} xName="T" xUnit="K" model={{ x: [0, Math.max(700, T * 1.2)], y: [0, idealPressure(s.n, Math.max(700, T * 1.2), s.V)], series: [{ fn: (x) => idealPressure(s.n, x, s.V), color: 'chemistry', label: 'P', unit: 'atm' }], markers: [{ x: T, y: P, color: 'accent' }], vlines: [{ x: 273, label: '0 °C', color: 'ink-3' }], xLabel: 'Temperature T (K)', yLabel: 'Pressure P (atm)' }} />;
  }
  return (
    <SimFrame
      id="gaslaw"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Law" value={s.mode} onChange={(mode) => set({ mode })} options={MODES.map((m) => ({ id: m.id, label: m.label }))} />
          {!combined && <Slider label="Amount, n" value={s.n} min={0.1} max={3} step={0.1} typedMin={0.01} typedMax={100} unit="mol" onChange={(n) => set({ n })} note={s.mode !== 'ideal' ? 'Held constant.' : undefined} />}
          <Slider label={combined ? 'Temperature before, t₁' : 'Temperature, t'} value={s.T} min={-200} max={500} typedMin={-273} typedMax={5000} unit="°C" onChange={(T) => set({ T })} note={s.mode === 'boyle' ? 'Held constant.' : `${sig(K(s.T), 3)} K`} />
          {s.mode === 'charles' || combined ? (
            <Slider label={combined ? 'Pressure before, P₁' : 'Pressure, P (held constant)'} value={s.P} min={0.1} max={5} step={0.05} typedMin={0.001} typedMax={1e4} unit="atm" onChange={(Pv) => set({ P: Pv })} />
          ) : null}
          {s.mode !== 'charles' && <Slider label={combined ? 'Volume before, V₁' : s.mode === 'gay' ? 'Volume, V (held constant)' : 'Volume, V'} value={s.V} min={1} max={50} step={0.1} typedMin={0.01} typedMax={1e5} unit="L" onChange={(Vv) => set({ V: Vv })} />}
          {combined && (
            <>
              <Slider label="Pressure after, P₂" value={s.P2} min={0.1} max={5} step={0.05} typedMin={0.001} typedMax={1e4} unit="atm" onChange={(P2) => set({ P2 })} />
              <Slider label="Temperature after, t₂" value={s.T2} min={-200} max={500} typedMin={-273} typedMax={5000} unit="°C" onChange={(T2) => set({ T2 })} />
            </>
          )}
          <Choice label="Show pressure in" value={s.unit} onChange={(unit) => set({ unit })} options={[{ id: 'atm', label: 'atm' }, { id: 'kPa', label: 'kPa' }, { id: 'mmHg', label: 'mmHg' }]} />
          <Readouts
            items={
              combined
                ? [
                    ['Volume after, V₂', `${sig(V2, 3)} L`],
                    ['T₁, T₂', `${sig(K(s.T), 3)} K, ${sig(K(s.T2), 3)} K`],
                  ]
                : [
                    ['Pressure P', showP(P, s.unit)],
                    ['Volume V', `${sig(V, 3)} L`],
                    ['Temperature T', `${sig(T, 3)} K`],
                  ]
            }
          />
        </>
      }
      below={<ShowWorking title="Gas laws" blocks={working(s)} note={<>R = 0.0821 L atm K⁻¹ mol⁻¹ = 8.314 J K⁻¹ mol⁻¹. The particles are drawn far bigger and fewer than real molecules.</>} />}
    >
      <div ref={watch}>
        <Cylinder s={s} clock={clock} V={combined ? s.V : V} P={combined ? s.P : P} vMax={combined ? Math.max(50, s.V, V2) * 1.1 : vMax} />
      </div>
      <AnimControls clock={clock} label="Particles" />
      {graph}
      {combined && (
        <Graph
          height={200}
          label={`Before and after: from ${sig(s.V, 3)} L at ${sig(s.P, 3)} atm to ${sig(V2, 3)} L at ${sig(s.P2, 3)} atm.`}
          xName="V"
          xUnit="L"
          model={{ x: [0, Math.max(s.V, V2) * 1.4], y: [0, Math.max(s.P, s.P2) * 1.4], series: [], markers: [{ x: s.V, y: s.P, label: 'before', color: 'pencil-1' }, { x: V2, y: s.P2, label: 'after', color: 'accent' }], xLabel: 'Volume (L)', yLabel: 'Pressure (atm)' }}
        />
      )}
    </SimFrame>
  );
}

export default GasLaw;
