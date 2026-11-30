// v9 fixes, part 5: the new 3D calculations, against hand-checked textbook examples and the edge cases
// (parallel and coincident lines, a line in a plane, a point on a line or a plane, three planes through
// one line).
import { describe, expect, it } from 'vitest';
import {
  imageInLine,
  lineCrossings,
  lineIntersection,
  lineOfPlanes,
  linePointPerp2,
  linePointPerpPlane,
  lineTwoPoints,
  measure,
  originFoot,
  parallelPlanes,
  planeFamily,
  planeIntercepts,
  planePointLine,
  planePointParallel,
  planePointPerp2,
  planeThree,
  planeTwoLines,
  projectLine,
  reflectLine,
  relate,
  threePlanes,
  type Shape,
} from '../../src/tools/space/calc-more';
import { pointPlane } from '../../src/tools/space/calc';
import { parseLine, parsePlane, parseVector } from '../../src/tools/space/parse';

const L = (s: string) => parseLine(s);
const P = (s: string) => parsePlane(s);
const V = (s: string) => parseVector(s);
const line = (s: string): Shape => ({ kind: 'line', line: L(s) });
const plane = (s: string): Shape => ({ kind: 'plane', plane: P(s) });
const point = (s: string): Shape => ({ kind: 'point', v: V(s) });

/** Whether the answer names the same plane as ax + by + cz = d (any multiple). */
function samePlane(answer: string, n: number[], d: number) {
  const pl = P(answer.replace(/−/g, '-'));
  const k = [...pl.n.map((x) => x.valueOf()), pl.d.valueOf()];
  const want = [...n, d];
  const i = want.findIndex((x) => x !== 0);
  const r = k[i] / want[i];
  for (let j = 0; j < 4; j++) expect(k[j]).toBeCloseTo(want[j] * r, 9);
}

describe('where two lines meet', () => {
  it('finds the NCERT point (−1, −1, −1), checking the third equation', () => {
    const r = lineIntersection(L('(x − 1)/2 = (y − 2)/3 = (z − 3)/4'), L('(x − 4)/5 = (y − 1)/2 = z/1'), ['L₁', 'L₂']);
    expect(r.answer).toBe('They meet at (−1, −1, −1)');
    expect(r.steps.some((s) => s.say?.startsWith('Check the'))).toBe(true);
    expect(r.marks).toHaveLength(1);
  });
  it('says skew lines do not meet', () => {
    expect(lineIntersection(L('r = (i + 2j + k) + λ(i − j + k)'), L('r = (2i − j − k) + μ(2i + j + 2k)'), ['L₁', 'L₂']).answer).toMatch(/skew/);
  });
  it('says parallel lines never meet, and coincident lines are the same line', () => {
    expect(lineIntersection(L('r = (i + 2j − 4k) + λ(2i + 3j + 6k)'), L('r = (3i + 3j − 5k) + μ(2i + 3j + 6k)'), ['L₁', 'L₂']).answer).toMatch(/Parallel/);
    expect(lineIntersection(L('r = (0, 0, 0) + λ(1, 1, 1)'), L('r = (2, 2, 2) + μ(3, 3, 3)'), ['L₁', 'L₂']).answer).toBe('The same line');
  });
});

describe('three planes', () => {
  it('meet in one point by Cramer’s rule', () => {
    expect(threePlanes(P('x + y + z = 6'), P('x − y + z = 2'), P('2x + y − z = 1'), ['π₁', 'π₂', 'π₃']).answer).toBe('They meet at (1, 2, 3)');
  });
  it('through one line: no unique point', () => {
    const r = threePlanes(P('x + y + z = 3'), P('x − y + z = 1'), P('2x + 2z = 4'), ['π₁', 'π₂', 'π₃']);
    expect(r.answer).toBe('No unique point: they meet in a line');
    expect(r.marks[0].kind).toBe('line');
  });
  it('with no common point', () => {
    expect(threePlanes(P('x + y + z = 1'), P('x + y + z = 2'), P('x − y = 0'), ['π₁', 'π₂', 'π₃']).answer).toBe('No common point');
  });
});

