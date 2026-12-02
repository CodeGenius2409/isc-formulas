// Titration curves (v10): the pH curve from the full charge balance with the equivalence point marked
// and the ranges of methyl orange and phenolphthalein shaded, a flask that takes the indicator's
// colour at the point you choose, which indicator suits which titration, the working, and a link to
// the titration simulator.
import { useMemo } from 'react';
import { bestIndicator, equivalenceVolume, INDICATORS, jumpRange, phAfter, suitableIndicators, type Indicator, type TitrationKind, type TitrationSetup } from './lib/titration';
import { Label } from './kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from './kit/Frame';
import { Graph } from './kit/Graph';
import { sig, tex } from './kit/num';
import { useSimState } from './kit/state';
import { Equation, Readouts, Slider } from './lib/ui';
import { href } from '../lib/router';

const KINDS: { id: TitrationKind; label: string; analyte: string; titrant: string; pKLabel?: string }[] = [
  { id: 'strong-acid-strong-base', label: 'Strong acid, strong base', analyte: 'HCl', titrant: 'NaOH' },
  { id: 'weak-acid-strong-base', label: 'Weak acid, strong base', analyte: 'CH₃COOH', titrant: 'NaOH', pKLabel: 'pKa of the acid' },
  { id: 'weak-base-strong-acid', label: 'Weak base, strong acid', analyte: 'NH₃', titrant: 'HCl', pKLabel: 'pKb of the base' },
  { id: 'strong-base-strong-acid', label: 'Strong base, strong acid', analyte: 'NaOH', titrant: 'HCl' },
  { id: 'strong-acid-weak-base', label: 'Strong acid, weak base', analyte: 'HCl', titrant: 'NH₃', pKLabel: 'pKb of the base' },
];

const SPEC = {
  defaults: { kind: 'weak-acid-strong-base', Ca: 0.1, Va: 25, Cb: 0.1, pK: 4.76, added: 12.5, ind: 'auto' },
  choices: { kind: KINDS.map((k) => k.id), ind: ['auto', ...INDICATORS.map((i) => i.name)] },
  limits: { Ca: [0.001, 5] as const, Va: [1, 500] as const, Cb: [0.001, 5] as const, pK: [1, 13] as const, added: [0, 2000] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'ss', label: 'Strong acid, strong base', note: 'A long jump, from about pH 3 to 11: both methyl orange and phenolphthalein change inside it.', values: { kind: 'strong-acid-strong-base', Ca: 0.1, Va: 25, Cb: 0.1, added: 25 } },
  { id: 'ws', label: 'Weak acid, strong base', note: 'The salt makes the solution basic at equivalence (pH 8.7): phenolphthalein suits it, methyl orange would change far too early.', values: { kind: 'weak-acid-strong-base', Ca: 0.1, Va: 25, Cb: 0.1, pK: 4.76, added: 25 } },
  { id: 'half', label: 'Half-way: pH = pKa', note: 'At half-equivalence [salt] = [acid], so Henderson’s equation gives pH = pKa: the flattest part of the curve, where it buffers best.', values: { kind: 'weak-acid-strong-base', Ca: 0.1, Va: 25, Cb: 0.1, pK: 4.76, added: 12.5 } },
  { id: 'wb', label: 'Weak base, strong acid', note: 'Acidic at equivalence (pH 5.3): methyl orange suits it; phenolphthalein would change too early.', values: { kind: 'weak-base-strong-acid', Ca: 0.1, Va: 25, Cb: 0.1, pK: 4.75, added: 25 } },
];

function colourAt(ind: Indicator, ph: number): string {
  return ph < ind.low ? ind.acidColour : ph > ind.high ? ind.baseColour : `color-mix(in srgb, ${ind.acidColour}, ${ind.baseColour})`;
}

function wordAt(ind: Indicator, ph: number): string {
  return ph < ind.low ? ind.acidName : ph > ind.high ? ind.baseName : 'changing';
}

