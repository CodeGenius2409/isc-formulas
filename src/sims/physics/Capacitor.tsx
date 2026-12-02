// Capacitors (v10): a parallel-plate capacitor with its charges and field, a dielectric slab pushed in
// between the plates, two or three capacitors in series or parallel with each one's charge and p.d.,
// and the energy stored as the area under the Q–V graph.
import { combine, EPS0, plateCapacitance } from '../calc/electric';
import { Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { mode: 'plate', A: 100, d: 2, K: 5, t: 1, x: 0, V: 12, n: 2, arr: 'series', C1: 2, C2: 4, C3: 6 },
  choices: { mode: ['plate', 'combo'] as const, arr: ['series', 'parallel'] as const },
  limits: { A: [0.01, 1e6] as const, d: [0.01, 1000] as const, K: [1, 1e4] as const, t: [0, 1000] as const, x: [0, 100] as const, V: [0.01, 1e5] as const, n: [2, 3] as const, C1: [1e-4, 1e6] as const, C2: [1e-4, 1e6] as const, C3: [1e-4, 1e6] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'full', label: 'Fill it with dielectric', note: 'A slab of K = 5 filling the gap: the capacitance is K times as much, and so is the charge the battery puts on.', values: { mode: 'plate', K: 5, t: 2, d: 2, x: 100 } },
  { id: 'partial', label: 'A slab half as thick', note: 'A slab of thickness t = d/2: C = ε₀A/(d − t + t/K), more than in air but less than K times.', values: { mode: 'plate', K: 5, t: 1, d: 2, x: 100 } },
  { id: 'double', label: 'Double the voltage', note: 'At 24 V instead of 12 V the charge doubles but the energy ½CV² is four times as much: the area under Q–V.', values: { mode: 'plate', V: 24, x: 0 } },
  { id: 'series', label: 'Two in series', note: 'In series each has the same charge; the smaller capacitor takes the bigger share of the voltage.', values: { mode: 'combo', n: 2, arr: 'series', C1: 2, C2: 4, V: 12 } },
  { id: 'parallel', label: 'Three in parallel', note: 'In parallel each has the full 12 V; the charges add, so C = C₁ + C₂ + C₃.', values: { mode: 'combo', n: 3, arr: 'parallel', C1: 2, C2: 4, C3: 6, V: 12 } },
];

/** Picks a unit for a small quantity: pF, nF or μF; pC, nC or μC; pJ, nJ or μJ. */
function scaled(v: number, unit: string): string {
  const a = Math.abs(v);
  if (a === 0) return `0 ${unit}`;
  if (a < 1e-9) return `${sig(v * 1e12, 3)} p${unit}`;
  if (a < 1e-6) return `${sig(v * 1e9, 3)} n${unit}`;
  if (a < 1e-3) return `${sig(v * 1e6, 3)} μ${unit}`;
  if (a < 1) return `${sig(v * 1e3, 3)} m${unit}`;
  return `${sig(v, 3)} ${unit}`;
}

function plateWorking(s: State, C: number): WorkingBlock[] {
  const A = s.A * 1e-4;
  const d = s.d * 1e-3;
  const t = Math.min(s.t, s.d) * 1e-3;
  const x = s.x / 100;
  const C0 = (EPS0 * A) / d;
  const Cslab = (EPS0 * A) / (d - t + t / s.K);
  const steps: Step[] = [
    { say: 'Without a dielectric:' },
    { tex: `C_0=\\frac{\\varepsilon_0A}{d}=\\frac{8.85\\times10^{-12}\\times${tex(A, 4)}}{${tex(d, 4)}}=${tex(C0, 3)}\\ \\text{F}` },
  ];
  if (x > 0 && t > 0) {
    steps.push({ say: 'With a slab of thickness t and dielectric constant K between the plates:' }, { tex: `C=\\frac{\\varepsilon_0A}{d-t+\\frac{t}{K}}=\\frac{8.85\\times10^{-12}\\times${tex(A, 4)}}{${tex(d, 4)}-${tex(t, 4)}+\\frac{${tex(t, 4)}}{${tex(s.K, 4)}}}=${tex(Cslab, 3)}\\ \\text{F}` });
    if (t >= d) steps.push({ say: `The slab fills the gap, so C = KC₀ = ${sig(s.K, 3)} × ${sig(C0, 3)} F.` });
    if (x < 1) steps.push({ say: `The slab is only ${sig(s.x, 3)}% of the way in, so the two parts are side by side, in parallel:` }, { tex: `C=(1-x)C_0+xC_{\\text{slab}}=${tex(1 - x, 3)}\\times${tex(C0, 3)}+${tex(x, 3)}\\times${tex(Cslab, 3)}` });
  }
  steps.push({ tex: `C=${tex(C, 3)}\\ \\text{F}`, result: true });
  return [
    { heading: 'Capacitance', steps },
    {
      heading: 'Charge and energy',
      steps: [
        { tex: `Q=CV=${tex(C, 4)}\\times${tex(s.V, 4)}=${tex(C * s.V, 3)}\\ \\text{C}`, result: true },
        { tex: `U=\\tfrac12CV^2=\\tfrac12\\times${tex(C, 4)}\\times${texBase(s.V, 4)}^2=${tex(0.5 * C * s.V * s.V, 3)}\\ \\text{J}`, result: true },
        { say: 'This is the area of the triangle under the Q–V graph, ½QV.' },
      ],
    },
  ];
}

