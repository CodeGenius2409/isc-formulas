// The Nernst equation (v10): a galvanic cell with the anode and cathode named, electrons moving in the
// wire, ions moving in the salt bridge and a voltmeter reading E; electrodes picked from the standard
// reduction potentials; the cell notation; and the working for E°cell, E and ΔG = −nFE.
import { cell, ELECTRODES, type Electrode } from '../calc/chem';
import { Label, pen } from '../kit/Fbd';
import { Flow } from '../kit/Flow';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

const IDS = ELECTRODES.map((e) => e.id);

const SPEC = {
  defaults: { a: 'Zn', b: 'Cu', ca: 1, cb: 1 },
  choices: { a: IDS, b: IDS },
  limits: { ca: [1e-10, 20] as const, cb: [1e-10, 20] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'daniell', label: 'Daniell cell', note: 'Zn | Zn²⁺ || Cu²⁺ | Cu at 1 M each: E = E° = 0.34 − (−0.76) = 1.10 V.', values: { a: 'Zn', b: 'Cu', ca: 1, cb: 1 } },
  { id: 'dilute', label: 'Dilute the zinc ions', note: 'Less Zn²⁺ makes Q smaller, so the cell pushes harder: E rises above 1.10 V.', values: { a: 'Zn', b: 'Cu', ca: 0.001, cb: 1 } },
  { id: 'silver', label: 'Copper and silver', note: 'Cu is now the anode: its E° (0.34 V) is lower than silver’s (0.80 V). n = 2, two Ag⁺ for each Cu.', values: { a: 'Cu', b: 'Ag', ca: 1, cb: 1 } },
  { id: 'mg', label: 'Magnesium and silver', note: 'Far apart in the series, so a big E°: 0.80 − (−2.37) = 3.17 V.', values: { a: 'Mg', b: 'Ag', ca: 1, cb: 1 } },
];

const sup = (z: number) => (z === 1 ? '⁺' : `${'⁰¹²³'[z]}⁺`);
const coef = (k: number) => (k === 1 ? '' : String(k));

function equation(an: Electrode, ca: Electrode, n: number): string {
  const p = n / an.z;
  const q = n / ca.z;
  return `${coef(p)}${an.metal}(s) + ${coef(q)}${ca.metal}${sup(ca.z)}(aq) → ${coef(p)}${an.metal}${sup(an.z)}(aq) + ${coef(q)}${ca.metal}(s)`;
}

function texIon(e: Electrode): string {
  return `\\mathrm{${e.metal}^{${e.z === 1 ? '' : e.z}+}}`;
}

function working(s: State): WorkingBlock[] {
  const ea = ELECTRODES.find((e) => e.id === s.a)!;
  const eb = ELECTRODES.find((e) => e.id === s.b)!;
  const c = cell(ea, eb, s.ca, s.cb);
  const p = c.n / c.anode.z;
  const q = c.n / c.cathode.z;
  return [
    {
      heading: 'Standard cell potential',
      steps: [
        { say: `The electrode with the lower reduction potential is the anode: ${c.anode.metal} (${sig(c.anode.E0, 3)} V) is oxidised; ${c.cathode.metal} (${sig(c.cathode.E0, 3)} V) is the cathode.` },
        { tex: `E^\\circ_{\\text{cell}}=E^\\circ_{\\text{cathode}}-E^\\circ_{\\text{anode}}=${tex(c.cathode.E0, 3)}-(${tex(c.anode.E0, 3)})=${tex(c.E0, 3, true)}\\ \\text{V}`, result: true },
      ],
    },
    {
      heading: 'Nernst equation, at 25 °C',
      steps: [
        { say: `${equation(c.anode, c.cathode, c.n)}: n = ${c.n} electrons.` },
        { tex: `Q=\\frac{[${texIon(c.anode)}]${p > 1 ? `^{${p}}` : ''}}{[${texIon(c.cathode)}]${q > 1 ? `^{${q}}` : ''}}=\\frac{${tex(c.cAnode, 3)}${p > 1 ? `^{${p}}` : ''}}{${tex(c.cCathode, 3)}${q > 1 ? `^{${q}}` : ''}}=${tex(c.Q, 3)}` },
        { tex: `E=E^\\circ-\\frac{0.0591}{n}\\log Q=${tex(c.E0, 3)}-\\frac{0.0591}{${c.n}}\\log(${tex(c.Q, 3)})=${tex(c.E, 3, true)}\\ \\text{V}`, result: true },
      ],
    },
    {
      heading: 'Free energy',
      steps: [{ tex: `\\Delta G=-nFE=-${c.n}\\times96500\\times${tex(c.E, 4)}=${tex(c.dG, 3)}\\ \\text{J}=${tex(c.dG / 1000, 3)}\\ \\text{kJ}`, result: true }, { say: c.E > 0 ? 'ΔG < 0: the cell reaction is spontaneous.' : 'ΔG ≥ 0: not spontaneous this way round.' }],
    },
  ];
}

