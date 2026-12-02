// The Atwood machine (v10): two masses over one pulley, or a block on a table pulled by a hanging mass,
// with a free-body diagram for each body, the motion played from rest, its v–t graph, and the working.
// Connected bodies "not involving two pulleys", as the syllabus says.
import { memo } from 'react';
import { atwood, tableAtwood } from '../calc/mechanics';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Arrow, FreeBody, Label, type Force } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { mode: 'hanging', m1: 5, m2: 3, mu: 0, g: 9.8 },
  choices: { mode: ['hanging', 'table'] as const },
  limits: { m1: [0.1, 200] as const, m2: [0.1, 200] as const, mu: [0, 1] as const, g: [1, 30] as const },
};
type State = typeof SPEC.defaults;

/** How far the bodies can move in the drawing, in metres. */
const TRAVEL = 1;

const PRESETS: Preset<State>[] = [
  { id: 'equal', label: 'Equal masses', note: 'a = 0. The masses stay where they are (or would keep a steady speed), and T = mg on each.', values: { mode: 'hanging', m1: 4, m2: 4 } },
  { id: 'close', label: 'Nearly equal', note: 'A small difference gives a slow, easy-to-time fall: this is how Atwood measured g.', values: { mode: 'hanging', m1: 5.2, m2: 4.8 } },
  { id: 'heavy', label: 'Heavy and light', note: 'As m₁ ≫ m₂, a gets close to g and T close to 2m₂g: the light mass barely holds it back.', values: { mode: 'hanging', m1: 20, m2: 1 } },
  { id: 'table', label: 'Smooth table', note: 'With no friction, the hanging weight m₂g accelerates both: a = m₂g/(m₁ + m₂).', values: { mode: 'table', m1: 4, m2: 1, mu: 0 } },
  { id: 'stuck', label: 'Friction holds it', note: 'μm₁g is more than m₂g, so static friction holds the block and nothing moves.', values: { mode: 'table', m1: 5, m2: 1, mu: 0.3 } },
];

const n = (v: number) => tex(v, 6);
const UNIT_A = '\\ \\text{m s}^{-2}';

function hangingWorking(s: State, a: number, T: number, moves: 'm1' | 'm2' | 'none'): WorkingBlock[] {
  const { m1, m2, g } = s;
  if (moves === 'none') {
    return [
      { heading: 'Acceleration', steps: [{ say: 'The masses are equal, so the weight on each side is the same.' }, { tex: `a=\\frac{(m_1-m_2)g}{m_1+m_2}=\\frac{(${n(m1)}-${n(m2)})\\times${n(g)}}{${n(m1)}+${n(m2)}}` }, { tex: 'a=0', result: true }] },
      { heading: 'Tension', steps: [{ say: 'Each mass is in equilibrium, so T balances its weight.' }, { tex: `T=m_1g=${n(m1)}\\times${n(g)}` }, { tex: `T=${tex(T, 3)}\\ \\text{N}`, result: true }] },
    ];
  }
  const [h, l, H, L] = moves === 'm1' ? ['m_1', 'm_2', m1, m2] : ['m_2', 'm_1', m2, m1];
  return [
    {
      heading: 'Acceleration',
      steps: [
        { say: `${moves === 'm1' ? 'm₁' : 'm₂'} is heavier, so it falls and the other rises. Taking each mass in the direction it moves:` },
        { tex: `${h}g-T=${h}a\\qquad T-${l}g=${l}a` },
        { say: 'Adding the two equations, T cancels:' },
        { tex: `a=\\frac{(${h}-${l})g}{m_1+m_2}=\\frac{(${n(H)}-${n(L)})\\times${n(g)}}{${n(m1)}+${n(m2)}}` },
        { tex: `a=${tex(a, 3)}${UNIT_A}`, result: true },
      ],
    },
    {
      heading: 'Tension',
      steps: [
        { say: `From the equation for ${moves === 'm1' ? 'm₂' : 'm₁'}:` },
        { tex: `T=${l}(g+a)=\\frac{2m_1m_2g}{m_1+m_2}=\\frac{2\\times${n(m1)}\\times${n(m2)}\\times${n(g)}}{${n(m1)}+${n(m2)}}` },
        { tex: `T=${tex(T, 3)}\\ \\text{N}`, result: true },
      ],
    },
  ];
}

