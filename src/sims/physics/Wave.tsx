// Superposition, beats and standing waves (v10). Beats: the two waves and their sum stacked on one
// time axis, the beat envelope dashed, the beat period marked, a loudness bar that rises and falls with
// the moving cursor, and the beats to hear (off until asked for). Standing waves: a string, an open pipe
// or a closed pipe in its nth mode, with nodes and antinodes marked, λ, f and the harmonic.
import { useEffect, useRef, useState } from 'react';
import { beats, mode, stringSpeed, type Column } from '../calc/oscillations';
import { Bars } from '../kit/Bars';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { view: 'beats', f1: 10, f2: 12, a: 1, column: 'string', n: 1, L: 1, T: 100, mu: 0.01, v: 340 },
  choices: { view: ['beats', 'standing'] as const, column: ['string', 'open', 'closed'] as const },
  limits: { f1: [0.1, 100] as const, f2: [0.1, 100] as const, a: [0.01, 10] as const, n: [1, 8] as const, L: [0.01, 100] as const, T: [0.01, 1e5] as const, mu: [1e-5, 10] as const, v: [1, 1e4] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'one', label: '1 beat per second', note: '10 Hz and 11 Hz: loud, soft and loud again once every second.', values: { view: 'beats', f1: 10, f2: 11 } },
  { id: 'four', label: '4 beats per second', note: '10 Hz and 14 Hz: the further apart the frequencies, the faster the beats.', values: { view: 'beats', f1: 10, f2: 14 } },
  { id: 'same', label: 'Equal frequencies', note: 'With f₁ = f₂ there are no beats: the sum is a steady wave twice as tall.', values: { view: 'beats', f1: 10, f2: 10 } },
  { id: 'third', label: 'String, third harmonic', note: 'Three loops: λ = 2L/3 and f = 3f₀. Nodes at both fixed ends.', values: { view: 'standing', column: 'string', n: 3 } },
  { id: 'closed', label: 'Closed pipe, first overtone', note: 'A pipe closed at one end has only odd harmonics: its first overtone is the third harmonic, f = 3v/4L.', values: { view: 'standing', column: 'closed', n: 2 } },
];

/** A soft pair of tones, offset to be audible, that beat at |f₁ − f₂|. Off until asked for. */
function useBeatSound(on: boolean, f1: number, f2: number) {
  const ctxRef = useRef<{ ctx: AudioContext; a: OscillatorNode; b: OscillatorNode } | null>(null);
  useEffect(() => {
    if (!on) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    gain.connect(ctx.destination);
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.connect(gain);
    b.connect(gain);
    a.start();
    b.start();
    ctxRef.current = { ctx, a, b };
    return () => {
      void ctx.close();
      ctxRef.current = null;
    };
  }, [on]);
  useEffect(() => {
    const c = ctxRef.current;
    if (!c) return;
    c.a.frequency.setValueAtTime(OFFSET + f1, c.ctx.currentTime);
    c.b.frequency.setValueAtTime(OFFSET + f2, c.ctx.currentTime);
  }, [on, f1, f2]);
}
const OFFSET = 250;

function beatWorking(s: State): WorkingBlock[] {
  const { fBeat, period } = beats(s.f1, s.f2);
  return [
    {
      heading: 'Beat frequency',
      steps: [
        { say: 'The number of beats each second is the difference in the frequencies:' },
        { tex: `f_{\\text{beat}}=|f_1-f_2|=|${tex(s.f1, 4)}-${tex(s.f2, 4)}|=${tex(fBeat, 3)}\\ \\text{Hz}`, result: true },
        fBeat > 0 ? { tex: `T_{\\text{beat}}=\\frac1{f_{\\text{beat}}}=${tex(period, 3)}\\ \\text{s}` } : { say: 'Equal frequencies: no beats.' },
      ],
    },
    {
      heading: 'Why the loudness rises and falls',
      steps: [
        { say: 'By superposition the displacements add. Where the waves are in step they reinforce; half a beat later they cancel.' },
        { tex: `y=a\\sin2\\pi f_1t+a\\sin2\\pi f_2t=2a\\cos\\left(2\\pi\\tfrac{f_1-f_2}{2}t\\right)\\sin\\left(2\\pi\\tfrac{f_1+f_2}{2}t\\right)` },
        { say: `The dashed envelope, 2a cos(…), passes through a loud maximum ${fBeat > 0 ? `every ${sig(period, 3)} s` : 'never'} (twice each cycle of the cosine).` },
      ],
    },
  ];
}

function speedOf(s: State): number {
  return s.column === 'string' ? stringSpeed(s.T, s.mu) : s.v;
}