describe('distances, feet, images, projections', () => {
  it('between parallel planes written with different normals', () => {
    expect(parallelPlanes(P('2x − y + 2z = 3'), P('4x − 2y + 4z = 15'), ['π₁', 'π₂']).answer).toBe('Parallel; d = 3/2 (≈ 1.5) units');
    expect(parallelPlanes(P('x + y + z = 1'), P('x − y = 0'), ['π₁', 'π₂']).answer).toMatch(/Not parallel/);
  });
  it('the foot of the perpendicular from O, and the plane’s distance', () => {
    const r = originFoot(P('2x − 3y + 4z = 29'), 'π');
    expect(r.answer).toBe('Foot (2, −3, 4); distance √29 (≈ 5.385) units');
  });
  it('the image of a point in a line, and of a point on the line (itself)', () => {
    expect(imageInLine(V('(1, 6, 3)'), L('x/1 = (y − 1)/2 = (z − 2)/3'), ['P', 'L']).answer).toBe('Image (1, 0, 7)');
    expect(imageInLine(V('(1, 3, 5)'), L('x/1 = (y − 1)/2 = (z − 2)/3'), ['P', 'L']).answer).toBe('Image (1, 3, 5)');
  });
  it('a point on a plane is its own foot', () => {
    expect(pointPlane(V('(2, 2, 2)'), P('x + y + z = 6'), ['P', 'π']).answer).toBe('P lies on the plane');
  });
  it('projects a line on a plane, and a perpendicular line to a single point', () => {
    const r = projectLine(L('(x − 1)/2 = (y + 1)/(−1) = (z − 3)/4'), P('x + 2y + z = 9'), ['L', 'π']);
    expect(r.marks[0].kind).toBe('line');
    // The projection lies in the plane: its point satisfies it and its direction is perpendicular to n.
    const [a, b] = [r.marks[0].at, r.marks[0].to!];
    expect(a[0] + 2 * a[1] + a[2]).toBeCloseTo(9, 9);
    expect(b[0] + 2 * b[1] + b[2]).toBeCloseTo(0, 9);
    expect(projectLine(L('r = (1, 1, 1) + λ(1, 2, 1)'), P('x + 2y + z = 9'), ['L', 'π']).answer).toMatch(/^A point/);
  });
  it('reflects a line in a plane, marked beyond the syllabus', () => {
    const r = reflectLine(L('r = (0, 0, 0) + λ(0, 0, 1)'), P('z = 0'), ['L', 'π']);
    expect(r.title).toMatch(/beyond the syllabus/);
  });
});

describe('making planes', () => {
  it('through three points (NCERT: 2x + 3y − 3z = 5), and collinear points', () => {
    samePlane(planeThree(V('(1, 1, 0)'), V('(1, 2, 1)'), V('(−2, 2, −1)'), ['A', 'B', 'C']).answer, [2, 3, -3], 5);
    expect(planeThree(V('(0, 0, 0)'), V('(1, 1, 1)'), V('(2, 2, 2)'), ['A', 'B', 'C']).answer).toMatch(/Collinear/);
  });
  it('through a point and a line, and a point on the line', () => {
    const r = planePointLine(V('(1, 0, −1)'), L('(x − 1)/2 = (y − 2)/1 = (z − 3)/(−1)'), ['P', 'L']);
    const pl = P(r.answer.replace(/−/g, '-'));
    for (const pt of [V('(1, 0, −1)'), V('(1, 2, 3)'), V('(3, 3, 2)')]) expect(pl.n.reduce((s, x, i) => s + x.valueOf() * pt[i].valueOf(), 0)).toBeCloseTo(pl.d.valueOf(), 9);
    expect(planePointLine(V('(1, 2, 3)'), L('(x − 1)/2 = (y − 2)/1 = (z − 3)/(−1)'), ['P', 'L']).answer).toMatch(/on the line/);
  });
  it('containing two lines: meeting, parallel and skew', () => {
    samePlane(planeTwoLines(L('(x + 3)/(−3) = (y − 1)/1 = (z − 5)/5'), L('(x + 1)/(−1) = (y − 2)/2 = (z − 5)/5'), ['L₁', 'L₂']).answer, [1, -2, 1], 0);
    expect(planeTwoLines(L('r = (i + 2j + k) + λ(i − j + k)'), L('r = (2i − j − k) + μ(2i + j + 2k)'), ['L₁', 'L₂']).answer).toMatch(/Skew/);
  });
  it('through the line of two planes and a point: π₁ + kπ₂ = 0', () => {
    samePlane(planeFamily(P('x + y + z = 1'), P('2x + 3y + 4z = 5'), V('(1, 1, 1)'), ['π₁', 'π₂', 'P']).answer, [0, 1, 2], 3);
  });
  it('through a point parallel to a plane, and perpendicular to two planes (NCERT: 7x − 8y + 3z + 25 = 0)', () => {
    samePlane(planePointParallel(V('(1, 2, 3)'), P('x + y + z = 1'), ['P', 'π']).answer, [1, 1, 1], 6);
    samePlane(planePointPerp2(V('(−1, 3, 2)'), P('x + 2y + 3z = 5'), P('3x + 3y + z = 0'), ['P', 'π₁', 'π₂']).answer, [7, -8, 3], -25);
  });
});