function tableWorking(s: State, r: ReturnType<typeof tableAtwood>): WorkingBlock[] {
  const { m1, m2, mu, g } = s;
  const pull = m2 * g;
  const check = [
    { say: 'First, does it move? The pull of the hanging mass is' },
    { tex: `m_2g=${n(m2)}\\times${n(g)}=${tex(pull, 3)}\\ \\text{N}` },
    { say: 'and friction on the block can be at most' },
    { tex: `\\mu m_1g=${n(mu)}\\times${n(m1)}\\times${n(g)}=${tex(r.limit, 3)}\\ \\text{N}` },
  ];
  if (!r.moves) {
    return [
      { heading: 'Acceleration', steps: [...check, { say: 'The pull is no more than the limiting friction, so static friction holds the block and nothing moves.' }, { tex: 'a=0', result: true }] },
      { heading: 'Tension and friction', steps: [{ say: 'm₂ is in equilibrium, and so is m₁:' }, { tex: `T=m_2g=${tex(r.T, 3)}\\ \\text{N},\\qquad f=T=${tex(r.f, 3)}\\ \\text{N}`, result: true }] },
    ];
  }
  const fric = mu > 0;
  return [
    {
      heading: 'Acceleration',
      steps: [
        ...(fric ? check : []),
        { say: 'For m₂, which hangs and falls:' },
        { tex: 'm_2g-T=m_2a' },
        { say: fric ? 'For m₁ on the table, N = m₁g, so friction is f = μN = μm₁g, against the motion:' : 'For m₁ on the smooth table, the only horizontal force is T:' },
        { tex: fric ? 'T-\\mu m_1g=m_1a' : 'T=m_1a' },
        { say: 'Adding the two equations:' },
        { tex: fric ? `a=\\frac{(m_2-\\mu m_1)g}{m_1+m_2}=\\frac{(${n(m2)}-${n(mu)}\\times${n(m1)})\\times${n(g)}}{${n(m1)}+${n(m2)}}` : `a=\\frac{m_2g}{m_1+m_2}=\\frac{${n(m2)}\\times${n(g)}}{${n(m1)}+${n(m2)}}` },
        { tex: `a=${tex(r.a, 3)}${UNIT_A}`, result: true },
      ],
    },
    {
      heading: 'Tension',
      steps: [
        { tex: fric ? `T=m_1(a+\\mu g)=\\frac{m_1m_2(1+\\mu)g}{m_1+m_2}=\\frac{${n(m1)}\\times${n(m2)}\\times(1+${n(mu)})\\times${n(g)}}{${n(m1)}+${n(m2)}}` : `T=m_1a=\\frac{m_1m_2g}{m_1+m_2}=\\frac{${n(m1)}\\times${n(m2)}\\times${n(g)}}{${n(m1)}+${n(m2)}}` },
        { tex: `T=${tex(r.T, 3)}\\ \\text{N}`, result: true },
      ],
    },
  ];
}

/** A mass drawn as a block whose size grows with its mass, so the heavier one looks heavier. */
function side(m: number, biggest: number): number {
  return 20 + 30 * Math.sqrt(m / biggest);
}

