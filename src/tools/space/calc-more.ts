// More of the 3D calculations, each worked as an ISC answer in exact values (surds and fractions, then
// decimals) and each returning what to draw: the point where two lines meet, three planes, the
// distance between parallel planes, projections and reflections, planes and lines through given
// conditions, intercepts and where a line crosses the coordinate planes, and the one-line summary
// of how two objects stand to each other.
import type { CalcResult, Mark } from './calc';
import { add, cartesianLineTex, cross, dec, dot, isZ, isZero, norm2, nv, over, parallel, planeTex, planeText, pointOnLine, ptTex, ptText, q, qTex, qText, scale, sameV, sqrtQ, sub, surdTex, surdText, surdValue, vecTex, vecText, Z, type Line, type Plane, type Q, type V } from './geom';
import type { Step } from '../shared/Working';

const exact = (s: { c: Q; s: bigint }, unit = 'units') => {
  const v = surdValue(s);
  const plain = s.s === 1n && s.c.d === 1n;
  return { tex: `${surdTex(s)}${plain ? '' : `\\ (\\approx ${dec(v)})`}\\text{ ${unit}}`, text: `${surdText(s)}${plain ? '' : ` (≈ ${dec(v)})`} ${unit}` };
};

const lineMark = (l: Line, label?: string): Mark => ({ kind: 'line', at: nv(l.a), to: nv(l.b), label });
const planeMark = (p: Plane, label?: string): Mark => ({ kind: 'plane', at: nv(p.n), value: p.d.valueOf(), label });
const vecLine = (l: Line) => `\\vec{r}=${vecTex(l.a)}+\\lambda(${vecTex(l.b)})`;

/** Whether a point satisfies a plane's equation. */
const onPlane = (p: V, pl: Plane) => dot(pl.n, p).equals(pl.d);
/** Whether a point lies on a line. */
const onLine = (p: V, l: Line) => isZero(cross(sub(p, l.a), l.b));

/** λ and μ where two lines meet, from two of the three coordinate equations; null if parallel. */
function solveMeet(l1: Line, l2: Line): { lam: Q; mu: Q; i: number; j: number; k: number } | null {
  for (const [i, j] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ]) {
    // λ b1ᵢ − μ b2ᵢ = a2ᵢ − a1ᵢ, for i and j.
    const det = l1.b[i].mul(l2.b[j].neg()).sub(l2.b[i].neg().mul(l1.b[j]));
    if (isZ(det)) continue;
    const ri = l2.a[i].sub(l1.a[i]);
    const rj = l2.a[j].sub(l1.a[j]);
    const lam = ri.mul(l2.b[j].neg()).sub(l2.b[i].neg().mul(rj)).div(det);
    const mu = l1.b[i].mul(rj).sub(ri.mul(l1.b[j])).div(det);
    return { lam, mu, i, j, k: 3 - i - j };
  }
  return null;
}

/** "1 + 2λ", in TeX, with μ when asked. */
function lin(c0: Q, c1: Q, p = '\\lambda'): string {
  const k = c1.abs().equals(q(1)) ? '' : qTex(c1.abs());
  if (isZ(c1)) return qTex(c0);
  if (isZ(c0)) return `${c1.s < 0n ? '-' : ''}${k}${p}`;
  return `${qTex(c0)}${c1.s < 0n ? '-' : '+'}${k}${p}`;
}

