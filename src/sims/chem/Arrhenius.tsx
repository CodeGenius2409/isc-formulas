// The Arrhenius equation (v10): the energy profile with Ea and ΔH and a catalyst that lowers the peak,
// ln k against 1/T with slope −Ea/R and both temperatures marked, and the two-temperature working.
import { arrhenius, R, rateRatio } from '../calc/chem';
import { Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider, Toggle } from '../lib/ui';

const SPEC = {
  defaults: { Ea: 50, A: 1e10, T1: 298, T2: 308, dH: -40, cat: false, Ecat: 30 },
  limits: { Ea: [0.1, 1000] as const, A: [1e-10, 1e20] as const, T1: [1, 5000] as const, T2: [1, 5000] as const, dH: [-500, 500] as const, Ecat: [0.1, 1000] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'ten', label: '10 °C warmer', note: 'With Ea = 50 kJ/mol, 298 K to 308 K nearly doubles k: the old rule of thumb.', values: { Ea: 50, T1: 298, T2: 308, cat: false } },
  { id: 'catalyst', label: 'Add a catalyst', note: 'The catalyst gives a path with a lower peak (30 instead of 50 kJ/mol). ΔH is the same; both directions speed up.', values: { Ea: 50, Ecat: 30, cat: true, T1: 298, T2: 308 } },
  { id: 'high', label: 'High Ea', note: 'The higher Ea, the steeper the ln k–1/T line, and the more a rise in temperature speeds the reaction.', values: { Ea: 100, T1: 298, T2: 308, cat: false } },
  { id: 'endo', label: 'Endothermic', note: 'Products above reactants: ΔH > 0. Ea must be at least ΔH.', values: { Ea: 60, dH: 30, cat: false } },
];

function working(s: State): WorkingBlock[] {
  const Ea = s.Ea * 1000;
  const k1 = arrhenius(s.A, Ea, s.T1);
  const ratio = rateRatio(Ea, s.T1, s.T2);
  const blocks: WorkingBlock[] = [
    {
      heading: 'Rate constant',
      steps: [{ tex: `k=Ae^{-E_a/RT}=${tex(s.A, 3)}\\times e^{-\\frac{${tex(Ea, 4)}}{8.314\\times${tex(s.T1, 4)}}}=${tex(k1, 3)}\\ \\text{s}^{-1}`, result: true }],
    },
    {
      heading: 'Two temperatures',
      steps: [
        { tex: `\\log\\frac{k_2}{k_1}=\\frac{E_a}{2.303R}\\left(\\frac1{T_1}-\\frac1{T_2}\\right)=\\frac{${tex(Ea, 4)}}{2.303\\times8.314}\\left(\\frac1{${tex(s.T1, 4)}}-\\frac1{${tex(s.T2, 4)}}\\right)=${tex(Math.log10(ratio), 4)}` },
        { tex: `\\frac{k_2}{k_1}=10^{${tex(Math.log10(ratio), 4)}}=${tex(ratio, 3)}`, result: true },
      ],
    },
    {
      heading: 'The graph',
      steps: [{ tex: `\\ln k=\\ln A-\\frac{E_a}{R}\\cdot\\frac1T\\quad\\Rightarrow\\quad\\text{slope}=-\\frac{E_a}{R}=-\\frac{${tex(Ea, 4)}}{8.314}=${tex(-Ea / R, 4)}\\ \\text{K}` }],
    },
  ];
  if (s.cat) {
    const f = Math.exp(((s.Ea - Math.min(s.Ecat, s.Ea)) * 1000) / (R * s.T1));
    blocks.push({ heading: 'With the catalyst', steps: [{ tex: `\\frac{k_{\\text{cat}}}{k}=e^{(E_a-E_a')/RT}=e^{\\frac{${tex((s.Ea - Math.min(s.Ecat, s.Ea)) * 1000, 4)}}{8.314\\times${tex(s.T1, 4)}}}=${tex(f, 3)}`, result: true }] });
  }
  return blocks;
}