const HangingScene = memo(function HangingScene({ clock, m1, m2, a, moves }: { clock: SimClock; m1: number; m2: number; a: number; moves: 'm1' | 'm2' | 'none' }) {
  const { t } = useClock(clock);
  const sgn = moves === 'm1' ? 1 : moves === 'm2' ? -1 : 0;
  const k = 110;
  const d = Math.min(TRAVEL, 0.5 * a * t * t) * k * sgn;
  const R = 40;
  const cx = 160;
  const cy = 52;
  const big = Math.max(m1, m2);
  const s1 = side(m1, big);
  const s2 = side(m2, big);
  const y1 = 150 + d;
  const y2 = 150 - d;
  const turn = (-d / R) * (180 / Math.PI);
  const arrow = (x: number, yMid: number, down: boolean) => <Arrow x1={x} y1={yMid + (down ? -16 : 16)} x2={x} y2={yMid + (down ? 16 : -16)} color="var(--accent)" width={1.75} head={7} />;
  return (
    <svg className="sim-figure" viewBox="0 0 320 330" role="img" aria-label={`Two masses, ${m1} and ${m2} kilograms, hanging over a pulley. ${moves === 'none' ? 'They balance.' : `${moves === 'm1' ? 'm₁' : 'm₂'} falls.`}`}>
      <line x1={100} y1={12} x2={220} y2={12} stroke="var(--ink)" strokeWidth={2} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={104 + i * 10} y1={12} x2={96 + i * 10} y2={4} stroke="var(--ink-3)" strokeWidth={1} />
      ))}
      <line x1={cx} y1={12} x2={cx} y2={cy} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={cx - R} y1={cy} x2={cx - R} y2={y1} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={cx + R} y1={cy} x2={cx + R} y2={y2} stroke="var(--ink)" strokeWidth={1.5} />
      <g transform={`translate(${cx} ${cy})`}>
        <circle r={R} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
        <g transform={`rotate(${turn})`}>
          {[0, 120, 240].map((r) => (
            <line key={r} x1={0} y1={0} x2={R * 0.85 * Math.cos((r * Math.PI) / 180)} y2={R * 0.85 * Math.sin((r * Math.PI) / 180)} stroke="var(--ink-2)" strokeWidth={1.25} />
          ))}
        </g>
        <circle r={3} fill="var(--ink)" />
      </g>
      <g transform={`translate(${cx - R - s1 / 2} ${y1})`}>
        <rect width={s1} height={s1} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={s1 / 2} y={s1 / 2} size={13} weight={600}>
          m₁
        </Label>
      </g>
      <Label x={cx - R - s1 / 2 - 8} y={y1 + s1 + 12} anchor="middle" size={12} color="var(--ink-2)">
        {`${sig(m1, 3)} kg`}
      </Label>
      <g transform={`translate(${cx + R - s2 / 2} ${y2})`}>
        <rect width={s2} height={s2} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={s2 / 2} y={s2 / 2} size={13} weight={600}>
          m₂
        </Label>
      </g>
      <Label x={cx + R + s2 / 2 + 8} y={y2 + s2 + 12} anchor="middle" size={12} color="var(--ink-2)">
        {`${sig(m2, 3)} kg`}
      </Label>
      {sgn !== 0 && (
        <g>
          {arrow(cx - R - s1 / 2 - 18, y1 + s1 / 2, sgn > 0)}
          {arrow(cx + R + s2 / 2 + 18, y2 + s2 / 2, sgn < 0)}
          <Label x={cx - R - s1 / 2 - 26} y={y1 + s1 / 2} anchor="end" color="var(--accent)" size={12} weight={600}>
            a
          </Label>
          <Label x={cx + R + s2 / 2 + 26} y={y2 + s2 / 2} anchor="start" color="var(--accent)" size={12} weight={600}>
            a
          </Label>
        </g>
      )}
    </svg>
  );
});