function comboWorking(s: State, caps: number[]): WorkingBlock[] {
  const res = combine(caps.map((c) => c * 1e-6), s.arr as 'series' | 'parallel', s.V);
  const names = caps.map((_, i) => `C_${i + 1}`);
  const steps: Step[] =
    s.arr === 'series'
      ? [
          { say: 'In series every capacitor holds the same charge, and the p.d.s add:' },
          { tex: `\\frac1C=${names.map((n) => `\\frac1{${n}}`).join('+')}=${caps.map((c) => `\\frac1{${tex(c, 4)}}`).join('+')}\\ \\Rightarrow\\ C=${tex(res.C * 1e6, 4)}\\ \\mu\\text{F}`, result: true },
          { tex: `Q=CV=${tex(res.C * 1e6, 4)}\\ \\mu\\text{F}\\times${tex(s.V, 4)}\\ \\text{V}=${tex(res.Q * 1e6, 4)}\\ \\mu\\text{C on each}` },
          ...res.each.map((e, i) => ({ tex: `V_${i + 1}=\\frac{Q}{C_${i + 1}}=\\frac{${tex(res.Q * 1e6, 4)}}{${tex(caps[i], 4)}}=${tex(e.V, 3)}\\ \\text{V}` })),
          { tex: `${res.each.map((e) => tex(e.V, 3)).join('+')}=${tex(s.V, 3)}\\ \\text{V}\\ \\checkmark` },
        ]
      : [
          { say: 'In parallel every capacitor has the same p.d., and the charges add:' },
          { tex: `C=${names.join('+')}=${caps.map((c) => tex(c, 4)).join('+')}=${tex(res.C * 1e6, 4)}\\ \\mu\\text{F}`, result: true },
          ...res.each.map((e, i) => ({ tex: `Q_${i + 1}=C_${i + 1}V=${tex(caps[i], 4)}\\times${tex(s.V, 4)}=${tex(e.Q * 1e6, 4)}\\ \\mu\\text{C}` })),
          { tex: `Q=${res.each.map((e) => tex(e.Q * 1e6, 4)).join('+')}=${tex(res.Q * 1e6, 4)}\\ \\mu\\text{C}\\ \\checkmark` },
        ];
  return [
    { heading: s.arr === 'series' ? 'Capacitors in series' : 'Capacitors in parallel', steps },
    { heading: 'Energy stored', steps: [{ tex: `U=\\tfrac12CV^2=\\tfrac12\\times${tex(res.C, 4)}\\times${texBase(s.V, 4)}^2=${tex(res.U, 3)}\\ \\text{J}`, result: true }] },
  ];
}

