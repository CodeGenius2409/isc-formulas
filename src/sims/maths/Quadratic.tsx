// Quadratic equations (v10): the parabola with its roots, vertex, axis of symmetry and y-intercept, the
// discriminant and the nature of the roots, the formula, factorisation (when it factors) and completing
// the square, the sum and product of the roots, and complex roots on an Argand diagram.
import { quadratic } from '../calc/maths';
import { Arrow, Label, pen } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { Graph } from '../kit/Graph';
import { sig, tex, texSub, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Equation, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { a: 1, b: -3, c: 2 },
  limits: { a: [-1000, 1000] as const, b: [-1000, 1000] as const, c: [-1000, 1000] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'two', label: 'Two real roots', note: 'D = 1 > 0: the parabola cuts the x-axis twice, at 1 and 2. It factors as (x − 1)(x − 2).', values: { a: 1, b: -3, c: 2 } },
  { id: 'equal', label: 'Equal roots', note: 'D = 0: the vertex sits on the x-axis, so the two roots are the same, x = 2.', values: { a: 1, b: -4, c: 4 } },
  { id: 'complex', label: 'Complex roots', note: 'D < 0: the parabola never meets the x-axis. The roots −1 ± 2i are conjugates, mirror images in the real axis.', values: { a: 1, b: 2, c: 5 } },
  { id: 'down', label: 'Opening downwards', note: 'a < 0: the parabola opens down, so the vertex is a maximum.', values: { a: -2, b: 4, c: 6 } },
];

const poly = (s: State) => `${s.a === 1 ? '' : s.a === -1 ? '-' : tex(s.a, 4)}x^2${s.b === 0 ? '' : `${s.b < 0 ? '-' : '+'}${Math.abs(s.b) === 1 ? '' : tex(Math.abs(s.b), 4)}x`}${s.c === 0 ? '' : `${s.c < 0 ? '-' : '+'}${tex(Math.abs(s.c), 4)}`}=0`;

function rootTex(re: number, im: number): string {
  if (im === 0) return tex(re, 4);
  return `${re === 0 ? '' : tex(re, 4)}${im < 0 ? '-' : re === 0 ? '' : '+'}${Math.abs(im) === 1 ? '' : tex(Math.abs(im), 4)}i`;
}

