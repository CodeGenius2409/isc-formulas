// Complex numbers (v10): an Argand diagram with z as a vector (drag its tip), |z| and arg z marked,
// the conjugate, polar and Euler forms, the four operations with a second number and the result
// drawn, and square roots worked as ISC does.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { cAbs, cAdd, cArg, cDiv, cMul, cSqrt, cSub, type Complex } from '../calc/maths';
import { AngleArc, Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texSub, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { zr: 3, zi: 4, wr: 1, wi: -2, op: 'add' },
  choices: { op: ['add', 'sub', 'mul', 'div', 'sqrt'] as const },
  limits: { zr: [-100, 100] as const, zi: [-100, 100] as const, wr: [-100, 100] as const, wi: [-100, 100] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'fivetwelve', label: 'Square root of 5 + 12i', note: '√(5 + 12i) = ±(3 + 2i): (3 + 2i)² = 9 − 4 + 12i.', values: { zr: 5, zi: 12, op: 'sqrt' } },
  { id: 'times-i', label: 'Multiply by i', note: 'Multiplying by i (|i| = 1, arg = 90°) turns z a quarter-turn anticlockwise without changing its length.', values: { zr: 3, zi: 1, wr: 0, wi: 1, op: 'mul' } },
  { id: 'third', label: 'Third quadrant argument', note: 'z = −1 − i: tan⁻¹(1) = 45°, but z is in the third quadrant, so arg z = −135° (−3π/4).', values: { zr: -1, zi: -1, op: 'add', wr: 0, wi: 0 } },
  { id: 'divide', label: 'Divide', note: 'To divide, multiply top and bottom by the conjugate of the bottom.', values: { zr: 3, zi: 4, wr: 1, wi: 2, op: 'div' } },
];

const ctex = (z: Complex) => `${z.re === 0 && z.im !== 0 ? '' : tex(z.re, 4)}${z.im === 0 ? '' : `${z.im < 0 ? '-' : z.re === 0 ? '' : '+'}${Math.abs(z.im) === 1 ? '' : tex(Math.abs(z.im), 4)}i`}`;
const ctext = (z: Complex) => `${sig(z.re, 4)} ${z.im < 0 ? '−' : '+'} ${sig(Math.abs(z.im), 4)}i`;
const DEG = 180 / Math.PI;

function argSteps(z: Complex): Step[] {
  const base = Math.atan(Math.abs(z.im / z.re || 0)) * DEG;
  const q = z.re >= 0 ? (z.im >= 0 ? 1 : 4) : z.im >= 0 ? 2 : 3;
  const arg = cArg(z) * DEG;
  return [
    { tex: `|z|=\\sqrt{${texBase(z.re, 4)}^2+${texBase(z.im, 4)}^2}=${tex(cAbs(z), 4)}` },
    { tex: `\\tan^{-1}\\left|\\frac{${tex(z.im, 4)}}{${tex(z.re, 4)}}\\right|=${texBase(base, 4)}^\\circ` },
    { say: q === 1 ? 'First quadrant: arg z is that angle.' : q === 2 ? 'Second quadrant: arg z = 180° − that angle.' : q === 3 ? 'Third quadrant: arg z = −(180° − that angle).' : 'Fourth quadrant: arg z = −that angle.' },
    { tex: `\\arg z=${texBase(arg, 4)}^\\circ=${tex(cArg(z), 4)}\\ \\text{rad}`, result: true },
  ];
}

