// The 3D viewer's geometry: every formula against hand-checked examples, the edge cases, and the
// parser for each ISC form of a line and a plane.
import { describe, expect, it } from 'vitest';
import { angleBetween, coplanar, directionCosines, linePlane, planesLine, pointLine, pointPlane, shortestDistance, vectorBasics } from '../../src/tools/space/calc';
import { over, q, sqrtQ, surdTex, surdText, surdValue, v3, type V } from '../../src/tools/space/geom';
import { parseLine, parsePlane, parseVector } from '../../src/tools/space/parse';

const s = (v: V) => v.map(String).join(',');

describe('exact answers are written as ISC writes them', () => {
  it('prints roots in their simplest teacher’s form', () => {
    expect(surdText(over(q(9), q(18)))).toBe('3/√2');
    expect(surdText(over(q(7), q(6)))).toBe('7/√6');
    expect(surdText(sqrtQ(q(13)))).toBe('√13');
    expect(surdText(sqrtQ(q(12)))).toBe('2√3');
    expect(surdText(sqrtQ(q('293/49')))).toBe('√293/7');
    expect(surdText(over(q(13), q(49)))).toBe('13/7');
    expect(surdTex(over(q(3), q(2)))).toBe('\\frac{3}{\\sqrt{2}}');
    expect(surdValue(over(q(7), q(6)))).toBeCloseTo(7 / Math.sqrt(6), 12);
  });
});

describe('the parser reads every ISC form', () => {
  it('reads points and vectors', () => {
    expect(s(parseVector('(1, -2, 3)'))).toBe('1,-2,3');
    expect(s(parseVector('2î − ĵ + 3k̂'))).toBe('2,-1,3');
    expect(s(parseVector('i + 2j - 3k'))).toBe('1,2,-3');
    expect(s(parseVector('P(1/2, 0, 4)'))).toBe('0.5,0,4');
    expect(s(parseVector('k'))).toBe('0,0,1');
  });

  it('reads lines in vector form, Cartesian form, and through two points', () => {
    const a = parseLine('r = (i + 2j + k) + λ(i − j + k)');
    expect([s(a.a), s(a.b)]).toEqual(['1,2,1', '1,-1,1']);
    const b = parseLine('(x − 1)/3 = (y − 2)/(−1) = (z + 1)/2');
    expect([s(b.a), s(b.b)]).toEqual(['1,2,-1', '3,-1,2']);
    const c = parseLine('x/1 = (y - 1)/2 = (z - 2)/3');
    expect([s(c.a), s(c.b)]).toEqual(['0,1,2', '1,2,3']);
    const d = parseLine('(2x - 1)/3 = y = (z + 2)/4');
    expect([s(d.a), s(d.b)]).toEqual(['0.5,0,-2', '1.5,1,4']);
    const e = parseLine('through (1, 2, 3) and (4, 6, 3)');
    expect([s(e.a), s(e.b)]).toEqual(['1,2,3', '3,4,0']);
    expect(() => parseLine('through (1,2,3) and (1,2,3)')).toThrow(/same/);
  });

  it('reads planes in every form', () => {
    expect(s(parsePlane('2x - y + z = 5').n)).toBe('2,-1,1');
    expect(String(parsePlane('r · (6i − 3j + 2k) = 4').d)).toBe('4');
    const intercept = parsePlane('x/2 + y/3 + z/4 = 1');
    expect(s(intercept.n)).toBe(`${1 / 2},${1 / 3},${1 / 4}`.replace('0.3333333333333333', String(q(1).div(q(3)))));
    const three = parsePlane('through (1, 0, 0), (0, 1, 0), (0, 0, 1)');
    expect(three.n.map(Number)).toEqual([1, 1, 1]);
    expect(Number(three.d)).toBe(1);
    const pn = parsePlane('through (1, 2, 3) normal (2, -1, 1)');
    expect(Number(pn.d)).toBe(3);
    expect(() => parsePlane('through (0,0,0), (1,1,1), (2,2,2)')).toThrow(/in a line/);
  });
});