/** The point where two lines meet: equate the coordinates, solve two for λ and μ, check the third. */
export function lineIntersection(l1: Line, l2: Line, names: [string, string]): CalcResult {
  const title = `Where ${names[0]} and ${names[1]} meet`;
  const steps: Step[] = [
    { say: `A general point of each line:`, tex: `${names[0]}:\\ (${l1.a.map((a, i) => lin(a, l1.b[i])).join(',\\ ')}),\\qquad ${names[1]}:\\ (${l2.a.map((a, i) => lin(a, l2.b[i], '\\mu')).join(',\\ ')})` },
  ];
  if (parallel(l1.b, l2.b)) {
    const same = onLine(l2.a, l1);
    steps.push({ say: same ? 'The directions are parallel and a point of one lies on the other: they are the same line, so every point is common.' : 'The directions are parallel and the lines are distinct: parallel lines never meet.', result: true });
    return { title, steps, answer: same ? 'The same line' : 'Parallel: they never meet', marks: [] };
  }
  const s = solveMeet(l1, l2)!;
  const xyz = 'xyz';
  steps.push({
    say: 'Equate the coordinates:',
    tex: `\\begin{aligned}${[0, 1, 2].map((i) => `${lin(l1.a[i], l1.b[i])}&=${lin(l2.a[i], l2.b[i], '\\mu')}`).join('\\\\')}\\end{aligned}`,
    text: [0, 1, 2].map((i) => `${xyz[i]}: ${qText(l1.a[i])} + ${qText(l1.b[i])}λ = ${qText(l2.a[i])} + ${qText(l2.b[i])}μ`).join('; '),
  });
  steps.push({ say: `Solve the ${xyz[s.i]} and ${xyz[s.j]} equations together:`, tex: `\\lambda=${qTex(s.lam)},\\quad \\mu=${qTex(s.mu)}` });
  const left = l1.a[s.k].add(l1.b[s.k].mul(s.lam));
  const right = l2.a[s.k].add(l2.b[s.k].mul(s.mu));
  const holds = left.equals(right);
  steps.push({ say: `Check the ${xyz[s.k]} equation:`, tex: `${qTex(left)}\\ ${holds ? '=' : '\\ne'}\\ ${qTex(right)}`, text: `${qText(left)} ${holds ? '=' : '≠'} ${qText(right)}` });
  if (!holds) {
    steps.push({ say: 'It fails, so no λ and μ satisfy all three: the lines do not meet. They are skew.', result: true });
    return { title, steps, answer: 'They do not meet: skew lines', marks: [] };
  }
  const p = pointOnLine(l1, s.lam);
  steps.push({ say: 'It holds, so the lines meet. Put λ into the first line:', tex: ptTex(p), text: `They meet at ${ptText(p)}`, result: true });
  return { title, steps, answer: `They meet at ${ptText(p)}`, marks: [{ kind: 'point', at: nv(p), label: ptText(p) }] };
}

const det3 = (m: Q[][]) =>
  m[0][0].mul(m[1][1].mul(m[2][2]).sub(m[1][2].mul(m[2][1]))).sub(m[0][1].mul(m[1][0].mul(m[2][2]).sub(m[1][2].mul(m[2][0])))).add(m[0][2].mul(m[1][0].mul(m[2][1]).sub(m[1][1].mul(m[2][0]))));
const matTex = (m: Q[][]) => `\\begin{vmatrix}${m.map((r) => r.map(qTex).join('&')).join('\\\\')}\\end{vmatrix}`;

/** The common point of three planes, by Cramer's rule, or why there is no single one. */
export function threePlanes(p1: Plane, p2: Plane, p3: Plane, names: [string, string, string]): CalcResult {
  const title = `Where ${names.join(', ')} meet`;
  const A = [p1.n, p2.n, p3.n];
  const dv = [p1.d, p2.d, p3.d];
  const D = det3(A);
  const steps: Step[] = [{ say: 'Solve the three equations together. The determinant of the coefficients:', tex: `\\Delta=${matTex(A)}=${qTex(D)}` }];
  if (!isZ(D)) {
    const col = (c: number) => A.map((r, i) => r.map((x, j) => (j === c ? dv[i] : x)));
    const Ds = [0, 1, 2].map((c) => det3(col(c)));
    const pt: V = [Ds[0].div(D), Ds[1].div(D), Ds[2].div(D)];
    steps.push({ say: 'Δ ≠ 0, so the planes meet in exactly one point. By Cramer’s rule:', tex: `\\Delta_x=${qTex(Ds[0])},\\ \\Delta_y=${qTex(Ds[1])},\\ \\Delta_z=${qTex(Ds[2])}` });
    steps.push({ tex: `(x,y,z)=\\left(\\frac{\\Delta_x}{\\Delta},\\frac{\\Delta_y}{\\Delta},\\frac{\\Delta_z}{\\Delta}\\right)=${ptTex(pt)}`, text: `They meet at ${ptText(pt)}`, result: true });
    return { title, steps, answer: `They meet at ${ptText(pt)}`, marks: [{ kind: 'point', at: nv(pt), label: ptText(pt) }] };
  }
  // Δ = 0: no single point. A common line, or none.
  const pairs: [Plane, Plane][] = [
    [p1, p2],
    [p1, p3],
    [p2, p3],
  ];
  for (const [a, b] of pairs) {
    const dir = cross(a.n, b.n);
    if (isZero(dir)) continue;
    const l = lineOfPlanes(a, b)!;
    const third = [p1, p2, p3].find((x) => x !== a && x !== b)!;
    if (onPlane(l.a, third) && isZ(dot(third.n, l.b))) {
      steps.push({ say: 'Δ = 0, and the line where two of them meet lies in the third: the three planes share a whole line, so there is no unique common point.', tex: vecLine(l), text: `They share the line r = ${vecText(l.a)} + λ${vecText(l.b)}`, result: true });
      return { title, steps, answer: 'No unique point: they meet in a line', marks: [lineMark(l)] };
    }
    steps.push({ say: 'Δ = 0, and the three planes have no point in common (they meet in pairs along parallel lines, or two are parallel): no common point.', result: true });
    return { title, steps, answer: 'No common point', marks: [] };
  }
  steps.push({ say: 'Δ = 0 and all three normals are parallel: the planes are parallel (or the same), so there is no unique common point.', result: true });
  return { title, steps, answer: 'No unique common point: the planes are parallel', marks: [] };
}