function working(s: State): WorkingBlock[] {
  const z = { re: s.zr, im: s.zi };
  const w = { re: s.wr, im: s.wi };
  const r = cAbs(z);
  const th = cArg(z);
  const blocks: WorkingBlock[] = [
    { heading: 'Modulus and argument of z', steps: argSteps(z) },
    { heading: 'Polar and Euler form', steps: [{ tex: `z=${tex(r, 4)}\\left(\\cos ${texBase(th * DEG, 4)}^\\circ+i\\sin ${texBase(th * DEG, 4)}^\\circ\\right)=${tex(r, 4)}\\,e^{${tex(th, 4)}i}` }, { tex: `\\bar z=${ctex({ re: z.re, im: -z.im })}` }] },
  ];
  if (s.op === 'sqrt') {
    const [r1] = cSqrt(z);
    blocks.push({
      heading: 'Square root',
      steps: [
        { say: 'Let √z = x + iy. Squaring: x² − y² = a and 2xy = b; and x² + y² = |z|.' },
        { tex: `x^2-y^2=${tex(z.re, 4)},\\quad x^2+y^2=${tex(r, 4)}` },
        { tex: `x^2=\\frac{${tex(r, 4)}+${texSub(z.re, 4)}}{2}=${tex((r + z.re) / 2, 4)},\\quad y^2=\\frac{${tex(r, 4)}-${texSub(z.re, 4)}}{2}=${tex((r - z.re) / 2, 4)}` },
        { say: `2xy = ${sig(z.im, 4)} is ${z.im < 0 ? 'negative, so x and y have opposite signs' : 'positive (or zero), so x and y have the same sign'}.` },
        { tex: `\\sqrt{${ctex(z)}}=\\pm\\left(${ctex(r1)}\\right)`, result: true },
      ],
    });
    return blocks;
  }
  const res = s.op === 'add' ? cAdd(z, w) : s.op === 'sub' ? cSub(z, w) : s.op === 'mul' ? cMul(z, w) : cDiv(z, w);
  if (!res) {
    blocks.push({ heading: 'Division', steps: [{ say: 'w = 0: you cannot divide by zero.' }] });
    return blocks;
  }
  const steps: Step[] =
    s.op === 'add' || s.op === 'sub'
      ? [{ say: s.op === 'add' ? 'Add the real parts and the imaginary parts:' : 'Subtract the real parts and the imaginary parts:' }, { tex: `(${ctex(z)})${s.op === 'add' ? '+' : '-'}(${ctex(w)})=${ctex(res)}`, result: true }]
      : s.op === 'mul'
        ? [{ tex: `(${ctex(z)})(${ctex(w)})=${tex(z.re * w.re, 4)}${texSign(z.re * w.im)}i${texSign(z.im * w.re)}i${texSign(-z.im * w.im)}\\quad(i^2=-1)` }, { tex: `=${ctex(res)}`, result: true }, { say: `Moduli multiply (${sig(cAbs(z), 3)} × ${sig(cAbs(w), 3)} = ${sig(cAbs(res), 3)}) and arguments add.` }]
        : [{ say: 'Multiply top and bottom by the conjugate of w:' }, { tex: `\\frac{${ctex(z)}}{${ctex(w)}}\\times\\frac{${ctex({ re: w.re, im: -w.im })}}{${ctex({ re: w.re, im: -w.im })}}=\\frac{${ctex(cMul(z, { re: w.re, im: -w.im }))}}{${tex(w.re * w.re + w.im * w.im, 4)}}` }, { tex: `=${ctex(res)}`, result: true }];
  blocks.push({ heading: { add: 'Sum', sub: 'Difference', mul: 'Product', div: 'Quotient' }[s.op as 'add'] ?? 'Result', steps });
  return blocks;
}

function texSign(v: number): string {
  return `${v < 0 ? '-' : '+'}${tex(Math.abs(v), 4)}`;
}

function Argand({ s, set }: { s: State; set: (p: Partial<State>) => void }) {
  const z = { re: s.zr, im: s.zi };
  const w = { re: s.wr, im: s.wi };
  const res = s.op === 'sqrt' ? null : s.op === 'add' ? cAdd(z, w) : s.op === 'sub' ? cSub(z, w) : s.op === 'mul' ? cMul(z, w) : cDiv(z, w);
  const roots = s.op === 'sqrt' ? cSqrt(z) : [];
  const pts = [z, { re: z.re, im: -z.im }, ...(s.op === 'sqrt' ? roots : [w, ...(res ? [res] : [])])];
  const m = Math.max(2, ...pts.map((p) => Math.max(Math.abs(p.re), Math.abs(p.im)))) * 1.2;
  const k = 150 / m;
  const cx = 180;
  const cy = 180;
  const P = (c: Complex): [number, number] => [cx + c.re * k, cy - c.im * k];
  const svg = useRef<SVGSVGElement>(null);
  // The scale is held while dragging: the diagram fits itself to z, and a scale that grew with each move
  // would carry z off to enormous values. A dragged z stays within the sliders' range.
  const held = useRef<number | null>(null);
  const drag = (e: ReactPointerEvent<SVGCircleElement>) => {
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId);
      held.current = k;
    } else if (!(e.buttons & 1)) {
      held.current = null;
      return;
    }
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const scale = held.current ?? k;
    const fit = (v: number) => Math.max(-10, Math.min(10, Math.round(v * 10) / 10));
    set({ zr: fit((pt.x - cx) / scale), zi: fit((cy - pt.y) / scale) });
  };
  const [zx, zy] = P(z);
  const deg = cArg(z) * DEG;
  return (
    <svg ref={svg} className="sim-figure" viewBox="0 0 360 360" role="img" aria-label={`Argand diagram: z = ${ctext(z)}, modulus ${sig(cAbs(z), 3)}, argument ${sig(deg, 3)} degrees${res ? `; the result ${ctext(res)}` : ''}.`} style={{ touchAction: 'none' }}>
      <Arrow x1={10} y1={cy} x2={350} y2={cy} color="var(--ink-3)" width={1} head={6} />
      <Arrow x1={cx} y1={350} x2={cx} y2={10} color="var(--ink-3)" width={1} head={6} />
      <Label x={346} y={cy + 14} anchor="end" size={11} color="var(--ink-3)">Re</Label>
      <Label x={cx + 8} y={16} anchor="start" size={11} color="var(--ink-3)">Im</Label>
      {/* The conjugate, mirrored in the real axis. */}
      <line x1={cx} y1={cy} x2={P({ re: z.re, im: -z.im })[0]} y2={P({ re: z.re, im: -z.im })[1]} stroke={pen(1)} strokeDasharray="4 4" />
      <Label x={P({ re: z.re, im: -z.im })[0] + 8} y={P({ re: z.re, im: -z.im })[1] + 4} anchor="start" size={12} color={pen(1)}>z̄</Label>
      {s.op !== 'sqrt' && (
        <>
          <Arrow x1={cx} y1={cy} x2={P(w)[0]} y2={P(w)[1]} color={pen(3)} width={2} />
          <Label x={P(w)[0] + 8} y={P(w)[1] - 8} anchor="start" size={12} color={pen(3)} weight={600}>w</Label>
        </>
      )}
      {s.op === 'add' && res && (
        <g stroke="var(--ink-3)" strokeDasharray="3 3">
          <line x1={zx} y1={zy} x2={P(res)[0]} y2={P(res)[1]} />
          <line x1={P(w)[0]} y1={P(w)[1]} x2={P(res)[0]} y2={P(res)[1]} />
        </g>
      )}
      {res && (
        <>
          <Arrow x1={cx} y1={cy} x2={P(res)[0]} y2={P(res)[1]} color="var(--accent)" width={2.5} />
          <Label x={P(res)[0] + 8} y={P(res)[1] + 14} anchor="start" size={12} color="var(--accent)" weight={700}>{{ add: 'z + w', sub: 'z − w', mul: 'zw', div: 'z/w' }[s.op as 'add']}</Label>
        </>
      )}
      {roots.map((r, i) => (
        <g key={i}>
          <Arrow x1={cx} y1={cy} x2={P(r)[0]} y2={P(r)[1]} color="var(--accent)" width={2.25} />
          <Label x={P(r)[0] + 8} y={P(r)[1] + 12} anchor="start" size={12} color="var(--accent)" weight={700}>{i === 0 ? '√z' : '−√z'}</Label>
        </g>
      ))}
      <Arrow x1={cx} y1={cy} x2={zx} y2={zy} color={pen(1)} width={2.5} />
      {Math.abs(deg) > 2 && <AngleArc cx={cx} cy={cy} r={26} from={0} to={deg} label="θ" color={pen(2)} labelR={38} />}
      <Label x={(cx + zx) / 2 - 10} y={(cy + zy) / 2 - 10} anchor="end" size={12} color={pen(1)}>{`|z| = ${sig(cAbs(z), 3)}`}</Label>
      <circle cx={zx} cy={zy} r={9} fill="var(--paper)" stroke={pen(1)} strokeWidth={2} style={{ cursor: 'grab' }} onPointerDown={drag} onPointerMove={drag} aria-hidden="true" />
      <Label x={zx + 12} y={zy - 10} anchor="start" size={13} color={pen(1)} weight={700}>z</Label>
    </svg>
  );
}