function Profile({ s }: { s: State }) {
  const x0 = 30;
  const x1 = 330;
  const base = 170;
  const scale = 150 / Math.max(s.Ea + Math.max(0, -s.dH), 10);
  const reactant = base - (s.dH < 0 ? -s.dH * scale : 0);
  const product = reactant - s.dH * scale;
  const peak = reactant - s.Ea * scale;
  const peakCat = reactant - Math.min(s.Ecat, s.Ea) * scale;
  const curve = (top: number) => `M${x0},${reactant} L${x0 + 60},${reactant} C${x0 + 110},${reactant} ${x0 + 120},${top} ${x0 + 150},${top} C${x0 + 180},${top} ${x0 + 190},${product} ${x0 + 240},${product} L${x1},${product}`;
  return (
    <svg className="sim-figure" viewBox="0 0 360 220" role="img" aria-label={`Energy profile: the peak is ${sig(s.Ea, 3)} kJ/mol above the reactants${s.cat ? `, ${sig(Math.min(s.Ecat, s.Ea), 3)} with the catalyst` : ''}; the products are ${sig(Math.abs(s.dH), 3)} kJ/mol ${s.dH < 0 ? 'below' : 'above'} them.`}>
      <line x1={x0} y1={10} x2={x0} y2={200} stroke="var(--ink-3)" />
      <Label x={x0 - 6} y={100} size={11} color="var(--ink-3)" anchor="end">
        E
      </Label>
      <Label x={(x0 + x1) / 2} y={212} size={11} color="var(--ink-3)">reaction progress</Label>
      <path d={curve(peak)} fill="none" stroke="var(--ink)" strokeWidth={2} />
      {s.cat && <path d={curve(peakCat)} fill="none" stroke={pen(3)} strokeWidth={2} strokeDasharray="6 4" />}
      <Label x={x0 + 30} y={reactant - 10} size={11} color="var(--ink-2)">reactants</Label>
      <Label x={x1 - 40} y={product - 10} size={11} color="var(--ink-2)">products</Label>
      <line x1={x0 + 60} y1={peak} x2={x0 + 150} y2={peak} stroke="var(--rule-2)" strokeDasharray="3 3" />
      <Arrow x1={x0 + 70} y1={reactant} x2={x0 + 70} y2={peak} color="var(--accent)" width={1.5} head={6} />
      <Label x={x0 + 76} y={(reactant + peak) / 2} anchor="start" size={12} weight={700} color="var(--accent)">{`Ea = ${sig(s.Ea, 3)} kJ/mol`}</Label>
      {s.cat && (
        <>
          <Arrow x1={x0 + 150} y1={reactant} x2={x0 + 150} y2={peakCat} color={pen(3)} width={1.5} head={6} />
          <Label x={x0 + 156} y={peakCat + 14} anchor="start" size={11} color={pen(3)}>{`with catalyst ${sig(Math.min(s.Ecat, s.Ea), 3)}`}</Label>
        </>
      )}
      <line x1={x0 + 240} y1={reactant} x2={x1} y2={reactant} stroke="var(--rule-2)" strokeDasharray="3 3" />
      {Math.abs(s.dH) > 0.5 && <Arrow x1={x1 - 20} y1={reactant} x2={x1 - 20} y2={product} color="var(--ink-2)" width={1.25} head={6} />}
      <Label x={x1 - 26} y={(reactant + product) / 2} anchor="end" size={11} color="var(--ink-2)">{`ΔH = ${s.dH > 0 ? '+' : ''}${sig(s.dH, 3)}`}</Label>
    </svg>
  );
}

export function Arrhenius() {
  const [s, set, reset] = useSimState('arrhenius', SPEC);
  const Ea = s.Ea * 1000;
  const k1 = arrhenius(s.A, Ea, s.T1);
  const k2 = arrhenius(s.A, Ea, s.T2);
  const lo = Math.min(s.T1, s.T2) * 0.85;
  const hi = Math.max(s.T1, s.T2) * 1.15;
  const xs: [number, number] = [1000 / hi, 1000 / lo];
  const lnk = (x: number) => Math.log(s.A) - (Ea / R) * (x / 1000);
  const ys = [lnk(xs[0]), lnk(xs[1])];
  return (
    <SimFrame
      id="arrhenius"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Activation energy, Ea" value={s.Ea} min={5} max={200} step={1} typedMin={0.1} typedMax={1000} unit="kJ/mol" onChange={(v) => set({ Ea: Math.max(v, s.dH) })} />
          <Slider label="Enthalpy change, ΔH" value={s.dH} min={-150} max={Math.min(150, s.Ea)} step={1} typedMin={-500} typedMax={Math.min(500, s.Ea)} unit="kJ/mol" onChange={(dH) => set({ dH })} />
          <Slider label="Temperature T₁" value={s.T1} min={250} max={600} typedMin={1} typedMax={5000} unit="K" onChange={(T1) => set({ T1 })} />
          <Slider label="Temperature T₂" value={s.T2} min={250} max={600} typedMin={1} typedMax={5000} unit="K" onChange={(T2) => set({ T2 })} />
          <Toggle label="Add a catalyst" checked={s.cat} onChange={(cat) => set({ cat })} />
          {s.cat && <Slider label="Ea with the catalyst" value={Math.min(s.Ecat, s.Ea)} min={1} max={s.Ea} step={1} typedMin={0.1} typedMax={s.Ea} unit="kJ/mol" onChange={(Ecat) => set({ Ecat })} />}
          <Readouts
            items={[
              ['k at T₁', `${sig(k1, 3)} s⁻¹`],
              ['k at T₂', `${sig(k2, 3)} s⁻¹`],
              ['k₂/k₁', sig(k2 / k1, 3)],
              ['Fraction with E ≥ Ea at T₁', sig(Math.exp(-Ea / (R * s.T1)), 3)],
            ]}
          />
          <Slider label="Frequency factor, log₁₀ A" value={Math.log10(s.A)} min={0} max={20} step={0.1} typedMin={-10} typedMax={20} onChange={(v) => set({ A: 10 ** v })} note={`A = ${sig(s.A, 3)} s⁻¹`} />
        </>
      }
      below={<ShowWorking title="Arrhenius equation" blocks={working(s)} />}
    >
      <Profile s={s} />
      <Graph
        height={240}
        label={`ln k against 1/T: a straight line of slope −Ea/R = ${sig(-Ea / R, 3)} kelvin. T₁ and T₂ are marked.`}
        xName="1000/T"
        xUnit="K⁻¹"
        model={{
          x: xs,
          y: [Math.min(...ys) - 0.5, Math.max(...ys) + 0.5],
          series: [{ fn: lnk, color: 'chemistry', label: 'ln k' }],
          markers: [
            { x: 1000 / s.T1, y: Math.log(k1), label: 'T₁', color: 'pencil-1' },
            { x: 1000 / s.T2, y: Math.log(k2), label: 'T₂', color: 'accent' },
          ],
          xLabel: '1000/T (K⁻¹)',
          yLabel: 'ln k',
        }}
      />
      <p className="slider-note">Slope = −Ea/R = {sig(-Ea / R, 4)} K: the steeper the line, the bigger the activation energy.</p>
    </SimFrame>
  );
}

export default Arrhenius;
