// Radioactive decay (v10), beyond the 2028 syllabus and kept for reference: a grid of nuclei that
// decay at random over time with the count, the N–t graph with each half-life marked (N₀/2, N₀/4, …),
// the activity, real isotopes, and the working for N, T½, λ and the mean life.
import { useMemo } from 'react';
import { decay, seeded } from '../calc/modern';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { BeyondSyllabus } from '../../tools/shared/ui';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { N0: 1000, half: 10, t: 10, unit: 's' },
  choices: { unit: ['s', 'min', 'h', 'days', 'years'] as const },
  limits: { N0: [1, 1e30] as const, half: [1e-6, 1e12] as const, t: [0, 1e13] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'iodine', label: 'Iodine-131', note: 'Used in medicine; half-life 8.02 days. After 24 days, about three half-lives, one eighth is left.', values: { N0: 1000, half: 8.02, t: 24, unit: 'days' } },
  { id: 'radon', label: 'Radon-222', note: 'A gas from the ground; half-life 3.82 days.', values: { N0: 1000, half: 3.82, t: 7.64, unit: 'days' } },
  { id: 'carbon', label: 'Carbon-14', note: 'Used to date ancient wood and bone; half-life 5730 years.', values: { N0: 1000, half: 5730, t: 11460, unit: 'years' } },
  { id: 'cobalt', label: 'Cobalt-60', note: 'Used in radiotherapy; half-life 5.27 years.', values: { N0: 1000, half: 5.27, t: 10, unit: 'years' } },
];

const SECONDS: Record<string, number> = { s: 1, min: 60, h: 3600, days: 86400, years: 3.156e7 };
const GRID = 20;
const RUN = 10; // seconds of animation for five half-lives

function working(s: State): WorkingBlock[] {
  const r = decay(s.N0, s.half, s.t);
  const u = s.unit === 's' ? '\\text{s}' : `\\text{${s.unit}}`;
  return [
    {
      heading: 'Decay constant and mean life',
      steps: [
        { tex: `\\lambda=\\frac{\\ln 2}{T_{1/2}}=\\frac{0.693}{${tex(s.half, 4)}}=${tex(r.lambda, 3)}\\ ${u}^{-1}`, result: true },
        { tex: `\\tau=\\frac1\\lambda=${tex(r.mean, 3)}\\ ${u}` },
      ],
    },
    {
      heading: `Nuclei left after t = ${sig(s.t, 3)} ${s.unit}`,
      steps: [
        { tex: `N=N_0e^{-\\lambda t}=${tex(s.N0, 4)}\\times e^{-${tex(r.lambda, 4)}\\times${tex(s.t, 4)}}=${tex(r.N, 3)}`, result: true },
        { tex: `\\text{or }N=N_0\\left(\\tfrac12\\right)^{t/T_{1/2}}=${tex(s.N0, 4)}\\times\\left(\\tfrac12\\right)^{${tex(r.halves, 3)}}` },
        { tex: `A=\\lambda N=${tex(r.lambda, 4)}\\times${tex(r.N, 4)}=${tex(r.activity, 3)}\\ \\text{decays per ${s.unit === 's' ? 'second' : s.unit.replace(/s$/, '')}}` },
      ],
    },
  ];
}

/** A grid of 400 nuclei, each with its own random moment of decay. */
function Nuclei({ s, clock, times }: { s: State; clock: SimClock; times: number[] }) {
  const { t } = useClock(clock);
  const now = (t / RUN) * 5 * s.half;
  const left = times.filter((x) => x > now).length;
  const cell = 15;
  return (
    <div>
      <svg className="sim-figure" viewBox={`0 0 ${GRID * cell + 10} ${GRID * cell + 10}`} role="img" aria-label={`${left} of ${GRID * GRID} nuclei left after ${sig(now, 3)} ${s.unit}.`} style={{ maxWidth: '22rem' }}>
        {times.map((x, i) => {
          const alive = x > now;
          const cx = 5 + (i % GRID) * cell + cell / 2;
          const cy = 5 + Math.floor(i / GRID) * cell + cell / 2;
          return alive ? <circle key={i} cx={cx} cy={cy} r={5} fill="var(--pencil-1)" /> : <circle key={i} cx={cx} cy={cy} r={4.5} fill="none" stroke="var(--ink-3)" strokeWidth={1} />;
        })}
      </svg>
      <p className="graph-probe" aria-live="off">
        t = {sig(now, 3)} {s.unit}: {left} of {GRID * GRID} left (filled), {GRID * GRID - left} decayed (rings). Expected: {sig(GRID * GRID * Math.pow(0.5, now / s.half), 3)}.
      </p>
    </div>
  );
}