function working(s: State, setup: TitrationSetup, kind: (typeof KINDS)[number]): WorkingBlock[] {
  const vEq = equivalenceVolume(setup);
  const phEq = phAfter(setup, vEq);
  const steps: Step[] = [
    { say: `At equivalence the moles of ${kind.titrant} added equal the moles of ${kind.analyte} in the flask:` },
    { tex: `C_1V_1=C_2V_2\\ \\Rightarrow\\ V_2=\\frac{${tex(s.Ca, 3)}\\times${tex(s.Va, 4)}}{${tex(s.Cb, 3)}}=${tex(vEq, 4)}\\ \\text{mL}`, result: true },
  ];
  const total = (s.Va + vEq) / 1000;
  const Csalt = (s.Ca * s.Va) / 1000 / total;
  const blocks: WorkingBlock[] = [{ heading: 'Equivalence point', steps }];
  if (s.kind === 'weak-acid-strong-base') {
    blocks.push({
      heading: 'pH at half-equivalence and at equivalence',
      steps: [
        { tex: `\\text{half-way: }[\\text{salt}]=[\\text{acid}]\\ \\Rightarrow\\ \\mathrm{pH}=\\mathrm{p}K_a=${tex(s.pK, 4)}` },
        { say: 'At equivalence there is only the salt, which hydrolyses:' },
        { tex: `C_{\\text{salt}}=\\frac{${tex((s.Ca * s.Va) / 1000, 3)}\\ \\text{mol}}{${tex(total, 4)}\\ \\text{L}}=${tex(Csalt, 3)}\\ \\text{M}` },
        { tex: `\\mathrm{pH}=7+\\tfrac12\\mathrm{p}K_a+\\tfrac12\\log C=7+\\tfrac12(${tex(s.pK, 4)})+\\tfrac12\\log ${tex(Csalt, 3)}=${tex(7 + s.pK / 2 + Math.log10(Csalt) / 2, 3)}`, result: true },
      ],
    });
  } else if (s.kind === 'weak-base-strong-acid' || s.kind === 'strong-acid-weak-base') {
    blocks.push({
      heading: 'pH at equivalence',
      steps: [
        { say: 'Only the salt of the weak base is left, and its cation hydrolyses:' },
        { tex: `C_{\\text{salt}}=${tex(Csalt, 3)}\\ \\text{M},\\qquad \\mathrm{pH}=7-\\tfrac12\\mathrm{p}K_b-\\tfrac12\\log C=${tex(7 - s.pK / 2 - Math.log10(Csalt) / 2, 3)}`, result: true },
      ],
    });
  } else {
    blocks.push({ heading: 'pH at equivalence', steps: [{ say: 'A strong acid and a strong base make a neutral salt: pH 7 at 25 °C.' }, { tex: `\\mathrm{pH}=${tex(phEq, 3)}`, result: true }] });
  }
  return blocks;
}

function Flask({ colour, ph, word }: { colour: string; ph: number; word: string }) {
  return (
    <svg className="sim-figure" viewBox="0 0 160 170" role="img" aria-label={`The flask is ${word}, at pH ${sig(ph, 3)}.`} style={{ maxWidth: '11rem' }}>
      <path d="M62,14 L62,62 L22,140 Q18,150 30,150 L130,150 Q142,150 138,140 L98,62 L98,14" fill="none" stroke="var(--ink)" strokeWidth={2} />
      <path d="M49,88 L111,88 L137,140 Q140,148 130,148 L30,148 Q20,148 23,140 Z" fill={colour === '#d8d8d8' ? 'var(--paper)' : colour} fillOpacity={0.8} stroke="none" />
      <Label x={80} y={164} size={11} color="var(--ink-2)">{`${word}, pH ${sig(ph, 3)}`}</Label>
    </svg>
  );
}