/** The line where two planes meet, or null if they are parallel. */
export function lineOfPlanes(p1: Plane, p2: Plane): Line | null {
  const b = cross(p1.n, p2.n);
  if (isZero(b)) return null;
  const k = [0, 1, 2].sort((i, j) => Math.abs(b[j].valueOf()) - Math.abs(b[i].valueOf()))[0];
  const [u, w] = [0, 1, 2].filter((i) => i !== k);
  const det = p1.n[u].mul(p2.n[w]).sub(p1.n[w].mul(p2.n[u]));
  const a: V = [Z, Z, Z];
  a[u] = p1.d.mul(p2.n[w]).sub(p2.d.mul(p1.n[w])).div(det);
  a[w] = p1.n[u].mul(p2.d).sub(p2.n[u].mul(p1.d)).div(det);
  return { a, b };
}

/** The distance between two parallel planes: write them with the same normal first. */
export function parallelPlanes(p1: Plane, p2: Plane, names: [string, string]): CalcResult {
  const title = `The distance between ${names[0]} and ${names[1]}`;
  if (!parallel(p1.n, p2.n)) return { title, steps: [{ say: 'The normals are not parallel, so the planes are not parallel: they meet in a line, and the distance between them is 0.', result: true }], answer: 'Not parallel: they meet', marks: [] };
  const i = p1.n.findIndex((x) => !isZ(x));
  const k = p1.n[i].div(p2.n[i]);
  const d2 = p2.d.mul(k);
  const gap = over(p1.d.sub(d2).abs(), norm2(p1.n));
  const e = exact(gap);
  return {
    title,
    steps: [
      { say: `The normals are parallel. Write ${names[1]} with the same normal as ${names[0]}:`, tex: planeTex(p1.n, d2) },
      { say: 'For parallel planes ax + by + cz = d₁ and ax + by + cz = d₂,', tex: `d=\\frac{|d_1-d_2|}{\\sqrt{a^2+b^2+c^2}}=\\frac{|${qTex(p1.d)}-(${qTex(d2)})|}{\\sqrt{${qTex(norm2(p1.n))}}}=${e.tex}`, text: `d = ${e.text}`, result: true },
    ],
    answer: isZ(gap.c) ? 'The same plane' : `Parallel; d = ${e.text}`,
    marks: [],
  };
}

/** The foot of the perpendicular from the origin to a plane, and the plane's distance from O. */
export function originFoot(pl: Plane, name: string): CalcResult {
  const n2 = norm2(pl.n);
  const foot = scale(pl.d.div(n2), pl.n);
  const e = exact(over(pl.d.abs(), n2));
  return {
    title: `The foot of the perpendicular from O to ${name}`,
    steps: [
      { say: 'The perpendicular from O runs along the normal:', tex: `\\vec{r}=\\lambda(${vecTex(pl.n)})` },
      { say: 'It meets the plane where', tex: `${qTex(n2)}\\lambda=${qTex(pl.d)}\\ \\Rightarrow\\ \\lambda=${qTex(pl.d.div(n2))}` },
      { say: 'Foot of the perpendicular:', tex: `N=${ptTex(foot)}`, text: `N = ${ptText(foot)}`, result: true },
      { say: 'Distance of the plane from O:', tex: `ON=\\frac{|d|}{|\\vec{n}|}=${e.tex}`, text: `ON = ${e.text}` },
    ],
    answer: `Foot ${ptText(foot)}; distance ${e.text}`,
    marks: [{ kind: 'segment', at: [0, 0, 0], to: nv(foot), label: 'ON' }, { kind: 'point', at: nv(foot), label: 'N' }],
  };
}

/** The foot of the perpendicular from a point to a plane, as a vector, and the image. */
function footOnPlane(p: V, pl: Plane): { foot: V; image: V; t: Q } {
  const t = dot(pl.n, p).sub(pl.d).div(norm2(pl.n));
  return { foot: sub(p, scale(t, pl.n)), image: sub(p, scale(t.mul(q(2)), pl.n)), t };
}

