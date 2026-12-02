// pH and buffers (v10): the solution in a beaker in universal indicator's colour, the pH scale with
// everyday substances marked, methyl orange and phenolphthalein at this pH, and every mode the
// syllabus has: strong and weak acids and bases, buffers, salt hydrolysis and dilution, with the
// log steps written out.
import { acidBuffer, baseBuffer, indicatorAt, KW, PH_INDICATORS, saltPh, strongAcid, strongBase, universalColour, weakAcid, weakBase, type PhMode, type PhResult } from '../calc/chem';
import { Label } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Readouts, Slider } from '../lib/ui';

const MODES: { id: PhMode; label: string }[] = [
  { id: 'strong-acid', label: 'Strong acid' },
  { id: 'strong-base', label: 'Strong base' },
  { id: 'weak-acid', label: 'Weak acid' },
  { id: 'weak-base', label: 'Weak base' },
  { id: 'acid-buffer', label: 'Acidic buffer' },
  { id: 'base-buffer', label: 'Basic buffer' },
  { id: 'salt-wa-sb', label: 'Salt: weak acid, strong base' },
  { id: 'salt-sa-wb', label: 'Salt: strong acid, weak base' },
  { id: 'salt-wa-wb', label: 'Salt: weak acid, weak base' },
  { id: 'dilution', label: 'Diluting a strong acid' },
];

const SPEC = {
  defaults: { mode: 'strong-acid', C: 0.01, pKa: 4.74, pKb: 4.74, salt: 0.1, acid: 0.1, V1: 10, V2: 100 },
  choices: { mode: MODES.map((m) => m.id) },
  limits: { C: [1e-14, 20] as const, pKa: [-2, 16] as const, pKb: [-2, 16] as const, salt: [1e-6, 20] as const, acid: [1e-6, 20] as const, V1: [0.001, 1e5] as const, V2: [0.001, 1e6] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'dilute', label: '10⁻⁸ M HCl', note: 'Not pH 8: an acid can’t make water basic. Water’s own 10⁻⁷ M of H⁺ matters here, so the pH is 6.98.', values: { mode: 'strong-acid', C: 1e-8 } },
  { id: 'acetic', label: '0.1 M acetic acid', note: 'A weak acid (Ka = 1.8 × 10⁻⁵) is only about 1.3% ionised, so 0.1 M gives pH 2.87, not 1.', values: { mode: 'weak-acid', C: 0.1, pKa: 4.74 } },
  { id: 'buffer', label: 'Acetate buffer', note: 'Equal acid and salt: pH = pKa. The buffer holds its pH when a little acid or base is added.', values: { mode: 'acid-buffer', pKa: 4.74, salt: 0.1, acid: 0.1 } },
  { id: 'hydrolysis', label: 'Sodium acetate', note: 'A salt of a weak acid and a strong base: the acetate ion takes H⁺ from water, so the solution is basic.', values: { mode: 'salt-wa-sb', C: 0.1, pKa: 4.74 } },
  { id: 'dilution', label: 'Dilute ten times', note: 'Ten times the volume: [H⁺] falls tenfold and the pH rises by exactly 1.', values: { mode: 'dilution', C: 0.01, V1: 10, V2: 100 } },
];

/** Everyday substances on the pH scale. */
const COMMON: [number, string][] = [
  [1.5, 'stomach acid'],
  [2.2, 'lemon juice'],
  [5, 'black coffee'],
  [7, 'pure water'],
  [7.4, 'blood'],
  [8.3, 'baking soda'],
  [10, 'soap'],
  [11.6, 'ammonia'],
  [12.6, 'bleach'],
];

