// Chemical equilibrium (v10): concentrations against time as a reaction settles, then a disturbance
// (add a reactant, remove product, raise the pressure, heat or cool) and the new equilibrium; Le
// Chatelier's principle for each; Q against K saying which way it shifts; the ICE table; Kc and Kp.
import { equilibrate, kAt, kpOf, quotient, REACTIONS, type Reaction } from '../calc/chem';
import { Bars } from '../kit/Bars';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Legend, Readouts, Slider } from '../lib/ui';

const DISTURB = [
  { id: 'add', label: 'Add reactant' },
  { id: 'remove', label: 'Remove product' },
  { id: 'pressure', label: 'Double the pressure' },
  { id: 'heat', label: 'Heat by 50 K' },
  { id: 'cool', label: 'Cool by 50 K' },
] as const;

const SPEC = {
  defaults: { rx: 'nh3', dist: 'add', a: 1, b: 3 },
  choices: { rx: REACTIONS.map((r) => r.id), dist: DISTURB.map((d) => d.id) },
  limits: { a: [0.01, 10] as const, b: [0.01, 10] as const },
};
type State = typeof SPEC.defaults;

const EQUATION: Record<string, string> = { hi: 'H₂(g) + I₂(g) ⇌ 2HI(g)', nh3: 'N₂(g) + 3H₂(g) ⇌ 2NH₃(g)', n2o4: 'N₂O₄(g) ⇌ 2NO₂(g)' };
const TEX_NAMES: Record<string, string[]> = { hi: ['\\mathrm{H_2}', '\\mathrm{I_2}', '\\mathrm{HI}'], nh3: ['\\mathrm{N_2}', '\\mathrm{H_2}', '\\mathrm{NH_3}'], n2o4: ['\\mathrm{N_2O_4}', '\\mathrm{NO_2}'] };

const PRESETS: Preset<State>[] = [
  { id: 'haber', label: 'Haber process: add N₂', note: 'Adding N₂ makes Q < K, so more NH₃ forms, using up some of the added N₂ (and H₂).', values: { rx: 'nh3', dist: 'add', a: 1, b: 3 } },
  { id: 'squeeze', label: 'Haber process: squeeze', note: 'Doubling the pressure favours the side with fewer gas moles: 2 on the right against 4 on the left, so more NH₃.', values: { rx: 'nh3', dist: 'pressure', a: 1, b: 3 } },
  { id: 'hi', label: 'H₂ + I₂: squeeze', note: 'Equal gas moles on both sides (2 and 2): pressure makes no difference to the position.', values: { rx: 'hi', dist: 'pressure', a: 1, b: 1 } },
  { id: 'brown', label: 'N₂O₄ ⇌ 2NO₂: heat', note: 'The forward reaction is endothermic (ΔH = +57 kJ), so heating raises K and makes more brown NO₂.', values: { rx: 'n2o4', dist: 'heat', a: 0.1, b: 0 } },
];

function initial(r: Reaction, s: State): number[] {
  const reactants = r.species.filter((x) => x.nu < 0).length;
  return r.species.map((x, i) => (x.nu > 0 ? 0 : i === 0 ? s.a : reactants > 1 ? s.b : 0));
}

function disturb(r: Reaction, c: number[], dist: string): number[] {
  if (dist === 'add') return c.map((v, i) => (i === 0 ? v + 0.5 : v));
  if (dist === 'remove') return c.map((v, i) => (r.species[i].nu > 0 ? v / 2 : v));
  if (dist === 'pressure') return c.map((v) => v * 2);
  return c;
}

function explain(r: Reaction, dist: string, dn: number): string {
  const exo = r.dH < 0;
  switch (dist) {
    case 'add':
      return 'Adding a reactant: the system uses some of it up, shifting to the right (forward), until Q is back to K.';
    case 'remove':
      return 'Removing product: the system makes more of it, shifting to the right (forward).';
    case 'pressure':
      return dn === 0 ? 'Equal gas moles on both sides: pressure changes every concentration alike and the position does not change.' : `Higher pressure favours fewer gas moles: the system shifts to the ${dn < 0 ? 'right' : 'left'}.`;
    case 'heat':
      return `Heating favours the endothermic direction. The forward reaction is ${exo ? 'exothermic' : 'endothermic'}, so K ${exo ? 'falls' : 'rises'} and the system shifts to the ${exo ? 'left' : 'right'}.`;
    default:
      return `Cooling favours the exothermic direction. The forward reaction is ${exo ? 'exothermic' : 'endothermic'}, so K ${exo ? 'rises' : 'falls'} and the system shifts to the ${exo ? 'right' : 'left'}.`;
  }
}

