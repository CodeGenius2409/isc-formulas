// The Bohr model of hydrogen (v10): orbits with the electron jumping down a level and the photon it
// emits drawn in its colour (or marked ultraviolet or infrared), the energy level diagram with the
// series as groups of arrows, and the working for rₙ, Eₙ and the wavelength by Rydberg's formula.
import { bohrLevel, RYDBERG, SERIES, transition } from '../calc/modern';
import { wavelengthColor } from '../calc/optics';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Arrow, Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { n: 3, nl: 2 },
  limits: { n: [1, 6] as const, nl: [1, 5] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'halpha', label: 'Balmer, red line', note: 'From n = 3 to n = 2: 656 nm, the red line of hydrogen (Hα).', values: { n: 3, nl: 2 } },
  { id: 'hbeta', label: 'Balmer, blue-green', note: 'From n = 4 to n = 2: a bigger drop, so a shorter wavelength, 486 nm.', values: { n: 4, nl: 2 } },
  { id: 'lyman', label: 'Lyman alpha', note: 'From n = 2 to the ground state: 10.2 eV, 122 nm, in the ultraviolet. Every Lyman line is ultraviolet.', values: { n: 2, nl: 1 } },
  { id: 'paschen', label: 'Paschen', note: 'Falling to n = 3: small drops, so long wavelengths, in the infrared.', values: { n: 4, nl: 3 } },
];

const JUMP = 1.2;
const END = 3.6;

/** Orbit radius on the drawing, in proportion to n². */
const orbitPx = (n: number) => 12 + (118 * n * n) / 36;

function photonColour(lambda: number): string {
  return wavelengthColor(lambda) ?? 'var(--ink-2)';
}

function Orbits({ s, clock }: { s: State; clock: SimClock }) {
  const { t } = useClock(clock);
  const falls = s.n > s.nl;
  const tr = falls ? transition(s.n, s.nl) : null;
  const cx = 150;
  const cy = 150;
  // Before the jump the electron is in orbit n; then it moves in to nl.
  const k = falls ? Math.min(1, Math.max(0, (t - JUMP) / 0.3)) : 0;
  const radius = orbitPx(s.n) + (orbitPx(s.nl) - orbitPx(s.n)) * (k * k * (3 - 2 * k));
  const ang = t * 2.2;
  const ex = cx + radius * Math.cos(ang);
  const ey = cy - radius * Math.sin(ang);
  const out = falls ? Math.max(0, t - JUMP - 0.3) : 0;
  const colour = tr ? photonColour(tr.lambda) : 'var(--ink-2)';
  const wave = () => {
    // A short wave packet moving out to the lower right.
    const start = 20 + out * 70;
    let d = '';
    for (let i = 0; i <= 40; i++) {
      const u = start + i * 1.5;
      const w = Math.sin(i * 0.9) * 5;
      const x = cx + u * 0.8 - w * 0.6;
      const y = cy + u * 0.6 + w * 0.8;
      d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
    }
    return d;
  };
  return (
    <svg className="sim-figure" viewBox="0 0 300 300" role="img" aria-label={falls ? `The electron falls from orbit ${s.n} to orbit ${s.nl} and gives out a photon of ${sig(tr!.lambda, 3)} nanometres (${tr!.region}).` : 'The electron is in the ground state, n = 1: it cannot fall any lower, so it gives out no light.'}>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <circle key={n} cx={cx} cy={cy} r={orbitPx(n)} fill="none" stroke={n === s.n || n === s.nl ? 'var(--ink-2)' : 'var(--rule-2)'} strokeWidth={n === s.n || n === s.nl ? 1.5 : 1} />
      ))}
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <Label key={n} x={cx - orbitPx(n) * 0.71 - 4} y={cy - orbitPx(n) * 0.71 - 4} size={10} color="var(--ink-3)">{`${n}`}</Label>
      ))}
      <circle cx={cx} cy={cy} r={5} fill="var(--accent)" />
      <circle cx={ex} cy={ey} r={5} fill={pen(1)} stroke="var(--paper)" strokeWidth={1.5} />
      {falls && out > 0 && out < 2.2 && <path d={wave()} fill="none" stroke={colour} strokeWidth={2} />}
      {falls && out > 0 && (
        <Label x={292} y={286} anchor="end" size={12} weight={700} color={tr!.region === 'visible' ? colour : 'var(--ink-2)'}>
          {`photon ${sig(tr!.lambda, 3)} nm${tr!.region === 'visible' ? '' : ` (${tr!.region === 'ultraviolet' ? 'UV' : 'IR'})`}`}
        </Label>
      )}
      <Label x={8} y={14} anchor="start" size={10} color="var(--ink-3)">radii in proportion to n²</Label>
    </svg>
  );
}

