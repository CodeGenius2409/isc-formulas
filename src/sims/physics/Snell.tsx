// Refraction at a plane surface (v10): named media, the angles i and r marked with arcs, arrows on
// every ray, the normal, the partly reflected ray, total internal reflection past the critical angle
// and the grazing ray at it, the speed of light in each medium, and real and apparent depth.
import { apparentDepth, C_LIGHT, refract } from '../calc/optics';
import { AngleArc, Arrow, dir, Label, pen, Sub } from '../kit/Fbd';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, tex, texBase } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider } from '../lib/ui';

const MEDIA = [
  { id: 'air', name: 'Air', n: 1 },
  { id: 'water', name: 'Water', n: 1.33 },
  { id: 'glass', name: 'Glass', n: 1.5 },
  { id: 'diamond', name: 'Diamond', n: 2.42 },
];

const SPEC = {
  defaults: { view: 'ray', n1: 1.5, n2: 1, iDeg: 30, depth: 20 },
  choices: { view: ['ray', 'depth'] as const },
  limits: { n1: [1, 5] as const, n2: [1, 5] as const, iDeg: [0, 89.9] as const, depth: [0.1, 1000] as const },
};
type State = typeof SPEC.defaults;

const crit = (n1: number, n2: number) => (Math.asin(n2 / n1) * 180) / Math.PI;

const PRESETS: Preset<State>[] = [
  { id: 'in', label: 'Air into glass', note: 'Into a denser medium the light slows down and bends towards the normal: r < i.', values: { view: 'ray', n1: 1, n2: 1.5, iDeg: 40 } },
  { id: 'critical', label: 'At the critical angle', note: 'Glass to air at the critical angle, 41.8°: the refracted ray runs along the surface, r = 90°.', values: { view: 'ray', n1: 1.5, n2: 1, iDeg: crit(1.5, 1) } },
  { id: 'tir', label: 'Total internal reflection', note: 'Past the critical angle no light gets out: all of it reflects back into the glass.', values: { view: 'ray', n1: 1.5, n2: 1, iDeg: 50 } },
  { id: 'diamond', label: 'Diamond', note: "Diamond's critical angle is only 24.4°, so light inside it is trapped by total internal reflection again and again: why it sparkles.", values: { view: 'ray', n1: 2.42, n2: 1, iDeg: 30 } },
  { id: 'pool', label: 'A pool looks shallower', note: 'A coin 20 cm under water looks only 15.0 cm deep: apparent depth = real depth ÷ n.', values: { view: 'depth', n1: 1.33, depth: 20 } },
];

function mediumName(n: number): string {
  return MEDIA.find((m) => Math.abs(m.n - n) < 1e-9)?.name ?? 'Medium';
}

function MediumPicker({ label, n, onChange }: { label: string; n: number; onChange: (n: number) => void }) {
  const match = MEDIA.find((m) => Math.abs(m.n - n) < 1e-9);
  return (
    <>
      <Choice label={label} value={match?.id ?? 'other'} onChange={(id) => id !== 'other' && onChange(MEDIA.find((m) => m.id === id)!.n)} options={[...MEDIA.map((m) => ({ id: m.id, label: `${m.name} ${m.n.toFixed(2)}` })), ...(match ? [] : [{ id: 'other', label: `Other ${sig(n, 3)}` }])]} />
      <Slider label={`${label}: refractive index`} value={n} min={1} max={2.5} step={0.01} typedMax={5} onChange={onChange} />
    </>
  );
}