function compute(s: State): PhResult {
  const Ka = 10 ** -s.pKa;
  const Kb = 10 ** -s.pKb;
  switch (s.mode) {
    case 'strong-base':
      return strongBase(s.C);
    case 'weak-acid':
      return weakAcid(s.C, Ka);
    case 'weak-base':
      return weakBase(s.C, Kb);
    case 'acid-buffer':
      return acidBuffer(s.pKa, s.salt, s.acid);
    case 'base-buffer':
      return baseBuffer(s.pKb, s.salt, s.acid);
    case 'salt-wa-sb':
    case 'salt-sa-wb':
    case 'salt-wa-wb':
      return saltPh(s.mode, s.C, s.pKa, s.pKb);
    case 'dilution':
      return strongAcid((s.C * s.V1) / s.V2);
    default:
      return strongAcid(s.C);
  }
}

/** −log(m × 10ᵉ) = −(log m + e), the way it is worked by hand. */
function logSteps(name: string, x: number, result: string): Step[] {
  const e = Math.floor(Math.log10(x));
  const m = x / 10 ** e;
  if (Math.abs(m - 1) < 1e-9) return [{ tex: `${result}=-\\log(10^{${e}})=${tex(-e, 3)}` }];
  return [{ tex: `${result}=-\\log ${name}=-\\log(${tex(m, 3)}\\times10^{${e}})=-(${tex(Math.log10(m), 3)}${e < 0 ? '' : '+'}${e})=${tex(-Math.log10(x), 3)}` }];
}