/** The projection of a line on a plane: drop both a point and the direction onto the plane. */
export function projectLine(l: Line, pl: Plane, names: [string, string]): CalcResult {
  const title = `The projection of ${names[0]} on ${names[1]}`;
  const { foot } = footOnPlane(l.a, pl);
  const n2 = norm2(pl.n);
  const along = dot(l.b, pl.n).div(n2);
  const dir = sub(l.b, scale(along, pl.n));
  const steps: Step[] = [{ say: `The foot of the perpendicular from ${ptText(l.a)}, on the line, to the plane:`, tex: `N=${ptTex(foot)}` }];
  if (isZero(dir)) {
    steps.push({ say: 'The line is perpendicular to the plane, so its projection is a single point, the foot:', tex: ptTex(foot), text: `A point: ${ptText(foot)}`, result: true });
    return { title, steps, answer: `A point: ${ptText(foot)}`, marks: [{ kind: 'point', at: nv(foot), label: 'N' }] };
  }
  const pr: Line = { a: foot, b: dir };
  steps.push({ say: 'Take away the part of b along the normal, to keep the part in the plane:', tex: `\\vec{b}'=\\vec{b}-\\frac{\\vec{b}\\cdot\\vec{n}}{|\\vec{n}|^2}\\vec{n}=${vecTex(l.b)}-${qTex(along)}(${vecTex(pl.n)})=${vecTex(dir)}` });
  steps.push({ say: 'The projection:', tex: `${vecLine(pr)},\\quad ${cartesianLineTex(pr.a, pr.b)}`, text: `r = ${vecText(pr.a)} + λ${vecText(pr.b)}`, result: true });
  return { title, steps, answer: `r = ${ptText(pr.a)} + λ${ptText(pr.b)}`, marks: [lineMark(pr, `${names[0]}′`), { kind: 'segment', at: nv(l.a), to: nv(foot) }] };
}

/** The image of a line in a plane, from the images of two of its points. */
export function reflectLine(l: Line, pl: Plane, names: [string, string]): CalcResult {
  const a1 = footOnPlane(l.a, pl).image;
  const a2 = footOnPlane(add(l.a, l.b), pl).image;
  const img: Line = { a: a1, b: sub(a2, a1) };
  return {
    title: `The image of ${names[0]} in ${names[1]} (beyond the syllabus)`,
    steps: [
      { say: 'Beyond the ISC syllabus, which asks for the image of a point. It follows from it: reflect two points of the line.' },
      { say: `Image of ${ptText(l.a)}:`, tex: ptTex(a1) },
      { say: `Image of ${ptText(add(l.a, l.b))}:`, tex: ptTex(a2) },
      { say: 'The image line through them:', tex: vecLine(img), text: `r = ${vecText(img.a)} + λ${vecText(img.b)}`, result: true },
    ],
    answer: `Image: r = ${ptText(img.a)} + λ${ptText(img.b)}`,
    marks: [lineMark(img, `${names[0]}′`)],
  };
}

/** The image of a point in a line: twice the foot, less the point. */
export function imageInLine(p: V, l: Line, names: [string, string]): CalcResult {
  const t = dot(sub(p, l.a), l.b).div(norm2(l.b));
  const foot = pointOnLine(l, t);
  const image = sub(scale(q(2), foot), p);
  return {
    title: `The image of ${names[0]} in ${names[1]}`,
    steps: [
      { say: 'The foot N of the perpendicular, where PN · b = 0:', tex: `\\lambda=${qTex(t)},\\quad N=${ptTex(foot)}` },
      { say: 'N is the midpoint of P and its image, so', tex: `P'=2N-P=${ptTex(image)}`, text: `Image P′ = ${ptText(image)}`, result: true },
    ],
    answer: `Image ${ptText(image)}`,
    marks: [{ kind: 'segment', at: nv(p), to: nv(image) }, { kind: 'point', at: nv(foot), label: 'N' }, { kind: 'point', at: nv(image), label: `${names[0]}′` }],
  };
}

// Planes and lines through given conditions ---------------------------------------------------

function planeResult(title: string, steps: Step[], n: V, d: Q, label = 'π'): CalcResult {
  steps.push({ say: 'So the plane is', tex: `${planeTex(n, d)},\\quad \\vec{r}\\cdot(${vecTex(n)})=${qTex(d)}`, text: planeText(n, d), result: true });
  return { title, steps, answer: planeText(n, d), marks: [planeMark({ n, d }, label)] };
}

export function planeThree(A: V, B: V, C: V, names: [string, string, string]): CalcResult {
  const title = `The plane through ${names.join(', ')}`;
  const n = cross(sub(B, A), sub(C, A));
  const steps: Step[] = [{ say: 'Two vectors in the plane:', tex: `\\vec{AB}=${vecTex(sub(B, A))},\\quad \\vec{AC}=${vecTex(sub(C, A))}` }];
  if (isZero(n)) {
    steps.push({ say: 'AB × AC = 0: the three points are collinear, so infinitely many planes pass through them.', result: true });
    return { title, steps, answer: 'Collinear points: no unique plane', marks: [] };
  }
  steps.push({ say: 'The normal:', tex: `\\vec{n}=\\vec{AB}\\times\\vec{AC}=${vecTex(n)}` });
  return planeResult(title, steps, n, dot(n, A));
}

