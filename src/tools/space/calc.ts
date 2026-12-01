// The calculations, each worked as an ISC answer and each returning what to draw in the view: the
// shortest-distance segment, a foot, an image, a point of intersection.
import type { Step } from '../shared/Working';
import { add, cartesianLineTex, cross, dec, dot, isZ, isZero, norm2, num, nv, over, parallel, planeTex, planeText, pointOnLine, ptTex, ptText, q, qTex, qText, scale, sqrtQ, sub, surdTex, surdText, surdValue, vecTex, vecText, Z, type Line, type Plane, type Q, type V } from './geom';

export interface Mark {
  /** A line is `at` + λ`to`; a plane has normal `at` and constant `value`. */
  kind: 'point' | 'segment' | 'arrow' | 'arc' | 'line' | 'plane';
  at: [number, number, number];
  value?: number;
  to?: [number, number, number];
  /** For an arc: the second direction. */
  to2?: [number, number, number];
  label?: string;
}

export interface CalcResult {
  title: string;
  steps: Step[];
  /** The answer in a line, for the summary and the live region. */
  answer: string;
  marks: Mark[];
}

const deg = (rad: number) => `${dec((rad * 180) / Math.PI, 2)}°`;

/** c₀ + c₁λ as a student writes it: 5 + λ, 3 − 2λ, −λ. */
function linTex(c0: Q, c1: Q): string {
  const k = c1.abs().equals(q(1)) ? '' : qTex(c1.abs());
  const lam = isZ(c1) ? '' : `${k}\\lambda`;
  if (isZ(c0)) return isZ(c1) ? '0' : `${c1.s < 0n ? '-' : ''}${lam}`;
  return isZ(c1) ? qTex(c0) : `${qTex(c0)}${c1.s < 0n ? '-' : '+'}${lam}`;
}

function exactLine(s: { c: Q; s: bigint }, unit = ''): { tex: string; text: string } {
  const v = surdValue(s);
  const exactIsDecimal = s.s === 1n && s.c.d === 1n;
  return { tex: `${surdTex(s)}${exactIsDecimal ? '' : `\\ (\\approx ${dec(v)})`}${unit ? `\\text{ ${unit}}` : ''}`, text: `${surdText(s)}${exactIsDecimal ? '' : ` (≈ ${dec(v)})`}${unit ? ` ${unit}` : ''}` };
}

const vecName = (name: string) => `\\vec{${name}}`;

/** Direction ratios and cosines, with l² + m² + n² = 1 as a check. */
export function directionCosines(b: V, name: string): CalcResult {
  const n2 = norm2(b);
  const mag = sqrtQ(n2);
  const cos = b.map((c) => over(c, n2));
  return {
    title: `Direction ratios and direction cosines of ${name}`,
    steps: [
      { say: 'Direction ratios:', tex: `a,\\ b,\\ c=${b.map(qTex).join(',\\ ')}`, text: `a, b, c = ${b.map(qText).join(', ')}` },
      { say: 'Its length:', tex: `\\sqrt{a^2+b^2+c^2}=\\sqrt{${b.map((c) => `(${qTex(c)})^2`).join('+')}}=${surdTex(mag)}` },
      { say: 'Direction cosines, each ratio over the length:', tex: `l,\\ m,\\ n=${cos.map((c) => surdTex(c)).join(',\\ ')}`, text: `l, m, n = ${cos.map(surdText).join(', ')}`, result: true },
      { say: 'Check:', tex: `l^2+m^2+n^2=${b.map((c) => qTex(c.mul(c).div(n2))).join('+')}=1`, text: 'l² + m² + n² = 1 ✓' },
    ],
    answer: `l, m, n = ${cos.map(surdText).join(', ')}`,
    marks: [],
  };
}