function working(s: State, r: PhResult): WorkingBlock[] {
  const Ka = 10 ** -s.pKa;
  const Kb = 10 ** -s.pKb;
  const steps: Step[] = [];
  switch (s.mode) {
    case 'strong-acid':
    case 'dilution': {
      const C = s.mode === 'dilution' ? (s.C * s.V1) / s.V2 : s.C;
      if (s.mode === 'dilution') steps.push({ say: 'Diluting keeps the moles of acid the same:' }, { tex: `M_1V_1=M_2V_2\\ \\Rightarrow\\ M_2=\\frac{${tex(s.C, 3)}\\times${tex(s.V1, 4)}}{${tex(s.V2, 4)}}=${tex(C, 3)}\\ \\text{mol L}^{-1}` });
      if (C < 1e-6) steps.push({ say: 'So dilute that water’s own ions count. With [H⁺] = C + [OH⁻] and [H⁺][OH⁻] = Kw:' }, { tex: `[\\mathrm{H^+}]=\\frac{C+\\sqrt{C^2+4K_w}}{2}=${tex(r.h, 3)}\\ \\text{mol L}^{-1}` });
      else steps.push({ say: 'A strong acid ionises completely:' }, { tex: `[\\mathrm{H^+}]=${tex(C, 3)}\\ \\text{mol L}^{-1}` });
      steps.push(...logSteps('[\\mathrm{H^+}]', r.h, '\\mathrm{pH}'));
      break;
    }
    case 'strong-base':
      steps.push({ say: 'A strong base ionises completely:' }, { tex: `[\\mathrm{OH^-}]=${tex(r.oh, 3)}\\ \\text{mol L}^{-1}` }, ...logSteps('[\\mathrm{OH^-}]', r.oh, '\\mathrm{pOH}'), { tex: `\\mathrm{pH}=14-\\mathrm{pOH}=${tex(r.pH, 3)}` });
      break;
    case 'weak-acid':
      steps.push({ say: "Ostwald's dilution law gives the degree of ionisation:" }, { tex: `\\alpha=\\sqrt{\\frac{K_a}{C}}=\\sqrt{\\frac{${tex(Ka, 3)}}{${tex(s.C, 3)}}}=${tex(Math.sqrt(Ka / s.C), 3)}` });
      if (r.approx) steps.push({ tex: `[\\mathrm{H^+}]=C\\alpha=\\sqrt{K_aC}=${tex(r.h, 3)}\\ \\text{mol L}^{-1}` });
      else steps.push({ say: 'α is too big (over 5%) for the shortcut, so solve x² + Ka x − KaC = 0:' }, { tex: `[\\mathrm{H^+}]=\\frac{-K_a+\\sqrt{K_a^2+4K_aC}}{2}=${tex(r.h, 3)}\\ \\text{mol L}^{-1}` });
      steps.push(...logSteps('[\\mathrm{H^+}]', r.h, '\\mathrm{pH}'));
      break;
    case 'weak-base':
      steps.push({ tex: `\\alpha=\\sqrt{\\frac{K_b}{C}}=${tex(Math.sqrt(Kb / s.C), 3)}` });
      if (r.approx) steps.push({ tex: `[\\mathrm{OH^-}]=\\sqrt{K_bC}=\\sqrt{${tex(Kb, 3)}\\times${tex(s.C, 3)}}=${tex(r.oh, 3)}\\ \\text{mol L}^{-1}` });
      else steps.push({ say: 'α is over 5%, so solve the quadratic:' }, { tex: `[\\mathrm{OH^-}]=\\frac{-K_b+\\sqrt{K_b^2+4K_bC}}{2}=${tex(r.oh, 3)}\\ \\text{mol L}^{-1}` });
      steps.push(...logSteps('[\\mathrm{OH^-}]', r.oh, '\\mathrm{pOH}'), { tex: `\\mathrm{pH}=14-\\mathrm{pOH}=${tex(r.pH, 3)}` });
      break;
    case 'acid-buffer':
      steps.push({ say: "Henderson's equation:" }, { tex: `\\mathrm{pH}=\\mathrm{p}K_a+\\log\\frac{[\\text{salt}]}{[\\text{acid}]}=${tex(s.pKa, 4)}+\\log\\frac{${tex(s.salt, 3)}}{${tex(s.acid, 3)}}=${tex(s.pKa, 4)}${Math.log10(s.salt / s.acid) < 0 ? '' : '+'}${tex(Math.log10(s.salt / s.acid), 3)}=${tex(r.pH, 3)}` });
      break;
    case 'base-buffer':
      steps.push({ say: "Henderson's equation for a basic buffer:" }, { tex: `\\mathrm{pOH}=\\mathrm{p}K_b+\\log\\frac{[\\text{salt}]}{[\\text{base}]}=${tex(s.pKb, 4)}+\\log\\frac{${tex(s.salt, 3)}}{${tex(s.acid, 3)}}=${tex(14 - r.pH, 3)}` }, { tex: `\\mathrm{pH}=14-\\mathrm{pOH}=${tex(r.pH, 3)}` });
      break;
    case 'salt-wa-sb':
      steps.push({ say: 'The anion of the weak acid hydrolyses, making OH⁻:' }, { tex: `\\mathrm{pH}=7+\\tfrac12\\mathrm{p}K_a+\\tfrac12\\log C=7+\\tfrac12(${tex(s.pKa, 4)})+\\tfrac12\\log ${tex(s.C, 3)}=${tex(r.pH, 3)}` });
      break;
    case 'salt-sa-wb':
      steps.push({ say: 'The cation of the weak base hydrolyses, making H⁺:' }, { tex: `\\mathrm{pH}=7-\\tfrac12\\mathrm{p}K_b-\\tfrac12\\log C=7-\\tfrac12(${tex(s.pKb, 4)})-\\tfrac12\\log ${tex(s.C, 3)}=${tex(r.pH, 3)}` });
      break;
    case 'salt-wa-wb':
      steps.push({ say: 'Both ions hydrolyse; the concentration cancels out:' }, { tex: `\\mathrm{pH}=7+\\tfrac12\\mathrm{p}K_a-\\tfrac12\\mathrm{p}K_b=7+\\tfrac12(${tex(s.pKa, 4)})-\\tfrac12(${tex(s.pKb, 4)})=${tex(r.pH, 3)}` });
      break;
  }
  return [
    { heading: 'pH', steps: [...steps, { tex: `\\mathrm{pH}=${tex(r.pH, 3)}`, result: true }] },
    {
      heading: 'pOH and the ions, at 25 °C',
      steps: [
        { tex: `\\mathrm{pH}+\\mathrm{pOH}=14\\ \\Rightarrow\\ \\mathrm{pOH}=14-${tex(r.pH, 3)}=${tex(14 - r.pH, 3)}` },
        { tex: `[\\mathrm{H^+}]=${tex(r.h, 3)},\\qquad [\\mathrm{OH^-}]=\\frac{K_w}{[\\mathrm{H^+}]}=\\frac{${tex(KW, 3)}}{${tex(r.h, 3)}}=${tex(r.oh, 3)}\\ \\text{mol L}^{-1}` },
      ],
    },
  ];
}