export function planePointLine(P: V, l: Line, names: [string, string]): CalcResult {
  const title = `The plane through ${names[0]} containing ${names[1]}`;
  const ap = sub(P, l.a);
  const n = cross(ap, l.b);
  const steps: Step[] = [{ say: 'The plane holds the line’s direction and the vector from a point of the line to P:', tex: `\\vec{b}=${vecTex(l.b)},\\quad \\vec{P}-\\vec{a}=${vecTex(ap)}` }];
  if (isZero(n)) {
    steps.push({ say: 'The point lies on the line, so infinitely many planes contain both.', result: true });
    return { title, steps, answer: 'The point is on the line: no unique plane', marks: [] };
  }
  steps.push({ say: 'Normal:', tex: `\\vec{n}=(\\vec{P}-\\vec{a})\\times\\vec{b}=${vecTex(n)}` });
  return planeResult(title, steps, n, dot(n, P));
}

export function planeTwoLines(l1: Line, l2: Line, names: [string, string]): CalcResult {
  const title = `The plane containing ${names[0]} and ${names[1]}`;
  const w = sub(l2.a, l1.a);
  const c = cross(l1.b, l2.b);
  if (isZero(c)) {
    const n = cross(l1.b, w);
    if (isZero(n)) return { title, steps: [{ say: 'The lines are the same line: infinitely many planes contain it.', result: true }], answer: 'The same line: no unique plane', marks: [] };
    return planeResult(title, [{ say: 'The lines are parallel. The plane holds b and the vector joining them:', tex: `\\vec{n}=\\vec{b}\\times(\\vec{a}_2-\\vec{a}_1)=${vecTex(n)}` }], n, dot(n, l1.a));
  }
  if (!isZ(dot(w, c))) return { title, steps: [{ say: '(a₂ − a₁) · (b₁ × b₂) ≠ 0: the lines are skew, so no plane contains both.', tex: `${qTex(dot(w, c))}\\ne 0`, result: true }], answer: 'Skew lines: no plane contains both', marks: [] };
  return planeResult(title, [{ say: 'The lines meet. The normal is perpendicular to both directions:', tex: `\\vec{n}=\\vec{b}_1\\times\\vec{b}_2=${vecTex(c)}` }], c, dot(c, l1.a));
}

/** A plane through the line of intersection of two planes and a point: π₁ + kπ₂ = 0. */
export function planeFamily(p1: Plane, p2: Plane, P: V, names: [string, string, string]): CalcResult {
  const title = `The plane through ${names[0]} ∩ ${names[1]} and ${names[2]}`;
  const f1 = dot(p1.n, P).sub(p1.d);
  const f2 = dot(p2.n, P).sub(p2.d);
  const steps: Step[] = [{ say: 'Every plane through their line of intersection is', tex: `(${planeTex(p1.n, p1.d).replace('=', '-')})+k(${planeTex(p2.n, p2.d).replace('=', '-')})=0` }];
  if (isZero(cross(p1.n, p2.n))) return { title, steps: [{ say: 'The planes are parallel: they have no line of intersection.', result: true }], answer: 'Parallel planes: no line of intersection', marks: [] };
  steps.push({ say: `It passes through ${ptText(P)}:`, tex: `${qTex(f1)}+k(${qTex(f2)})=0` });
  if (isZ(f2)) {
    if (isZ(f1)) return { title, steps: [...steps, { say: 'The point lies on both planes, so on their line: every plane of the family passes through it.', result: true }], answer: 'The point is on the line: no unique plane', marks: [] };
    steps.push({ say: `The point lies in ${names[1]} itself, which is the plane wanted.` });
    return planeResult(title, steps, p2.n, p2.d);
  }
  const k = f1.neg().div(f2);
  steps.push({ tex: `k=${qTex(k)}` });
  const n = add(p1.n, scale(k, p2.n));
  const d = p1.d.add(k.mul(p2.d));
  // Clear fractions for the answer.
  const l = [...n, d].reduce((acc, x) => (x.d > acc ? (acc * x.d) / gcd(acc, x.d) : acc), 1n);
  const m = q(l);
  return planeResult(title, steps, scale(m, n), d.mul(m));
}

const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : a);

