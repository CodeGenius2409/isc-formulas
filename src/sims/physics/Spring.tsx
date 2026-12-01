// Spring force and energy (v10): a spring that stretches and squashes with x, its restoring force
// drawn on the block, the force–extension graph with the energy stored shaded, two springs in series or
// parallel with the effective k, and the working.
import { Graph } from '../kit/Graph';
import { Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texSub } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { mode: 'single', k: 100, k2: 100, x: 0.1 },
  choices: { mode: ['single', 'series', 'parallel'] as const },
  limits: { k: [0.1, 1e6] as const, k2: [0.1, 1e6] as const, x: [-1, 1] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'double', label: 'Double the stretch', note: 'At x = 0.2 m, twice 0.1 m: the force doubles but the energy stored is four times as much, since U ∝ x².', values: { mode: 'single', k: 100, x: 0.2 } },
  { id: 'squash', label: 'Compressed', note: 'Squashed, x < 0: the restoring force points outwards, and the energy ½kx² is still positive.', values: { mode: 'single', k: 100, x: -0.15 } },
  { id: 'series', label: 'Two in series', note: 'Two equal springs end to end: each stretches half as much, so together they are half as stiff, k/2.', values: { mode: 'series', k: 100, k2: 100, x: 0.1 } },
  { id: 'parallel', label: 'Two in parallel', note: 'Side by side, both stretch by x and share the load: twice as stiff, 2k.', values: { mode: 'parallel', k: 100, k2: 100, x: 0.1 } },
];

export function effectiveK(mode: string, k1: number, k2: number): number {
  return mode === 'series' ? (k1 * k2) / (k1 + k2) : mode === 'parallel' ? k1 + k2 : k1;
}

const n = (v: number) => tex(v, 6);

function working(s: State, K: number): WorkingBlock[] {
  const blocks: WorkingBlock[] = [];
  if (s.mode === 'series') {
    blocks.push({ heading: 'Effective spring constant', steps: [{ say: 'In series the same force stretches each spring, and the extensions add:' }, { tex: `\\frac1{k}=\\frac1{k_1}+\\frac1{k_2}\\ \\Rightarrow\\ k=\\frac{k_1k_2}{k_1+k_2}=\\frac{${n(s.k)}\\times${n(s.k2)}}{${n(s.k)}+${n(s.k2)}}` }, { tex: `k=${tex(K, 4)}\\ \\text{N m}^{-1}`, result: true }] });
  }
  if (s.mode === 'parallel') {
    blocks.push({ heading: 'Effective spring constant', steps: [{ say: 'In parallel both stretch by the same x, and the forces add:' }, { tex: `k=k_1+k_2=${n(s.k)}+${n(s.k2)}` }, { tex: `k=${tex(K, 4)}\\ \\text{N m}^{-1}`, result: true }] });
  }
  const kk = s.mode === 'single' ? n(s.k) : tex(K, 4);
  blocks.push({ heading: 'Restoring force', steps: [{ say: "Hooke's law: the spring pulls back against the extension." }, { tex: `F=-kx=-${kk}\\times${texSub(s.x, 6)}` }, { tex: `F=${tex(-K * s.x, 3)}\\ \\text{N}`, result: true }, { say: s.x === 0 ? 'At its natural length the spring exerts no force.' : `The minus sign: the force points ${s.x > 0 ? 'back towards the wall' : 'outwards, away from the wall'}, against the ${s.x > 0 ? 'stretch' : 'squash'}.` }] });
  blocks.push({ heading: 'Energy stored', steps: [{ say: 'The work done stretching it, the area under the force–extension graph:' }, { tex: `U=\\int_0^x kx\\,dx=\\tfrac12kx^2=\\tfrac12\\times${kk}\\times${texSub(s.x, 6)}^2` }, { tex: `U=${tex(0.5 * K * s.x * s.x, 3)}\\ \\text{J}`, result: true }] });
  return blocks;
}

/** A zig-zag from x0 to x1 at height y, with a short straight lead at each end. */
function coil(x0: number, x1: number, y: number, turns = 9, amp = 8): string {
  const lead = 8;
  const span = x1 - x0 - lead * 2;
  let d = `M${x0},${y} L${x0 + lead},${y}`;
  for (let i = 1; i <= turns * 2; i++) d += ` L${x0 + lead + (span * (i - 0.5)) / (turns * 2)},${y + (i % 2 ? -amp : amp)}`;
  d += ` L${x1 - lead},${y} L${x1},${y}`;
  return d;
}

