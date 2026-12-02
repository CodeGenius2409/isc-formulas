// Trigonometric functions (v10): the unit circle with an angle you drag, sin, cos and tan drawn as
// lengths, the ASTC signs, an allied angle beside it, degrees and radians, and the graphs of sin, cos
// and tan (and the reciprocal functions) on the same angle.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { quadrant } from '../calc/maths';
import { AngleArc, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Legend, Readouts, Slider } from '../lib/ui';

const ALLIED = [
  { id: 'none', label: 'None', of: (t: number) => t, rel: '' },
  { id: 'neg', label: '−θ', of: (t: number) => -t, rel: 'sin(−θ) = −sin θ,  cos(−θ) = cos θ' },
  { id: '90-', label: '90° − θ', of: (t: number) => 90 - t, rel: 'sin(90° − θ) = cos θ,  cos(90° − θ) = sin θ' },
  { id: '90+', label: '90° + θ', of: (t: number) => 90 + t, rel: 'sin(90° + θ) = cos θ,  cos(90° + θ) = −sin θ' },
  { id: '180-', label: '180° − θ', of: (t: number) => 180 - t, rel: 'sin(180° − θ) = sin θ,  cos(180° − θ) = −cos θ' },
  { id: '180+', label: '180° + θ', of: (t: number) => 180 + t, rel: 'sin(180° + θ) = −sin θ,  cos(180° + θ) = −cos θ' },
  { id: '360-', label: '360° − θ', of: (t: number) => 360 - t, rel: 'sin(360° − θ) = −sin θ,  cos(360° − θ) = cos θ' },
] as const;

const SPEC = {
  defaults: { deg: 30, unit: 'deg', allied: 'none', recip: 'none' },
  choices: { unit: ['deg', 'rad'] as const, allied: ALLIED.map((a) => a.id), recip: ['none', 'sec', 'cosec', 'cot'] as const },
  limits: { deg: [-720, 720] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'thirty', label: '30°', note: 'sin 30° = ½ exactly: the vertical side is half the radius.', values: { deg: 30, allied: 'none' } },
  { id: 'second', label: 'Second quadrant', note: '150° is in the second quadrant: only sin (and cosec) are positive there. sin 150° = sin 30°.', values: { deg: 150, allied: '180-' } },
  { id: 'third', label: 'Third quadrant', note: 'In the third quadrant only tan (and cot) are positive: both sin and cos are negative.', values: { deg: 210, allied: '180+' } },
  { id: 'tan90', label: 'Near 90°: tan blows up', note: 'As θ → 90°, cos θ → 0, so tan θ = sin θ / cos θ grows without limit; tan 90° is not defined.', values: { deg: 85, allied: 'none' } },
];

const RAD = Math.PI / 180;

function fracPi(deg: number): string {
  const n = deg / 180;
  for (const d of [1, 2, 3, 4, 6, 12]) {
    const top = n * d;
    if (Math.abs(top - Math.round(top)) < 1e-9) {
      const t = Math.round(top);
      if (t === 0) return '0';
      return `${t === 1 ? '' : t === -1 ? '-' : t}\\pi${d === 1 ? '' : `/${d}`}`;
    }
  }
  return tex(deg * RAD, 4);
}

function working(s: State): WorkingBlock[] {
  const t = s.deg * RAD;
  const q = quadrant(s.deg);
  const al = ALLIED.find((a) => a.id === s.allied) ?? ALLIED[0];
  const c = Math.cos(t);
  const blocks: WorkingBlock[] = [
    { heading: 'Degrees and radians', steps: [{ tex: `\\theta=${texBase(s.deg, 4)}^\\circ=${tex(s.deg, 4)}\\times\\frac{\\pi}{180}=${fracPi(s.deg)}\\ \\text{rad}${fracPi(s.deg).includes('\\pi') ? `=${tex(t, 4)}\\ \\text{rad}` : ''}` }] },
    {
      heading: 'On the unit circle',
      steps: [
        { say: 'The point P at angle θ on a circle of radius 1 is (cos θ, sin θ):' },
        { tex: `P=(${tex(c, 4)},\\ ${tex(Math.sin(t), 4)})` },
        { tex: `\\tan\\theta=\\frac{\\sin\\theta}{\\cos\\theta}=${Math.abs(c) < 1e-12 ? '\\text{not defined}' : tex(Math.tan(t), 4)}` },
        { tex: `\\sin^2\\theta+\\cos^2\\theta=${tex(Math.sin(t) ** 2, 4)}+${tex(c * c, 4)}=1\\ \\checkmark` },
        { say: q === 0 ? 'θ is on an axis.' : `Quadrant ${q}: ${['', 'all are positive', 'only sin and cosec are positive', 'only tan and cot are positive', 'only cos and sec are positive'][q]} (ASTC).` },
      ],
    },
  ];
  if (al.id !== 'none') {
    const a = al.of(s.deg);
    blocks.push({ heading: `The allied angle ${al.label}`, steps: [{ say: al.rel.replace(/θ/g, 'θ') }, { tex: `\\sin ${texBase(a, 4)}^\\circ=${tex(Math.sin(a * RAD), 4)},\\qquad \\cos ${texBase(a, 4)}^\\circ=${tex(Math.cos(a * RAD), 4)}` }] });
  }
  return blocks;
}