function PlateFigure({ s, C }: { s: State; C: number }) {
  const W = 360;
  const left = 60;
  const plate = 220;
  const gap = Math.min(150, 26 + s.d * 14);
  const top = 50;
  const bottom = top + gap;
  const tPx = (Math.min(s.t, s.d) / s.d) * gap;
  const slabW = (plate * s.x) / 100;
  const Q = C * s.V;
  // Charges drawn in proportion to the charge: up to 16 across the plate.
  const qMax = plateCapacitance(s.A * 1e-4, s.d * 1e-3, Math.max(s.K, 1), s.d * 1e-3, 1) * Math.max(s.V, 1) * 1.2;
  const count = Math.max(2, Math.round((16 * Q) / Math.max(qMax, Q)));
  const lines = 12;
  return (
    <svg className="sim-figure" viewBox={`0 0 ${W} ${bottom + 70}`} role="img" aria-label={`A parallel-plate capacitor ${sig(s.d, 3)} millimetres apart at ${sig(s.V, 3)} volts, holding ${scaled(Q, 'C')}${s.x > 0 ? `, with a slab of dielectric constant ${sig(s.K, 3)} pushed ${sig(s.x, 3)} per cent of the way in` : ''}.`}>
      {/* The slab sits on the lower plate, from the left edge. */}
      {slabW > 0 && tPx > 0 && <rect x={left} y={bottom - tPx} width={slabW} height={tPx} fill={pen(3)} fillOpacity={0.22} stroke={pen(3)} strokeWidth={1.25} />}
      {slabW > 0 && tPx > 0 && <Label x={left + Math.max(slabW, 60) / 2} y={bottom - tPx / 2} size={12} color="var(--ink)" weight={600}>{`K = ${sig(s.K, 3)}`}</Label>}
      {/* Field lines from + to −; weaker (dashed) inside the dielectric. */}
      {Array.from({ length: lines }, (_, i) => {
        const x = left + ((i + 0.5) * plate) / lines;
        const inSlab = x < left + slabW && tPx > 0;
        const y1 = top + 3;
        const ySlab = bottom - tPx;
        return (
          <g key={i} aria-hidden="true">
            <line x1={x} y1={y1} x2={x} y2={inSlab ? ySlab : bottom - 3} stroke={pen(1)} strokeWidth={1.25} />
            {inSlab && <line x1={x} y1={ySlab} x2={x} y2={bottom - 3} stroke={pen(1)} strokeWidth={1} strokeDasharray="3 3" />}
            <path d={`M${x - 3.5},${(y1 + (inSlab ? ySlab : bottom)) / 2 - 3} L${x},${(y1 + (inSlab ? ySlab : bottom)) / 2 + 3} L${x + 3.5},${(y1 + (inSlab ? ySlab : bottom)) / 2 - 3}`} fill="none" stroke={pen(1)} strokeWidth={1.25} />
          </g>
        );
      })}
      <rect x={left} y={top - 6} width={plate} height={6} fill="var(--ink)" />
      <rect x={left} y={bottom} width={plate} height={6} fill="var(--ink)" />
      {Array.from({ length: count }, (_, i) => {
        const x = left + ((i + 0.5) * plate) / count;
        return (
          <g key={i}>
            <Label x={x} y={top - 16} size={14} color="var(--accent)" weight={700}>+</Label>
            <Label x={x} y={bottom + 18} size={14} color={pen(4)} weight={700}>−</Label>
          </g>
        );
      })}
      <Label x={left - 10} y={top - 3} anchor="end" size={12} color="var(--ink-2)">{`+${scaled(Q, 'C')}`}</Label>
      <Label x={left - 10} y={bottom + 3} anchor="end" size={12} color="var(--ink-2)">{`−${scaled(Q, 'C')}`}</Label>
      {/* The gap d, marked on the right. */}
      <line x1={left + plate + 16} y1={top} x2={left + plate + 16} y2={bottom} stroke="var(--ink-3)" />
      <line x1={left + plate + 11} y1={top} x2={left + plate + 21} y2={top} stroke="var(--ink-3)" />
      <line x1={left + plate + 11} y1={bottom} x2={left + plate + 21} y2={bottom} stroke="var(--ink-3)" />
      <Label x={left + plate + 24} y={(top + bottom) / 2} anchor="start" size={12} color="var(--ink-2)">{`d = ${sig(s.d, 3)} mm`}</Label>
      <Label x={W / 2} y={bottom + 50} size={11} color="var(--ink-3)">{s.x > 0 ? 'Field lines dashed inside the slab: the field there is E/K.' : 'Field lines run from the + plate to the − plate.'}</Label>
    </svg>
  );
}

