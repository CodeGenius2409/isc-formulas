// Collisions in one dimension (v10): two blocks on a track, sized by their mass and moving at their
// real relative speeds; elastic, perfectly inelastic, or with a coefficient of restitution (beyond the
// syllabus); the equal and opposite forces at impact; momentum and kinetic energy before and after.
import { memo } from 'react';
import { collide, restitutionOf, type CollisionKind } from '../calc/mechanics';
import { Bars } from '../kit/Bars';
import { useClock, useSimClock, type SimClock } from '../kit/clock';
import { Arrow, Label, pen } from '../kit/Fbd';
import { AnimControls, ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texSub } from '../kit/num';
import { useSimState } from '../kit/state';
import { BeyondSyllabus } from '../../tools/shared/ui';
import { Choice, Readouts, Slider, Toggle } from '../lib/ui';

const SPEC = {
  defaults: { kind: 'elastic', e: 0.5, m1: 2, u1: 5, m2: 3, u2: 0, wall: false },
  choices: { kind: ['elastic', 'inelastic', 'restitution'] as const },
  limits: { e: [0, 1] as const, m1: [0.01, 10000] as const, m2: [0.01, 10000] as const, u1: [-100, 100] as const, u2: [-100, 100] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'equal', label: 'Equal masses', note: 'Elastic, equal masses: the velocities swap. The moving block stops dead and the other moves off with its speed.', values: { kind: 'elastic', m1: 2, m2: 2, u1: 5, u2: 0, wall: false } },
  { id: 'heavy', label: 'Heavy hits light', note: 'm₁ ≫ m₂: the heavy block hardly slows, and the light one leaves at nearly 2u₁.', values: { kind: 'elastic', m1: 10, m2: 1, u1: 5, u2: 0, wall: false } },
  { id: 'light', label: 'Light hits heavy', note: 'm₁ ≪ m₂: the light block bounces back with nearly its own speed, and the heavy one barely moves.', values: { kind: 'elastic', m1: 1, m2: 10, u1: 5, u2: 0, wall: false } },
  { id: 'wall', label: 'Hitting a wall', note: 'Elastic: it rebounds with the same speed, v = −u. Its momentum changes by 2mu: the wall (and the Earth) takes the rest.', values: { kind: 'elastic', m1: 2, u1: 5, wall: true } },
  { id: 'stick', label: 'They stick', note: 'Perfectly inelastic, equal masses: they move off together at half the speed, and half the kinetic energy is lost.', values: { kind: 'inelastic', m1: 2, m2: 2, u1: 6, u2: 0, wall: false } },
];

/** Seconds before the impact, and after it. */
const BEFORE = 1.5;
const AFTER = 1.6;

function side(m: number, big: number): number {
  return 20 + 30 * Math.sqrt(m / big);
}

const n = (v: number) => tex(v, 6);
const N3 = (v: number) => tex(v, 3);

