// Vectors in 2-D (v10): two vectors you drag by their tips, their components, the resultant by the
// triangle or parallelogram law, the dot product with the angle between them, the cross product's
// size as the parallelogram's area, unit vectors and the projection of one on the other, with working.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { AngleArc, Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texSub, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';
import { href } from '../../lib/router';

const SPEC = {
  defaults: { ax: 3, ay: 1, bx: 1, by: 2, show: 'add', law: 'triangle' },
  choices: { show: ['add', 'dot', 'cross', 'proj'] as const, law: ['triangle', 'parallelogram'] as const },
  limits: { ax: [-20, 20] as const, ay: [-20, 20] as const, bx: [-20, 20] as const, by: [-20, 20] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'perp', label: 'Perpendicular', note: 'a = 2i + j and b = −i + 2j: a·b = −2 + 2 = 0, so they are at right angles.', values: { ax: 2, ay: 1, bx: -1, by: 2, show: 'dot' } },
  { id: 'para', label: 'Parallelogram law', note: 'The resultant is the diagonal of the parallelogram the two vectors make.', values: { ax: 3, ay: 1, bx: 1, by: 2, show: 'add', law: 'parallelogram' } },
  { id: 'area', label: 'Area from a × b', note: '|a × b| = |a||b| sin θ is the area of the parallelogram: here |3·2 − 1·1| = 5.', values: { ax: 3, ay: 1, bx: 1, by: 2, show: 'cross' } },
  { id: 'proj', label: 'Projection of a on b', note: 'a·b/|b|: how far a reaches along b’s direction.', values: { ax: 3, ay: 1, bx: 1, by: 2, show: 'proj' } },
];

const vtex = (x: number, y: number) => `${tex(x, 4)}\\hat i${y < 0 ? '-' : '+'}${tex(Math.abs(y), 4)}\\hat j`;
const DEG = 180 / Math.PI;

function working(s: State): WorkingBlock[] {
  const ma = Math.hypot(s.ax, s.ay);
  const mb = Math.hypot(s.bx, s.by);
  const dot = s.ax * s.bx + s.ay * s.by;
  const cross = s.ax * s.by - s.ay * s.bx;
  const cos = dot / (ma * mb);
  const blocks: WorkingBlock[] = [
    { heading: 'Magnitudes and unit vectors', steps: [{ tex: `|\\vec a|=\\sqrt{${texBase(s.ax, 4)}^2+${texBase(s.ay, 4)}^2}=${tex(ma, 4)},\\quad |\\vec b|=${tex(mb, 4)}` }, { tex: `\\hat a=\\frac{\\vec a}{|\\vec a|}=${vtex(s.ax / ma, s.ay / ma)},\\quad \\hat b=${vtex(s.bx / mb, s.by / mb)}` }] },
  ];
  if (s.show === 'add') blocks.push({ heading: 'Resultant', steps: [{ say: 'Add the components:' }, { tex: `\\vec a+\\vec b=(${tex(s.ax, 4)}+${texSub(s.bx, 4)})\\hat i+(${tex(s.ay, 4)}+${texSub(s.by, 4)})\\hat j=${vtex(s.ax + s.bx, s.ay + s.by)}`, result: true }, { tex: `|\\vec a+\\vec b|=${tex(Math.hypot(s.ax + s.bx, s.ay + s.by), 4)}` }] });
  if (s.show === 'dot') blocks.push({ heading: 'Dot product and the angle', steps: [{ tex: `\\vec a\\cdot\\vec b=${tex(s.ax, 4)}\\times${texSub(s.bx, 4)}+${tex(s.ay, 4)}\\times${texSub(s.by, 4)}=${tex(dot, 4)}`, result: true }, { tex: `\\cos\\theta=\\frac{\\vec a\\cdot\\vec b}{|\\vec a||\\vec b|}=\\frac{${tex(dot, 4)}}{${tex(ma, 4)}\\times${tex(mb, 4)}}=${tex(cos, 4)}\\ \\Rightarrow\\ \\theta=${texBase(Math.acos(Math.max(-1, Math.min(1, cos))) * DEG, 4)}^\\circ` }, { say: Math.abs(dot) < 1e-9 ? 'a·b = 0: the vectors are perpendicular.' : dot > 0 ? 'a·b > 0: the angle is acute.' : 'a·b < 0: the angle is obtuse.' }] });
  if (s.show === 'cross') blocks.push({ heading: 'Cross product', steps: [{ tex: `\\vec a\\times\\vec b=\\begin{vmatrix}\\hat i&\\hat j&\\hat k\\\\${tex(s.ax, 4)}&${tex(s.ay, 4)}&0\\\\${tex(s.bx, 4)}&${tex(s.by, 4)}&0\\end{vmatrix}=(${tex(s.ax, 4)}\\times${texSub(s.by, 4)}-${texSub(s.ay, 4)}\\times${texSub(s.bx, 4)})\\hat k=${tex(cross, 4)}\\hat k` }, { tex: `|\\vec a\\times\\vec b|=${tex(Math.abs(cross), 4)}=\\text{area of the parallelogram}`, result: true }, { tex: `\\text{area of the triangle}=\\tfrac12|\\vec a\\times\\vec b|=${tex(Math.abs(cross) / 2, 4)}` }] });
  if (s.show === 'proj') blocks.push({ heading: 'Projection of a on b', steps: [{ tex: `\\text{scalar projection}=\\frac{\\vec a\\cdot\\vec b}{|\\vec b|}=\\frac{${tex(dot, 4)}}{${tex(mb, 4)}}=${tex(dot / mb, 4)}`, result: true }, { tex: `\\text{vector projection}=\\left(\\frac{\\vec a\\cdot\\vec b}{|\\vec b|^2}\\right)\\vec b=${vtex((dot / (mb * mb)) * s.bx, (dot / (mb * mb)) * s.by)}` }] });
  return blocks;
}

