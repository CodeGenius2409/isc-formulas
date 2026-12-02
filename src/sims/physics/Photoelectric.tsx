// The photoelectric effect (v10): photons striking a metal plate and electrons thrown out (or not),
// faster for more energetic photons and more of them for brighter light; metals with their real work
// functions; K_max against frequency with the threshold and slope h; current against voltage with the
// stopping potential; and the working.
import { photoelectric, H, E_CHARGE, C } from '../calc/modern';
import { wavelengthColor } from '../calc/optics';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

/** Work functions in eV (the values in the NCERT table, which ISC questions use). */
const METALS = [
  { id: 'Cs', name: 'Caesium', phi: 2.14 },
  { id: 'K', name: 'Potassium', phi: 2.3 },
  { id: 'Na', name: 'Sodium', phi: 2.75 },
  { id: 'Ca', name: 'Calcium', phi: 3.2 },
  { id: 'Zn', name: 'Zinc', phi: 4.3 },
  { id: 'Cu', name: 'Copper', phi: 4.65 },
  { id: 'Pt', name: 'Platinum', phi: 5.65 },
];

const SPEC = {
  defaults: { f14: 7, phi: 2.3, intensity: 50 },
  limits: { f14: [0.1, 100] as const, phi: [0.1, 20] as const, intensity: [0, 100] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'below', label: 'Below the threshold', note: 'Red light, 4.3 × 10¹⁴ Hz, on potassium: each photon has too little energy. No electrons, however bright the light.', values: { f14: 4.3, phi: 2.3, intensity: 100 } },
  { id: 'brighter', label: 'Brighter light', note: 'More intensity means more photons, so more electrons, but each still has the same greatest kinetic energy.', values: { f14: 8, phi: 2.3, intensity: 100 } },
  { id: 'uv', label: 'Ultraviolet on zinc', note: 'Zinc needs 4.30 eV: only ultraviolet will do. At 15 × 10¹⁴ Hz, Kₘₐₓ = 1.92 eV.', values: { f14: 15, phi: 4.3, intensity: 50 } },
  { id: 'caesium', label: 'Caesium', note: 'Caesium has the smallest work function here, 2.14 eV, so even yellow-green light works.', values: { f14: 5.5, phi: 2.14, intensity: 50 } },
];

const H_EV = H / E_CHARGE;

function working(s: State): WorkingBlock[] {
  const f = s.f14 * 1e14;
  const p = photoelectric(f, s.phi);
  return [
    {
      heading: "Einstein's photoelectric equation",
      steps: [
        { tex: `E=h\\nu=\\frac{6.63\\times10^{-34}\\times${tex(f, 3)}}{1.6\\times10^{-19}}=${tex(p.photon, 3)}\\ \\text{eV}` },
        { tex: `K_{\\max}=h\\nu-\\phi_0=${tex(p.photon, 3)}-${tex(s.phi, 3)}=${tex(p.photon - s.phi, 3)}\\ \\text{eV}`, result: true },
        { say: p.emits ? 'Positive, so electrons are emitted.' : 'Not positive: no electrons are emitted, whatever the intensity.' },
        ...(p.emits ? [{ tex: `V_0=\\frac{K_{\\max}}{e}=${tex(p.stopping, 3)}\\ \\text{V}`, result: true }] : []),
      ],
    },
    {
      heading: 'Threshold',
      steps: [
        { tex: `\\nu_0=\\frac{\\phi_0}{h}=\\frac{${tex(s.phi, 3)}\\times1.6\\times10^{-19}}{6.63\\times10^{-34}}=${tex(p.f0, 3)}\\ \\text{Hz}`, result: true },
        { tex: `\\lambda_0=\\frac{c}{\\nu_0}=${tex(p.lambda0 * 1e9, 3)}\\ \\text{nm}` },
        { say: 'The slope of the Kₘₐₓ–ν graph is h, the same for every metal; the metals differ only in where the line starts.' },
      ],
    },
  ];
}

/** Photons streaming in from the left, electrons leaving the plate, on one clock. */
function Scene({ s, clock }: { s: State; clock: SimClock }) {
  const { t } = useClock(clock);
  const f = s.f14 * 1e14;
  const p = photoelectric(f, s.phi);
  const lambda = (C / f) * 1e9;
  const colour = wavelengthColor(lambda) ?? 'var(--ink-2)';
  const count = Math.round((s.intensity / 100) * 10);
  const plate = 210;
  const vMax = Math.sqrt(p.kmax);
  const photons = [];
  const electrons = [];
  for (let k = 0; k < count; k++) {
    const phase = (t * 0.8 + k / Math.max(count, 1)) % 1;
    const y = 40 + ((k * 37) % 150);
    const x = 30 + phase * (plate - 40);
    photons.push(<path key={`p${k}`} d={`M${x - 16},${y} q4,-6 8,0 t8,0`} fill="none" stroke={colour} strokeWidth={2} />);
    if (p.emits) {
      // Each electron leaves after its photon arrives, with a speed up to the greatest.
      const since = (phase + 1 - 0.0) % 1;
      const share = 0.5 + 0.5 * (((k * 53) % 10) / 10);
      const ex = plate + 8 + since * 120 * vMax * share;
      if (ex < 350) electrons.push(<circle key={`e${k}`} cx={ex} cy={y + since * 10 * ((k % 3) - 1)} r={4} fill={pen(1)} />);
    }
  }
  return (
    <svg className="sim-figure" viewBox="0 0 360 230" role="img" aria-label={`Light of ${sig(s.f14, 3)} × 10¹⁴ hertz (${sig(lambda, 3)} nanometres) falls on a metal of work function ${sig(s.phi, 3)} eV. ${p.emits ? `Electrons come out with up to ${sig(p.kmax, 3)} eV.` : 'No electrons come out.'}`}>
      <rect x={plate} y={24} width={10} height={180} fill="var(--ink-3)" />
      <Label x={plate + 5} y={216} size={11} color="var(--ink-2)">{`metal, φ₀ = ${sig(s.phi, 3)} eV`}</Label>
      {photons}
      {electrons}
      <Label x={20} y={14} anchor="start" size={11} color="var(--ink-2)">{`photons, ${sig(p.photon, 3)} eV each${wavelengthColor(lambda) ? '' : lambda < 380 ? ' (ultraviolet)' : ' (infrared)'}`}</Label>
      {p.emits ? <Label x={350} y={14} anchor="end" size={11} color={pen(1)}>{`electrons, up to ${sig(p.kmax, 3)} eV`}</Label> : <Label x={350} y={110} anchor="end" size={12} color="var(--ink-2)" weight={700}>no electrons</Label>}
    </svg>
  );
}