function working(s: State, e: number, r: ReturnType<typeof collide>): WorkingBlock[] {
  const { m1, u1, m2, u2 } = s;
  if (!r.meet) {
    return [{ heading: 'Do they collide?', steps: [{ say: `Block 1 must be catching block 2, u₁ > u₂. Here u₁ = ${sig(u1, 3)} m/s and u₂ = ${sig(u2, 3)} m/s, so they never meet and each keeps its velocity.` }] }];
  }
  if (s.wall) {
    return [
      {
        heading: 'Velocity after hitting the wall',
        steps: [
          { say: 'The wall does not move. The speed of separation is e times the speed of approach:' },
          { tex: `v_1=-e\\,u_1=-${n(e)}\\times${texSub(u1, 6)}` },
          { tex: `v_1=${N3(r.v1)}\\ \\text{m s}^{-1}`, result: true },
          { say: 'Change in the block’s momentum, which the wall supplies:' },
          { tex: `\\Delta p=m_1(v_1-u_1)=${n(m1)}\\times(${N3(r.v1)}-${texSub(u1, 6)})=${N3(m1 * (r.v1 - u1))}\\ \\text{kg m s}^{-1}`, result: true },
        ],
      },
    ];
  }
  const blocks: WorkingBlock[] = [];
  const momentum: Step = { say: 'Momentum is conserved:', tex: 'm_1u_1+m_2u_2=m_1v_1+m_2v_2' };
  if (e === 0) {
    blocks.push({
      heading: 'Common velocity',
      steps: [
        { say: 'Perfectly inelastic: they stick together and move with one velocity v.' },
        { say: 'Momentum is conserved:', tex: '(m_1+m_2)v=m_1u_1+m_2u_2' },
        { tex: `v=\\frac{${n(m1)}\\times${texSub(u1, 6)}+${n(m2)}\\times${texSub(u2, 6)}}{${n(m1)}+${n(m2)}}` },
        { tex: `v=${N3(r.v1)}\\ \\text{m s}^{-1}`, result: true },
      ],
    });
  } else if (e === 1) {
    blocks.push({
      heading: 'Final velocities',
      steps: [
        momentum,
        { say: 'Kinetic energy is conserved too (elastic), which gives the relative speed of separation equal to that of approach, v₂ − v₁ = u₁ − u₂. Solving the two equations:' },
        { tex: `v_1=\\frac{(m_1-m_2)u_1+2m_2u_2}{m_1+m_2}=\\frac{(${n(m1)}-${n(m2)})\\times${texSub(u1, 6)}+2\\times${n(m2)}\\times${texSub(u2, 6)}}{${n(m1)}+${n(m2)}}` },
        { tex: `v_1=${N3(r.v1)}\\ \\text{m s}^{-1}`, result: true },
        { tex: `v_2=\\frac{(m_2-m_1)u_2+2m_1u_1}{m_1+m_2}=\\frac{(${n(m2)}-${n(m1)})\\times${texSub(u2, 6)}+2\\times${n(m1)}\\times${texSub(u1, 6)}}{${n(m1)}+${n(m2)}}` },
        { tex: `v_2=${N3(r.v2)}\\ \\text{m s}^{-1}`, result: true },
      ],
    });
  } else {
    blocks.push({
      heading: 'Final velocities',
      steps: [
        momentum,
        { say: 'With coefficient of restitution e, the speed of separation is e times the speed of approach:', tex: 'v_2-v_1=e(u_1-u_2)' },
        { say: 'Solving the two equations:' },
        { tex: `v_1=\\frac{m_1u_1+m_2u_2-m_2e(u_1-u_2)}{m_1+m_2}=${N3(r.v1)}\\ \\text{m s}^{-1}`, result: true },
        { tex: `v_2=\\frac{m_1u_1+m_2u_2+m_1e(u_1-u_2)}{m_1+m_2}=${N3(r.v2)}\\ \\text{m s}^{-1}`, result: true },
      ],
    });
  }
  blocks.push({
    heading: 'Check: momentum',
    steps: [
      { tex: `p_{\\text{before}}=${n(m1)}\\times${texSub(u1, 6)}+${n(m2)}\\times${texSub(u2, 6)}=${N3(r.pBefore)}\\ \\text{kg m s}^{-1}` },
      { tex: `p_{\\text{after}}=${n(m1)}\\times${texSub(Number(r.v1.toPrecision(4)), 4)}+${n(m2)}\\times${texSub(Number(r.v2.toPrecision(4)), 4)}=${N3(r.pAfter)}\\ \\text{kg m s}^{-1}` },
      { say: Math.abs(r.pBefore - r.pAfter) < 1e-9 * Math.max(1, Math.abs(r.pBefore)) ? 'Equal: momentum is conserved. ✓' : 'These differ, which should not happen.' },
    ],
  });
  blocks.push({
    heading: 'Kinetic energy',
    steps: [
      { tex: `K_{\\text{before}}=\\tfrac12m_1u_1^2+\\tfrac12m_2u_2^2=${N3(r.keBefore)}\\ \\text{J}` },
      { tex: `K_{\\text{after}}=\\tfrac12m_1v_1^2+\\tfrac12m_2v_2^2=${N3(r.keAfter)}\\ \\text{J}` },
      e === 1 ? { say: 'Equal: no kinetic energy is lost in an elastic collision.' } : { tex: `\\text{KE lost}=${N3(r.keLost)}\\ \\text{J}\\ (${tex((r.keLost / r.keBefore) * 100, 3)}\\%)`, result: true },
    ],
  });
  return blocks;
}