/** The angle between two lines, two planes, or a line and a plane. */
export function angleBetween(kind: 'lines' | 'planes' | 'line-plane', u: V, w: V, names: [string, string]): CalcResult {
  const d = dot(u, w);
  const n2 = norm2(u).mul(norm2(w));
  const value = over(d.abs(), n2);
  const ratio = surdValue(value);
  const theta = kind === 'line-plane' ? Math.asin(Math.min(1, ratio)) : Math.acos(Math.min(1, ratio));
  const fn = kind === 'line-plane' ? '\\sin' : '\\cos';
  const what = kind === 'lines' ? 'the directions b₁ and b₂' : kind === 'planes' ? 'the normals n₁ and n₂' : 'the line’s direction b and the plane’s normal n';
  const [p, r] = kind === 'lines' ? ['b_1', 'b_2'] : kind === 'planes' ? ['n_1', 'n_2'] : ['b', 'n'];
  const perpendicular = isZ(d);
  return {
    title: `The angle between ${names[0]} and ${names[1]}`,
    steps: [
      { say: `Use ${what}:`, tex: `${vecName(p)}=${vecTex(u)},\\quad ${vecName(r)}=${vecTex(w)}` },
      { say: kind === 'line-plane' ? 'The angle θ between a line and a plane satisfies' : 'The angle θ satisfies', tex: `${fn}\\theta=\\frac{|${vecName(p)}\\cdot ${vecName(r)}|}{|${vecName(p)}|\\,|${vecName(r)}|}` },
      { tex: `=\\frac{|${qTex(d)}|}{\\sqrt{${qTex(norm2(u))}}\\sqrt{${qTex(norm2(w))}}}=${surdTex(value)}` },
      {
        say: 'So',
        tex: perpendicular ? (kind === 'line-plane' ? '\\theta=0,\\ \\text{the line is parallel to the plane}' : '\\theta=90^\\circ') : `\\theta=${kind === 'line-plane' ? '\\sin' : '\\cos'}^{-1}\\left(${surdTex(value)}\\right)\\approx ${deg(theta)}`,
        text: perpendicular ? (kind === 'line-plane' ? 'θ = 0: the line is parallel to the plane' : 'θ = 90°') : `θ = ${kind === 'line-plane' ? 'sin' : 'cos'}⁻¹(${surdText(value)}) ≈ ${deg(theta)}`,
        result: true,
      },
    ],
    answer: perpendicular ? (kind === 'line-plane' ? 'Parallel to the plane' : 'θ = 90°: perpendicular') : `θ = ${kind === 'line-plane' ? 'sin' : 'cos'}⁻¹(${surdText(value)}) ≈ ${deg(theta)}`,
    marks: angleMarks(u, w, kind),
  };
}