export function ComplexLab() {
  const [s, set, reset] = useSimState('complex', SPEC);
  const z = { re: s.zr, im: s.zi };
  const w = { re: s.wr, im: s.wi };
  const res = s.op === 'sqrt' ? null : s.op === 'add' ? cAdd(z, w) : s.op === 'sub' ? cSub(z, w) : s.op === 'mul' ? cMul(z, w) : cDiv(z, w);
  return (
    <SimFrame
      id="complex"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Slider label="z: real part, a" value={s.zr} min={-10} max={10} step={0.5} typedMin={-100} typedMax={100} onChange={(zr) => set({ zr })} />
          <Slider label="z: imaginary part, b" value={s.zi} min={-10} max={10} step={0.5} typedMin={-100} typedMax={100} onChange={(zi) => set({ zi })} />
          <Choice label="Operation" value={s.op} onChange={(op) => set({ op })} options={[{ id: 'add', label: 'z + w' }, { id: 'sub', label: 'z − w' }, { id: 'mul', label: 'z × w' }, { id: 'div', label: 'z ÷ w' }, { id: 'sqrt', label: '√z' }]} />
          {s.op !== 'sqrt' && (
            <>
              <Slider label="w: real part" value={s.wr} min={-10} max={10} step={0.5} typedMin={-100} typedMax={100} onChange={(wr) => set({ wr })} />
              <Slider label="w: imaginary part" value={s.wi} min={-10} max={10} step={0.5} typedMin={-100} typedMax={100} onChange={(wi) => set({ wi })} />
            </>
          )}
          <Readouts
            items={[
              ['z', ctext(z)],
              ['|z|', sig(cAbs(z), 4)],
              ['arg z', `${sig(cArg(z) * DEG, 4)}° = ${sig(cArg(z), 4)} rad`],
              ['Conjugate z̄', ctext({ re: z.re, im: -z.im })],
              ['Result', s.op === 'sqrt' ? `±(${ctext(cSqrt(z)[0])})` : res ? ctext(res) : 'undefined (w = 0)'],
            ]}
          />
          <p className="slider-note">Drag z’s tip on the diagram.</p>
        </>
      }
      below={<ShowWorking title="Complex numbers" blocks={working(s)} />}
    >
      <Argand s={s} set={set} />
    </SimFrame>
  );
}

export default ComplexLab;