function standingWorking(s: State): WorkingBlock[] {
  const v = speedOf(s);
  const m = mode(s.column as Column, s.L, v, s.n);
  const blocks: WorkingBlock[] = [];
  if (s.column === 'string') {
    blocks.push({ heading: 'Wave speed on the string', steps: [{ tex: `v=\\sqrt{\\frac{T}{\\mu}}=\\sqrt{\\frac{${tex(s.T, 4)}}{${tex(s.mu, 4)}}}=${tex(v, 4)}\\ \\text{m s}^{-1}` }] });
  }
  const name = s.column === 'string' ? 'A string fixed at both ends has a node at each end' : s.column === 'open' ? 'An open pipe has an antinode at each end' : 'A closed pipe has a node at the closed end and an antinode at the open end';
  const lam = s.column === 'closed' ? `\\lambda=\\frac{4L}{${m.harmonic}}` : `\\lambda=\\frac{2L}{${s.n}}`;
  blocks.push({
    heading: 'Wavelength and frequency',
    steps: [
      { say: `${name}, so a whole number of ${s.column === 'closed' ? 'odd quarter' : 'half'} wavelengths fit:` },
      { tex: `${lam}=\\frac{${s.column === 'closed' ? 4 : 2}\\times${tex(s.L, 4)}}{${m.harmonic}}=${tex(m.lambda, 3)}\\ \\text{m}` },
      { tex: `f=\\frac{v}{\\lambda}=\\frac{${tex(v, 4)}}{${tex(m.lambda, 4)}}=${tex(m.f, 3)}\\ \\text{Hz}`, result: true },
      s.column === 'string' ? { tex: `f=\\frac{n}{2L}\\sqrt{\\frac{T}{\\mu}}\\quad(n=${s.n})` } : s.column === 'open' ? { tex: `f=\\frac{nv}{2L}\\quad(n=${s.n})` } : { tex: `f=\\frac{(2n-1)v}{4L}\\quad(n=${s.n})` },
      { say: `This is the ${ordinal(m.harmonic)} harmonic${s.n === 1 ? ', the fundamental' : `, the ${ordinal(s.n - 1)} overtone`}. ${s.column === 'closed' ? 'Only odd harmonics are possible.' : 'Every harmonic is possible.'}` },
    ],
  });
  return blocks;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** The beats graphs on one clock; the cursor walks along them and the loudness bar follows. */
function BeatGraphs({ s, clock, span }: { s: State; clock: SimClock; span: number }) {
  const { t } = useClock(clock);
  const { fBeat, period } = beats(s.f1, s.f2);
  const w1 = (u: number) => s.a * Math.sin(2 * Math.PI * s.f1 * u);
  const w2 = (u: number) => s.a * Math.sin(2 * Math.PI * s.f2 * u);
  const env = (u: number) => 2 * s.a * Math.cos(Math.PI * (s.f1 - s.f2) * u);
  const marks = fBeat > 0 ? Array.from({ length: Math.floor(span / period) + 1 }, (_, i) => ({ x: i * period, label: i === 1 ? 'one beat' : undefined, color: 'rule-2' })) : [];
  const cursor = { x: t, color: 'accent' };
  const loud = Math.abs(env(t));
  const x: [number, number] = [0, span];
  return (
    <>
      <Graph height={110} label={`The first wave, ${sig(s.f1, 3)} hertz.`} xName="t" xUnit="s" model={{ x, y: [-s.a * 1.3, s.a * 1.3], series: [{ fn: w1, color: 'pencil-1', label: 'y₁', width: 1.5 }], vlines: [cursor], yLabel: 'y₁' }} />
      <Graph height={110} label={`The second wave, ${sig(s.f2, 3)} hertz.`} xName="t" xUnit="s" model={{ x, y: [-s.a * 1.3, s.a * 1.3], series: [{ fn: w2, color: 'pencil-3', label: 'y₂', width: 1.5, dash: true }], vlines: [cursor], yLabel: 'y₂' }} />
      <Graph
        height={200}
        label={`Their sum, y₁ + y₂, whose height rises and falls ${sig(fBeat, 3)} times a second inside the dashed envelope.`}
        xName="t"
        xUnit="s"
        model={{
          x,
          y: [-s.a * 2.4, s.a * 2.4],
          series: [
            { fn: (u) => w1(u) + w2(u), color: 'ink', label: 'y₁ + y₂', width: 1.75 },
            { fn: env, color: 'accent', dash: true, width: 1.25 },
            { fn: (u) => -env(u), color: 'accent', dash: true, width: 1.25 },
          ],
          vlines: [...marks, cursor],
          xLabel: 'Time t (s)',
          yLabel: 'y₁ + y₂',
        }}
      />
      <Bars title="Loudness now" max={2 * s.a} rows={[{ label: 'Amplitude of the sum', value: loud, unit: `(of ${sig(2 * s.a, 3)})`, pen: 'accent' }]} />
    </>
  );
}

/** A string or pipe in its nth mode, moving slowly (the real motion is far too fast to see). */
function Vibrator({ s, clock }: { s: State; clock: SimClock }) {
  const { t } = useClock(clock);
  const v = speedOf(s);
  const m = mode(s.column as Column, s.L, v, s.n);
  const W = 360;
  const x0 = 30;
  const x1 = 330;
  const cy = 90;
  const amp = 42;
  const len = x1 - x0;
  // Displacement along the column: closed pipe measured from the closed (left) end.
  const k = (2 * Math.PI) / ((m.lambda / s.L) * len);
  const shape = (px: number) => (s.column === 'open' ? Math.cos(k * (px - x0)) : Math.sin(k * (px - x0)));
  const phase = Math.cos(2 * Math.PI * (t / 1.5));
  const path = (f: number) => {
    let d = '';
    for (let i = 0; i <= 120; i++) {
      const px = x0 + (len * i) / 120;
      d += `${i ? 'L' : 'M'}${px.toFixed(1)},${(cy - amp * f * shape(px)).toFixed(1)} `;
    }
    return d;
  };
  // Nodes and antinodes along the column.
  const points: { x: number; kind: 'N' | 'A' }[] = [];
  const quarter = len * (m.lambda / s.L) / 4;
  for (let i = 0; x0 + i * quarter <= x1 + 0.5; i++) {
    const px = x0 + i * quarter;
    const node = s.column === 'open' ? i % 2 === 1 : i % 2 === 0;
    points.push({ x: px, kind: node ? 'N' : 'A' });
  }
  const pipe = s.column !== 'string';
  return (
    <svg className="sim-figure sim-figure-wide" viewBox={`0 0 ${W} 190`} role="img" aria-label={`A ${s.column === 'string' ? 'string fixed at both ends' : s.column === 'open' ? 'pipe open at both ends' : 'pipe closed at the left end'} in its ${ordinal(m.harmonic)} harmonic: ${m.nodes} nodes and ${m.antinodes} antinodes.`} style={{ maxWidth: '36rem' }}>
      {pipe ? (
        <g>
          <line x1={x0} y1={cy - amp - 10} x2={x1} y2={cy - amp - 10} stroke="var(--ink)" strokeWidth={2} />
          <line x1={x0} y1={cy + amp + 10} x2={x1} y2={cy + amp + 10} stroke="var(--ink)" strokeWidth={2} />
          {s.column === 'closed' && <line x1={x0} y1={cy - amp - 10} x2={x0} y2={cy + amp + 10} stroke="var(--ink)" strokeWidth={4} />}
        </g>
      ) : (
        <g>
          <rect x={x0 - 8} y={cy - 30} width={8} height={60} fill="var(--ink-3)" />
          <rect x={x1} y={cy - 30} width={8} height={60} fill="var(--ink-3)" />
        </g>
      )}
      <line x1={x0} y1={cy} x2={x1} y2={cy} stroke="var(--rule-2)" strokeDasharray="2 3" />
      <path d={path(1)} fill="none" stroke="var(--ink-3)" strokeDasharray="4 4" strokeWidth={1} />
      <path d={path(-1)} fill="none" stroke="var(--ink-3)" strokeDasharray="4 4" strokeWidth={1} />
      <path d={path(phase)} fill="none" stroke={pen(1)} strokeWidth={2} />
      {points.map((p) => (
        <g key={p.x}>
          {p.kind === 'N' ? <circle cx={p.x} cy={cy} r={3.5} fill="var(--ink)" /> : <circle cx={p.x} cy={cy} r={3.5} fill="var(--paper)" stroke="var(--accent)" strokeWidth={1.5} />}
          <Label x={p.x} y={cy + amp + (pipe ? 26 : 18)} size={12} color={p.kind === 'N' ? 'var(--ink)' : 'var(--accent)'} weight={600}>{p.kind}</Label>
        </g>
      ))}
      <Label x={W / 2} y={18} size={12} color="var(--ink-2)">{`L = ${sig(s.L, 3)} m;  λ = ${sig(m.lambda, 3)} m;  N node, A antinode`}</Label>
      {pipe && <Label x={W / 2} y={182} size={11} color="var(--ink-3)">The curves show the air's displacement along the pipe.</Label>}
    </svg>
  );
}

export function Wave() {
  const [s, set, reset] = useSimState('wave', SPEC);
  const [sound, setSound] = useState(false);
  const beating = s.view === 'beats';
  useBeatSound(sound && beating, s.f1, s.f2);
  const { fBeat, period } = beats(s.f1, s.f2);
  const span = fBeat > 0 ? Math.min(Math.max(2 * period, 0.5), 4) : 1;
  const { clock, watch } = useSimClock({ end: beating ? span : 3, stepSize: beating ? span / 24 : 0.125, loop: true }, `${s.view}|${s.f1}|${s.f2}|${s.column}|${s.n}`);
  const v = speedOf(s);
  const m = mode(s.column as Column, s.L, v, s.n);
  return (
    <SimFrame
      id="wave"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.view} onChange={(view) => set({ view })} options={[{ id: 'beats', label: 'Beats' }, { id: 'standing', label: 'Standing waves' }]} />
          {beating ? (
            <>
              <Slider label="Frequency, f₁" value={s.f1} min={1} max={30} step={0.1} typedMin={0.1} typedMax={100} unit="Hz" onChange={(f1) => set({ f1 })} />
              <Slider label="Frequency, f₂" value={s.f2} min={1} max={30} step={0.1} typedMin={0.1} typedMax={100} unit="Hz" onChange={(f2) => set({ f2 })} />
              <Slider label="Amplitude of each, a" value={s.a} min={0.2} max={2} step={0.1} typedMin={0.01} typedMax={10} unit="cm" onChange={(a) => set({ a })} />
              <Readouts items={[['Beat frequency |f₁ − f₂|', `${sig(fBeat, 3)} Hz`], ['Beat period', fBeat > 0 ? `${sig(period, 3)} s` : 'no beats']]} />
              <button type="button" className="btn btn-line" aria-pressed={sound} onClick={() => setSound(!sound)}>
                {sound ? 'Stop the sound' : 'Hear the beats'}
              </button>
              {sound && <p className="slider-note">Playing {sig(OFFSET + s.f1, 4)} Hz and {sig(OFFSET + s.f2, 4)} Hz: raised by {OFFSET} Hz so you can hear them; they beat at the same {sig(fBeat, 3)} Hz.</p>}
            </>
          ) : (
            <>
              <Choice label="Vibrating" value={s.column} onChange={(column) => set({ column })} options={[{ id: 'string', label: 'String' }, { id: 'open', label: 'Open pipe' }, { id: 'closed', label: 'Closed pipe' }]} />
              <Slider label="Mode, n" value={s.n} min={1} max={6} step={1} typedMax={8} onChange={(n) => set({ n: Math.round(n) })} note={s.column === 'closed' ? 'For a closed pipe the nth mode is the (2n − 1)th harmonic.' : undefined} />
              <Slider label="Length, L" value={s.L} min={0.1} max={3} step={0.01} typedMin={0.01} typedMax={100} unit="m" onChange={(L) => set({ L })} />
              {s.column === 'string' ? (
                <>
                  <Slider label="Tension, T" value={s.T} min={1} max={500} typedMin={0.01} typedMax={1e5} unit="N" onChange={(T) => set({ T })} />
                  <Slider label="Mass per unit length, μ" value={s.mu} min={0.001} max={0.1} step={0.001} typedMin={1e-5} typedMax={10} unit="kg/m" onChange={(mu) => set({ mu })} />
                </>
              ) : (
                <Slider label="Speed of sound, v" value={s.v} min={300} max={360} typedMin={1} typedMax={1e4} unit="m/s" onChange={(v) => set({ v })} />
              )}
              <Readouts
                items={[
                  ['Wave speed v', `${sig(v, 4)} m/s`],
                  ['Wavelength λ', `${sig(m.lambda, 3)} m`],
                  ['Frequency f', `${sig(m.f, 4)} Hz`],
                  ['Harmonic', `${ordinal(m.harmonic)}${s.n === 1 ? ' (fundamental)' : ` (${ordinal(s.n - 1)} overtone)`}`],
                ]}
              />
            </>
          )}
        </>
      }
      below={<ShowWorking title={beating ? 'Beats' : 'Standing waves'} blocks={beating ? beatWorking(s) : standingWorking(s)} />}
    >
      <div ref={watch}>{beating ? <BeatGraphs s={s} clock={clock} span={span} /> : <Vibrator s={s} clock={clock} />}</div>
      <AnimControls clock={clock} label={beating ? 'Time' : 'Vibration (slowed down)'} />
    </SimFrame>
  );
}

export default Wave;