/** Shortest distance between two lines: skew, parallel, or meeting. */
export function shortestDistance(l1: Line, l2: Line, names: [string, string]): CalcResult {
  const w = sub(l2.a, l1.a);
  const c = cross(l1.b, l2.b);
  const head: Step[] = [{ say: `Write the lines as r = a + λb:`, tex: `\\vec{a}_1=${vecTex(l1.a)},\\ \\vec{b}_1=${vecTex(l1.b)};\\quad \\vec{a}_2=${vecTex(l2.a)},\\ \\vec{b}_2=${vecTex(l2.b)}` }];
  if (isZero(c)) {
    // Parallel: d = |b × (a₂ − a₁)| / |b| = √(|b × (a₂ − a₁)|² / |b|²), exactly.
    const k = cross(w, l1.b);
    const exactDist = sqrtQ(norm2(k).div(norm2(l1.b)));
    // Feet: drop from a₁ onto line 2.
    const t = dot(sub(l1.a, l2.a), l2.b).div(norm2(l2.b));
    const foot = pointOnLine(l2, t);
    const line = exactLine(exactDist, 'units');
    return {
      title: `The distance between the parallel lines ${names[0]} and ${names[1]}`,
      steps: [
        ...head,
        { say: `b₁ × b₂ = 0, so the lines are parallel${isZero(k) ? ', and in fact the same line' : ''}. For parallel lines,` },
        { tex: `d=\\frac{|\\vec{b}\\times(\\vec{a}_2-\\vec{a}_1)|}{|\\vec{b}|}` },
        { tex: `\\vec{a}_2-\\vec{a}_1=${vecTex(w)},\\quad \\vec{b}\\times(\\vec{a}_2-\\vec{a}_1)=${vecTex(cross(l1.b, w))}` },
        { tex: `d=\\frac{\\sqrt{${qTex(norm2(k))}}}{\\sqrt{${qTex(norm2(l1.b))}}}=${line.tex}`, text: `d = ${line.text}`, result: true },
      ],
      answer: isZero(k) ? 'The lines coincide' : `Parallel; d = ${line.text}`,
      marks: isZero(k) ? [] : [{ kind: 'segment', at: nv(l1.a), to: nv(foot), label: 'd' }, { kind: 'point', at: nv(l1.a) }, { kind: 'point', at: nv(foot) }],
    };
  }
  const top = dot(w, c);
  const sd = over(top.abs(), norm2(c));
  // Feet of the common perpendicular, from the two closest-point equations.
  const A = norm2(l1.b);
  const B = dot(l1.b, l2.b);
  const C = norm2(l2.b);
  const wv = sub(l1.a, l2.a);
  const D = dot(l1.b, wv);
  const E = dot(l2.b, wv);
  const den = A.mul(C).sub(B.mul(B));
  const s = B.mul(E).sub(C.mul(D)).div(den);
  const t = A.mul(E).sub(B.mul(D)).div(den);
  const p1 = pointOnLine(l1, s);
  const p2 = pointOnLine(l2, t);
  const steps: Step[] = [
    ...head,
    { say: 'The shortest distance is', tex: `d=\\left|\\frac{(\\vec{a}_2-\\vec{a}_1)\\cdot(\\vec{b}_1\\times\\vec{b}_2)}{|\\vec{b}_1\\times\\vec{b}_2|}\\right|` },
    { tex: `\\vec{a}_2-\\vec{a}_1=${vecTex(w)}` },
    { tex: `\\vec{b}_1\\times\\vec{b}_2=\\begin{vmatrix}\\hat{i}&\\hat{j}&\\hat{k}\\\\${l1.b.map(qTex).join('&')}\\\\${l2.b.map(qTex).join('&')}\\end{vmatrix}=${vecTex(c)}` },
    { tex: `(\\vec{a}_2-\\vec{a}_1)\\cdot(\\vec{b}_1\\times\\vec{b}_2)=${w.map((x, i) => `(${qTex(x)})(${qTex(c[i])})`).join('+')}=${qTex(top)}` },
    { tex: `|\\vec{b}_1\\times\\vec{b}_2|=\\sqrt{${qTex(norm2(c))}}` },
  ];
  if (isZ(top)) {
    steps.push({ say: 'The distance is 0, so the lines intersect. Where:', tex: `${ptTex(p1)}`, text: `They meet at ${ptText(p1)}`, result: true });
    return { title: `${names[0]} and ${names[1]}`, steps, answer: `They intersect at ${ptText(p1)}`, marks: [{ kind: 'point', at: nv(p1), label: 'meet' }] };
  }
  const line = exactLine(sd, 'units');
  steps.push({ tex: `d=\\frac{${qTex(top.abs())}}{\\sqrt{${qTex(norm2(c))}}}=${line.tex}`, text: `d = ${line.text}`, result: true });
  steps.push({ say: `The lines are skew. The common perpendicular meets ${names[0]} at ${ptText(p1)} and ${names[1]} at ${ptText(p2)}.` });
  return {
    title: `The shortest distance between ${names[0]} and ${names[1]}`,
    steps,
    answer: `Skew; shortest distance ${line.text}`,
    marks: [
      { kind: 'segment', at: nv(p1), to: nv(p2), label: 'SD' },
      { kind: 'point', at: nv(p1) },
      { kind: 'point', at: nv(p2) },
    ],
  };
}