function rayWorking(s: State): WorkingBlock[] {
  const res = refract(s.n1, s.n2, s.iDeg);
  const sinR = (s.n1 * Math.sin((s.iDeg * Math.PI) / 180)) / s.n2;
  const steps: Step[] = [
    { say: "Snell's law at the surface:" },
    { tex: `n_1\\sin i=n_2\\sin r\\ \\Rightarrow\\ \\sin r=\\frac{n_1\\sin i}{n_2}=\\frac{${tex(s.n1, 3)}\\times\\sin ${texBase(s.iDeg, 3)}^\\circ}{${tex(s.n2, 3)}}=${tex(sinR, 4)}` },
  ];
  if (res.tir) steps.push({ say: 'sin r would be more than 1, which is impossible: there is no refracted ray. This is total internal reflection.' });
  else steps.push({ tex: `r=${texBase(res.r!, 3)}^\\circ`, result: true }, { say: s.n2 > s.n1 ? 'Into a denser medium: the ray bends towards the normal.' : s.n2 < s.n1 ? 'Into a rarer medium: the ray bends away from the normal.' : 'The same index on both sides: the ray goes straight on.' });
  const blocks: WorkingBlock[] = [{ heading: 'Angle of refraction', steps }];
  if (res.critical != null) {
    blocks.push({
      heading: 'Critical angle',
      steps: [
        { say: 'Going from the denser to the rarer medium, r reaches 90° when i is the critical angle:' },
        { tex: `\\sin i_c=\\frac{n_2}{n_1}=\\frac{${tex(s.n2, 3)}}{${tex(s.n1, 3)}}\\ \\Rightarrow\\ i_c=${texBase(res.critical, 3)}^\\circ`, result: true },
        { say: res.tir ? `Here i = ${sig(s.iDeg, 3)}° is more than the critical angle, so the light is totally internally reflected.` : res.grazing ? 'Here i is the critical angle: the refracted ray grazes along the surface.' : `Here i = ${sig(s.iDeg, 3)}° is less than the critical angle, so some light gets out.` },
      ],
    });
  }
  blocks.push({
    heading: 'Speed of light in each medium',
    steps: [
      { tex: `v_1=\\frac{c}{n_1}=\\frac{3\\times10^8}{${tex(s.n1, 3)}}=${tex(C_LIGHT / s.n1, 3)}\\ \\text{m s}^{-1},\\qquad v_2=\\frac{c}{n_2}=${tex(C_LIGHT / s.n2, 3)}\\ \\text{m s}^{-1}` },
    ],
  });
  return blocks;
}

function RayFigure({ s }: { s: State }) {
  const res = refract(s.n1, s.n2, s.iDeg);
  const cx = 180;
  const cy = 150;
  const L = 125;
  const at = (angle: number, len = L): [number, number] => {
    const [dx, dy] = dir(angle);
    return [cx + dx * len, cy + dy * len];
  };
  const src = at(90 + s.iDeg);
  const refl = at(90 - s.iDeg);
  const refr = res.r != null ? at(res.r - 90) : null;
  const mid = (a: [number, number], b: [number, number], f: number): [number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  /** A short arrow at the middle of a ray, pointing along it. */
  const head = (a: [number, number], b: [number, number], color: string) => {
    const p = mid(a, b, 0.45);
    const q = mid(a, b, 0.58);
    return <Arrow x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} color={color} width={0.01} head={9} />;
  };
  const reflStrength = res.tir ? 1 : 0.45;
  const denser = s.n1 > s.n2;
  return (
    <svg className="sim-figure" viewBox="0 0 360 300" role="img" aria-label={`${mediumName(s.n1)} above, n = ${sig(s.n1, 3)}; ${mediumName(s.n2)} below, n = ${sig(s.n2, 3)}. The ray meets the surface at ${sig(s.iDeg, 3)} degrees to the normal; ${res.tir ? 'it is totally internally reflected' : res.grazing ? 'it refracts along the surface' : `it refracts at ${sig(res.r!, 3)} degrees`}.`}>
      <rect x={0} y={0} width={360} height={cy} fill={denser ? pen(1) : 'transparent'} fillOpacity={denser ? 0.08 : 0} />
      <rect x={0} y={cy} width={360} height={300 - cy} fill={!denser && s.n2 > s.n1 ? pen(1) : 'transparent'} fillOpacity={s.n2 > s.n1 ? 0.08 : 0} />
      <line x1={0} y1={cy} x2={360} y2={cy} stroke="var(--ink)" strokeWidth={1.5} />
      <Label x={8} y={16} anchor="start" size={12} weight={700}>{`${mediumName(s.n1)}, n₁ = ${sig(s.n1, 3)}`}</Label>
      <Label x={8} y={cy + 18} anchor="start" size={12} weight={700}>{`${mediumName(s.n2)}, n₂ = ${sig(s.n2, 3)}`}</Label>
      {/* The normal. */}
      <line x1={cx} y1={18} x2={cx} y2={282} stroke="var(--ink-3)" strokeDasharray="5 4" />
      <Label x={cx + 4} y={14} anchor="start" size={11} color="var(--ink-3)">normal</Label>
      {/* The critical angle, when there is one. */}
      {res.critical != null && Math.abs(s.iDeg - res.critical) > 1.5 && (
        <g>
          <line x1={cx} y1={cy} x2={at(90 + res.critical, 110)[0]} y2={at(90 + res.critical, 110)[1]} stroke="var(--ink-3)" strokeDasharray="2 4" />
          <Label x={at(90 + res.critical, 118)[0] - 4} y={at(90 + res.critical, 118)[1]} anchor="end" size={11} color="var(--ink-3)"><>i<Sub>c</Sub> = {sig(res.critical, 3)}°</></Label>
        </g>
      )}
      {/* Incident ray. */}
      <line x1={src[0]} y1={src[1]} x2={cx} y2={cy} stroke="var(--accent)" strokeWidth={2.25} />
      {head(src, [cx, cy], 'var(--accent)')}
      {/* Reflected ray: faint when some light gets through, full strength at TIR. */}
      <g opacity={reflStrength}>
        <line x1={cx} y1={cy} x2={refl[0]} y2={refl[1]} stroke="var(--accent)" strokeWidth={res.tir ? 2.25 : 1.5} />
        {head([cx, cy], refl, 'var(--accent)')}
      </g>
      {/* Refracted ray. */}
      {refr && (
        <g>
          <line x1={cx} y1={cy} x2={refr[0]} y2={refr[1]} stroke="var(--accent)" strokeWidth={2.25} />
          {head([cx, cy], refr, 'var(--accent)')}
        </g>
      )}
      <AngleArc cx={cx} cy={cy} r={42} from={90} to={90 + s.iDeg} label="i" color={pen(2)} labelR={54} />
      <AngleArc cx={cx} cy={cy} r={30} from={90 - s.iDeg} to={90} label="i" color="var(--ink-3)" labelR={40} />
      {res.r != null && !res.grazing && <AngleArc cx={cx} cy={cy} r={42} from={-90} to={res.r - 90} label="r" color={pen(4)} labelR={54} />}
      {res.grazing && <Label x={cx + 90} y={cy - 10} size={12} color={pen(4)} weight={700}>r = 90°: grazing</Label>}
      <Label x={352} y={288} anchor="end" size={12} color="var(--ink-2)" mono>
        {`i = ${sig(s.iDeg, 3)}°${res.r != null ? `,  r = ${sig(res.r, 3)}°` : ''}`}
      </Label>
      {res.tir && (
        <Label x={cx + 40} y={cy + 50} anchor="start" size={14} color="var(--accent)" weight={700}>
          TIR: i &gt; i<Sub>c</Sub>
        </Label>
      )}
    </svg>
  );
}