const TableScene = memo(function TableScene({ clock, m1, m2, a, moves, mu }: { clock: SimClock; m1: number; m2: number; a: number; moves: boolean; mu: number }) {
  const { t } = useClock(clock);
  const k = 100;
  const d = moves ? Math.min(TRAVEL, 0.5 * a * t * t) * k : 0;
  const big = Math.max(m1, m2);
  const s1 = side(m1, big);
  const s2 = side(m2, big);
  const top = 130;
  const px = 292;
  const R = 14;
  const bx = 30 + d;
  const hy = 176 + d;
  const turn = (d / R) * (180 / Math.PI);
  return (
    <svg className="sim-figure" viewBox="0 0 340 340" role="img" aria-label={`A ${m1} kilogram block on a ${mu > 0 ? 'rough' : 'smooth'} table, joined over a pulley at the edge to a hanging ${m2} kilogram mass. ${moves ? 'They move.' : 'Nothing moves.'}`}>
      <line x1={8} y1={top} x2={px - 4} y2={top} stroke="var(--ink)" strokeWidth={2} />
      {mu > 0 && Array.from({ length: 26 }, (_, i) => <line key={i} x1={14 + i * 10} y1={top + 1} x2={8 + i * 10} y2={top + 7} stroke="var(--ink-3)" strokeWidth={1} />)}
      <line x1={30} y1={top} x2={30} y2={330} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={px - 30} y1={top} x2={px - 30} y2={330} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={px - 30} y1={top + 4} x2={px - 4} y2={top + 18} stroke="var(--ink)" strokeWidth={1.25} />
      <line x1={bx + s1} y1={top + 4 - R} x2={px} y2={top + 4 - R} stroke="var(--ink)" strokeWidth={1.5} />
      <line x1={px + R} y1={top + 4} x2={px + R} y2={hy} stroke="var(--ink)" strokeWidth={1.5} />
      <g transform={`translate(${px} ${top + 4})`}>
        <circle r={R} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
        <g transform={`rotate(${turn})`}>
          {[0, 120, 240].map((r) => (
            <line key={r} x1={0} y1={0} x2={R * 0.8 * Math.cos((r * Math.PI) / 180)} y2={R * 0.8 * Math.sin((r * Math.PI) / 180)} stroke="var(--ink-2)" strokeWidth={1.1} />
          ))}
        </g>
      </g>
      <g transform={`translate(${bx} ${top - s1})`}>
        <rect width={s1} height={s1} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={s1 / 2} y={s1 / 2} size={13} weight={600}>
          m₁
        </Label>
      </g>
      <Label x={bx + s1 / 2} y={top - s1 - 12} size={12} color="var(--ink-2)">
        {`${sig(m1, 3)} kg`}
      </Label>
      <g transform={`translate(${px + R - s2 / 2} ${hy})`}>
        <rect width={s2} height={s2} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
        <Label x={s2 / 2} y={s2 / 2} size={13} weight={600}>
          m₂
        </Label>
      </g>
      <Label x={px + R - s2 / 2 - 6} y={hy + s2 / 2} anchor="end" size={12} color="var(--ink-2)">
        {`${sig(m2, 3)} kg`}
      </Label>
      {mu > 0 && (
        <Label x={150} y={top + 18} size={12} color="var(--ink-2)">
          {`rough, μ = ${sig(mu, 3)}`}
        </Label>
      )}
      {moves && (
        <g>
          <Arrow x1={bx + s1 / 2 - 16} y1={top - s1 - 28} x2={bx + s1 / 2 + 16} y2={top - s1 - 28} color="var(--accent)" width={1.75} head={7} />
          <Label x={bx + s1 / 2 + 22} y={top - s1 - 28} anchor="start" color="var(--accent)" size={12} weight={600}>
            a
          </Label>
        </g>
      )}
    </svg>
  );
});

const VtGraph = memo(function VtGraph({ clock, a, end }: { clock: SimClock; a: number; end: number }) {
  const { t } = useClock(clock);
  const vEnd = a * end;
  return (
    <Graph
      height={200}
      label={`Velocity against time: a straight line of slope ${sig(a, 3)} metres per second squared, starting from rest.`}
      xName="t"
      xUnit="s"
      model={{
        x: [0, Math.max(end, 0.5)],
        y: [0, Math.max(vEnd * 1.15, 0.5)],
        series: [{ points: [[0, 0], [end, vEnd]], color: 'physics', label: 'v', unit: 'm/s' }],
        markers: [{ x: Math.min(t, end), y: a * Math.min(t, end) }],
        xLabel: 'Time t (s)',
        yLabel: 'Speed v (m/s)',
      }}
    />
  );
});