export function Radioactive() {
  const [s, set, reset] = useSimState('radioactive', SPEC);
  const r = decay(s.N0, s.half, s.t);
  const times = useMemo(() => {
    const rand = seeded(7);
    const lambda = Math.LN2 / s.half;
    return Array.from({ length: GRID * GRID }, () => -Math.log(1 - rand()) / lambda);
  }, [s.half]);
  const { clock, watch } = useSimClock({ end: RUN, stepSize: RUN / 20, loop: false }, `${s.half}|${s.unit}`);
  const span = Math.max(5 * s.half, s.t * 1.1);
  const marks = [1, 2, 3, 4].map((k) => ({ x: k * s.half, label: `N₀/${2 ** k}`, color: 'rule-2' }));
  return (
    <SimFrame
      id="radioactive"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Nuclei at the start, N₀" value={s.N0} min={100} max={5000} step={100} typedMin={1} typedMax={1e30} onChange={(N0) => set({ N0 })} />
          <Choice label="Time unit" value={s.unit} onChange={(unit) => set({ unit })} options={['s', 'min', 'h', 'days', 'years'].map((u) => ({ id: u, label: u }))} />
          <Slider label="Half-life, T½" value={s.half} min={1} max={60} step={0.5} typedMin={1e-6} typedMax={1e12} unit={s.unit} onChange={(half) => set({ half })} />
          <Slider label="Time, t" value={s.t} min={0} max={Math.max(60, s.half * 5)} step={0.5} typedMax={1e13} unit={s.unit} onChange={(t) => set({ t })} />
          <Readouts
            items={[
              ['Decay constant λ', `${sig(r.lambda, 3)} per ${s.unit === 's' ? 's' : s.unit.replace(/s$/, '')}`],
              ['Nuclei left N', sig(r.N, 3)],
              ['Half-lives passed', sig(r.halves, 3)],
              ['Activity A = λN', `${sig(r.activity, 3)} per ${s.unit === 's' ? 's' : s.unit.replace(/s$/, '')}${s.unit === 's' ? ' (Bq)' : ` = ${sig(r.activity / SECONDS[s.unit], 3)} Bq`}`],
              ['Mean life τ = 1/λ', `${sig(r.mean, 3)} ${s.unit}`],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Radioactive decay" blocks={working(s)} />}
    >
      <p className="slider-note">
        <BeyondSyllabus>Beyond the 2028 syllabus:</BeyondSyllabus> radioactive decay is not in it. Kept for reference.
      </p>
      <div ref={watch}>
        <Nuclei s={s} clock={clock} times={times} />
      </div>
      <AnimControls clock={clock} label="Decay: five half-lives in 10 s" />
      <Graph
        height={240}
        label={`Nuclei left against time: halving every ${sig(s.half, 3)} ${s.unit}. At t = ${sig(s.t, 3)} ${s.unit}, ${sig(r.N, 3)} are left.`}
        xName="t"
        xUnit={s.unit}
        model={{
          x: [0, span],
          y: [0, s.N0 * 1.08],
          series: [{ fn: (x) => s.N0 * Math.exp(-r.lambda * x), color: 'physics', label: 'N' }],
          vlines: marks,
          markers: [{ x: s.t, y: r.N, label: `t: N = ${sig(r.N, 3)}`, color: 'accent' }],
          xLabel: `Time t (${s.unit})`,
          yLabel: 'Nuclei left N',
        }}
      />
    </SimFrame>
  );
}

export default Radioactive;