/** Whether two lines lie in one plane, and that plane. */
export function coplanar(l1: Line, l2: Line, names: [string, string]): CalcResult {
  const w = sub(l2.a, l1.a);
  const c = cross(l1.b, l2.b);
  const t = dot(w, c);
  const steps: Step[] = [
    { say: 'The lines are coplanar when', tex: `(\\vec{a}_2-\\vec{a}_1)\\cdot(\\vec{b}_1\\times\\vec{b}_2)=0` },
    { tex: `\\begin{vmatrix}${w.map(qTex).join('&')}\\\\${l1.b.map(qTex).join('&')}\\\\${l2.b.map(qTex).join('&')}\\end{vmatrix}=${qTex(t)}` },
  ];
  if (!isZ(t)) {
    steps.push({ say: `It isn't 0, so ${names[0]} and ${names[1]} are not coplanar: they are skew.`, result: true });
    return { title: `Are ${names[0]} and ${names[1]} coplanar?`, steps, answer: 'Not coplanar (skew)', marks: [] };
  }
  const n = isZero(c) ? cross(l1.b, w) : c;
  if (isZero(n)) {
    steps.push({ say: 'The lines are the same line, so any plane containing it will do.', result: true });
    return { title: `Are ${names[0]} and ${names[1]} coplanar?`, steps, answer: 'The same line', marks: [] };
  }
  const d = dot(n, l1.a);
  steps.push({ say: `It is 0, so they are coplanar. The plane through ${ptText(l1.a)} with normal ${isZero(c) ? 'b × (a₂ − a₁)' : 'b₁ × b₂'} = ${vecText(n)}:`, tex: planeTex(n, d), text: planeText(n, d), result: true });
  return { title: `Are ${names[0]} and ${names[1]} coplanar?`, steps, answer: `Coplanar, in ${planeText(n, d)}`, marks: [] };
}

/** Distance from a point to a plane, the foot of the perpendicular, and the image of the point. */
export function pointPlane(p: V, pl: Plane, names: [string, string]): CalcResult {
  const k = dot(pl.n, p).sub(pl.d);
  const n2 = norm2(pl.n);
  const dist = over(k.abs(), n2);
  const t = k.div(n2);
  const foot = sub(p, scale(t, pl.n));
  const image = sub(p, scale(t.mul(q(2)), pl.n));
  const line = exactLine(dist, 'units');
  const steps: Step[] = [
    { say: 'The distance of a point (x₁, y₁, z₁) from ax + by + cz = d is', tex: `\\frac{|ax_1+by_1+cz_1-d|}{\\sqrt{a^2+b^2+c^2}}` },
    { tex: `=\\frac{|${pl.n.map((c, i) => `(${qTex(c)})(${qTex(p[i])})`).join('+')}-(${qTex(pl.d)})|}{\\sqrt{${qTex(n2)}}}=${line.tex}`, text: `distance = ${line.text}`, result: true },
  ];
  if (isZ(k)) {
    steps.push({ say: `${names[0]} lies on the plane, so it is its own foot and image.` });
    return { title: `${names[0]} and the plane ${names[1]}`, steps, answer: `${names[0]} lies on the plane`, marks: [] };
  }
  steps.push({ say: 'The perpendicular from the point runs along the normal:', tex: `\\vec{r}=${vecTex(p)}+\\lambda(${vecTex(pl.n)})` });
  steps.push({ say: 'It meets the plane where', tex: `${linTex(dot(pl.n, p), n2)}=${qTex(pl.d)}\\ \\Rightarrow\\ \\lambda=${qTex(t.neg())}` });
  steps.push({ say: 'Foot of the perpendicular:', tex: `N=${ptTex(foot)}`, text: `Foot N = ${ptText(foot)}`, result: true });
  steps.push({ say: 'The image is as far beyond N as the point is before it, λ doubled:', tex: `${names[0]}'=${ptTex(image)}`, text: `Image ${names[0]}′ = ${ptText(image)}`, result: true });
  return {
    title: `${names[0]} and the plane ${names[1]}`,
    steps,
    answer: `Distance ${line.text}; foot ${ptText(foot)}; image ${ptText(image)}`,
    marks: [
      { kind: 'segment', at: nv(p), to: nv(image) },
      { kind: 'point', at: nv(foot), label: 'N' },
      { kind: 'point', at: nv(image), label: `${names[0]}′` },
    ],
  };
}