export function Atwood() {
  const [s, set, reset] = useSimState('atwood', SPEC);
  const table = s.mode === 'table';
  const hang = atwood(s.m1, s.m2, s.g);
  const tab = tableAtwood(s.m1, s.m2, s.mu, s.g);
  const a = table ? tab.a : hang.a;
  const T = table ? tab.T : hang.T;
  const moving = a > 1e-12;
  const end = moving ? Math.sqrt((2 * TRAVEL) / a) : 2;
  const { clock, watch } = useSimClock({ end, stepSize: end / 20 }, `${s.mode}|${s.m1}|${s.m2}|${s.mu}|${s.g}`);

  // One scale for both diagrams, so the arrows can be compared.
  const fb1: Force[] = table
    ? [
        { id: 'N', label: 'N', value: tab.N, angle: 90, pen: 2 },
        { id: 'W', label: 'm₁g', value: s.m1 * s.g, angle: 270, pen: 1 },
        { id: 'T', label: 'T', value: T, angle: 0, pen: 4 },
        { id: 'f', label: 'f', value: tab.f, angle: 180, pen: 3 },
      ]
    : [
        { id: 'T', label: 'T', value: T, angle: 90, pen: 4 },
        { id: 'W', label: 'm₁g', value: s.m1 * s.g, angle: 270, pen: 1 },
      ];
  const fb2: Force[] = [
    { id: 'T', label: 'T', value: T, angle: 90, pen: 4 },
    { id: 'W', label: 'm₂g', value: s.m2 * s.g, angle: 270, pen: 1 },
  ];
  const biggest = Math.max(...fb1.map((f) => f.value), ...fb2.map((f) => f.value), 1e-9);
  const scale = 92 / biggest;
  const aText = `a = ${sig(a, 3)} m s⁻²`;
  const dir1 = table ? 0 : hang.moves === 'm1' ? 270 : 90;
  const dir2 = table ? 270 : hang.moves === 'm1' ? 90 : 270;
  const working = table ? tableWorking(s, tab) : hangingWorking(s, hang.a, hang.T, hang.moves);

  return (
    <SimFrame
      id="atwood"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice
            label="Set-up"
            value={s.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { id: 'hanging', label: 'Both hanging' },
              { id: 'table', label: 'One on a table' },
            ]}
          />
          <Slider label={table ? 'Mass on the table, m₁' : 'Mass m₁ (left)'} value={s.m1} min={0.5} max={20} step={0.1} typedMin={0.1} typedMax={200} unit="kg" onChange={(m1) => set({ m1 })} />
          <Slider label={table ? 'Hanging mass, m₂' : 'Mass m₂ (right)'} value={s.m2} min={0.5} max={20} step={0.1} typedMin={0.1} typedMax={200} unit="kg" onChange={(m2) => set({ m2 })} />
          {table && <Slider label="Coefficient of friction, μ" value={s.mu} min={0} max={1} step={0.01} onChange={(mu) => set({ mu })} />}
          <Choice
            label="Take g as"
            value={String(s.g)}
            onChange={(g) => set({ g: Number(g) })}
            options={[
              { id: '9.8', label: '9.8 m s⁻²' },
              { id: '10', label: '10 m s⁻²' },
            ]}
          />
          <Readouts
            items={[
              ['Acceleration a', moving ? `${sig(a, 3)} m s⁻²` : '0'],
              ['Tension T', `${sig(T, 3)} N`],
              ['What happens', table ? (moving ? 'm₂ falls and pulls m₁ along' : 'friction holds: nothing moves') : hang.moves === 'none' ? 'balanced: nothing moves' : `${hang.moves === 'm1' ? 'm₁' : 'm₂'} falls`],
              ...(table && s.mu > 0 ? ([['Friction f', `${sig(tab.f, 3)} N${tab.moves ? ' (limiting)' : ''}`]] as [string, string][]) : []),
            ]}
          />
        </>
      }
      below={
        <>
          <div className="fbd-row">
            <p className="fbd-row-title">Free-body diagrams, each body as a point, drawn to one scale</p>
            <FreeBody name="m₁" forces={fb1} scale={scale} accel={moving ? { angle: dir1, text: aText } : null} caption={table ? 'm₁, on the table' : 'm₁'} />
            <FreeBody name="m₂" forces={fb2} scale={scale} accel={moving ? { angle: dir2, text: aText } : null} caption="m₂" />
          </div>
          <ShowWorking title={table ? 'Block on a table pulled by a hanging mass' : 'Atwood machine'} blocks={working} note={`Taking g = ${s.g} m s⁻², a light inextensible string and a smooth, light pulley.`} />
        </>
      }
    >
      <div ref={watch}>
        {table ? <TableScene clock={clock} m1={s.m1} m2={s.m2} a={a} moves={moving} mu={s.mu} /> : <HangingScene clock={clock} m1={s.m1} m2={s.m2} a={a} moves={hang.moves} />}
      </div>
      <AnimControls clock={clock} label="Motion" />
      {moving && (
        <div className="mt-2">
          <VtGraph clock={clock} a={a} end={end} />
        </div>
      )}
      <p className="tool-note mt-1">{moving ? `Released from rest, the bodies move ${TRAVEL} m in ${sig(end, 3)} s, reaching ${sig(a * end, 3)} m/s.` : 'Released from rest, nothing moves.'}</p>
    </SimFrame>
  );
}

export default Atwood;
