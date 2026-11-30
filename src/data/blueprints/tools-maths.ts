// Mathematics questions answered by the Matrix calculator and the 3D viewer's own solvers: the
// inverse of a 3 × 3 matrix by the adjoint, equations by the matrix method, A² − kA + mI = O, the
// shortest distance between skew lines and the image of a point in a plane. Each opens its tool on
// the question.
import type { Gen } from '../../practice/gen/gen';
import { gridToParam } from '../../tools/matrix/MatrixInput';
import { identityOp, inverseOp, parsePoly } from '../../tools/matrix/ops';
import { adjoint, det, inverse, matTex, mul, q, text, type Mat } from '../../tools/matrix/rational';
import { matrixMethod } from '../../tools/matrix/equations';
import { pointPlane, shortestDistance } from '../../tools/space/calc';
import { planeText, v3, vecText, type Line, type Plane } from '../../tools/space/geom';
import { blueprintsFor } from './dsl';
import { $, lineOf, modelOf, plainOf, toolLink } from './tools-common';
import type { Blueprint, TheoryBody } from './types';

const { custom } = blueprintsFor('mathematics', 'XII');

const M = (rows: number[][]): Mat => rows.map((r) => r.map((x) => q(x)));
const grid = (rows: number[][]) => gridToParam({ r: rows.length, c: rows[0].length, cells: rows.map((r) => r.map(String)) });

function smallMatrix(g: Gen, n: number, lo = -3, hi = 4): number[][] {
  return Array.from({ length: n }, () => Array.from({ length: n }, () => g.int(lo, hi)));
}

function inverse3(g: Gen): TheoryBody {
  const A = smallMatrix(g, 3);
  const m = M(A);
  const d = det(m);
  const dn = Number(d.valueOf());
  if (dn === 0 || Math.abs(dn) > 12 || A.flat().filter((x) => x === 0).length > 2) g.retry('not a good inverse');
  const out = inverseOp(m);
  return g.theory(
    `Find the inverse of ${$(`A = ${matTex(m)}`)}, using its adjoint.`,
    [
      [`${$(`|A| = ${text(d)}`)}, not zero, so ${$('A^{-1}')} exists.`, 1],
      [`The cofactors, and ${$(`\\operatorname{adj}A = ${matTex(adjoint(m))}`)}.`, 2],
      [`${$(`A^{-1} = \\frac{1}{|A|}\\operatorname{adj}A = ${matTex(inverse(m)!)}`)}.`, 1],
    ],
    { model: modelOf(out.steps), simulator: toolLink('matrices', { op: 'inv', a: grid(A) }), facts: ['inverse-3'] },
  );
}

function matrixMethodQ(g: Gen): TheoryBody {
  const sol = [g.int(-2, 4), g.int(-2, 4), g.int(1, 4)];
  const A = smallMatrix(g, 3, -2, 3);
  const m = M(A);
  const d = Number(det(m).valueOf());
  if (d === 0 || Math.abs(d) > 20 || A.flat().filter((x) => x === 0).length > 1) g.retry('not a good system');
  const b = A.map((r) => r[0] * sol[0] + r[1] * sol[1] + r[2] * sol[2]);
  const vars = ['x', 'y', 'z'];
  const eq = (r: number[], c: number) => {
    const terms = r.flatMap((k, i) => (k === 0 ? [] : [{ k, v: vars[i] }]));
    return terms.map(({ k, v }, i) => `${i === 0 ? (k < 0 ? '−' : '') : k < 0 ? ' − ' : ' + '}${Math.abs(k) === 1 ? '' : Math.abs(k)}${v}`).join('') + ` = ${c < 0 ? '−' : ''}${Math.abs(c)}`;
  };
  const lines = A.map((r, i) => eq(r, b[i]));
  const sys = { vars, A: m, B: b.map((x) => [q(x)]) };
  const solved = matrixMethod(sys);
  if (solved.kind !== 'unique') g.retry('not unique');
  return g.theory(
    `Use the matrix method to solve: ${lines.join(', ')}.`,
    [
      [`In matrix form AX = B, with ${$(`|A| = ${d}`)} ≠ 0.`, 1],
      [`${$(`\\operatorname{adj}A = ${matTex(adjoint(m))}`)} and ${$('A^{-1} = \\frac{1}{|A|}\\operatorname{adj}A')}.`, 2],
      [`${$('X = A^{-1}B')}: x = ${sol[0]}, y = ${sol[1]}, z = ${sol[2]}.`, 2],
    ],
    { model: modelOf(solved.steps), simulator: toolLink('matrices', { op: 'eqs', eqs: lines.join('; ').replace(/−/g, '-') }), facts: ['matrix-method'] },
  );
}