export function Equilibrium() {
  const [s, set, reset] = useSimState('equilibrium', SPEC);
  const r = REACTIONS.find((x) => x.id === s.rx) ?? REACTIONS[0];
  const c0 = initial(r, s);
  const eq1 = equilibrate(r, c0, r.Kc);
  const T2 = s.dist === 'heat' ? r.T + 50 : s.dist === 'cool' ? r.T - 50 : r.T;
  const K2 = kAt(r, T2);
  const after = disturb(r, eq1, s.dist);
  const Q = quotient(r, after);
  const eq2 = equilibrate(r, after, K2);
  const { Kp, dn } = kpOf(r, r.Kc, r.T);
  const shift = Math.abs(Math.log(Q / K2)) < 1e-6 ? 'none' : Q < K2 ? 'forward' : 'backward';
  const TAU = 0.8;
  const AT = 4;
  const at = (i: number) => (t: number) => (t < AT ? eq1[i] + (c0[i] - eq1[i]) * Math.exp(-t / TAU) : eq2[i] + (after[i] - eq2[i]) * Math.exp(-(t - AT) / TAU));
  const top = Math.max(...c0, ...eq1, ...after, ...eq2) * 1.15;
  const colours = ['pencil-1', 'pencil-3', 'pencil-4'];
  const names = TEX_NAMES[r.id];
  const x = (eq1[0] - c0[0]) / r.species[0].nu;
  const ice: Step[] = [
    { say: `Initial, change and equilibrium concentrations (mol L⁻¹), with x the amount of ${r.species[0].name} used per litre:` },
    { tex: `\\begin{array}{l|${r.species.map(() => 'c').join('')}}&${names.join('&')}\\\\\\hline\\text{I}&${c0.map((v) => tex(v, 3)).join('&')}\\\\\\text{C}&${r.species.map((sp) => `${sp.nu > 0 ? '+' : '-'}${Math.abs(sp.nu) === 1 ? '' : Math.abs(sp.nu)}x`).join('&')}\\\\\\text{E}&${eq1.map((v) => tex(v, 3)).join('&')}\\end{array}` },
    { tex: `K_c=\\frac{${r.species.filter((sp) => sp.nu > 0).map((sp) => `[${names[r.species.indexOf(sp)]}]^{${sp.nu}}`).join('')}}{${r.species.filter((sp) => sp.nu < 0).map((sp) => `[${names[r.species.indexOf(sp)]}]${-sp.nu > 1 ? `^{${-sp.nu}}` : ''}`).join('')}}=${tex(r.Kc, 3)}\\ \\Rightarrow\\ x=${tex(x, 3)}` },
  ];
  const blocks: WorkingBlock[] = [
    { heading: 'ICE table', steps: ice },
    { heading: 'Kp', steps: [{ tex: `K_p=K_c(RT)^{\\Delta n}=${tex(r.Kc, 3)}\\times(0.0821\\times${r.T})^{${dn}}=${tex(Kp, 3)}`, result: true }, { say: `Δn = moles of gaseous products − reactants = ${sig(dn, 3)}.` }] },
    { heading: 'After the change', steps: [{ tex: `Q=${tex(Q, 3)},\\qquad K=${tex(K2, 3)}${T2 !== r.T ? `\\ \\text{(at ${T2} K)}` : ''}` }, { say: shift === 'none' ? 'Q = K: nothing changes.' : `Q ${Q < K2 ? '<' : '>'} K, so the reaction goes ${shift === 'forward' ? 'forward (to the right)' : 'backward (to the left)'} until Q = K again.` }] },
  ];
  return (
    <SimFrame
      id="equilibrium"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="eq-rx">
              Reaction
            </label>
            <select id="eq-rx" className="field" value={r.id} onChange={(e) => {
              const rx = REACTIONS.find((q) => q.id === e.target.value)!;
              set({ rx: rx.id, a: rx.id === 'n2o4' ? 0.1 : 1, b: rx.id === 'nh3' ? 3 : rx.id === 'hi' ? 1 : 0 });
            }}>
              {REACTIONS.map((q) => (
                <option key={q.id} value={q.id}>
                  {EQUATION[q.id]}
                </option>
              ))}
            </select>
            <p className="mt-1 text-step--1 text-ink-2">
              Kc = {sig(r.Kc, 3)} at {r.T} K; ΔH = {r.dH > 0 ? '+' : '−'}
              {Math.abs(r.dH)} kJ/mol.
            </p>
          </div>
          <Slider label={`Starting [${r.species[0].name}]`} value={s.a} min={0.05} max={3} step={0.05} typedMin={0.01} typedMax={10} unit="mol/L" onChange={(a) => set({ a })} />
          {r.species.filter((q) => q.nu < 0).length > 1 && <Slider label={`Starting [${r.species[1].name}]`} value={s.b} min={0.05} max={5} step={0.05} typedMin={0.01} typedMax={10} unit="mol/L" onChange={(b) => set({ b })} />}
          <Choice label="Then" value={s.dist} onChange={(dist) => set({ dist })} options={DISTURB.map((d) => ({ id: d.id, label: d.label }))} />
          <Readouts items={r.species.map((sp, i) => [`[${sp.name}] at equilibrium`, `${sig(eq1[i], 3)} → ${sig(eq2[i], 3)} mol/L`] as [string, string])} />
          <p className="sim-verdict" role="status">
            {explain(r, s.dist, dn)}
          </p>
        </>
      }
      below={<ShowWorking title="Chemical equilibrium" blocks={blocks} note={<>K values are textbook values; the change of K with temperature uses van’t Hoff’s equation. The time axis shows the shape only.</>} />}
    >
      <Graph
        height={280}
        label={`Concentrations settle to equilibrium; at the dashed line the ${DISTURB.find((d) => d.id === s.dist)!.label.toLowerCase()} disturbs it and they settle again.`}
        xName="t"
        model={{
          x: [0, 10],
          y: [0, top],
          series: r.species.map((sp, i) => ({ fn: at(i), color: colours[i], label: sp.name, unit: 'mol/L', dash: i === 1 })),
          vlines: [{ x: AT, label: DISTURB.find((d) => d.id === s.dist)!.label.toLowerCase(), color: 'accent' }],
          xLabel: 'Time (shape only)',
          yLabel: 'Concentration (mol/L)',
        }}
      />
      <Legend items={r.species.map((sp, i) => ({ label: sp.name, color: colours[i], dash: i === 1 }))} />
      <Bars
        title={`Just after the change: Q against K (${shift === 'none' ? 'no shift' : shift === 'forward' ? 'Q < K, shifts forward' : 'Q > K, shifts backward'})`}
        rows={[
          { label: 'Q', value: Q, unit: '', pen: 1 },
          { label: 'K', value: K2, unit: '', pen: 'ink-2', hatch: true },
        ]}
      />
    </SimFrame>
  );
}

export default Equilibrium;