function working(s: State): WorkingBlock[] {
  const q = quadratic(s.a, s.b, s.c);
  const blocks: WorkingBlock[] = [];
  blocks.push({
    heading: 'Discriminant',
    steps: [
      { tex: `D=b^2-4ac=${texBase(s.b, 4)}^2-4\\times${texSub(s.a, 4)}\\times${texSub(s.c, 4)}=${tex(q.D, 4)}` },
      { say: q.D > 0 ? 'D > 0: two real, distinct roots.' : q.D === 0 ? 'D = 0: two equal real roots.' : 'D < 0: no real roots; two complex conjugate roots.' },
    ],
  });
  const sq = q.D >= 0 ? `\\sqrt{${tex(q.D, 4)}}` : `\\sqrt{${tex(q.D, 4)}}=${tex(Math.sqrt(-q.D), 4)}i`;
  blocks.push({
    heading: 'By the formula',
    steps: [{ tex: `x=\\frac{-b\\pm\\sqrt{D}}{2a}=\\frac{${tex(-s.b, 4)}\\pm${q.D >= 0 ? `\\sqrt{${tex(q.D, 4)}}` : `${tex(Math.sqrt(-q.D), 4)}i`}}{${tex(2 * s.a, 4)}}` }, ...(q.D < 0 ? [{ tex: sq } as Step] : []), { tex: `x=${rootTex(q.roots[0].re, q.roots[0].im)}\\ \\text{or}\\ ${rootTex(q.roots[1].re, q.roots[1].im)}`, result: true }],
  });
  if (q.factors) {
    const [p1, q1, p2, q2] = q.factors;
    const f = (p: number, c: number) => `(${p === 1 ? '' : p === -1 ? '-' : tex(p, 4)}x${c === 0 ? '' : c < 0 ? `-${tex(-c, 4)}` : `+${tex(c, 4)}`})`;
    blocks.push({ heading: 'By factorisation', steps: [{ tex: `${poly(s).replace('=0', '')}=${f(p1, q1)}${f(p2, q2)}=0` }, { say: 'Either bracket can be zero, which gives the same roots.' }] });
  } else {
    blocks.push({ heading: 'Factorisation', steps: [{ say: 'The roots are not rational (or a, b, c are not whole numbers), so it does not factor neatly: use the formula or complete the square.' }] });
  }
  const h = -s.b / (2 * s.a);
  const k = s.c - (s.b * s.b) / (4 * s.a);
  blocks.push({
    heading: 'By completing the square',
    steps: [
      { tex: `${s.a === 1 ? '' : tex(s.a, 4)}\\left(x^2${s.b / s.a < 0 ? '-' : '+'}${tex(Math.abs(s.b / s.a), 4)}x\\right)${s.c < 0 ? '-' : '+'}${tex(Math.abs(s.c), 4)}=0` },
      { tex: `${s.a === 1 ? '' : tex(s.a, 4)}\\left(x${h > 0 ? '-' : '+'}${tex(Math.abs(h), 4)}\\right)^2${k < 0 ? '-' : '+'}${tex(Math.abs(k), 4)}=0` },
      { tex: `\\left(x${h > 0 ? '-' : '+'}${tex(Math.abs(h), 4)}\\right)^2=${tex(-k / s.a, 4)}` },
      { say: `So the vertex is (${sig(h, 3)}, ${sig(k, 3)}), a ${s.a > 0 ? 'minimum' : 'maximum'}.` },
    ],
  });
  blocks.push({ heading: 'Sum and product of the roots', steps: [{ tex: `\\alpha+\\beta=-\\frac ba=${tex(q.sum, 4)},\\qquad \\alpha\\beta=\\frac ca=${tex(q.product, 4)}` }] });
  return blocks;
}

function Argand({ roots }: { roots: { re: number; im: number }[] }) {
  const m = Math.max(1, ...roots.map((r) => Math.max(Math.abs(r.re), Math.abs(r.im)))) * 1.3;
  const k = 120 / m;
  const cx = 150;
  const cy = 140;
  return (
    <svg className="sim-figure" viewBox="0 0 300 280" role="img" aria-label={`Argand diagram: the roots ${roots.map((r) => `${sig(r.re, 3)} ${r.im < 0 ? 'minus' : 'plus'} ${sig(Math.abs(r.im), 3)} i`).join(' and ')}, mirror images in the real axis.`} style={{ maxWidth: '18rem' }}>
      <Arrow x1={10} y1={cy} x2={290} y2={cy} color="var(--ink-3)" width={1} head={6} />
      <Arrow x1={cx} y1={270} x2={cx} y2={10} color="var(--ink-3)" width={1} head={6} />
      <Label x={286} y={cy + 14} anchor="end" size={11} color="var(--ink-3)">Re</Label>
      <Label x={cx + 8} y={16} anchor="start" size={11} color="var(--ink-3)">Im</Label>
      {roots.map((r, i) => (
        <g key={i}>
          <line x1={cx} y1={cy} x2={cx + r.re * k} y2={cy - r.im * k} stroke={pen(1)} strokeDasharray="4 3" />
          <circle cx={cx + r.re * k} cy={cy - r.im * k} r={5} fill={pen(1)} />
          <Label x={cx + r.re * k + 10} y={cy - r.im * k} anchor="start" size={12} weight={600}>{`${sig(r.re, 3)} ${r.im < 0 ? '−' : '+'} ${sig(Math.abs(r.im), 3)}i`}</Label>
        </g>
      ))}
    </svg>
  );
}