function Beaker({ pH, label, x }: { pH: number; label: string; x: number }) {
  const colour = universalColour(pH);
  return (
    <g>
      <path d={`M${x},20 L${x},120 Q${x},132 ${x + 12},132 L${x + 78},132 Q${x + 90},132 ${x + 90},120 L${x + 90},20`} fill="none" stroke="var(--ink)" strokeWidth={2} />
      <path d={`M${x + 1.5},50 L${x + 1.5},120 Q${x + 1.5},130.5 ${x + 12},130.5 L${x + 78},130.5 Q${x + 88.5},130.5 ${x + 88.5},120 L${x + 88.5},50 Z`} fill={colour} fillOpacity={0.85} />
      <Label x={x + 45} y={146} size={11} color="var(--ink-2)">{label}</Label>
      <Label x={x + 45} y={90} size={14} weight={700}>{`pH ${sig(pH, 3)}`}</Label>
    </g>
  );
}

function Scale({ pH }: { pH: number }) {
  const x0 = 14;
  const x1 = 346;
  const toX = (p: number) => x0 + ((x1 - x0) * Math.min(14, Math.max(0, p))) / 14;
  return (
    <svg className="sim-figure sim-figure-wide" viewBox="0 0 360 132" role="img" aria-label={`The pH scale from 0 to 14 in universal indicator's colours, with the solution at pH ${sig(pH, 3)}.`} style={{ maxWidth: '40rem' }}>
      <defs>
        <linearGradient id="ph-scale" x1="0" x2="1">
          {Array.from({ length: 15 }, (_, p) => (
            <stop key={p} offset={`${(p / 14) * 100}%`} stopColor={universalColour(p)} />
          ))}
        </linearGradient>
      </defs>
      <rect x={x0} y={40} width={x1 - x0} height={18} fill="url(#ph-scale)" />
      {Array.from({ length: 15 }, (_, p) => (
        <Label key={p} x={toX(p)} y={68} size={10} color="var(--ink-2)" mono>{`${p}`}</Label>
      ))}
      {COMMON.map(([p, name], i) => (
        <g key={name}>
          <line x1={toX(p)} y1={76} x2={toX(p)} y2={80 + (i % 3) * 13} stroke="var(--ink-3)" strokeWidth={0.75} />
          <Label x={toX(p)} y={86 + (i % 3) * 13} size={9} color="var(--ink-3)">{name}</Label>
        </g>
      ))}
      <path d={`M${toX(pH)},38 l-6,-12 h12 z`} fill="var(--ink)" />
      <Label x={toX(pH)} y={14} size={12} weight={700}>{`pH ${sig(pH, 3)}`}</Label>
      <Label x={x0} y={30} size={10} anchor="start" color="var(--ink-3)">acidic</Label>
      <Label x={x1} y={30} size={10} anchor="end" color="var(--ink-3)">basic</Label>
    </svg>
  );
}

