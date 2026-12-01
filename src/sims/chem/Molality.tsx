// Solution concentrations (v10): a beaker whose level follows the volume and whose colour deepens with
// concentration, solute particles, a balance with the solute's mass, every measure the syllabus uses
// (molarity, molality, normality, mole fraction, mass %, ppm), dilution with two beakers, the steps to
// make the solution, and the working with each unit changed.
import { solution } from '../calc/chem';
import { Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SOLUTES = [
  { id: 'NaCl', name: 'Sodium chloride, NaCl', M: 58.5, n: 1 },
  { id: 'NaOH', name: 'Sodium hydroxide, NaOH', M: 40, n: 1 },
  { id: 'Na2CO3', name: 'Sodium carbonate, Na₂CO₃', M: 106, n: 2 },
  { id: 'oxalic', name: 'Oxalic acid, H₂C₂O₄·2H₂O', M: 126, n: 2 },
  { id: 'H2SO4', name: 'Sulphuric acid, H₂SO₄', M: 98, n: 2 },
  { id: 'glucose', name: 'Glucose, C₆H₁₂O₆', M: 180, n: 1 },
  { id: 'urea', name: 'Urea, CO(NH₂)₂', M: 60, n: 1 },
] as const;

const SPEC = {
  defaults: { mode: 'make', solute: 'NaCl', m: 5.85, V: 250, rho: 1, V2: 500 },
  choices: { mode: ['make', 'dilute'] as const, solute: SOLUTES.map((x) => x.id) },
  limits: { m: [0.001, 1e5] as const, V: [0.1, 1e6] as const, rho: [0.5, 3] as const, V2: [0.1, 1e7] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'decimolar', label: '0.4 M NaCl', note: '5.85 g is 0.100 mol of NaCl; in 250 mL that is 0.4 mol per litre.', values: { mode: 'make', solute: 'NaCl', m: 5.85, V: 250, rho: 1 } },
  { id: 'normal', label: 'Decinormal oxalic acid', note: 'Oxalic acid gives 2 H⁺, so its normality is twice its molarity: 1.575 g in 250 mL is 0.05 M but 0.1 N.', values: { mode: 'make', solute: 'oxalic', m: 1.575, V: 250, rho: 1 } },
  { id: 'glucose', label: 'Glucose for molality', note: 'A dense solution: molality (per kg of water) is bigger than molarity (per litre of solution).', values: { mode: 'make', solute: 'glucose', m: 90, V: 500, rho: 1.06 } },
  { id: 'dilute', label: 'Dilute to twice the volume', note: 'The moles stay the same, so the concentration halves: M₁V₁ = M₂V₂.', values: { mode: 'dilute', solute: 'NaCl', m: 5.85, V: 250, V2: 500 } },
];

function working(s: State, sol: (typeof SOLUTES)[number]): WorkingBlock[] {
  const r = solution(s.m, sol.M, s.V, s.rho, sol.n);
  const blocks: WorkingBlock[] = [
    {
      heading: 'Moles and molarity',
      steps: [
        { say: 'Grams to moles, and millilitres to litres:' },
        { tex: `n=\\frac{m}{M}=\\frac{${tex(s.m, 4)}\\ \\text{g}}{${tex(sol.M, 4)}\\ \\text{g mol}^{-1}}=${tex(r.moles, 3)}\\ \\text{mol}` },
        { tex: `V=\\frac{${tex(s.V, 4)}}{1000}=${tex(s.V / 1000, 4)}\\ \\text{L}` },
        { tex: `\\text{Molarity}=\\frac{n}{V}=\\frac{${tex(r.moles, 4)}}{${tex(s.V / 1000, 4)}}=${tex(r.molarity, 3)}\\ \\text{mol L}^{-1}`, result: true },
        { tex: `\\text{Normality}=\\text{molarity}\\times n\\text{-factor}=${tex(r.molarity, 4)}\\times${sol.n}=${tex(r.normality, 3)}\\ \\text{N}` },
      ],
    },
    {
      heading: 'Measures by mass',
      steps: [
        { tex: `\\text{mass of solution}=\\rho V=${tex(s.rho, 3)}\\times${tex(s.V, 4)}=${tex(r.solutionMass, 4)}\\ \\text{g};\\quad \\text{water}=${tex(r.solutionMass, 4)}-${tex(s.m, 4)}=${tex(r.solventMass, 4)}\\ \\text{g}` },
        { tex: `\\text{Molality}=\\frac{n}{\\text{kg of solvent}}=\\frac{${tex(r.moles, 4)}}{${tex(r.solventMass / 1000, 4)}}=${tex(r.molality, 3)}\\ \\text{mol kg}^{-1}`, result: true },
        { tex: `x_{\\text{solute}}=\\frac{n}{n+n_{\\text{water}}}=\\frac{${tex(r.moles, 4)}}{${tex(r.moles, 4)}+\\frac{${tex(r.solventMass, 4)}}{18}}=${tex(r.moleFraction, 3)}` },
        { tex: `\\text{mass }\\%=\\frac{${tex(s.m, 4)}}{${tex(r.solutionMass, 4)}}\\times100=${tex(r.massPercent, 3)}\\%,\\qquad \\text{ppm}=\\frac{${tex(s.m, 4)}}{${tex(r.solutionMass, 4)}}\\times10^6=${tex(r.ppm, 3)}` },
      ],
    },
  ];
  if (s.mode === 'dilute') {
    const M2 = (r.molarity * s.V) / s.V2;
    blocks.push({ heading: 'Dilution', steps: [{ say: 'Adding water changes the volume, not the moles:' }, { tex: `M_1V_1=M_2V_2\\ \\Rightarrow\\ M_2=\\frac{${tex(r.molarity, 4)}\\times${tex(s.V, 4)}}{${tex(s.V2, 4)}}=${tex(M2, 3)}\\ \\text{mol L}^{-1}`, result: true }, { tex: `\\text{water to add}=V_2-V_1=${tex(s.V2 - s.V, 4)}\\ \\text{mL}` }] });
  }
  return blocks;
}

/** A beaker with its level at the volume, its colour by concentration, and the solute as dots. */
function Beaker({ x, V, cap, molarity, moles, label }: { x: number; V: number; cap: number; molarity: number; moles: number; label: string }) {
  const top = 20;
  const bottom = 170;
  const w = 110;
  const level = bottom - ((bottom - top - 10) * Math.min(V, cap)) / cap;
  const depth = Math.min(0.85, 0.12 + molarity * 0.35);
  const dots = Math.min(60, Math.max(3, Math.round(moles * 120)));
  return (
    <g>
      <rect x={x + 2} y={level} width={w - 4} height={bottom - level - 1} fill={pen(1)} fillOpacity={depth} />
      {Array.from({ length: dots }, (_, i) => {
        const px = x + 10 + ((i * 37) % (w - 20));
        const py = level + 6 + ((i * 53) % Math.max(6, bottom - level - 12));
        return <circle key={i} cx={px} cy={py} r={2} fill="var(--ink)" fillOpacity={0.7} />;
      })}
      <path d={`M${x},${top} L${x},${bottom} L${x + w},${bottom} L${x + w},${top}`} fill="none" stroke="var(--ink)" strokeWidth={2} />
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={x + w - 14} x2={x + w} y1={bottom - (bottom - top - 10) * f} y2={bottom - (bottom - top - 10) * f} stroke="var(--ink-3)" />
      ))}
      <Label x={x + w / 2} y={level - 10} size={11} color="var(--ink-2)">{`${sig(V, 3)} mL`}</Label>
      <Label x={x + w / 2} y={bottom + 16} size={12} weight={700}>{label}</Label>
      <Label x={x + w / 2} y={bottom + 31} size={11} color="var(--ink-2)" mono>{`${sig(molarity, 3)} M`}</Label>
    </g>
  );
}