export function planePointParallel(P: V, pl: Plane, names: [string, string]): CalcResult {
  return planeResult(`The plane through ${names[0]} parallel to ${names[1]}`, [{ say: 'A parallel plane has the same normal:', tex: `${planeTex(pl.n, q(0)).replace('=0', '')}=d` }, { say: `Through ${ptText(P)}:`, tex: `d=${qTex(dot(pl.n, P))}` }], pl.n, dot(pl.n, P));
}

export function planePointPerp2(P: V, p1: Plane, p2: Plane, names: [string, string, string]): CalcResult {
  const title = `The plane through ${names[0]} perpendicular to ${names[1]} and ${names[2]}`;
  const n = cross(p1.n, p2.n);
  if (isZero(n)) return { title, steps: [{ say: 'The two planes are parallel: infinitely many planes through the point are perpendicular to both.', result: true }], answer: 'Parallel planes: no unique plane', marks: [] };
  return planeResult(title, [{ say: 'Its normal is perpendicular to both normals:', tex: `\\vec{n}=\\vec{n}_1\\times\\vec{n}_2=${vecTex(n)}` }], n, dot(n, P));
}

function lineResult(title: string, steps: Step[], l: Line, label = 'L'): CalcResult {
  steps.push({ say: 'So the line is', tex: `${vecLine(l)},\\quad ${cartesianLineTex(l.a, l.b)}`, text: `r = ${vecText(l.a)} + λ${vecText(l.b)}`, result: true });
  return { title, steps, answer: `r = ${ptText(l.a)} + λ${ptText(l.b)}`, marks: [lineMark(l, label)] };
}

export function lineTwoPoints(A: V, B: V, names: [string, string]): CalcResult {
  const title = `The line through ${names[0]} and ${names[1]}`;
  if (sameV(A, B)) return { title, steps: [{ say: 'The two points are the same: no unique line.', result: true }], answer: 'The same point', marks: [] };
  return lineResult(title, [{ say: 'Its direction:', tex: `\\vec{b}=\\vec{B}-\\vec{A}=${vecTex(sub(B, A))}` }], { a: A, b: sub(B, A) });
}

export function linePointParallel(P: V, l: Line, names: [string, string]): CalcResult {
  return lineResult(`The line through ${names[0]} parallel to ${names[1]}`, [{ say: 'A parallel line has the same direction:', tex: `\\vec{b}=${vecTex(l.b)}` }], { a: P, b: l.b });
}

export function linePointPerp2(P: V, l1: Line, l2: Line, names: [string, string, string]): CalcResult {
  const title = `The line through ${names[0]} perpendicular to ${names[1]} and ${names[2]}`;
  const b = cross(l1.b, l2.b);
  if (isZero(b)) return { title, steps: [{ say: 'The two lines are parallel: every line perpendicular to one is perpendicular to the other, so there is no unique answer.', result: true }], answer: 'Parallel lines: no unique line', marks: [] };
  return lineResult(title, [{ say: 'Its direction is perpendicular to both:', tex: `\\vec{b}=\\vec{b}_1\\times\\vec{b}_2=\\begin{vmatrix}\\hat{i}&\\hat{j}&\\hat{k}\\\\${l1.b.map(qTex).join('&')}\\\\${l2.b.map(qTex).join('&')}\\end{vmatrix}=${vecTex(b)}` }], { a: P, b });
}

export function linePointPerpPlane(P: V, pl: Plane, names: [string, string]): CalcResult {
  return lineResult(`The line through ${names[0]} perpendicular to ${names[1]}`, [{ say: 'It runs along the plane’s normal:', tex: `\\vec{b}=\\vec{n}=${vecTex(pl.n)}` }], { a: P, b: pl.n });
}

/** Where a plane cuts the axes. */
export function planeIntercepts(pl: Plane, name: string): CalcResult {
  const steps: Step[] = [];
  const marks: Mark[] = [];
  const found: string[] = [];
  'xyz'.split('').forEach((ax, i) => {
    const c = pl.n[i];
    if (isZ(c)) {
      steps.push({ say: `The ${ax}-coefficient is 0: the plane is parallel to the ${ax}-axis${isZ(pl.d) ? ' and contains it' : ''}, so it has no ${ax}-intercept.` });
      return;
    }
    const v = pl.d.div(c);
    const pt: V = [Z, Z, Z];
    pt[i] = v;
    steps.push({ say: `On the ${ax}-axis the other coordinates are 0:`, tex: `${qTex(c)}${ax}=${qTex(pl.d)}\\ \\Rightarrow\\ ${ax}=${qTex(v)}`, text: `${ax}-intercept ${qText(v)}` });
    marks.push({ kind: 'point', at: nv(pt), label: `${ax} = ${qText(v)}` });
    found.push(`${ax} = ${qText(v)}`);
  });
  if (isZ(pl.d)) steps.push({ say: 'The plane passes through O: every intercept is 0, and there is no intercept form.', result: true });
  else steps.push({ say: 'Intercepts:', text: found.join(', '), tex: found.length ? found.join(',\\ ') : '\\text{none}', result: true });
  return { title: `Where ${name} cuts the axes`, steps, answer: isZ(pl.d) ? 'Through O: all intercepts 0' : `Intercepts ${found.join(', ')}`, marks };
}