const Track = memo(function Track({ clock, s, r }: { clock: SimClock; s: State; r: ReturnType<typeof collide> }) {
  const { t } = useClock(clock);
  const W = 380;
  const H = 150;
  const ground = 118;
  const cx = W / 2;
  const big = s.wall ? s.m1 : Math.max(s.m1, s.m2);
  const w1 = side(s.m1, big);
  const w2 = s.wall ? 0 : side(s.m2, big);
  const speeds = [s.u1, s.u2, r.v1, r.v2].map(Math.abs);
  const vmax = Math.max(...speeds, 0.1);
  // Metres to pixels, so the fastest block covers about 150 px in the time shown.
  const k = 150 / (vmax * Math.max(BEFORE, AFTER));
  const dt = t - BEFORE;
  const before = dt < 0 || !r.meet;
  const x1face = (before ? s.u1 : r.v1) * dt * k;
  const x2face = s.wall ? 0 : (before ? s.u2 : r.v2) * dt * k;
  // Without a collision they keep apart: block 2 starts a little ahead.
  const gap = r.meet ? 0 : 40;
  const impact = r.meet && Math.abs(dt) < 0.12;
  const block = (x: number, w: number, name: string, m: number) => (
    <g transform={`translate(${x} ${ground - w})`}>
      <rect width={w} height={w} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.75} />
      <Label x={w / 2} y={w / 2} size={12} weight={600}>
        {name}
      </Label>
      <Label x={w / 2} y={w + 14} size={11} color="var(--ink-2)">
        {`${sig(m, 3)} kg`}
      </Label>
    </g>
  );
  const vel = (x: number, y: number, v: number, label: string, p: 1 | 2) =>
    Math.abs(v) < 1e-9 ? (
      <Label x={x} y={y} size={11} color={pen(p)}>{`${label} = 0`}</Label>
    ) : (
      <g>
        <Arrow x1={x - Math.sign(v) * 14} y1={y + 10} x2={x + Math.sign(v) * (14 + Math.min(30, (Math.abs(v) / vmax) * 30))} y2={y + 10} color={pen(p)} width={1.75} head={6} />
        <Label x={x} y={y - 4} size={11} color={pen(p)}>{`${label} = ${sig(v, 3)} m/s`}</Label>
      </g>
    );
  const b1x = cx + x1face - w1 - gap / 2;
  const b2x = cx + x2face + gap / 2;
  return (
    <svg className="sim-figure sim-figure-wide" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Block 1, ${s.m1} kilograms at ${s.u1} metres per second, and ${s.wall ? 'a wall' : `block 2, ${s.m2} kilograms at ${s.u2} metres per second`}.`} style={{ maxWidth: '40rem', overflow: 'hidden' }}>
      <line x1={0} y1={ground} x2={W} y2={ground} stroke="var(--ink)" strokeWidth={1.5} />
      {s.wall && (
        <g>
          <line x1={cx} y1={20} x2={cx} y2={ground} stroke="var(--ink)" strokeWidth={2.5} />
          {Array.from({ length: 10 }, (_, i) => <line key={i} x1={cx} y1={24 + i * 10} x2={cx + 8} y2={16 + i * 10} stroke="var(--ink-3)" strokeWidth={1} />)}
        </g>
      )}
      {block(b1x, w1, '1', s.m1)}
      {!s.wall && block(b2x, w2, '2', s.m2)}
      {vel(b1x + w1 / 2, ground - w1 - 26, before ? s.u1 : r.v1, before ? 'u₁' : 'v₁', 1)}
      {!s.wall && vel(b2x + w2 / 2, ground - w2 - 26 - (Math.abs(b2x - b1x) < 90 ? 22 : 0), before ? s.u2 : r.v2, before ? 'u₂' : 'v₂', 2)}
      {impact && (
        <g>
          <Arrow x1={cx - 4} y1={ground - 8} x2={cx - 30} y2={ground - 8} color={pen(4)} width={2.25} head={7} />
          {!s.wall && <Arrow x1={cx + 4} y1={ground - 8} x2={cx + 30} y2={ground - 8} color={pen(4)} width={2.25} head={7} />}
        </g>
      )}
      <Label x={8} y={14} anchor="start" size={12} color="var(--ink-2)" weight={600}>
        {before ? 'Before the collision' : r.meet ? 'After the collision' : 'No collision'}
      </Label>
    </svg>
  );
});

/** At the moment of impact: each block pushes the other, equal and opposite. */
function ImpactFbd({ s, r }: { s: State; r: ReturnType<typeof collide> }) {
  const J = Math.abs(r.impulse);
  return (
    <figure className="fbd">
      <svg viewBox="0 0 300 92" width={300} height={92} className="fbd-svg" role="img" aria-label={`At the moment of impact, block 2 pushes block 1 to the left and block 1 pushes ${s.wall ? 'the wall' : 'block 2'} to the right, with equal and opposite forces. Each takes an impulse of ${sig(J, 3)} newton seconds.`}>
        <rect x={100} y={30} width={50} height={40} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />
        <Label x={125} y={50} size={12} weight={600}>
          1
        </Label>
        {s.wall ? <line x1={150} y1={14} x2={150} y2={80} stroke="var(--ink)" strokeWidth={2.5} /> : <rect x={150} y={30} width={50} height={40} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />}
        {!s.wall && (
          <Label x={175} y={50} size={12} weight={600}>
            2
          </Label>
        )}
        <Arrow x1={100} y1={50} x2={50} y2={50} color={pen(4)} width={2.25} head={8} />
        <Label x={48} y={34} anchor="middle" size={12} color={pen(4)} weight={600}>
          {s.wall ? 'F on 1 by wall' : 'F on 1 by 2'}
        </Label>
        <Arrow x1={s.wall ? 156 : 200} y1={50} x2={s.wall ? 206 : 250} y2={50} color={pen(2)} width={2.25} head={8} />
        <Label x={s.wall ? 206 : 252} y={34} anchor="middle" size={12} color={pen(2)} weight={600}>
          {s.wall ? 'F on wall by 1' : 'F on 2 by 1'}
        </Label>
      </svg>
      <figcaption className="fbd-caption">At impact: equal and opposite forces (Newton's third law). Each body takes an impulse of {sig(J, 3)} N s.</figcaption>
    </figure>
  );
}

export function Collision() {
  const [s, set, reset] = useSimState('collision', SPEC);
  const e = restitutionOf(s.kind as CollisionKind, s.e);
  const r = collide(s.m1, s.u1, s.wall ? Infinity : s.m2, s.wall ? 0 : s.u2, e);
  const { clock, watch } = useSimClock({ end: BEFORE + AFTER, stepSize: 0.1 }, JSON.stringify(s));
  const pScale = Math.max(Math.abs(s.m1 * s.u1), Math.abs(s.wall ? 0 : s.m2 * s.u2), Math.abs(s.m1 * r.v1), Math.abs(s.wall ? 0 : s.m2 * r.v2), Math.abs(r.pBefore), Math.abs(r.pAfter), 1e-9);
  return (
    <SimFrame
      id="collision"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice
            label="Collision"
            value={s.kind}
            onChange={(kind) => set({ kind })}
            options={[
              { id: 'elastic', label: 'Elastic' },
              { id: 'inelastic', label: 'They stick' },
              { id: 'restitution', label: 'Choose e' },
            ]}
          />
          {s.kind === 'restitution' && (
            <>
              <Slider label="Coefficient of restitution, e" value={s.e} min={0} max={1} step={0.01} onChange={(v) => set({ e: v })} />
              <BeyondSyllabus>The coefficient of restitution is beyond the syllabus.</BeyondSyllabus>
            </>
          )}
          <Slider label="Mass m₁" value={s.m1} min={0.5} max={20} step={0.1} typedMin={0.01} typedMax={10000} unit="kg" onChange={(m1) => set({ m1 })} />
          <Slider label="Velocity u₁" value={s.u1} min={-10} max={10} step={0.1} typedMin={-100} typedMax={100} unit="m/s" onChange={(u1) => set({ u1 })} />
          <Toggle label="Block 2 is a fixed wall" checked={s.wall} onChange={(wall) => set({ wall })} />
          {!s.wall && (
            <>
              <Slider label="Mass m₂" value={s.m2} min={0.5} max={20} step={0.1} typedMin={0.01} typedMax={10000} unit="kg" onChange={(m2) => set({ m2 })} />
              <Slider label="Velocity u₂" value={s.u2} min={-10} max={10} step={0.1} typedMin={-100} typedMax={100} unit="m/s" onChange={(u2) => set({ u2 })} />
            </>
          )}
          <p className="tool-note">Velocities to the right are positive, to the left negative.</p>
          <Readouts
            items={[
              ['Final v₁', `${sig(r.v1, 3)} m/s`],
              ...(s.wall ? [] : ([['Final v₂', `${sig(r.v2, 3)} m/s`]] as [string, string][])),
              ['Momentum before', `${sig(r.pBefore, 3)} kg m/s`],
              ['Momentum after', `${sig(r.pAfter, 3)} kg m/s`],
              ['Kinetic energy lost', r.meet ? `${sig(Math.max(0, r.keLost), 3)} J` : 'none: no collision'],
            ]}
          />
        </>
      }
      below={
        <>
          <div className="fbd-row" style={{ justifyContent: 'flex-start', gap: '1.5rem 3rem' }}>
            <ImpactFbd s={s} r={r} />
            <div style={{ flex: '1 1 18rem', minWidth: 0 }}>
              <Bars
                title="Momentum (kg m/s), to the right positive"
                signed
                max={pScale}
                rows={[
                  { label: 'p₁ before', value: s.m1 * s.u1, unit: '', pen: 1 },
                  ...(s.wall ? [] : [{ label: 'p₂ before', value: s.m2 * s.u2, unit: '', pen: 2 as const }]),
                  { label: 'Total before', value: r.pBefore, unit: '', pen: 'ink' },
                  { label: 'p₁ after', value: s.m1 * r.v1, unit: '', pen: 1, hatch: true },
                  ...(s.wall ? [] : [{ label: 'p₂ after', value: s.m2 * r.v2, unit: '', pen: 2 as const, hatch: true }]),
                  { label: 'Total after', value: r.pAfter, unit: '', pen: 'ink', hatch: true },
                ]}
              />
              <div className="mt-3">
                <Bars
                  title="Kinetic energy (J)"
                  max={Math.max(r.keBefore, 1e-9)}
                  rows={[
                    { label: 'Before', value: r.keBefore, unit: 'J', pen: 'ink' },
                    { label: 'After', value: r.keAfter, unit: 'J', pen: 'ink', hatch: true },
                    { label: 'Lost', value: Math.max(0, r.keLost), unit: 'J', pen: 'accent' },
                  ]}
                />
              </div>
            </div>
          </div>
          <ShowWorking title="Collision in one dimension" blocks={working(s, e, r)} note="Velocities to the right are positive." />
        </>
      }
    >
      <div ref={watch}>
        <Track clock={clock} s={s} r={r} />
      </div>
      <AnimControls clock={clock} label="Collision" />
      <p className="sim-verdict" role="status">
        {!r.meet ? (s.wall ? 'u₁ ≤ 0: the block moves away from the wall, so there is no collision.' : 'u₁ ≤ u₂: block 1 never catches up, so there is no collision.') : s.wall ? `It rebounds at ${sig(r.v1, 3)} m/s. Its momentum changes by ${sig(s.m1 * (r.v1 - s.u1), 3)} kg m/s, given by the wall.` : e === 1 ? 'Elastic: momentum and kinetic energy are both conserved.' : e === 0 ? `They stick together and move at ${sig(r.v1, 3)} m/s. Momentum is conserved; ${sig(r.keLost, 3)} J of kinetic energy is lost.` : `Momentum is conserved; ${sig(r.keLost, 3)} J of kinetic energy is lost.`}
      </p>
    </SimFrame>
  );
}

export default Collision;