export function Quadratic() {
  const [s, set, reset] = useSimState('quadratic', SPEC);
  const a = s.a === 0 ? 1e-9 : s.a;
  const q = quadratic(a, s.b, s.c);
  const f = (x: number) => a * x * x + s.b * x + s.c;
  const [h, k] = q.vertex;
  const realXs = q.D >= 0 ? q.roots.map((r) => r.re) : [];
  const spanX = Math.max(3, ...realXs.map((x) => Math.abs(x - h) * 1.6), Math.sqrt(Math.abs(10 / a)));
  const x0 = h - spanX;
  const x1 = h + spanX;
  const ys = [f(x0), f(x1), k, s.c, 0];
  const yLo = Math.min(...ys);
  const yHi = Math.max(...ys);
  const pad = (yHi - yLo) * 0.1 + 0.5;
  return (
    <SimFrame
      id="quadratic"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Equation latex={poly({ ...s, a })} />
          <Slider label="a" value={s.a} min={-5} max={5} step={0.5} typedMin={-1000} typedMax={1000} onChange={(v) => set({ a: v })} note={s.a === 0 ? 'With a = 0 it isn’t a quadratic; a tiny a is used to draw it.' : undefined} />
          <Slider label="b" value={s.b} min={-10} max={10} step={0.5} typedMin={-1000} typedMax={1000} onChange={(b) => set({ b })} />
          <Slider label="c" value={s.c} min={-10} max={10} step={0.5} typedMin={-1000} typedMax={1000} onChange={(c) => set({ c })} />
          <Readouts
            items={[
              ['Discriminant D', sig(q.D, 4)],
              ['Nature of the roots', q.nature],
              ['Roots', q.roots.map((r) => (r.im === 0 ? sig(r.re, 4) : `${sig(r.re, 3)} ${r.im < 0 ? '−' : '+'} ${sig(Math.abs(r.im), 3)}i`)).join(',  ')],
              ['Vertex', `(${sig(h, 3)}, ${sig(k, 3)})`],
              ['y-intercept (green point)', sig(s.c, 3)],
              ['Sum, product of roots', `${sig(q.sum, 3)},  ${sig(q.product, 3)}`],
            ]}
          />
        </>
      }
      below={s.a !== 0 && <ShowWorking title="Quadratic equation" blocks={working(s)} />}
    >
      <Graph
        height={300}
        label={`The parabola y = ${sig(a, 3)}x² + ${sig(s.b, 3)}x + ${sig(s.c, 3)}: vertex (${sig(h, 3)}, ${sig(k, 3)}), y-intercept ${sig(s.c, 3)}${realXs.length ? `, crossing the x-axis at ${realXs.map((x) => sig(x, 3)).join(' and ')}` : ', not meeting the x-axis'}.`}
        xName="x"
        model={{
          x: [x0, x1],
          y: [yLo - pad, yHi + pad],
          series: [{ fn: f, color: 'mathematics', label: 'y' }],
          vlines: [{ x: h, label: `x = ${sig(h, 3)}`, color: 'ink-3' }],
          markers: [
            // The vertex's label first; a root's gives way where they crowd (the roots are in the readout).
            { x: h, y: k, label: `vertex (${sig(h, 3)}, ${sig(k, 3)})`, color: 'ink' },
            ...realXs.filter((x, i) => i === 0 || Math.abs(x - realXs[0]) > 1e-9).map((x) => ({ x, y: 0, label: `root ${sig(x, 3)}`, color: 'accent', optional: true })),
            { x: 0, y: s.c, color: 'pencil-3' },
          ].filter((m) => m.x >= x0 && m.x <= x1),
          xLabel: 'x',
          yLabel: 'y',
        }}
      />
      {q.D < 0 && <Argand roots={q.roots} />}
    </SimFrame>
  );
}

export default Quadratic;