/** A 2 × 2 matrix satisfies A² − (trace)A + (det)I = O, which gives its inverse. */
function identityQ(g: Gen): TheoryBody {
  const A = smallMatrix(g, 2, -3, 5);
  const m = M(A);
  const k = A[0][0] + A[1][1];
  const dm = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  if (dm === 0 || k === 0 || A.flat().includes(0)) g.retry('trivial');
  const poly = `A^2 ${k < 0 ? '+' : '-'} ${Math.abs(k)}A ${dm < 0 ? '-' : '+'} ${Math.abs(dm)}I`;
  const out = identityOp(m, parsePoly(poly)!);
  if (!out.ok) g.retry('identity failed');
  const A2 = mul(m, m);
  const inv = inverse(m)!;
  const polyTex = poly.replace('A^2', 'A^2').replace(/(\d+)A/, '$1A');
  return g.theory(
    `If ${$(`A = ${matTex(m)}`)}, show that ${$(`${polyTex} = O`)}. Hence find ${$('A^{-1}')}.`,
    [
      [`${$(`A^2 = ${matTex(A2)}`)}.`, 1],
      [`${$(`${polyTex}`)} works out to the zero matrix, entry by entry.`, 1],
      [`Multiplying by ${$('A^{-1}')}: ${$(`A ${k < 0 ? '+' : '-'} ${Math.abs(k)}I ${dm < 0 ? '-' : '+'} ${Math.abs(dm)}A^{-1} = O`)}, so ${$(`A^{-1} = ${matTex(inv)}`)}.`, 2],
    ],
    { model: modelOf(out.steps), simulator: toolLink('matrices', { op: 'power', a: grid(A), id: poly }), facts: ['matrix-identity'] },
  );
}

const vec = (g: Gen, lo: number, hi: number) => [g.int(lo, hi), g.int(lo, hi), g.int(lo, hi)];
const lineSrc = (a: number[], b: number[], p: string) => `r = (${vecText(v3(a[0], a[1], a[2]))}) + ${p}(${vecText(v3(b[0], b[1], b[2]))})`;

function skewLines(g: Gen): TheoryBody {
  const a1 = vec(g, -2, 3);
  const b1 = vec(g, -2, 3);
  const a2 = vec(g, -2, 3);
  const b2 = vec(g, -2, 3);
  if (b1.every((x) => x === 0) || b2.every((x) => x === 0)) g.retry('zero direction');
  const l1: Line = { a: v3(a1[0], a1[1], a1[2]), b: v3(b1[0], b1[1], b1[2]) };
  const l2: Line = { a: v3(a2[0], a2[1], a2[2]), b: v3(b2[0], b2[1], b2[2]) };
  const r = shortestDistance(l1, l2, ['L₁', 'L₂']);
  if (!/^Skew/.test(r.answer)) g.retry('not skew');
  const result = r.steps.find((s) => s.result)!;
  if (/\\sqrt\{1\}|\\approx/.test(result.tex ?? '') && (result.text ?? '').length > 40) g.retry('messy');
  const s1 = lineSrc(a1, b1, 'λ');
  const s2 = lineSrc(a2, b2, 'μ');
  return g.theory(
    `Find the shortest distance between the lines ${s1} and ${s2}.`,
    [
      [`${lineOf(r.steps[3])}.`, 1],
      [`${lineOf(r.steps[4])}.`, 1],
      [`${plainOf(result)}.`, 2],
    ],
    {
      model: modelOf(r.steps),
      simulator: toolLink('lines-planes', {
        o: JSON.stringify([
          ['line', 'L₁', s1],
          ['line', 'L₂', s2],
        ]),
        calc: 'sd',
        a: 'L₁',
        b: 'L₂',
      }),
      facts: ['skew-lines'],
    },
  );
}

function imageInPlane(g: Gen): TheoryBody {
  const n = vec(g, -2, 3);
  if (n.filter((x) => x !== 0).length < 2) g.retry('plane too simple');
  const p = vec(g, -2, 4);
  // A foot at whole numbers: P = F + t n with a whole t, so the image is whole too.
  const t = g.pick([-2, -1, 1, 2]);
  const foot = p.map((x, i) => x - t * n[i]);
  const d = foot.reduce((s, x, i) => s + x * n[i], 0);
  const pl: Plane = { n: v3(n[0], n[1], n[2]), d: q(d) };
  const r = pointPlane(v3(p[0], p[1], p[2]), pl, ['P', 'π']);
  const image = p.map((x, i) => x - 2 * t * n[i]);
  const plane = planeText(pl.n, pl.d);
  return g.theory(
    `Find the image of the point P(${p.join(', ')}) in the plane ${plane}.`,
    [
      [`The perpendicular from P runs along the normal: ${$(`\\vec{r} = (${p.join(', ')}) + \\lambda(${n.join(', ')})`)}.`, 1],
      [`It meets the plane at the foot N(${foot.join(', ')}).`, 1],
      [`N is the midpoint of P and its image, so the image is P′(${image.join(', ')}).`, 1],
    ],
    {
      model: modelOf(r.steps),
      simulator: toolLink('lines-planes', {
        o: JSON.stringify([
          ['point', 'P', `(${p.join(', ')})`],
          ['plane', 'π', plane],
        ]),
        calc: 'point-plane',
        a: 'P',
        b: 'π',
      }),
      facts: ['image-in-plane'],
    },
  );
}

export const mathsTools: Blueprint[] = [
  custom('tool-inverse3', [2, 'b', 4, 2], { type: 'short', format: 'long' }, inverse3),
  custom('tool-matrix-method', [2, 'b', 5, 3], { type: 'short', format: 'long' }, matrixMethodQ),
  custom('tool-identity', [2, 'a', 4, 2], { type: 'short', format: 'long' }, identityQ),
  custom('tool-skew', [5, 'a', 4, 3], { type: 'short', format: 'long' }, skewLines),
  custom('tool-image', [5, 'a', 3, 2], { type: 'short', format: 'short' }, imageInPlane),
];