function DepthFigure({ s }: { s: State }) {
  const { apparent } = apparentDepth(s.depth, s.n1);
  const surface = 60;
  const scale = 180 / Math.max(s.depth, 1e-9);
  const yO = surface + s.depth * scale;
  const yI = surface + apparent * scale;
  const ox = 180;
  // Two rays close to the normal, exaggerated so they can be seen.
  const spread = 34;
  const rays = [-1, 1].map((side) => {
    const hx = ox + side * spread;
    const iRad = Math.atan(spread / (yO - surface));
    const rRad = Math.asin(Math.min(1, s.n1 * Math.sin(iRad)));
    const len = 48;
    return { hx, ex: hx + side * len * Math.sin(rRad), ey: surface - len * Math.cos(rRad), side };
  });
  return (
    <svg className="sim-figure" viewBox="0 0 360 290" role="img" aria-label={`An object ${sig(s.depth, 3)} centimetres deep in a medium of refractive index ${sig(s.n1, 3)} appears to be ${sig(apparent, 3)} centimetres deep.`}>
      <rect x={20} y={surface} width={320} height={204} fill={pen(1)} fillOpacity={0.1} />
      <line x1={20} y1={surface} x2={340} y2={surface} stroke="var(--ink)" strokeWidth={1.5} />
      <Label x={26} y={surface + 16} anchor="start" size={12} weight={700}>{`${mediumName(s.n1)}, n = ${sig(s.n1, 3)}`}</Label>
      <Label x={26} y={surface - 14} anchor="start" size={12} weight={700}>Air</Label>
      {rays.map((r) => (
        <g key={r.side}>
          <line x1={ox} y1={yO} x2={r.hx} y2={surface} stroke="var(--accent)" strokeWidth={2} />
          <line x1={r.hx} y1={surface} x2={r.ex} y2={r.ey} stroke="var(--accent)" strokeWidth={2} />
          <Arrow x1={r.hx + (r.ex - r.hx) * 0.4} y1={surface + (r.ey - surface) * 0.4} x2={r.hx + (r.ex - r.hx) * 0.6} y2={surface + (r.ey - surface) * 0.6} color="var(--accent)" width={0.01} head={8} />
          <line x1={r.hx} y1={surface} x2={ox} y2={yI} stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 4" />
        </g>
      ))}
      <circle cx={ox} cy={yO} r={5} fill="var(--ink)" />
      <Label x={ox + 10} y={yO} anchor="start" size={12} weight={700}>O (object)</Label>
      <circle cx={ox} cy={yI} r={4} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
      <Label x={ox + 10} y={yI} anchor="start" size={12} color="var(--ink-2)">I (image)</Label>
      {/* Real and apparent depth, on the left. */}
      <line x1={90} y1={surface} x2={90} y2={yO} stroke={pen(2)} />
      <Label x={84} y={(surface + yO) / 2 + 14} anchor="end" size={11} color={pen(2)}>{`real ${sig(s.depth, 3)} cm`}</Label>
      <line x1={110} y1={surface} x2={110} y2={yI} stroke={pen(4)} />
      <Label x={116} y={(surface + yI) / 2} anchor="start" size={11} color={pen(4)}>{`apparent ${sig(apparent, 3)} cm`}</Label>
      <Label x={180} y={284} size={11} color="var(--ink-3)">Seen from above, near the normal (angles exaggerated).</Label>
    </svg>
  );
}