describe('making lines', () => {
  it('through two points, and through a point perpendicular to two lines or to a plane', () => {
    expect(lineTwoPoints(V('(1, 2, 3)'), V('(4, 6, 8)'), ['A', 'B']).answer).toBe('r = (1, 2, 3) + λ(3, 4, 5)');
    expect(linePointPerp2(V('(1, 1, 1)'), L('r = (0, 0, 0) + λ(1, 0, 0)'), L('r = (0, 0, 0) + λ(0, 1, 0)'), ['P', 'L₁', 'L₂']).answer).toBe('r = (1, 1, 1) + λ(0, 0, 1)');
    expect(linePointPerp2(V('(1, 1, 1)'), L('r = (0, 0, 0) + λ(1, 0, 0)'), L('r = (0, 1, 0) + λ(2, 0, 0)'), ['P', 'L₁', 'L₂']).answer).toMatch(/Parallel lines/);
    expect(linePointPerpPlane(V('(1, 2, 3)'), P('2x − 3y + 6z = 7'), ['P', 'π']).answer).toBe('r = (1, 2, 3) + λ(2, −3, 6)');
  });
});

describe('intercepts and crossings', () => {
  it('where a plane cuts the axes', () => {
    expect(planeIntercepts(P('2x + 3y + 6z = 12'), 'π').answer).toBe('Intercepts x = 6, y = 4, z = 2');
    expect(planeIntercepts(P('x + y + z = 0'), 'π').answer).toMatch(/Through O/);
  });
  it('where a line crosses the coordinate planes', () => {
    expect(lineCrossings(L('(x − 2)/1 = (y + 3)/2 = (z − 4)/(−2)'), 'L').answer).toBe('yz-plane at (0, −7, 8); zx-plane at (7/2, 0, 1); xy-plane at (4, 1, 0)');
  });
  it('the line where two planes meet lies in both', () => {
    const l = lineOfPlanes(P('x + y + z = 1'), P('2x + 3y + 4z = 5'))!;
    expect(l.a[0].add(l.a[1]).add(l.a[2]).valueOf()).toBe(1);
  });
});

describe('the relationship summary', () => {
  it('says how each kind of pair stands', () => {
    expect(relate(line('r = (i + 2j + k) + λ(i − j + k)'), line('r = (2i − j − k) + μ(2i + j + 2k)'), 'L₁', 'L₂')).toBe('L₁ and L₂ are skew');
    expect(relate(line('(x − 1)/2 = (y − 2)/3 = (z − 3)/4'), line('(x − 4)/5 = (y − 1)/2 = z/1'), 'L₁', 'L₂')).toBe('L₁ and L₂ intersect at (−1, −1, −1)');
    expect(relate(line('r = (i + 2j − 4k) + λ(2i + 3j + 6k)'), line('r = (3i + 3j − 5k) + μ(2i + 3j + 6k)'), 'L₁', 'L₂')).toBe('L₁ and L₂ are parallel');
    expect(relate(line('(x − 1)/1 = (y − 2)/1 = (z − 3)/(−2)'), plane('x + y + z = 6'), 'L₁', 'π₁')).toBe('L₁ lies in π₁');
    expect(relate(plane('x + 2y + 3z = 4'), plane('2x + 2y − 2z = 7'), 'π₁', 'π₂')).toBe('π₁ and π₂ are perpendicular');
    expect(relate(point('(1, 3, 5)'), line('x/1 = (y − 1)/2 = (z − 2)/3'), 'P', 'L')).toBe('P lies on L');
    expect(relate(line('r = (1, 1, 1) + λ(1, 2, 1)'), plane('x + 2y + z = 9'), 'L', 'π')).toBe('L is perpendicular to π, meeting it at (11/6, 8/3, 11/6)');
  });
  it('measures distance and angle between two objects', () => {
    expect(measure(point('(0, 0, 0)'), point('(3, 4, 0)'), 'A', 'B')).toBe('A and B: distance 5 units');
    expect(measure(plane('x + y + z = 1'), plane('x + y + z = 4'), 'π₁', 'π₂')).toMatch(/angle cos⁻¹\(1\) ≈ 0°; distance √3/);
  });
});