export function Molality() {
  const [s, set, reset] = useSimState('molality', SPEC);
  const sol = SOLUTES.find((x) => x.id === s.solute) ?? SOLUTES[0];
  const r = solution(s.m, sol.M, s.V, s.rho, sol.n);
  const dilute = s.mode === 'dilute';
  const M2 = (r.molarity * s.V) / s.V2;
  const cap = Math.max(s.V, dilute ? s.V2 : 0) * 1.15;
  return (
    <SimFrame
      id="molality"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'make', label: 'Make a solution' }, { id: 'dilute', label: 'Dilute it' }]} />
          <div>
            <label className="lbl" htmlFor="sol-solute">
              Solute
            </label>
            <select id="sol-solute" className="field" value={sol.id} onChange={(e) => set({ solute: e.target.value })}>
              {SOLUTES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}, {x.M} g/mol
                </option>
              ))}
            </select>
          </div>
          <Slider label="Mass of solute, m" value={s.m} min={0.1} max={100} step={0.05} typedMin={0.001} typedMax={1e5} unit="g" onChange={(m) => set({ m })} />
          <Slider label="Volume of solution, V" value={s.V} min={10} max={1000} step={5} typedMin={0.1} typedMax={1e6} unit="mL" onChange={(V) => set({ V, V2: Math.max(s.V2, V) })} />
          <Slider label="Density of the solution, ρ" value={s.rho} min={0.9} max={1.5} step={0.01} typedMin={0.5} typedMax={3} unit="g/mL" onChange={(rho) => set({ rho })} note="Needed for molality, mole fraction and mass %." />
          {dilute && <Slider label="Volume after diluting, V₂" value={s.V2} min={s.V} max={Math.max(2000, s.V * 4)} step={5} typedMin={s.V} typedMax={1e7} unit="mL" onChange={(V2) => set({ V2 })} />}
          <Readouts
            items={[
              ['Moles of solute', `${sig(r.moles, 3)} mol`],
              ['Molarity', `${sig(r.molarity, 3)} mol/L`],
              ['Molality', r.solventMass > 0 ? `${sig(r.molality, 3)} mol/kg` : '—'],
              ['Normality', `${sig(r.normality, 3)} N`],
              ['Mole fraction of solute', sig(r.moleFraction, 3)],
              ['Mass %', `${sig(r.massPercent, 3)}%`],
              ['ppm', sig(r.ppm, 3)],
              ...(dilute ? ([['After diluting', `${sig(M2, 3)} mol/L`]] as [string, string][]) : []),
            ]}
          />
          {r.solventMass <= 0 && <p className="var-warn">The solute weighs more than the solution: lower the mass or raise the volume or density.</p>}
        </>
      }
      below={
        <>
          <section className="sim-working">
            <h2 className="tool-subhead">How to make it</h2>
            <ol className="mt-1 list-decimal pl-5">
              <li>Weigh {sig(s.m, 3)} g of {sol.name.split(',')[0].toLowerCase()} on a watch glass.</li>
              <li>Dissolve it in a little distilled water in a beaker.</li>
              <li>Pour it through a funnel into a {sig(s.V, 3)} mL volumetric flask, rinsing the beaker and funnel into it.</li>
              <li>Add distilled water up to the mark, the last drops with a dropper, and shake to mix.</li>
              {dilute && <li>To dilute: add {sig(s.V2 - s.V, 3)} mL of water, making {sig(s.V2, 3)} mL of {sig(M2, 3)} M solution.</li>}
            </ol>
          </section>
          <ShowWorking title="Solution concentrations" blocks={working(s, sol)} />
        </>
      }
    >
      <svg className="sim-figure" viewBox={dilute ? '0 0 340 260' : '0 0 340 260'} role="img" aria-label={`${sig(s.m, 3)} grams of ${sol.name} in ${sig(s.V, 3)} millilitres: ${sig(r.molarity, 3)} moles per litre${dilute ? `, diluted to ${sig(s.V2, 3)} millilitres, ${sig(M2, 3)} moles per litre` : ''}.`}>
        {/* The balance. */}
        {!dilute && (
          <g>
            <rect x={200} y={170} width={110} height={22} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
            <rect x={218} y={175} width={74} height={12} fill="var(--paper-3, var(--paper))" stroke="var(--ink-3)" />
            <Label x={255} y={181} size={11} mono>{`${sig(s.m, 4)} g`}</Label>
            <line x1={215} y1={164} x2={295} y2={164} stroke="var(--ink)" strokeWidth={2} />
            <line x1={255} y1={164} x2={255} y2={170} stroke="var(--ink)" strokeWidth={2} />
            {Array.from({ length: Math.min(30, Math.max(3, Math.round(s.m))) }, (_, i) => (
              <circle key={i} cx={240 + ((i * 7) % 30)} cy={160 - Math.floor(i / 5) * 3} r={2} fill="var(--ink)" fillOpacity={0.7} />
            ))}
            <Label x={255} y={210} size={11} color="var(--ink-2)">balance</Label>
          </g>
        )}
        <Beaker x={30} V={s.V} cap={cap} molarity={r.molarity} moles={r.moles} label={dilute ? 'before' : 'solution'} />
        {dilute && <Beaker x={200} V={s.V2} cap={cap} molarity={M2} moles={r.moles} label="after" />}
      </svg>
    </SimFrame>
  );
}

export default Molality;