export function Ph() {
  const [s, set, reset] = useSimState('ph', SPEC);
  const r = compute(s);
  const before = s.mode === 'dilution' ? strongAcid(s.C) : null;
  const needsC = ['strong-acid', 'strong-base', 'weak-acid', 'weak-base', 'salt-wa-sb', 'salt-sa-wb', 'dilution'].includes(s.mode);
  const needsKa = ['weak-acid', 'acid-buffer', 'salt-wa-sb', 'salt-wa-wb'].includes(s.mode);
  const needsKb = ['weak-base', 'base-buffer', 'salt-sa-wb', 'salt-wa-wb'].includes(s.mode);
  const buffer = s.mode === 'acid-buffer' || s.mode === 'base-buffer';
  return (
    <SimFrame
      id="ph"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <div>
            <label className="lbl" htmlFor="ph-mode">
              Solution
            </label>
            <select id="ph-mode" className="field" value={s.mode} onChange={(e) => set({ mode: e.target.value })}>
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          {needsC && <Slider label={s.mode === 'dilution' ? 'Concentration before, M₁' : 'Concentration, C'} value={s.C} min={0.001} max={1} step={0.001} typedMin={1e-14} typedMax={20} unit="mol/L" onChange={(C) => set({ C })} note="Type values such as 1e-8 in the box." />}
          {needsKa && <Slider label="pKa of the acid" value={s.pKa} min={1} max={12} step={0.01} typedMin={-2} typedMax={16} onChange={(pKa) => set({ pKa })} note={`Ka = ${sig(10 ** -s.pKa, 3)}`} />}
          {needsKb && <Slider label="pKb of the base" value={s.pKb} min={1} max={12} step={0.01} typedMin={-2} typedMax={16} onChange={(pKb) => set({ pKb })} note={`Kb = ${sig(10 ** -s.pKb, 3)}`} />}
          {buffer && (
            <>
              <Slider label="[Salt]" value={s.salt} min={0.01} max={1} step={0.01} typedMin={1e-6} typedMax={20} unit="mol/L" onChange={(salt) => set({ salt })} />
              <Slider label={s.mode === 'acid-buffer' ? '[Acid]' : '[Base]'} value={s.acid} min={0.01} max={1} step={0.01} typedMin={1e-6} typedMax={20} unit="mol/L" onChange={(acid) => set({ acid })} />
            </>
          )}
          {s.mode === 'dilution' && (
            <>
              <Slider label="Volume before, V₁" value={s.V1} min={1} max={100} typedMin={0.001} typedMax={1e5} unit="mL" onChange={(V1) => set({ V1 })} />
              <Slider label="Volume after, V₂" value={s.V2} min={1} max={1000} typedMin={0.001} typedMax={1e6} unit="mL" onChange={(V2) => set({ V2: Math.max(V2, s.V1) })} />
            </>
          )}
          <Readouts
            items={[
              ['pH', sig(r.pH, 3)],
              ['pOH', sig(14 - r.pH, 3)],
              ['[H⁺]', `${sig(r.h, 3)} mol/L`],
              ['[OH⁻]', `${sig(r.oh, 3)} mol/L`],
              ...(r.alpha != null ? ([['Degree of ionisation α', `${sig(r.alpha * 100, 3)}%`]] as [string, string][]) : []),
            ]}
          />
        </>
      }
      below={<ShowWorking title="pH" blocks={working(s, r)} />}
    >
      <svg className="sim-figure" viewBox="0 0 300 156" role="img" aria-label={`The solution with universal indicator: ${before ? `pH ${sig(before.pH, 3)} before dilution and ${sig(r.pH, 3)} after` : `pH ${sig(r.pH, 3)}`}.`}>
        {before ? (
          <>
            <Beaker pH={before.pH} label={`before, ${sig(s.V1, 3)} mL`} x={30} />
            <Label x={150} y={80} size={18} color="var(--ink-2)">→</Label>
            <Beaker pH={r.pH} label={`after, ${sig(s.V2, 3)} mL`} x={180} />
          </>
        ) : (
          <Beaker pH={r.pH} label="with universal indicator" x={105} />
        )}
      </svg>
      <Scale pH={r.pH} />
      <div className="mt-2" role="group" aria-label="Indicators at this pH">
        <Readouts
          items={PH_INDICATORS.map((ind) => {
            const at = indicatorAt(ind, r.pH);
            return [
              `${ind.name} (${ind.low}–${ind.high})`,
              <span key={ind.name} className="inline-flex items-center gap-1">
                <span aria-hidden className="inline-block h-3 w-3 border border-rule-2" style={{ background: at.colour }} />
                {at.word}
              </span>,
            ];
          })}
        />
      </div>
      <p className="slider-note">Universal indicator colours are approximate.</p>
    </SimFrame>
  );
}

export default Ph;