function Plane({ s, set }: { s: State; set: (p: Partial<State>) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const span = Math.max(5, Math.abs(s.ax) + Math.abs(s.bx) + 1, Math.abs(s.ay) + Math.abs(s.by) + 1);
  const k = 150 / span;
  const cx = 180;
  const cy = 180;
  const P = (x: number, y: number): [number, number] => [cx + x * k, cy - y * k];
  // Held while dragging, since the plane fits itself to the vectors (see the complex numbers tool).
  const held = useRef<number | null>(null);
  const drag = (which: 'a' | 'b') => (e: ReactPointerEvent<SVGCircleElement>) => {
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId);
      held.current = k;
    } else if (!(e.buttons & 1)) {
      held.current = null;
      return;
    }
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const scale = held.current ?? k;
    const fit = (v: number) => Math.max(-6, Math.min(6, Math.round(v * 2) / 2));
    const x = fit((pt.x - cx) / scale);
    const y = fit((cy - pt.y) / scale);
    set(which === 'a' ? { ax: x, ay: y } : { bx: x, by: y });
  };
  const [axp, ayp] = P(s.ax, s.ay);
  const [bxp, byp] = P(s.bx, s.by);
  const [rxp, ryp] = P(s.ax + s.bx, s.ay + s.by);
  const angA = Math.atan2(s.ay, s.ax) * DEG;
  const angB = Math.atan2(s.by, s.bx) * DEG;
  const mb = Math.hypot(s.bx, s.by);
  const t = mb > 0 ? (s.ax * s.bx + s.ay * s.by) / (mb * mb) : 0;
  const [fx, fy] = P(t * s.bx, t * s.by);
  const ticks = Array.from({ length: Math.floor(span) * 2 + 1 }, (_, i) => i - Math.floor(span));
  return (
    <svg ref={svg} className="sim-figure" viewBox="0 0 360 360" role="img" aria-label={`a = ${sig(s.ax, 3)}i + ${sig(s.ay, 3)}j and b = ${sig(s.bx, 3)}i + ${sig(s.by, 3)}j drawn from the origin.`} style={{ touchAction: 'none' }}>
      {ticks.map((i) => (
        <g key={i} stroke="var(--rule)" strokeWidth={0.75}>
          <line x1={P(i, 0)[0]} y1={0} x2={P(i, 0)[0]} y2={360} />
          <line x1={0} y1={P(0, i)[1]} x2={360} y2={P(0, i)[1]} />
        </g>
      ))}
      <line x1={0} y1={cy} x2={360} y2={cy} stroke="var(--ink-3)" />
      <line x1={cx} y1={0} x2={cx} y2={360} stroke="var(--ink-3)" />
      {s.show === 'cross' && <polygon points={`${cx},${cy} ${axp},${ayp} ${rxp},${ryp} ${bxp},${byp}`} fill="var(--accent)" fillOpacity={0.15} stroke="var(--accent)" strokeDasharray="3 3" />}
      {/* Components of a, dashed. */}
      <line x1={cx} y1={cy} x2={axp} y2={cy} stroke={pen(1)} strokeDasharray="4 3" />
      <line x1={axp} y1={cy} x2={axp} y2={ayp} stroke={pen(1)} strokeDasharray="4 3" />
      {s.show === 'add' && (
        <>
          {s.law === 'triangle' ? <Arrow x1={axp} y1={ayp} x2={rxp} y2={ryp} color={pen(3)} width={1.5} dashed /> : (
            <g stroke="var(--ink-3)" strokeDasharray="3 3">
              <line x1={axp} y1={ayp} x2={rxp} y2={ryp} />
              <line x1={bxp} y1={byp} x2={rxp} y2={ryp} />
            </g>
          )}
          <Arrow x1={cx} y1={cy} x2={rxp} y2={ryp} color="var(--accent)" width={2.5} />
          <Label x={rxp + 8} y={ryp - 8} anchor="start" size={12} color="var(--accent)" weight={700}>a + b</Label>
        </>
      )}
      {s.show === 'dot' && <AngleArc cx={cx} cy={cy} r={30} from={angA} to={angA + (((angB - angA + 540) % 360) - 180)} label="θ" color="var(--accent)" labelR={44} />}
      {s.show === 'proj' && (
        <>
          <line x1={axp} y1={ayp} x2={fx} y2={fy} stroke="var(--ink-3)" strokeDasharray="3 3" />
          <line x1={cx} y1={cy} x2={fx} y2={fy} stroke="var(--accent)" strokeWidth={4} opacity={0.6} />
          <Label x={fx + 8} y={fy + 14} anchor="start" size={11} color="var(--accent)">projection</Label>
        </>
      )}
      <Arrow x1={cx} y1={cy} x2={axp} y2={ayp} color={pen(1)} width={2.5} />
      <Arrow x1={cx} y1={cy} x2={bxp} y2={byp} color={pen(3)} width={2.5} />
      <Label x={axp + 10} y={ayp - 10} anchor="start" size={13} color={pen(1)} weight={700}>a</Label>
      <Label x={bxp + 10} y={byp - 10} anchor="start" size={13} color={pen(3)} weight={700}>b</Label>
      <circle cx={axp} cy={ayp} r={9} fill="var(--paper)" fillOpacity={0.01} stroke={pen(1)} strokeWidth={1.5} onPointerDown={drag('a')} onPointerMove={drag('a')} style={{ cursor: 'grab' }} />
      <circle cx={bxp} cy={byp} r={9} fill="var(--paper)" fillOpacity={0.01} stroke={pen(3)} strokeWidth={1.5} onPointerDown={drag('b')} onPointerMove={drag('b')} style={{ cursor: 'grab' }} />
    </svg>
  );
}