function CellFigure({ s }: { s: State }) {
  const ea = ELECTRODES.find((e) => e.id === s.a)!;
  const eb = ELECTRODES.find((e) => e.id === s.b)!;
  const c = cell(ea, eb, s.ca, s.cb);
  const L = 90;
  const Rx = 270;
  const ion = (e: Electrode) => `${e.metal}${sup(e.z)}`;
  return (
    <svg className="sim-figure" viewBox="0 0 360 290" role="img" aria-label={`A galvanic cell: ${c.anode.metal} anode in ${ion(c.anode)} solution, ${c.cathode.metal} cathode in ${ion(c.cathode)} solution, joined by a salt bridge. Electrons flow through the wire from the anode to the cathode; the voltmeter reads ${sig(c.E, 3)} volts.`}>
      {/* Wire and voltmeter. */}
      <polyline points={`${L},110 ${L},40 ${Rx},40 ${Rx},110`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Flow x1={L} y1={110} x2={L} y2={40} I={1} Imax={1} color={pen(1)} />
      <Flow x1={L} y1={40} x2={164} y2={40} I={1} Imax={1} color={pen(1)} />
      <Flow x1={196} y1={40} x2={Rx} y2={40} I={1} Imax={1} color={pen(1)} />
      <Flow x1={Rx} y1={40} x2={Rx} y2={110} I={1} Imax={1} color={pen(1)} />
      <circle cx={180} cy={40} r={16} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
      <Label x={180} y={41} size={12} weight={700}>V</Label>
      <Label x={180} y={14} size={12} weight={700} mono>{`${sig(c.E, 3, true)} V`}</Label>
      <Label x={128} y={28} size={11} color={pen(1)}>e⁻ →</Label>
      {/* Beakers. */}
      {[
        { x: L, e: c.anode, conc: c.cAnode, name: 'Anode (−)', what: 'oxidation' },
        { x: Rx, e: c.cathode, conc: c.cCathode, name: 'Cathode (+)', what: 'reduction' },
      ].map((b) => (
        <g key={b.name}>
          <path d={`M${b.x - 55},130 L${b.x - 55},250 L${b.x + 55},250 L${b.x + 55},130`} fill="none" stroke="var(--ink)" strokeWidth={2} />
          <rect x={b.x - 53} y={160} width={106} height={89} fill={pen(1)} fillOpacity={0.12} />
          <rect x={b.x - 7} y={100} width={14} height={120} fill="var(--ink-3)" />
          <Label x={b.x} y={232} size={11} color="var(--ink-2)">{`${ion(b.e)}, ${sig(b.conc, 3)} M`}</Label>
          <Label x={b.x} y={266} size={12} weight={700}>{`${b.name}: ${b.e.metal}`}</Label>
          <Label x={b.x} y={281} size={11} color="var(--ink-2)">{b.what}</Label>
        </g>
      ))}
      {/* Salt bridge, with ions moving to keep both sides neutral. */}
      <path d={`M${L + 30},190 L${L + 30},120 L${Rx - 30},120 L${Rx - 30},190`} fill="none" stroke="var(--ink-2)" strokeWidth={10} strokeLinejoin="round" opacity={0.35} />
      <Flow x1={Rx - 40} y1={113} x2={L + 40} y2={113} I={1} Imax={4} color={pen(4)} />
      <Flow x1={L + 40} y1={127} x2={Rx - 40} y2={127} I={1} Imax={4} color={pen(3)} />
      <Label x={180} y={102} size={10} color={pen(4)}>← anions</Label>
      <Label x={180} y={142} size={10} color={pen(3)}>cations →</Label>
      <Label x={180} y={160} size={10} color="var(--ink-3)">salt bridge</Label>
    </svg>
  );
}

export function Nernst() {
  const [s, set, reset] = useSimState('nernst', SPEC);
  const ea = ELECTRODES.find((e) => e.id === s.a)!;
  const eb = ELECTRODES.find((e) => e.id === s.b)!;
  const same = ea.id === eb.id;
  const c = cell(ea, eb, s.ca, s.cb);
  const ion = (e: Electrode) => `${e.metal}${sup(e.z)}`;
  const notation = `${c.anode.metal}(s) | ${ion(c.anode)}(aq, ${sig(c.cAnode, 3)} M) || ${ion(c.cathode)}(aq, ${sig(c.cCathode, 3)} M) | ${c.cathode.metal}(s)`;
  const pick = (label: string, value: string, key: 'a' | 'b') => (
    <div>
      <label className="lbl" htmlFor={`nernst-${key}`}>
        {label}
      </label>
      <select id={`nernst-${key}`} className="field" value={value} onChange={(e) => set({ [key]: e.target.value } as Partial<State>)}>
        {ELECTRODES.map((e) => (
          <option key={e.id} value={e.id}>
            {ion(e)}/{e.metal}, E° = {e.E0 > 0 ? '+' : '−'}
            {Math.abs(e.E0).toFixed(2)} V
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <SimFrame
      id="nernst"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          {pick('Electrode 1', s.a, 'a')}
          <Slider label={`[${ion(ea)}]`} value={s.ca} min={0.001} max={2} step={0.001} typedMin={1e-10} typedMax={20} unit="mol/L" onChange={(ca) => set({ ca })} />
          {pick('Electrode 2', s.b, 'b')}
          <Slider label={`[${ion(eb)}]`} value={s.cb} min={0.001} max={2} step={0.001} typedMin={1e-10} typedMax={20} unit="mol/L" onChange={(cb) => set({ cb })} />
          {same ? (
            <p className="var-warn">Pick two different electrodes.</p>
          ) : (
            <Readouts
              items={[
                ['E°cell', `${sig(c.E0, 3, true)} V`],
                ['E (Nernst)', `${sig(c.E, 3, true)} V`],
                ['n', String(c.n)],
                ['ΔG', `${sig(c.dG / 1000, 3)} kJ/mol`],
              ]}
            />
          )}
        </>
      }
      below={!same && <ShowWorking title="Nernst equation" blocks={working(s)} />}
    >
      {!same && (
        <>
          <div className="circuit-figure">
            <CellFigure s={s} />
          </div>
          <p className="mt-2 text-center num" aria-label={`Cell notation: ${notation}`}>
            {notation}
          </p>
          <Graph
            height={220}
            label={`E against log Q: a straight line of slope −0.0591/n, through E° = ${sig(c.E0, 3)} V at Q = 1.`}
            xName="log Q"
            model={{
              x: [-6, 6],
              y: [c.E0 - (0.0591 / c.n) * 6.5, c.E0 + (0.0591 / c.n) * 6.5],
              series: [{ fn: (x) => c.E0 - (0.0591 / c.n) * x, color: 'chemistry', label: 'E', unit: 'V' }],
              markers: [{ x: Math.max(-6, Math.min(6, Math.log10(c.Q))), y: c.E, color: 'accent', label: `E = ${sig(c.E, 3)} V` }],
              xLabel: 'log Q',
              yLabel: 'E (V)',
            }}
          />
        </>
      )}
      <div className="table-scroll mt-2" tabIndex={0} role="region" aria-label="Standard reduction potentials at 25 °C">
        <table className="trace-table">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Half-reaction</th>
              <th>E° (V)</th>
            </tr>
          </thead>
          <tbody>
            {ELECTRODES.map((e) => (
              <tr key={e.id} aria-current={e.id === s.a || e.id === s.b ? 'true' : undefined} style={e.id === s.a || e.id === s.b ? { fontWeight: 700 } : undefined}>
                <td style={{ textAlign: 'left' }}>
                  {ion(e)} + {e.z === 1 ? '' : e.z}e⁻ → {e.metal}
                </td>
                <td>
                  {e.E0 > 0 ? '+' : '−'}
                  {Math.abs(e.E0).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SimFrame>
  );
}

export default Nernst;