/** Distance from a point to a line, and the foot of the perpendicular. */
export function pointLine(p: V, l: Line, names: [string, string]): CalcResult {
  const t = dot(sub(p, l.a), l.b).div(norm2(l.b));
  const foot = pointOnLine(l, t);
  const pf = sub(p, foot);
  const dist = sqrtQ(norm2(pf));
  const line = exactLine(dist, 'units');
  return {
    title: `${names[0]} and the line ${names[1]}`,
    steps: [
      { say: 'Any point of the line is', tex: `N=${ptTex(l.a)}+\\lambda${ptTex(l.b)}` },
      { say: 'PN is perpendicular to the line when PN · b = 0:', tex: `\\left(${vecTex(sub(l.a, p))}+\\lambda(${vecTex(l.b)})\\right)\\cdot(${vecTex(l.b)})=0` },
      { tex: `${linTex(dot(sub(l.a, p), l.b), norm2(l.b))}=0\\ \\Rightarrow\\ \\lambda=${qTex(t)}` },
      { say: 'Foot of the perpendicular:', tex: `N=${ptTex(foot)}`, text: `Foot N = ${ptText(foot)}`, result: true },
      { say: 'Distance:', tex: `PN=\\sqrt{${pf.map((c) => `(${qTex(c)})^2`).join('+')}}=${line.tex}`, text: `PN = ${line.text}`, result: true },
    ],
    answer: `Foot ${ptText(foot)}; distance ${line.text}`,
    marks: isZero(pf) ? [] : [{ kind: 'segment', at: nv(p), to: nv(foot) }, { kind: 'point', at: nv(foot), label: 'N' }],
  };
}

/** Where a line meets a plane, or that it is parallel to it or lies in it. */
export function linePlane(l: Line, pl: Plane, names: [string, string]): CalcResult {
  const nb = dot(pl.n, l.b);
  const na = dot(pl.n, l.a);
  const steps: Step[] = [
    { say: 'A point of the line is', tex: `${ptTex(l.a)}+\\lambda${ptTex(l.b)}` },
    { say: 'Substituting in the plane:', tex: `${linTex(na, nb)}=${qTex(pl.d)}` },
  ];
  if (isZ(nb)) {
    const inside = na.equals(pl.d);
    steps.push({ say: inside ? 'This holds for every λ, so the line lies in the plane.' : 'No λ satisfies this, so the line is parallel to the plane and never meets it.', result: true });
    return { title: `${names[0]} and ${names[1]}`, steps, answer: inside ? 'The line lies in the plane' : 'Parallel: they never meet', marks: [] };
  }
  const t = pl.d.sub(na).div(nb);
  const p = pointOnLine(l, t);
  steps.push({ tex: `\\lambda=${qTex(t)}` });
  steps.push({ say: 'They meet at', tex: ptTex(p), text: `They meet at ${ptText(p)}`, result: true });
  return { title: `Where ${names[0]} meets ${names[1]}`, steps, answer: `Meets at ${ptText(p)}`, marks: [{ kind: 'point', at: nv(p), label: 'meet' }] };
}

/** The line where two planes meet. */
export function planesLine(p1: Plane, p2: Plane, names: [string, string]): CalcResult {
  const b = cross(p1.n, p2.n);
  if (isZero(b)) {
    const same = parallel(p1.n, p2.n) && p1.d.mul(p2.n.find((x) => !isZ(x))!).equals(p2.d.mul(p1.n.find((x) => !isZ(x))!));
    return { title: `${names[0]} and ${names[1]}`, steps: [{ say: same ? 'The planes are the same plane.' : 'The normals are parallel, so the planes are parallel and don’t meet.', result: true }], answer: same ? 'The same plane' : 'Parallel planes', marks: [] };
  }
  // A point: set the coordinate whose direction component is largest to 0, and solve the other two.
  const k = [0, 1, 2].sort((i, j) => Math.abs(num(b[j])) - Math.abs(num(b[i])))[0];
  const [u, w] = [0, 1, 2].filter((i) => i !== k);
  const det = p1.n[u].mul(p2.n[w]).sub(p1.n[w].mul(p2.n[u]));
  const xu = p1.d.mul(p2.n[w]).sub(p2.d.mul(p1.n[w])).div(det);
  const xw = p1.n[u].mul(p2.d).sub(p2.n[u].mul(p1.d)).div(det);
  const a: V = [Z, Z, Z];
  a[u] = xu;
  a[w] = xw;
  const axis = 'xyz'[k];
  return {
    title: `The line where ${names[0]} and ${names[1]} meet`,
    steps: [
      { say: 'Its direction is perpendicular to both normals:', tex: `\\vec{b}=\\vec{n}_1\\times\\vec{n}_2=${vecTex(b)}` },
      { say: `A point on it: put ${axis} = 0 and solve the two equations:`, tex: ptTex(a) },
      { say: 'So the line is', tex: `\\vec{r}=${vecTex(a)}+\\lambda(${vecTex(b)}),\\quad ${cartesianLineTex(a, b)}`, text: `r = ${vecText(a)} + λ${vecText(b)}`, result: true },
    ],
    answer: `r = ${ptText(a)} + λ${ptText(b)}`,
    marks: [{ kind: 'point', at: nv(a) }],
  };
}