function CapSymbol({ x, y, vertical = false }: { x: number; y: number; vertical?: boolean }) {
  return vertical ? (
    <g>
      <rect x={x - 14} y={y - 5} width={28} height={10} fill="var(--paper)" />
      <line x1={x - 14} y1={y - 4} x2={x + 14} y2={y - 4} stroke="var(--ink)" strokeWidth={2.5} />
      <line x1={x - 14} y1={y + 4} x2={x + 14} y2={y + 4} stroke="var(--ink)" strokeWidth={2.5} />
    </g>
  ) : (
    <g>
      <rect x={x - 5} y={y - 14} width={10} height={28} fill="var(--paper)" />
      <line x1={x - 4} y1={y - 14} x2={x - 4} y2={y + 14} stroke="var(--ink)" strokeWidth={2.5} />
      <line x1={x + 4} y1={y - 14} x2={x + 4} y2={y + 14} stroke="var(--ink)" strokeWidth={2.5} />
    </g>
  );
}

function ComboFigure({ s, caps }: { s: State; caps: number[] }) {
  const res = combine(caps.map((c) => c * 1e-6), s.arr as 'series' | 'parallel', s.V);
  const label = (i: number) => [`C${'₁₂₃'[i]} = ${sig(caps[i], 3)} μF`, `Q = ${sig(res.each[i].Q * 1e6, 3)} μC`, `V = ${sig(res.each[i].V, 3)} V`];
  if (s.arr === 'series') {
    const xs = caps.map((_, i) => 60 + ((i + 0.5) * 240) / caps.length);
    return (
      <svg className="sim-figure" viewBox="0 0 360 230" role="img" aria-label={`${caps.length} capacitors in series across ${sig(s.V, 3)} volts; each holds ${sig(res.Q * 1e6, 3)} microcoulombs.`}>
        <polyline points="40,60 320,60 320,180 40,180 40,60" fill="none" stroke="var(--ink)" strokeWidth={1.5} />
        {xs.map((x, i) => (
          <g key={i}>
            <CapSymbol x={x} y={60} />
            {label(i).map((t, j) => (
              <Label key={j} x={x} y={92 + j * 15} size={j === 0 ? 12 : 11} weight={j === 0 ? 700 : undefined} color={j === 0 ? 'var(--ink)' : 'var(--ink-2)'} mono={j > 0}>{t}</Label>
            ))}
          </g>
        ))}
        <rect x={172} y={166} width={16} height={28} fill="var(--paper)" />
        <line x1={176} y1={166} x2={176} y2={194} stroke="var(--ink)" strokeWidth={1.5} />
        <line x1={184} y1={172} x2={184} y2={188} stroke="var(--ink)" strokeWidth={3.5} />
        <Label x={180} y={210} size={12} color="var(--ink-2)">{`${sig(s.V, 3)} V`}</Label>
      </svg>
    );
  }
  const ys = caps.map((_, i) => 50 + i * 62);
  const bottom = ys[ys.length - 1];
  return (
    <svg className="sim-figure" viewBox={`0 0 360 ${bottom + 90}`} role="img" aria-label={`${caps.length} capacitors in parallel across ${sig(s.V, 3)} volts; together ${sig(res.Q * 1e6, 3)} microcoulombs.`}>
      <line x1={60} y1={ys[0]} x2={60} y2={bottom + 50} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={180} y1={ys[0]} x2={180} y2={bottom + 50} stroke="var(--ink)" strokeWidth={1.5} />
      <polyline points={`60,${bottom + 50} 180,${bottom + 50}`} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      {ys.map((y, i) => (
        <g key={i}>
          <line x1={60} y1={y} x2={180} y2={y} stroke="var(--ink)" strokeWidth={1.5} />
          <CapSymbol x={120} y={y} />
          {label(i).map((t, j) => (
            <Label key={j} x={196} y={y - 14 + j * 15} anchor="start" size={j === 0 ? 12 : 11} weight={j === 0 ? 700 : undefined} color={j === 0 ? 'var(--ink)' : 'var(--ink-2)'} mono={j > 0}>{t}</Label>
          ))}
        </g>
      ))}
      <rect x={112} y={bottom + 36} width={16} height={28} fill="var(--paper)" />
      <line x1={116} y1={bottom + 36} x2={116} y2={bottom + 64} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={124} y1={bottom + 42} x2={124} y2={bottom + 58} stroke="var(--ink)" strokeWidth={3.5} />
      <Label x={120} y={bottom + 80} size={12} color="var(--ink-2)">{`${sig(s.V, 3)} V`}</Label>
    </svg>
  );
}

