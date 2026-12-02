// Binomial probability (v10): the distribution of X ~ B(n, p) as bars with the asked-for region
// shaded (=, ≤, ≥ or between), the mean and spread marked, and the working with ⁿCₖ pᵏ qⁿ⁻ᵏ.
// The 2028 syllabus has random variables, their distributions and mean, but not the binomial
// distribution by name, so the tool says it is beyond the syllabus.
import { binomialPmf, nCr } from '../calc/maths';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { BeyondSyllabus } from '../../tools/shared/ui';
import { token } from '../lib/plot';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { n: 10, p: 0.5, region: 'eq', k: 5, k2: 7 },
  choices: { region: ['eq', 'le', 'ge', 'between'] as const },
  limits: { n: [1, 50] as const, p: [0, 1] as const, k: [0, 50] as const, k2: [0, 50] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'coins', label: '5 heads in 10 tosses', note: '¹⁰C₅ (½)¹⁰ = 252/1024 ≈ 0.246: the likeliest number, yet less than a quarter of the time.', values: { n: 10, p: 0.5, region: 'eq', k: 5 } },
  { id: 'atleast', label: 'At least one six in 4 throws', note: 'P(X ≥ 1) = 1 − P(X = 0) = 1 − (5/6)⁴ ≈ 0.518.', values: { n: 4, p: 1 / 6, region: 'ge', k: 1 } },
  { id: 'atmost', label: 'At most 2 defective in 10', note: 'p = 0.1: P(X ≤ 2) adds the bars for 0, 1 and 2, about 0.930.', values: { n: 10, p: 0.1, region: 'le', k: 2 } },
  { id: 'skew', label: 'p = 0.8: leaning right', note: 'When p > ½ the bars pile up on the right; the mean np = 8.', values: { n: 10, p: 0.8, region: 'between', k: 7, k2: 9 } },
];

function inRegion(s: State, x: number): boolean {
  if (s.region === 'eq') return x === s.k;
  if (s.region === 'le') return x <= s.k;
  if (s.region === 'ge') return x >= s.k;
  return x >= Math.min(s.k, s.k2) && x <= Math.max(s.k, s.k2);
}

const REGION_TEX: Record<string, (s: State) => string> = {
  eq: (s) => `P(X=${s.k})`,
  le: (s) => `P(X\\le ${s.k})`,
  ge: (s) => `P(X\\ge ${s.k})`,
  between: (s) => `P(${Math.min(s.k, s.k2)}\\le X\\le ${Math.max(s.k, s.k2)})`,
};

function working(s: State, total: number): WorkingBlock[] {
  const q = 1 - s.p;
  const ks = Array.from({ length: s.n + 1 }, (_, x) => x).filter((x) => inRegion(s, x));
  const steps: Step[] = [{ tex: `P(X=k)=\\,^nC_k\\,p^kq^{n-k},\\qquad p=${tex(s.p, 4)},\\ q=1-p=${tex(q, 4)}` }];
  const shown = ks.length > 4 && s.region === 'ge' && ks[0] > 0 ? null : ks.slice(0, 4);
  if (shown == null) {
    steps.push({ say: 'Fewer sums with the complement:' }, { tex: `P(X\\ge ${s.k})=1-P(X\\le ${s.k - 1})=1-${tex(1 - total, 4)}=${tex(total, 4)}`, result: true });
  } else {
    for (const x of shown) steps.push({ tex: `P(X=${x})=\\,^{${s.n}}C_{${x}}(${tex(s.p, 4)})^{${x}}(${tex(q, 4)})^{${s.n - x}}=${nCr(s.n, x)}\\times${tex(s.p ** x, 4)}\\times${tex(q ** (s.n - x), 4)}=${tex(binomialPmf(s.n, s.p, x), 4)}` });
    if (ks.length > 4) steps.push({ say: `… and ${ks.length - 4} more terms like these.` });
    steps.push({ tex: `${REGION_TEX[s.region](s)}=${tex(total, 4)}`, result: true });
  }
  return [
    { heading: 'Probability', steps },
    { heading: 'Mean and variance', steps: [{ tex: `\\mu=np=${s.n}\\times${tex(s.p, 4)}=${tex(s.n * s.p, 4)},\\qquad \\sigma^2=npq=${tex(s.n * s.p * q, 4)},\\qquad \\sigma=${tex(Math.sqrt(s.n * s.p * q), 4)}` }] },
  ];
}