export function Photoelectric() {
  const [s, set, reset] = useSimState('photoelectric', SPEC);
  const f = s.f14 * 1e14;
  const p = photoelectric(f, s.phi);
  const { clock, watch } = useSimClock({ end: 5, stepSize: 0.1, loop: true }, '');
  const metal = METALS.find((m) => Math.abs(m.phi - s.phi) < 1e-9);
  const Is = s.intensity / 100;
  const V0 = p.stopping;
  const current = (I: number) => (V: number) => (!p.emits ? 0 : V <= -V0 ? 0 : V >= 0 ? I * (1 - 0.25 * Math.exp(-V / Math.max(V0, 0.3))) : I * 0.75 * ((V + V0) / V0) ** 1.4);
  const vLo = -Math.max(V0 * 1.3, 1);
  return (
    <SimFrame
      id="photoelectric"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="pe-metal">
              Metal
            </label>
            <select id="pe-metal" className="field" value={metal?.id ?? ''} onChange={(e) => e.target.value && set({ phi: METALS.find((m) => m.id === e.target.value)!.phi })}>
              {!metal && <option value="">Your value, {sig(s.phi, 3)} eV</option>}
              {METALS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}, {m.phi.toFixed(2)} eV
                </option>
              ))}
            </select>
          </div>
          <Slider label="Work function, φ₀" value={s.phi} min={1} max={6} step={0.01} typedMin={0.1} typedMax={20} unit="eV" onChange={(phi) => set({ phi })} />
          <Slider label="Frequency, ν" value={s.f14} min={1} max={20} step={0.1} typedMin={0.1} typedMax={100} unit="× 10¹⁴ Hz" onChange={(f14) => set({ f14 })} marks={[{ value: p.f0 / 1e14, label: 'ν₀' }]} />
          <Slider label="Intensity" value={s.intensity} min={0} max={100} step={5} unit="%" onChange={(intensity) => set({ intensity })} note="Brighter light: more photons, so more electrons, but not faster ones." />
          <Readouts
            items={[
              ['Photon energy hν', `${sig(p.photon, 3)} eV`],
              ['Greatest kinetic energy', p.emits ? `${sig(p.kmax, 3)} eV` : '0: no emission'],
              ['Stopping potential', p.emits ? `${sig(p.stopping, 3)} V` : 'none'],
              ['Threshold frequency ν₀', `${sig(p.f0 / 1e14, 3)} × 10¹⁴ Hz`],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Photoelectric effect" blocks={working(s)} />}
    >
      <div ref={watch}>
        <Scene s={s} clock={clock} />
      </div>
      <AnimControls clock={clock} label="Light" />
      <div className="fbd-row mt-2">
        <div>
          <Graph
            height={220}
            label={`Greatest kinetic energy against frequency: zero up to the threshold ${sig(p.f0 / 1e14, 3)} × 10¹⁴ hertz, then a straight line of slope h.`}
            xName="ν"
            xUnit="× 10¹⁴ Hz"
            model={{
              x: [0, 20],
              y: [0, H_EV * 20e14],
              series: [{ fn: (x) => Math.max(0, H_EV * x * 1e14 - s.phi), color: 'physics', label: 'Kₘₐₓ', unit: 'eV' }],
              vlines: [{ x: p.f0 / 1e14, label: 'ν₀', color: 'ink-3' }],
              markers: [{ x: s.f14, y: p.kmax, color: 'accent' }],
              xLabel: 'Frequency ν (× 10¹⁴ Hz)',
              yLabel: 'Kₘₐₓ (eV)',
            }}
          />
          <p className="slider-note">Slope = h = {sig(H_EV, 3)} eV s.</p>
        </div>
        <div>
          <Graph
            height={220}
            label={p.emits ? `Photocurrent against the anode's voltage: zero below the stopping potential, −${sig(V0, 3)} volts, rising to a saturation current that grows with the intensity. The dashed curve, at half the intensity, stops at the same voltage.` : 'No photocurrent at any voltage: the light is below the threshold frequency.'}
            xName="V"
            xUnit="V"
            model={{
              x: [vLo, Math.max(V0, 1) * 1.5],
              y: [0, 1.1],
              series: [
                { fn: current(Is), color: 'physics', label: 'I (relative)' },
                { fn: current(Is / 2), color: 'pencil-3', dash: true },
              ],
              vlines: p.emits ? [{ x: -V0, label: '−V₀', color: 'accent' }] : [],
              xLabel: 'Anode voltage V (V)',
              yLabel: 'Current (relative)',
            }}
          />
          <p className="slider-note">Solid: this intensity. Dashed: half as bright; the same stopping potential. The shape of the curve is qualitative.</p>
        </div>
      </div>
    </SimFrame>
  );
}

export default Photoelectric;