/** Dot and cross products, areas from the cross product, and projections. */
export function vectorBasics(a: V, b: V, names: [string, string]): CalcResult {
  const d = dot(a, b);
  const c = cross(a, b);
  const area = sqrtQ(norm2(c));
  const tri = { c: area.c.div(q(2)), s: area.s };
  const proj = over(d, norm2(b));
  const vproj = scale(d.div(norm2(b)), b);
  const [A, B] = names;
  const ar = exactLine(area, 'square units');
  const tr = exactLine(tri, 'square units');
  const pr = exactLine(proj);
  return {
    title: `${A} and ${B}`,
    steps: [
      { say: 'Dot product:', tex: `\\vec{${A}}\\cdot\\vec{${B}}=${a.map((x, i) => `(${qTex(x)})(${qTex(b[i])})`).join('+')}=${qTex(d)}`, text: `${A}·${B} = ${qText(d)}`, result: true },
      { say: 'Cross product:', tex: `\\vec{${A}}\\times\\vec{${B}}=\\begin{vmatrix}\\hat{i}&\\hat{j}&\\hat{k}\\\\${a.map(qTex).join('&')}\\\\${b.map(qTex).join('&')}\\end{vmatrix}=${vecTex(c)}`, text: `${A}×${B} = ${vecText(c)}`, result: true },
      { say: 'Area of the parallelogram on them:', tex: `|\\vec{${A}}\\times\\vec{${B}}|=\\sqrt{${qTex(norm2(c))}}=${ar.tex}`, text: `Parallelogram: ${ar.text}` },
      { say: 'Area of the triangle on them, half of that:', tex: `\\tfrac{1}{2}|\\vec{${A}}\\times\\vec{${B}}|=${tr.tex}`, text: `Triangle: ${tr.text}` },
      { say: `Projection of ${A} on ${B}:`, tex: `\\frac{\\vec{${A}}\\cdot\\vec{${B}}}{|\\vec{${B}}|}=\\frac{${qTex(d)}}{\\sqrt{${qTex(norm2(b))}}}=${pr.tex}`, text: `Projection: ${pr.text}` },
      { say: 'As a vector:', tex: `\\frac{\\vec{${A}}\\cdot\\vec{${B}}}{|\\vec{${B}}|^2}\\vec{${B}}=${vecTex(vproj)}` },
    ],
    answer: `${A}·${B} = ${qText(d)}; ${A}×${B} = ${vecText(c)}; area ${ar.text}`,
    marks: [{ kind: 'arrow', at: [0, 0, 0], to: nv(c), label: `${A}×${B}` }, ...(isZero(vproj) ? [] : [{ kind: 'arrow' as const, at: [0, 0, 0] as [number, number, number], to: nv(vproj), label: 'proj' }])],
  };
}

export { add };

/** The two directions from O, and an arc between them, so the angle can be seen. */
function angleMarks(u: V, w: V, kind: 'lines' | 'planes' | 'line-plane'): Mark[] {
  const a = nv(u);
  const b0 = nv(w);
  const flip = a[0] * b0[0] + a[1] * b0[1] + a[2] * b0[2] < 0;
  const b = flip ? (b0.map((x) => -x) as [number, number, number]) : b0;
  const len = (v: number[]) => Math.hypot(...v) || 1;
  const at = (v: number[], k: number) => v.map((x) => (x / len(v)) * k) as [number, number, number];
  const [n1, n2] = kind === 'lines' ? ['b₁', 'b₂'] : kind === 'planes' ? ['n₁', 'n₂'] : ['b', 'n'];
  return [
    { kind: 'arrow', at: [0, 0, 0], to: at(a, 3), label: n1 },
    { kind: 'arrow', at: [0, 0, 0], to: at(b, 3), label: n2 },
    { kind: 'arc', at: [0, 0, 0], to: at(a, 1.4), to2: at(b, 1.4), label: kind === 'line-plane' ? '90° − θ' : 'θ' },
  ];
}