export function BinomialProb() {
  const [s, set, reset] = useSimState('binomialprob', SPEC);
  const n = Math.round(s.n);
  const st = { ...s, n, k: Math.min(Math.round(s.k), n), k2: Math.min(Math.round(s.k2), n) };
  const pmf = Array.from({ length: n + 1 }, (_, x) => binomialPmf(n, s.p, x));
  const total = pmf.reduce((sum, v, x) => sum + (inRegion(st, x) ? v : 0), 0);
  const mean = n * s.p;
  const sd = Math.sqrt(n * s.p * (1 - s.p));
  const top = Math.max(...pmf) * 1.15;
  return (
    <SimFrame
      id="binomialprob"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <p className="slider-note">
            <BeyondSyllabus>Beyond the 2028 syllabus:</BeyondSyllabus> it has random variables, their distributions and mean, but not the binomial distribution.
          </p>
          <Slider label="Trials, n" value={n} min={1} max={30} step={1} typedMax={50} onChange={(v) => set({ n: Math.round(v) })} />
          <Slider label="Probability of success, p" value={s.p} min={0} max={1} step={0.01} onChange={(p) => set({ p })} />
          <Choice label="Probability of" value={s.region} onChange={(region) => set({ region })} options={[{ id: 'eq', label: 'X = k' }, { id: 'le', label: 'X ≤ k' }, { id: 'ge', label: 'X ≥ k' }, { id: 'between', label: 'k ≤ X ≤ k₂' }]} />
          <Slider label="k" value={st.k} min={0} max={n} step={1} onChange={(k) => set({ k: Math.round(k) })} />
          {s.region === 'between' && <Slider label="k₂" value={st.k2} min={0} max={n} step={1} onChange={(k2) => set({ k2: Math.round(k2) })} />}
          <Readouts
            items={[
              ['Probability (shaded)', sig(total, 4)],
              ['Mean np', sig(mean, 4)],
              ['Variance npq', sig(n * s.p * (1 - s.p), 4)],
              ['Standard deviation', sig(sd, 4)],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Binomial probability" blocks={working(st, total)} />}
    >
      <Graph
        height={280}
        label={`Bars of P(X = k) for k from 0 to ${n}; the shaded bars add to ${sig(total, 4)}. The mean, ${sig(mean, 3)}, is marked.`}
        xName="k"
        snap={(x) => Math.min(n, Math.max(0, Math.round(x)))}
        probe={(x) => `P(X = ${Math.round(x)}) = ${sig(pmf[Math.round(x)] ?? 0, 4)}`}
        model={{ x: [-0.6, n + 0.6], y: [0, top], series: [], vlines: [{ x: mean, label: `mean ${sig(mean, 3)}`, color: 'accent' }], xLabel: 'Number of successes, k', yLabel: 'P(X = k)' }}
        draw={(ctx, v) => {
          const w = Math.max(2, (v.toPx(1) - v.toPx(0)) * 0.7);
          pmf.forEach((pv, x) => {
            const shaded = inRegion(st, x);
            const px = v.toPx(x);
            const py = v.toPy(pv);
            ctx.fillStyle = token(shaded ? 'mathematics' : 'rule-2');
            ctx.globalAlpha = shaded ? 0.85 : 0.6;
            ctx.fillRect(px - w / 2, py, w, v.toPy(0) - py);
            ctx.globalAlpha = 1;
            if (!shaded) {
              ctx.strokeStyle = token('ink-3');
              ctx.lineWidth = 1;
              ctx.strokeRect(px - w / 2, py, w, v.toPy(0) - py);
            }
          });
          // One standard deviation either side of the mean.
          ctx.strokeStyle = token('ink-2');
          ctx.lineWidth = 1.25;
          const y = v.top + 14;
          ctx.beginPath();
          ctx.moveTo(v.toPx(mean - sd), y);
          ctx.lineTo(v.toPx(mean + sd), y);
          ctx.stroke();
        }}
      />
      <p className="slider-note">Solid bars are the shaded region; outlined bars are the rest. The short line near the top spans one standard deviation either side of the mean.</p>
    </SimFrame>
  );
}

export default BinomialProb;