/** Where a line crosses the three coordinate planes. */
export function lineCrossings(l: Line, name: string): CalcResult {
  const steps: Step[] = [];
  const marks: Mark[] = [];
  const found: string[] = [];
  const planes = ['yz', 'zx', 'xy'];
  [0, 1, 2].forEach((i) => {
    const ax = 'xyz'[i];
    if (isZ(l.b[i])) {
      steps.push({ say: `${ax} never changes along the line, so it ${isZ(l.a[i]) ? 'lies in' : 'never meets'} the ${planes[i]}-plane (${ax} = 0).` });
      return;
    }
    const t = l.a[i].neg().div(l.b[i]);
    const p = pointOnLine(l, t);
    steps.push({ say: `The ${planes[i]}-plane: put ${ax} = 0,`, tex: `${lin(l.a[i], l.b[i])}=0\\ \\Rightarrow\\ \\lambda=${qTex(t)},\\ ${ptTex(p)}`, text: `${planes[i]}-plane at ${ptText(p)}` });
    marks.push({ kind: 'point', at: nv(p), label: ptText(p) });
    found.push(`${planes[i]}-plane at ${ptText(p)}`);
  });
  steps.push({ say: 'So the line crosses', text: found.join('; ') || 'none of them', tex: found.length ? `\\text{${found.join('; ')}}` : '\\text{none}', result: true });
  return { title: `Where ${name} crosses the coordinate planes`, steps, answer: found.join('; ') || 'It crosses none of them', marks };
}

// How two objects stand to each other -------------------------------------------------------------

export type Shape = { kind: 'point'; v: V } | { kind: 'vector'; v: V } | { kind: 'line'; line: Line } | { kind: 'plane'; plane: Plane };

/** One sentence for a pair: "L₁ and L₂ are skew", "L₁ lies in π₁", "π₁ and π₂ are perpendicular". */
export function relate(a: Shape, b: Shape, an: string, bn: string): string | null {
  if (a.kind === 'line' && b.kind === 'line') {
    const l1 = a.line;
    const l2 = b.line;
    if (parallel(l1.b, l2.b)) return onLine(l2.a, l1) ? `${an} and ${bn} are the same line` : `${an} and ${bn} are parallel`;
    const s = solveMeet(l1, l2)!;
    const ok = l1.a[s.k].add(l1.b[s.k].mul(s.lam)).equals(l2.a[s.k].add(l2.b[s.k].mul(s.mu)));
    const perp = isZ(dot(l1.b, l2.b));
    if (!ok) return `${an} and ${bn} are skew${perp ? ', at right angles' : ''}`;
    return `${an} and ${bn} intersect${perp ? ' at right angles' : ''} at ${ptText(pointOnLine(l1, s.lam))}`;
  }
  if ((a.kind === 'line' && b.kind === 'plane') || (a.kind === 'plane' && b.kind === 'line')) {
    const [l, ln, pl, pn] = a.kind === 'line' ? [a.line, an, (b as { plane: Plane }).plane, bn] : [(b as { line: Line }).line, bn, a.plane, an];
    const nb = dot(pl.n, l.b);
    if (isZ(nb)) return onPlane(l.a, pl) ? `${ln} lies in ${pn}` : `${ln} is parallel to ${pn}`;
    const t = pl.d.sub(dot(pl.n, l.a)).div(nb);
    const meet = ptText(pointOnLine(l, t));
    return parallel(l.b, pl.n) ? `${ln} is perpendicular to ${pn}, meeting it at ${meet}` : `${ln} meets ${pn} at ${meet}`;
  }
  if (a.kind === 'plane' && b.kind === 'plane') {
    if (parallel(a.plane.n, b.plane.n)) {
      const i = a.plane.n.findIndex((x) => !isZ(x));
      return b.plane.d.mul(a.plane.n[i].div(b.plane.n[i])).equals(a.plane.d) ? `${an} and ${bn} are the same plane` : `${an} and ${bn} are parallel`;
    }
    return isZ(dot(a.plane.n, b.plane.n)) ? `${an} and ${bn} are perpendicular` : `${an} and ${bn} meet in a line`;
  }
  if (a.kind === 'point' && b.kind === 'point') return sameV(a.v, b.v) ? `${an} and ${bn} are the same point` : `${an} and ${bn} are ${exact(sqrtQ(norm2(sub(a.v, b.v)))).text} apart`;
  if ((a.kind === 'point' && b.kind === 'line') || (a.kind === 'line' && b.kind === 'point')) {
    const [p, pn, l, ln] = a.kind === 'point' ? [a.v, an, (b as { line: Line }).line, bn] : [(b as { v: V }).v, bn, a.line, an];
    return onLine(p, l) ? `${pn} lies on ${ln}` : `${pn} is not on ${ln}`;
  }
  if ((a.kind === 'point' && b.kind === 'plane') || (a.kind === 'plane' && b.kind === 'point')) {
    const [p, pn, pl, pln] = a.kind === 'point' ? [a.v, an, (b as { plane: Plane }).plane, bn] : [(b as { v: V }).v, bn, a.plane, an];
    return onPlane(p, pl) ? `${pn} lies in ${pln}` : `${pn} is not in ${pln}`;
  }
  if (a.kind === 'vector' && b.kind === 'vector') {
    if (parallel(a.v, b.v)) return `${an} and ${bn} are parallel`;
    if (isZ(dot(a.v, b.v))) return `${an} and ${bn} are perpendicular`;
    return null;
  }
  return null;
}