function Scene({ s, K }: { s: State; K: number }) {
  const W = 360;
  const H = 160;
  const wall = 18;
  const natural = 170;
  const k = 300; // px per metre, so ±0.4 m fits
  // Typed values beyond the slider stay on the drawing; the labels give the true value.
  const xd = Math.max(-0.45, Math.min(0.45, s.x));
  const bx = wall + natural + xd * k;
  const block = 36;
  const F = -K * s.x;
  const y = 70;
  const springs =
    s.mode === 'single' ? (
      <path d={coil(wall, bx, y)} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
    ) : s.mode === 'series' ? (
      <g>
        {(() => {
          // Each stretches in inverse proportion to its constant.
          const share = s.k2 / (s.k + s.k2);
          const mid = wall + natural / 2 + xd * k * share;
          return (
            <g>
              <path d={coil(wall, mid - 3, y, 5)} fill="none" stroke={pen(1)} strokeWidth={1.5} />
              <circle cx={mid} cy={y} r={3} fill="var(--ink)" />
              <path d={coil(mid + 3, bx, y, 5)} fill="none" stroke={pen(3)} strokeWidth={1.5} />
              <Label x={(wall + mid) / 2} y={y - 20} size={12} color={pen(1)}>k₁</Label>
              <Label x={(mid + bx) / 2} y={y - 20} size={12} color={pen(3)}>k₂</Label>
            </g>
          );
        })()}
      </g>
    ) : (
      <g>
        <path d={coil(wall, bx, y - 18, 9, 6)} fill="none" stroke={pen(1)} strokeWidth={1.5} />
        <path d={coil(wall, bx, y + 18, 9, 6)} fill="none" stroke={pen(3)} strokeWidth={1.5} />
        <Label x={wall + 30} y={y - 34} size={12} color={pen(1)}>k₁</Label>
        <Label x={wall + 30} y={y + 36} size={12} color={pen(3)}>k₂</Label>
      </g>
    );
  return (
    <svg className="sim-figure" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`A spring ${s.x >= 0 ? 'stretched' : 'compressed'} by ${Math.abs(s.x)} metres, pulling the block with ${sig(Math.abs(F), 3)} newtons.`} style={{ maxWidth: '34rem' }}>
      <line x1={wall} y1={20} x2={wall} y2={120} stroke="var(--ink)" strokeWidth={2.5} />
      {Array.from({ length: 10 }, (_, i) => <line key={i} x1={wall} y1={24 + i * 10} x2={wall - 8} y2={16 + i * 10} stroke="var(--ink-3)" strokeWidth={1} />)}
      <line x1={wall} y1={y + block / 2 + 1} x2={W} y2={y + block / 2 + 1} stroke="var(--ink)" strokeWidth={1.25} />
      {springs}
      <rect x={bx} y={y - block / 2} width={block} height={block} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
      {/* The natural length, and the extension from it. */}
      <line x1={wall + natural} y1={y - 40} x2={wall + natural} y2={y + 52} stroke="var(--ink-3)" strokeDasharray="3 3" />
      <Label x={wall + natural} y={y + 60} size={11} color="var(--ink-3)">natural length</Label>
      {Math.abs(s.x) > 0.005 && (
        <g>
          <Arrow x1={wall + natural} y1={y + 40} x2={bx} y2={y + 40} color="var(--ink-2)" width={1.25} head={6} />
          <Label x={(wall + natural + bx) / 2} y={y + 30} size={12} color="var(--ink-2)">{`x = ${sig(s.x, 3)} m`}</Label>
        </g>
      )}
      {Math.abs(F) > 1e-9 && (
        <g>
          <Arrow x1={bx + block / 2} y1={y - block / 2 - 12} x2={bx + block / 2 + Math.sign(F) * Math.min(70, 18 + Math.abs(xd) * 160)} y2={y - block / 2 - 12} color={pen(4)} width={2.25} head={8} />
          <Label x={bx + block / 2} y={y - block / 2 - 26} size={13} color={pen(4)} weight={600}>{`F = ${sig(F, 3)} N`}</Label>
        </g>
      )}
    </svg>
  );
}

export function Spring() {
  const [s, set, reset] = useSimState('spring', SPEC);
  const K = effectiveK(s.mode, s.k, s.k2);
  const F = -K * s.x;
  const U = 0.5 * K * s.x * s.x;
  const reach = Math.max(0.4, Math.abs(s.x) * 1.1);
  return (
    <SimFrame
      id="spring"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice
            label="Springs"
            value={s.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { id: 'single', label: 'One' },
              { id: 'series', label: 'Two in series' },
              { id: 'parallel', label: 'Two in parallel' },
            ]}
          />
          <Slider label={s.mode === 'single' ? 'Spring constant, k' : 'Spring constant, k₁'} value={s.k} min={10} max={500} typedMin={0.1} typedMax={1e6} unit="N/m" onChange={(k) => set({ k })} />
          {s.mode !== 'single' && <Slider label="Spring constant, k₂" value={s.k2} min={10} max={500} typedMin={0.1} typedMax={1e6} unit="N/m" onChange={(k2) => set({ k2 })} />}
          <Slider label="Extension, x" value={s.x} min={-0.3} max={0.3} step={0.005} typedMin={-1} typedMax={1} unit="m" onChange={(x) => set({ x })} note="Negative x is a compression." />
          <Readouts
            items={[
              ...(s.mode !== 'single' ? ([['Effective k', `${sig(K, 4)} N/m`]] as [string, string][]) : []),
              ['Restoring force F = −kx', `${sig(F, 3)} N`],
              ['Energy stored U = ½kx²', `${sig(U, 3)} J`],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Spring force and energy" blocks={working(s, K)} />}
    >
      <Scene s={s} K={K} />
      <div className="mt-2">
        <Graph
          height={230}
          label={`The force needed to stretch the spring, kx, against the extension: a straight line through the origin of slope ${sig(K, 3)}. The shaded triangle under it up to x = ${sig(s.x, 3)} metres is the energy stored, ${sig(U, 3)} joules.`}
          xName="x"
          xUnit="m"
          model={{
            x: [-reach, reach],
            y: [-K * reach * 1.1, K * reach * 1.1],
            series: [{ fn: (x) => K * x, color: 'physics', label: 'F applied = kx', unit: 'N' }],
            area: { fn: (x) => K * x, a: Math.min(0, s.x), b: Math.max(0, s.x), color: 'accent' },
            markers: [{ x: s.x, y: K * s.x, label: `U = ${sig(U, 3)} J (shaded)` }],
            xLabel: 'Extension x (m)',
            yLabel: 'Force applied, kx (N)',
          }}
        />
      </div>
    </SimFrame>
  );
}

export default Spring;