function depthWorking(s: State): WorkingBlock[] {
  const { apparent, shift } = apparentDepth(s.depth, s.n1);
  return [
    {
      heading: 'Real and apparent depth',
      steps: [
        { say: 'Seen from above, near the normal, the rays from the object bend away from the normal as they leave, so they seem to come from a point nearer the surface:' },
        { tex: `n=\\frac{\\text{real depth}}{\\text{apparent depth}}\\ \\Rightarrow\\ \\text{apparent depth}=\\frac{${tex(s.depth, 4)}}{${tex(s.n1, 3)}}=${tex(apparent, 3)}\\ \\text{cm}`, result: true },
        { tex: `\\text{shift}=\\text{real}-\\text{apparent}=${tex(s.depth, 4)}\\left(1-\\frac1{${tex(s.n1, 3)}}\\right)=${tex(shift, 3)}\\ \\text{cm}` },
      ],
    },
  ];
}

export function Snell() {
  const [s, set, reset] = useSimState('snell', SPEC);
  const res = refract(s.n1, s.n2, s.iDeg);
  const ray = s.view === 'ray';
  return (
    <SimFrame
      id="snell"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Show" value={s.view} onChange={(view) => set({ view })} options={[{ id: 'ray', label: 'A ray at the surface' }, { id: 'depth', label: 'Real and apparent depth' }]} />
          {ray ? (
            <>
              <MediumPicker label="Upper medium" n={s.n1} onChange={(n1) => set({ n1 })} />
              <MediumPicker label="Lower medium" n={s.n2} onChange={(n2) => set({ n2 })} />
              <Slider label="Angle of incidence, i" value={s.iDeg} min={0} max={89} step={0.5} typedMax={89.9} unit="°" onChange={(iDeg) => set({ iDeg })} marks={res.critical != null ? [{ value: res.critical, label: 'critical' }] : undefined} />
              <Readouts
                items={[
                  ['Angle of refraction r', res.tir ? 'none: total internal reflection' : `${sig(res.r!, 3)}°`],
                  [<>Critical angle i<sub>c</sub></>, res.critical == null ? 'none (needs n₁ > n₂)' : `${sig(res.critical, 3)}°`],
                  ['Speed in the upper medium', `${sig(C_LIGHT / s.n1, 3)} m/s`],
                  ['Speed in the lower medium', `${sig(C_LIGHT / s.n2, 3)} m/s`],
                ]}
              />
            </>
          ) : (
            <>
              <MediumPicker label="Liquid or glass" n={s.n1} onChange={(n1) => set({ n1 })} />
              <Slider label="Real depth" value={s.depth} min={1} max={100} typedMin={0.1} typedMax={1000} unit="cm" onChange={(depth) => set({ depth })} />
              <Readouts items={[['Apparent depth', `${sig(apparentDepth(s.depth, s.n1).apparent, 3)} cm`], ['It seems raised by', `${sig(apparentDepth(s.depth, s.n1).shift, 3)} cm`]]} />
            </>
          )}
        </>
      }
      below={<ShowWorking title={ray ? 'Refraction' : 'Real and apparent depth'} blocks={ray ? rayWorking(s) : depthWorking(s)} />}
    >
      {ray ? <RayFigure s={s} /> : <DepthFigure s={s} />}
    </SimFrame>
  );
}

export default Snell;