/** Distance and angle between two objects, for measure mode: what applies, worked out at once. */
export function measure(a: Shape, b: Shape, an: string, bn: string): string {
  const out: string[] = [];
  const dist = (s: { c: Q; s: bigint }) => `distance ${exact(s).text}`;
  const ang = (fn: 'cos' | 'sin', u: V, w: V) => {
    const v = over(dot(u, w).abs(), norm2(u).mul(norm2(w)));
    const r = surdValue(v);
    const deg = ((fn === 'cos' ? Math.acos(Math.min(1, r)) : Math.asin(Math.min(1, r))) * 180) / Math.PI;
    return `angle ${fn}⁻¹(${surdText(v)}) ≈ ${dec(deg, 2)}°`;
  };
  if (a.kind === 'point' && b.kind === 'point') out.push(dist(sqrtQ(norm2(sub(a.v, b.v)))));
  else if (a.kind === 'line' && b.kind === 'line') {
    const c = cross(a.line.b, b.line.b);
    const w = sub(b.line.a, a.line.a);
    out.push(isZero(c) ? dist(sqrtQ(norm2(cross(w, a.line.b)).div(norm2(a.line.b)))) : dist(over(dot(w, c).abs(), norm2(c))));
    out.push(ang('cos', a.line.b, b.line.b));
  } else if (a.kind === 'plane' && b.kind === 'plane') {
    out.push(ang('cos', a.plane.n, b.plane.n));
    if (parallel(a.plane.n, b.plane.n)) {
      const i = a.plane.n.findIndex((x) => !isZ(x));
      out.push(dist(over(a.plane.d.sub(b.plane.d.mul(a.plane.n[i].div(b.plane.n[i]))).abs(), norm2(a.plane.n))));
    }
  } else if ((a.kind === 'line' || a.kind === 'plane') && (b.kind === 'line' || b.kind === 'plane')) {
    const l = a.kind === 'line' ? a.line : (b as { line: Line }).line;
    const pl = a.kind === 'plane' ? a.plane : (b as { plane: Plane }).plane;
    out.push(ang('sin', l.b, pl.n));
    if (isZ(dot(l.b, pl.n))) out.push(dist(over(dot(pl.n, l.a).sub(pl.d).abs(), norm2(pl.n))));
  } else if ((a.kind === 'point' && b.kind === 'plane') || (a.kind === 'plane' && b.kind === 'point')) {
    const p = a.kind === 'point' ? a.v : (b as { v: V }).v;
    const pl = a.kind === 'plane' ? a.plane : (b as { plane: Plane }).plane;
    out.push(dist(over(dot(pl.n, p).sub(pl.d).abs(), norm2(pl.n))));
  } else if ((a.kind === 'point' && b.kind === 'line') || (a.kind === 'line' && b.kind === 'point')) {
    const p = a.kind === 'point' ? a.v : (b as { v: V }).v;
    const l = a.kind === 'line' ? a.line : (b as { line: Line }).line;
    out.push(dist(sqrtQ(norm2(cross(sub(p, l.a), l.b)).div(norm2(l.b)))));
  } else if (a.kind === 'vector' && b.kind === 'vector') out.push(ang('cos', a.v, b.v));
  return out.length ? `${an} and ${bn}: ${out.join('; ')}` : `${an} and ${bn}: nothing to measure between these`;
}