export function Vectors() {
  const [s, set, reset] = useSimState('vectors', SPEC);
  const ma = Math.hypot(s.ax, s.ay);
  const mb = Math.hypot(s.bx, s.by);
  const dot = s.ax * s.bx + s.ay * s.by;
  const cross = s.ax * s.by - s.ay * s.bx;
  const theta = ma && mb ? Math.acos(Math.max(-1, Math.min(1, dot / (ma * mb)))) * DEG : 0;
  return (
    <SimFrame
      id="vectors"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.show} onChange={(show) => set({ show })} options={[{ id: 'add', label: 'a + b' }, { id: 'dot', label: 'a · b' }, { id: 'cross', label: 'a × b' }, { id: 'proj', label: 'Projection' }]} />
          {s.show === 'add' && <Choice label="Law" value={s.law} onChange={(law) => set({ law })} options={[{ id: 'triangle', label: 'Triangle' }, { id: 'parallelogram', label: 'Parallelogram' }]} />}
          <Slider label="a: i component" value={s.ax} min={-6} max={6} step={0.5} typedMin={-20} typedMax={20} onChange={(ax) => set({ ax })} />
          <Slider label="a: j component" value={s.ay} min={-6} max={6} step={0.5} typedMin={-20} typedMax={20} onChange={(ay) => set({ ay })} />
          <Slider label="b: i component" value={s.bx} min={-6} max={6} step={0.5} typedMin={-20} typedMax={20} onChange={(bx) => set({ bx })} />
          <Slider label="b: j component" value={s.by} min={-6} max={6} step={0.5} typedMin={-20} typedMax={20} onChange={(by) => set({ by })} />
          <Readouts
            items={[
              ['|a|, |b|', `${sig(ma, 4)}, ${sig(mb, 4)}`],
              ['a + b', `${sig(s.ax + s.bx, 4)}i + ${sig(s.ay + s.by, 4)}j`],
              ['a · b', sig(dot, 4)],
              ['Angle between', `${sig(theta, 4)}°`],
              ['|a × b|', sig(Math.abs(cross), 4)],
            ]}
          />
          <p className="slider-note">
            Drag the tips of a and b. In three dimensions, use <a href={href('tools/lines-planes')}>3D lines and planes</a>.
          </p>
        </>
      }
      below={<ShowWorking title="Vectors" blocks={working(s)} />}
    >
      <Plane s={s} set={set} />
    </SimFrame>
  );
}

export default Vectors;