function Circle({ s, set }: { s: State; set: (p: Partial<State>) => void }) {
  const R = 120;
  const cx = 170;
  const cy = 160;
  const t = s.deg * RAD;
  const px = cx + R * Math.cos(t);
  const py = cy - R * Math.sin(t);
  const q = quadrant(s.deg);
  const al = ALLIED.find((a) => a.id === s.allied) ?? ALLIED[0];
  const svg = useRef<SVGSVGElement>(null);
  const drag = (e: ReactPointerEvent<SVGElement>) => {
    if (e.type === 'pointerdown') (e.currentTarget as Element).setPointerCapture(e.pointerId);
    else if (!(e.buttons & 1)) return;
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    let d = Math.atan2(cy - pt.y, pt.x - cx) / RAD;
    if (d < 0) d += 360;
    set({ deg: Math.round(d) });
  };
  const tanOk = Math.abs(Math.cos(t)) > 0.05;
  const tanY = cy - R * Math.tan(t);
  const a2 = al.id !== 'none' ? al.of(s.deg) * RAD : null;
  return (
    <svg ref={svg} className="sim-figure" viewBox="0 0 360 320" role="img" aria-label={`Unit circle at θ = ${sig(s.deg, 3)} degrees: sin θ = ${sig(Math.sin(t), 3)}, cos θ = ${sig(Math.cos(t), 3)}, quadrant ${q || 'on an axis'}.`} style={{ touchAction: 'none' }}>
      <Label x={cx + 70} y={cy - 80} size={18} weight={700} color={q === 1 ? 'var(--accent)' : 'var(--rule-2)'}>A</Label>
      <Label x={cx - 70} y={cy - 80} size={18} weight={700} color={q === 2 ? 'var(--accent)' : 'var(--rule-2)'}>S</Label>
      <Label x={cx - 70} y={cy + 84} size={18} weight={700} color={q === 3 ? 'var(--accent)' : 'var(--rule-2)'}>T</Label>
      <Label x={cx + 70} y={cy + 84} size={18} weight={700} color={q === 4 ? 'var(--accent)' : 'var(--rule-2)'}>C</Label>
      <line x1={cx - R - 20} y1={cy} x2={cx + R + 40} y2={cy} stroke="var(--ink-3)" />
      <line x1={cx} y1={cy - R - 20} x2={cx} y2={cy + R + 20} stroke="var(--ink-3)" />
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--ink-2)" strokeWidth={1.25} onPointerDown={drag} style={{ cursor: 'pointer' }} />
      {/* tan: along the tangent at (1, 0). */}
      <line x1={cx + R} y1={10} x2={cx + R} y2={310} stroke="var(--rule-2)" />
      {tanOk && Math.abs(tanY - cy) < 160 && (
        <g>
          <line x1={cx} y1={cy} x2={cx + R} y2={tanY} stroke="var(--ink-3)" strokeDasharray="3 3" />
          <line x1={cx + R} y1={cy} x2={cx + R} y2={tanY} stroke={pen(4)} strokeWidth={3} />
          <Label x={cx + R + 6} y={(cy + tanY) / 2} anchor="start" size={12} color={pen(4)} weight={700}>tan</Label>
        </g>
      )}
      {a2 != null && (
        <g>
          <line x1={cx} y1={cy} x2={cx + R * Math.cos(a2)} y2={cy - R * Math.sin(a2)} stroke="var(--accent)" strokeDasharray="5 4" strokeWidth={1.5} />
          <circle cx={cx + R * Math.cos(a2)} cy={cy - R * Math.sin(a2)} r={5} fill="none" stroke="var(--accent)" strokeWidth={2} />
          <Label x={cx + (R + 18) * Math.cos(a2)} y={cy - (R + 18) * Math.sin(a2)} size={11} color="var(--accent)">{al.label}</Label>
        </g>
      )}
      <line x1={px} y1={cy} x2={px} y2={py} stroke={pen(1)} strokeWidth={3} />
      <line x1={cx} y1={cy} x2={px} y2={cy} stroke={pen(3)} strokeWidth={3} />
      {/* Inside the triangle when it is wide enough, so it stays clear of the tan label on the right. */}
      <Label x={px + (Math.cos(t) >= 0 === Math.abs(Math.cos(t)) < 0.5 ? 8 : -8)} y={(cy + py) / 2} anchor={Math.cos(t) >= 0 === Math.abs(Math.cos(t)) < 0.5 ? 'start' : 'end'} size={12} color={pen(1)} weight={700}>sin</Label>
      <Label x={(cx + px) / 2} y={cy + (Math.sin(t) >= 0 ? 14 : -10)} size={12} color={pen(3)} weight={700}>cos</Label>
      <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--ink)" strokeWidth={1.5} />
      <AngleArc cx={cx} cy={cy} r={24} from={0} to={((s.deg % 360) + 360) % 360} label="θ" color="var(--ink-2)" labelR={36} />
      <circle cx={px} cy={py} r={9} fill="var(--paper)" stroke="var(--ink)" strokeWidth={2} onPointerDown={drag} onPointerMove={drag} style={{ cursor: 'grab' }} />
      {(() => {
        // Kept inside the drawing: about 7 units a character at this size.
        const text = `P(${sig(Math.cos(t), 3)}, ${sig(Math.sin(t), 3)})`;
        const w = text.length * 7;
        const right = Math.cos(t) >= 0;
        const x = right ? Math.min(px + 14, 356 - w) : Math.max(px - 14, 4 + w);
        const y = py + (Math.sin(t) >= 0 ? -16 : 22);
        return <Label x={x} y={y} anchor={right ? 'start' : 'end'} size={12} weight={700}>{text}</Label>;
      })()}
    </svg>
  );
}