/** Energy levels, with the arrows of the chosen series. */
function Levels({ s }: { s: State }) {
  const y = (E: number) => 30 + 240 * Math.sqrt(E / -13.6);
  const x0 = 40;
  const x1 = 210;
  const series = s.nl;
  const uppers = [2, 3, 4, 5, 6].filter((u) => u > series);
  return (
    <svg className="sim-figure" viewBox="0 0 300 300" role="img" aria-label={`Energy levels of hydrogen from −13.6 eV for n = 1 up to 0 for n = ∞, with the ${SERIES[series - 1]} series: falls to n = ${series}.`}>
      {[1, 2, 3, 4, 5, 6].map((n) => {
        const { E } = bohrLevel(n);
        return (
          <g key={n}>
            <line x1={x0} y1={y(E)} x2={x1} y2={y(E)} stroke={n === s.n || n === s.nl ? 'var(--ink)' : 'var(--ink-3)'} strokeWidth={n === s.n || n === s.nl ? 1.75 : 1} />
            {n <= 4 && <Label x={x1 + 6} y={y(E)} anchor="start" size={11} color="var(--ink-2)" mono>{`n=${n}  ${sig(E, 3)} eV`}</Label>}
            {n === 5 && <Label x={x1 + 6} y={y(E) + 2} anchor="start" size={10} color="var(--ink-3)" mono>n=5, 6</Label>}
          </g>
        );
      })}
      <line x1={x0} y1={30} x2={x1} y2={30} stroke="var(--ink-3)" strokeDasharray="4 3" />
      <Label x={x1 + 6} y={24} anchor="start" size={11} color="var(--ink-2)" mono>n=∞  0 eV</Label>
      {uppers.map((u, i) => {
        const now = u === s.n;
        const ax = x0 + 18 + i * 32;
        const tr = transition(u, series);
        const c = photonColour(tr.lambda);
        return <Arrow key={u} x1={ax} y1={y(bohrLevel(u).E)} x2={ax} y2={y(bohrLevel(series).E) - 2} color={now ? (tr.region === 'visible' ? c : 'var(--accent)') : 'var(--ink-3)'} width={now ? 2.5 : 1} head={now ? 8 : 5} />;
      })}
      <Label x={(x0 + x1) / 2} y={292} size={12} weight={700} color="var(--ink-2)">{`${SERIES[series - 1]} series (falls to n = ${series})`}</Label>
      <Label x={8} y={12} anchor="start" size={10} color="var(--ink-3)">energy axis not to scale</Label>
    </svg>
  );
}

function working(s: State): WorkingBlock[] {
  const up = bohrLevel(s.n);
  const lo = bohrLevel(s.nl);
  const blocks: WorkingBlock[] = [
    {
      heading: 'Radius and energy of the orbits',
      steps: [
        { tex: `r_n=0.0529\\,n^2\\ \\text{nm}:\\quad r_{${s.n}}=0.0529\\times${s.n}^2=${tex(up.r, 3)}\\ \\text{nm}` },
        { tex: `E_n=-\\frac{13.6}{n^2}\\ \\text{eV}:\\quad E_{${s.n}}=-\\frac{13.6}{${s.n * s.n}}=${tex(up.E, 3)}\\ \\text{eV}` },
        ...(s.n > s.nl ? [{ tex: `E_{${s.nl}}=-\\frac{13.6}{${s.nl * s.nl}}=${tex(lo.E, 3)}\\ \\text{eV}` }] : []),
      ] as Step[],
    },
  ];
  if (s.n > s.nl) {
    const tr = transition(s.n, s.nl);
    blocks.push({
      heading: 'The photon given out',
      steps: [
        { tex: `\\Delta E=E_{${s.n}}-E_{${s.nl}}=${tex(up.E, 3)}-(${tex(lo.E, 3)})=${tex(tr.dE, 3)}\\ \\text{eV}`, result: true },
        { say: "Rydberg's formula gives the wavelength:" },
        { tex: `\\frac1\\lambda=R\\left(\\frac1{${s.nl}^2}-\\frac1{${s.n}^2}\\right)=${tex(RYDBERG, 4)}\\times${tex(1 / (s.nl * s.nl) - 1 / (s.n * s.n), 4)}=${tex(1e9 / tr.lambda, 4)}\\ \\text{m}^{-1}` },
        { tex: `\\lambda=${tex(tr.lambda, 3)}\\ \\text{nm}`, result: true },
        { say: `${tr.series} series: ${tr.region === 'visible' ? 'visible light' : `in the ${tr.region}`}.` },
      ],
    });
  } else {
    blocks.push({ heading: 'Ground state', steps: [{ say: 'In n = 1 the electron cannot fall any lower. It takes 13.6 eV to ionise the atom from here.' }] });
  }
  return blocks;
}

export function Bohr() {
  const [s, set, reset] = useSimState('bohr', SPEC);
  const nl = Math.min(s.nl, Math.max(1, s.n - 1));
  const st = { ...s, nl };
  const { clock, watch } = useSimClock({ end: END, stepSize: 0.2, loop: true }, `${s.n}|${nl}`);
  const tr = s.n > nl ? transition(s.n, nl) : null;
  return (
    <SimFrame
      id="bohr"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Series (the level it falls to)" value={String(nl)} onChange={(v) => set({ nl: Number(v), n: Math.max(s.n, Number(v) + 1) })} options={SERIES.map((name, i) => ({ id: String(i + 1), label: name }))} />
          <Slider label="Electron starts in level, n" value={s.n} min={1} max={6} step={1} onChange={(n) => set({ n: Math.round(n) })} />
          <Readouts
            items={[
              ['Radius rₙ', `${sig(bohrLevel(s.n).r, 3)} nm`],
              ['Energy Eₙ', `${sig(bohrLevel(s.n).E, 3)} eV`],
              ['Photon energy', tr ? `${sig(tr.dE, 3)} eV` : 'none'],
              ['Wavelength', tr ? `${sig(tr.lambda, 3)} nm (${tr.region})` : 'none'],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Bohr model of hydrogen" blocks={working(st)} />}
    >
      <div className="fbd-row" ref={watch}>
        <Orbits s={st} clock={clock} />
        <Levels s={st} />
      </div>
      <AnimControls clock={clock} label="Electron" />
    </SimFrame>
  );
}

export default Bohr;