export function Titration() {
  const [s, set, reset] = useSimState('titration', SPEC);
  const kind = KINDS.find((k) => k.id === s.kind) ?? KINDS[0];
  const setup: TitrationSetup = useMemo(() => ({ kind: kind.id, analyteC: s.Ca, analyteV: s.Va, titrantC: s.Cb, pK: s.pK }), [kind.id, s.Ca, s.Va, s.Cb, s.pK]);
  const vEq = equivalenceVolume(setup);
  const maxV = Math.max(vEq * 2, 1);
  const added = Math.min(s.added, maxV);
  const ph = phAfter(setup, added);
  const phEq = phAfter(setup, vEq);
  const hasHalf = Boolean(kind.pKLabel) && kind.id !== 'strong-acid-weak-base';
  const suitable = suitableIndicators(setup);
  const best = bestIndicator(setup);
  const indicator = s.ind === 'auto' ? best : (INDICATORS.find((i) => i.name === s.ind) ?? best);
  const jump = jumpRange(setup);
  const mo = INDICATORS.find((i) => i.name === 'Methyl orange')!;
  const pp = INDICATORS.find((i) => i.name === 'Phenolphthalein')!;
  const curve = useMemo(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 400; i++) {
      const v = (maxV * i) / 400;
      pts.push([v, phAfter(setup, v)]);
    }
    return pts;
  }, [setup, maxV]);
  return (
    <SimFrame
      id="titration"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="tit-kind">
              Titration
            </label>
            <select id="tit-kind" className="field" value={kind.id} onChange={(e) => set({ kind: e.target.value })}>
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-step--1 text-ink-2">
              {kind.titrant} from the burette into {kind.analyte}
            </p>
          </div>
          <Slider label="Concentration in flask" value={s.Ca} min={0.01} max={1} step={0.01} typedMin={0.001} typedMax={5} unit="mol/L" onChange={(Ca) => set({ Ca })} />
          <Slider label="Volume in flask" value={s.Va} min={5} max={50} step={1} typedMin={1} typedMax={500} unit="mL" onChange={(Va) => set({ Va })} />
          <Slider label="Concentration in burette" value={s.Cb} min={0.01} max={1} step={0.01} typedMin={0.001} typedMax={5} unit="mol/L" onChange={(Cb) => set({ Cb })} />
          {kind.pKLabel && <Slider label={kind.pKLabel} value={s.pK} min={2} max={11} step={0.01} typedMin={1} typedMax={13} onChange={(pK) => set({ pK })} />}
          <Slider label="Volume added" value={added} min={0} max={maxV} step={maxV / 200} typedMax={maxV} unit="mL" onChange={(v) => set({ added: v })} marks={[{ value: vEq, label: 'equivalence' }]} />
          <Readouts
            items={[
              ['pH now', sig(ph, 3)],
              ['Equivalence volume', `${sig(vEq, 4)} mL`],
              ['pH at equivalence', sig(phEq, 3)],
              ...(hasHalf ? ([['Half-equivalence', `${sig(vEq / 2, 4)} mL, pH ${sig(phAfter(setup, vEq / 2), 3)}`]] as [string, string][]) : []),
              ['pH jump (one drop either side)', `${sig(jump.low, 3)} to ${sig(jump.high, 3)}`],
            ]}
          />
          <p className="sim-link-out">
            <a href={href('tools/titration-lab')}>Do it at the bench in the titration simulator</a>
          </p>
        </>
      }
      below={
        <>
          <section className="sim-working" aria-labelledby="ind-h">
            <h2 id="ind-h" className="tool-subhead">
              Which indicator
            </h2>
            <p className="mt-1">
              <b>{best.name}</b> is the best choice here, changing from {best.acidName} to {best.baseName} at pH {best.low} to {best.high}.
              {suitable.length > 1 ? ` Also suitable: ${suitable.filter((i) => i !== best).map((i) => i.name).join(', ')}.` : ''}
              {suitable.length === 0 ? ' No indicator changes sharply here, because the jump is too small.' : ''}
            </p>
            <div className="table-scroll mt-2" tabIndex={0} role="region" aria-label="Indicators">
              <table className="trace-table" style={{ fontFamily: 'var(--font-body)' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Colour the flask with</th>
                    <th>Range (pH)</th>
                    <th style={{ textAlign: 'left' }}>Change</th>
                    <th style={{ textAlign: 'left' }}>Colour now</th>
                    <th style={{ textAlign: 'left' }}>Suits this titration</th>
                  </tr>
                </thead>
                <tbody>
                  {INDICATORS.map((i) => (
                    <tr key={i.name}>
                      <td style={{ textAlign: 'left' }}>
                        <label className="check-row">
                          <input type="radio" name="indicator" checked={indicator === i} onChange={() => set({ ind: i.name })} />
                          {i.name}
                        </label>
                      </td>
                      <td>
                        {i.low} to {i.high}
                      </td>
                      <td style={{ textAlign: 'left' }}>
                        {i.acidName} to {i.baseName}
                      </td>
                      <td style={{ textAlign: 'left' }}>
                        <span className="inline-flex items-center gap-1">
                          <span aria-hidden className="inline-block h-3 w-3 border border-rule-2" style={{ background: colourAt(i, ph) }} />
                          {wordAt(i, ph)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'left' }}>{suitable.includes(i) ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <ShowWorking title="Titration" blocks={working(s, setup, kind)} note={<>The curve itself solves the full charge balance at every point, so it doesn’t rely on these approximations.</>} />
          <Equation latex={kind.id === 'weak-acid-strong-base' ? '\\mathrm{pH}=\\mathrm{p}K_a+\\log\\frac{[\\mathrm{A^-}]}{[\\mathrm{HA}]}\\ \\text{(buffer region)}' : kind.id === 'weak-base-strong-acid' ? '\\mathrm{pOH}=\\mathrm{p}K_b+\\log\\frac{[\\mathrm{BH^+}]}{[\\mathrm{B}]}\\ \\text{(buffer region)}' : '[\\mathrm{H^+}]=\\frac{C_aV_a-C_bV_b}{V_a+V_b}\\ \\text{(excess acid)}'} />
        </>
      }
    >
      <div className="fbd-row">
        <Flask colour={colourAt(indicator, ph)} ph={ph} word={`${indicator.name}: ${wordAt(indicator, ph)}`} />
      </div>
      <Graph
        height={340}
        label={`Titration curve: equivalence at ${sig(vEq, 3)} millilitres, pH ${sig(phEq, 3)}. Shaded: methyl orange's range, pH 3.1 to 4.4, and phenolphthalein's, 8.2 to 10. Now at ${sig(added, 3)} millilitres, pH ${sig(ph, 3)}.`}
        xName="V"
        xUnit="mL"
        model={{
          x: [0, maxV],
          y: [0, 14],
          series: [{ points: curve, color: 'chemistry', label: 'pH' }],
          bands: [
            { y0: mo.low, y1: mo.high, color: mo.acidColour },
            { y0: pp.low, y1: pp.high, color: pp.baseColour },
          ],
          vlines: [{ x: vEq, label: 'equivalence', color: 'accent' }],
          markers: [{ x: added, y: ph, color: 'ink', label: `pH ${sig(ph, 3)}` }],
          xLabel: 'Volume added (mL)',
          yLabel: 'pH',
        }}
      />
      <p className="slider-note">
        Shaded: methyl orange (red band, pH 3.1–4.4) and phenolphthalein (pink band, pH 8.2–10). An indicator suits a titration when its band sits inside the steep jump.
      </p>
    </SimFrame>
  );
}

export default Titration;