export function Trig() {
  const [s, set, reset] = useSimState('trig', SPEC);
  const t = s.deg * RAD;
  const rad = s.unit === 'rad';
  const xs: [number, number] = rad ? [0, 2 * Math.PI] : [0, 360];
  const toRad = (x: number) => (rad ? x : x * RAD);
  const clip = (y: number) => (Math.abs(y) > 4 ? NaN : y);
  const recip = s.recip;
  const al = ALLIED.find((a) => a.id === s.allied) ?? ALLIED[0];
  return (
    <SimFrame
      id="trig"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="Angle, θ" value={s.deg} min={0} max={360} step={1} typedMin={-720} typedMax={720} unit="°" onChange={(deg) => set({ deg })} note={`= ${sig(t, 4)} rad. Drag P round the circle too.`} />
          <Choice label="Graph’s angle axis in" value={s.unit} onChange={(unit) => set({ unit })} options={[{ id: 'deg', label: 'Degrees' }, { id: 'rad', label: 'Radians' }]} />
          <Choice label="Allied angle" value={s.allied} onChange={(allied) => set({ allied })} options={ALLIED.map((a) => ({ id: a.id, label: a.label }))} />
          <Choice label="Also graph" value={s.recip} onChange={(r) => set({ recip: r })} options={[{ id: 'none', label: 'None' }, { id: 'sec', label: 'sec' }, { id: 'cosec', label: 'cosec' }, { id: 'cot', label: 'cot' }]} />
          <Readouts
            items={[
              ['sin θ', sig(Math.sin(t), 4)],
              ['cos θ', sig(Math.cos(t), 4)],
              ['tan θ', Math.abs(Math.cos(t)) < 1e-12 ? 'not defined' : sig(Math.tan(t), 4)],
              ['Quadrant', quadrant(s.deg) ? String(quadrant(s.deg)) : 'on an axis'],
            ]}
          />
          {al.id !== 'none' && <p className="sim-verdict">{al.rel}</p>}
        </>
      }
      below={<ShowWorking title="Trigonometric functions" blocks={working(s)} />}
    >
      <Circle s={s} set={set} />
      <Graph
        height={260}
        label={`Graphs of sin, cos and tan${recip !== 'none' ? ` and ${recip}` : ''} from 0 to ${rad ? '2π' : '360°'}, with θ = ${sig(s.deg, 3)}° marked.`}
        xName="θ"
        xUnit={rad ? 'rad' : '°'}
        onPick={(x) => set({ deg: Math.round(rad ? x / RAD : x) })}
        model={{
          x: xs,
          y: [-3, 3],
          series: [
            { fn: (x) => Math.sin(toRad(x)), color: 'pencil-1', label: 'sin' },
            { fn: (x) => Math.cos(toRad(x)), color: 'pencil-3', label: 'cos', dash: true },
            { fn: (x) => clip(Math.tan(toRad(x))), color: 'pencil-4', label: 'tan', width: 1.5 },
            ...(recip === 'sec' ? [{ fn: (x: number) => clip(1 / Math.cos(toRad(x))), color: 'ink-3', label: 'sec', dash: true, width: 1.25 }] : recip === 'cosec' ? [{ fn: (x: number) => clip(1 / Math.sin(toRad(x))), color: 'ink-3', label: 'cosec', dash: true, width: 1.25 }] : recip === 'cot' ? [{ fn: (x: number) => clip(1 / Math.tan(toRad(x))), color: 'ink-3', label: 'cot', dash: true, width: 1.25 }] : []),
          ],
          vlines: [{ x: rad ? ((((s.deg % 360) + 360) % 360) * RAD) : (((s.deg % 360) + 360) % 360), label: 'θ', color: 'accent' }],
          xLabel: rad ? 'θ (rad)' : 'θ (degrees)',
          yLabel: 'value',
        }}
      />
      <Legend items={[{ label: 'sin θ', color: 'pencil-1' }, { label: 'cos θ', color: 'pencil-3', dash: true }, { label: 'tan θ', color: 'pencil-4' }, ...(recip !== 'none' ? [{ label: `${recip} θ`, color: 'ink-3', dash: true }] : [])]} />
      <p className="slider-note">Press or drag on the graph to move θ.</p>
    </SimFrame>
  );
}

export default Trig;