describe('formulas, against hand-checked examples', () => {
  it('shortest distance between skew lines: 3/√2', () => {
    const r = shortestDistance(parseLine('r = (i + 2j + k) + λ(i − j + k)'), parseLine('r = (2i − j − k) + μ(2i + j + 2k)'), ['L₁', 'L₂']);
    expect(r.answer).toMatch(/3\/√2/);
    expect(r.marks.some((m) => m.kind === 'segment')).toBe(true);
    // The segment's ends are on each line and its length is the distance.
    const seg = r.marks.find((m) => m.kind === 'segment')!;
    const len = Math.hypot(...seg.at.map((x, i) => x - seg.to![i]));
    expect(len).toBeCloseTo(3 / Math.SQRT2, 10);
  });

  it('parallel lines use the parallel formula: √293/7', () => {
    const r = shortestDistance(parseLine('r = (i + 2j − 4k) + λ(2i + 3j + 6k)'), parseLine('r = (3i + 3j − 5k) + μ(2i + 3j + 6k)'), ['L₁', 'L₂']);
    expect(r.answer).toMatch(/Parallel; d = √293\/7/);
  });

  it('intersecting lines give their point of intersection', () => {
    const r = shortestDistance(parseLine('(x−1)/2 = (y−2)/3 = (z−3)/4'), parseLine('(x−4)/5 = (y−1)/2 = z/1'), ['L₁', 'L₂']);
    expect(r.answer).toBe('They intersect at (−1, −1, −1)');
  });

  it('coplanar lines and their plane', () => {
    const r = coplanar(parseLine('(x+3)/(-3) = (y−1)/1 = (z−5)/5'), parseLine('(x+1)/(-1) = (y−2)/2 = (z−5)/5'), ['L₁', 'L₂']);
    expect(r.answer).toMatch(/Coplanar/);
    // x − 2y + z = 0, up to a factor.
    const parsed = parsePlane(r.answer.replace(/^Coplanar, in /, ''));
    const k = parsed.n[0];
    expect([parsed.n[0].div(k), parsed.n[1].div(k), parsed.n[2].div(k), parsed.d].map(Number)).toEqual([1, -2, 1, 0]);
    expect(coplanar(parseLine('r = (i + 2j + k) + λ(i − j + k)'), parseLine('r = (2i − j − k) + μ(2i + j + 2k)'), ['L₁', 'L₂']).answer).toMatch(/Not coplanar/);
  });

  it('point and plane: distance, foot and image', () => {
    const r = pointPlane(v3(1, 2, 3), parsePlane('x + 2y + 4z = 38'), ['P', 'π']);
    expect(r.answer).toBe('Distance 21/√21 (≈ 4.583) units; foot (2, 4, 7); image (3, 6, 11)'.replace('21/√21', '√21'));
    expect(pointPlane(v3(2, 5, -3), parsePlane('r · (6i − 3j + 2k) = 4'), ['P', 'π']).answer).toMatch(/^Distance 13\/7 \(≈ 1\.857\) units/);
    // A point on the plane is its own foot.
    expect(pointPlane(v3(0, 0, 1), parsePlane('x + y + z = 1'), ['P', 'π']).answer).toMatch(/lies on the plane/);
  });

  it('point and line: foot and distance', () => {
    const r = pointLine(v3(1, 6, 3), parseLine('x/1 = (y − 1)/2 = (z − 2)/3'), ['P', 'L']);
    expect(r.answer).toBe('Foot (1, 3, 5); distance √13 (≈ 3.606) units');
  });

  it('line and plane: meeting, parallel, and lying in it', () => {
    expect(linePlane(parseLine('r = (2i − j + 2k) + λ(3i + 4j + 2k)'), parsePlane('r · (i − j + k) = 5'), ['L', 'π']).answer).toBe('Meets at (2, −1, 2)');
    expect(linePlane(parseLine('r = (0,0,5) + λ(1,-1,0)'), parsePlane('x + y + z = 1'), ['L', 'π']).answer).toMatch(/Parallel/);
    expect(linePlane(parseLine('r = (1,0,0) + λ(1,-1,0)'), parsePlane('x + y + z = 1'), ['L', 'π']).answer).toMatch(/lies in the plane/);
  });

  it('angles between planes, and between a line and a plane', () => {
    expect(angleBetween('planes', parsePlane('2x + y − 2z = 5').n, parsePlane('3x − 6y − 2z = 7').n, ['π₁', 'π₂']).answer).toMatch(/cos⁻¹\(4\/21\)/);
    expect(angleBetween('line-plane', parseLine('(x+1)/2 = y/3 = (z−3)/6').b, parsePlane('10x + 2y − 11z = 3').n, ['L', 'π']).answer).toMatch(/sin⁻¹\(8\/21\)/);
    expect(angleBetween('lines', v3(1, 2, 2), v3(2, -2, 1), ['L₁', 'L₂']).answer).toMatch(/90°/);
  });

  it('direction cosines satisfy l² + m² + n² = 1', () => {
    const r = directionCosines(v3(2, -1, -2), 'L');
    expect(r.answer).toBe('l, m, n = 2/3, −1/3, −2/3');
    expect(directionCosines(v3(1, 1, 1), 'L').answer).toBe('l, m, n = 1/√3, 1/√3, 1/√3');
  });

  it('the line where two planes meet', () => {
    const r = planesLine(parsePlane('x + y + z = 1'), parsePlane('2x + 3y + 4z = 5'), ['π₁', 'π₂']);
    expect(r.answer).toMatch(/λ\(1, −2, 1\)/);
    expect(planesLine(parsePlane('x + y + z = 1'), parsePlane('2x + 2y + 2z = 5'), ['π₁', 'π₂']).answer).toBe('Parallel planes');
  });

  it('vector basics: dot, cross, area, projection', () => {
    const r = vectorBasics(v3(2, -1, 3), v3(1, 2, -1), ['a', 'b']);
    expect(r.answer).toBe('a·b = −3; a×b = −5î + 5ĵ + 5k̂; area 5√3 (≈ 8.66) square units');
  });
});

describe('depth cues', () => {
  it('marks the part of a line behind a plane, and only that part', async () => {
    const { behindPlane, projector, VIEWS } = await import('../../src/tools/space/view');
    const cam = { az: VIEWS.iso.az, el: VIEWS.iso.el, zoom: 1, panX: 0, panY: 0 };
    const { toViewer } = projector(cam, 400, 300, 6);
    const plane = { n: [1, -1, 1] as [number, number, number], d: 5, label: 'π', color: '', dash: [] };
    // The line r = (2, −1, 2) + t(3, 4, 2) meets it at t = 0; the viewer is on the side t > 0 reaches.
    const at = (t: number): [number, number, number] => [2 + 3 * t, -1 + 4 * t, 2 + 2 * t];
    expect(behindPlane(at(-0.5), [plane], toViewer, 6)).toBe(true);
    expect(behindPlane(at(0.5), [plane], toViewer, 6)).toBe(false);
    // Far beyond the patch's edge, nothing hides it.
    expect(behindPlane(at(-3), [plane], toViewer, 6)).toBe(false);
  });
});