export function Capacitor() {
  const [s, set, reset] = useSimState('capacitor', SPEC);
  const plate = s.mode === 'plate';
  const caps = [s.C1, s.C2, s.C3].slice(0, s.n === 3 ? 3 : 2);
  const C = plate ? plateCapacitance(s.A * 1e-4, s.d * 1e-3, s.K, s.t * 1e-3, s.x / 100) : combine(caps.map((c) => c * 1e-6), s.arr as 'series' | 'parallel', s.V).C;
  const Q = C * s.V;
  const U = 0.5 * C * s.V * s.V;
  const vMax = Math.max(s.V * 1.3, 1);
  const qUnit = plate ? 1e12 : 1e6;
  const qName = plate ? 'pC' : 'μC';
  return (
    <SimFrame
      id="capacitor"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'plate', label: 'Parallel plates' }, { id: 'combo', label: 'Series and parallel' }]} />
          {plate ? (
            <>
              <Slider label="Plate area, A" value={s.A} min={10} max={500} step={5} typedMin={0.01} typedMax={1e6} unit="cm²" onChange={(A) => set({ A })} />
              <Slider label="Separation, d" value={s.d} min={0.5} max={8} step={0.1} typedMin={0.01} typedMax={1000} unit="mm" onChange={(d) => set({ d, t: Math.min(s.t, d) })} />
              <Slider label="Slab pushed in" value={s.x} min={0} max={100} step={1} unit="%" onChange={(x) => set({ x })} />
              <Slider label="Dielectric constant, K" value={s.K} min={1} max={10} step={0.1} typedMax={1e4} onChange={(K) => set({ K })} />
              <Slider label="Slab thickness, t" value={Math.min(s.t, s.d)} min={0} max={s.d} step={0.05} typedMax={s.d} unit="mm" onChange={(t) => set({ t })} />
            </>
          ) : (
            <>
              <Choice label="Arrangement" value={s.arr} onChange={(arr) => set({ arr })} options={[{ id: 'series', label: 'Series' }, { id: 'parallel', label: 'Parallel' }]} />
              <Choice label="How many" value={String(s.n)} onChange={(n) => set({ n: Number(n) })} options={[{ id: '2', label: 'Two' }, { id: '3', label: 'Three' }]} />
              <Slider label="C₁" value={s.C1} min={0.5} max={20} step={0.5} typedMin={1e-4} typedMax={1e6} unit="μF" onChange={(C1) => set({ C1 })} />
              <Slider label="C₂" value={s.C2} min={0.5} max={20} step={0.5} typedMin={1e-4} typedMax={1e6} unit="μF" onChange={(C2) => set({ C2 })} />
              {s.n === 3 && <Slider label="C₃" value={s.C3} min={0.5} max={20} step={0.5} typedMin={1e-4} typedMax={1e6} unit="μF" onChange={(C3) => set({ C3 })} />}
            </>
          )}
          <Slider label="Battery voltage, V" value={s.V} min={1} max={100} typedMin={0.01} typedMax={1e5} unit="V" onChange={(V) => set({ V })} />
          <Readouts
            items={[
              [plate ? 'Capacitance C' : 'Equivalent C', scaled(C, 'F')],
              ['Charge Q = CV', scaled(Q, 'C')],
              ['Energy U = ½CV²', scaled(U, 'J')],
            ]}
          />
        </>
      }
      below={<ShowWorking title={plate ? 'Parallel-plate capacitor' : 'Capacitors combined'} blocks={plate ? plateWorking(s, C) : comboWorking(s, caps)} />}
    >
      {plate ? <PlateFigure s={s} C={C} /> : <ComboFigure s={s} caps={caps} />}
      <div className="mt-2">
        <Graph
          height={230}
          label={`Charge against voltage: a straight line of slope C. The shaded triangle up to ${sig(s.V, 3)} volts is the energy stored, ${scaled(U, 'J')}.`}
          xName="V"
          xUnit="V"
          model={{
            x: [0, vMax],
            y: [0, C * vMax * qUnit * 1.05],
            series: [{ fn: (v) => C * v * qUnit, color: 'physics', label: 'Q', unit: qName }],
            area: { fn: (v) => C * v * qUnit, a: 0, b: s.V, color: 'accent' },
            markers: [{ x: s.V, y: Q * qUnit, label: `U = ½QV = ${scaled(U, 'J')}` }],
            xLabel: 'Voltage V (V)',
            yLabel: `Charge Q (${qName})`,
          }}
        />
      </div>
    </SimFrame>
  );
}

export default Capacitor;
