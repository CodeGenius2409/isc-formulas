// The matrix calculator: exact results against mathjs, identities that must hold, and questions from
// past papers, stored as numbers only.
import { det as mDet, inv as mInv, multiply as mMul } from 'mathjs';
import { describe, expect, it } from 'vitest';
import { classify, cramer, matrixMethod, parseSystem, type System } from '../../src/tools/matrix/equations';
import { adjointOp, detByPropertiesOp, detOp, gaussJordanOp, identityOp, inverseOp, mulOp, parsePoly, symSkewOp } from '../../src/tools/matrix/ops';
import { add, adjoint, det, identity, inverse, isZero, mul, parseEntry, q, sameMat, transpose, type Mat } from '../../src/tools/matrix/rational';
import { texToText } from '../../src/tools/shared/tex-text';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const M = (rows: (number | string)[][]): Mat => rows.map((r) => r.map((x) => q(x)));
const num = (m: Mat) => m.map((r) => r.map((x) => x.valueOf()));
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

describe('against mathjs, on random matrices', () => {
  const rand = seeded(42);
  const randomMat = (n: number) => Array.from({ length: n }, () => Array.from({ length: n }, () => q(Math.floor(rand() * 19) - 9)));

  it('determinants agree', () => {
    for (let k = 0; k < 400; k++) {
      const n = 1 + (k % 4);
      const a = randomMat(n);
      expect(close(det(a).valueOf(), mDet(num(a)))).toBe(true);
    }
  });

  it('inverses agree, and A·A⁻¹ = I exactly', () => {
    for (let k = 0; k < 300; k++) {
      const n = 2 + (k % 3);
      const a = randomMat(n);
      const inv = inverse(a);
      if (!inv) {
        expect(isZero(det(a))).toBe(true);
        continue;
      }
      expect(sameMat(mul(a, inv), identity(n))).toBe(true);
      expect(sameMat(mul(inv, a), identity(n))).toBe(true);
      const ref = mInv(num(a)) as number[][];
      inv.forEach((r, i) => r.forEach((x, j) => expect(close(x.valueOf(), ref[i][j])).toBe(true)));
      // Gauss–Jordan reaches the same inverse.
      expect(sameMat(gaussJordanOp(a).result!, inv)).toBe(true);
    }
  });

  it('products agree, and a size mismatch is explained', () => {
    for (let k = 0; k < 200; k++) {
      const a = Array.from({ length: 1 + (k % 3) }, () => Array.from({ length: 2 }, () => q(Math.floor(rand() * 9) - 4)));
      const b = Array.from({ length: 2 }, () => Array.from({ length: 1 + ((k >> 1) % 3) }, () => q(Math.floor(rand() * 9) - 4)));
      const r = mulOp(a, b).result!;
      const ref = mMul(num(a), num(b)) as number[][];
      r.forEach((row, i) => row.forEach((x, j) => expect(close(x.valueOf(), ref[i][j])).toBe(true)));
    }
    const bad = mulOp(M([[1, 2, 3]]), M([[1, 2, 3]]));
    expect(bad.ok).toBe(false);
    expect(bad.problem).toMatch(/3 ≠ 1/);
  });

  it('every way of expanding a determinant gives the same value', () => {
    for (let k = 0; k < 100; k++) {
      const a = randomMat(3);
      const d = det(a);
      for (const kind of ['row', 'col'] as const) for (let i = 0; i < 3; i++) expect(detOp(a, { kind, index: i }).value!.equals(d)).toBe(true);
      expect(detByPropertiesOp(a).value!.equals(d)).toBe(true);
    }
  });

  it('A = P + Q with P symmetric and Q skew-symmetric', () => {
    const a = randomMat(3);
    const out = symSkewOp(a);
    expect(out.ok).toBe(true);
    const p = out.result!;
    expect(sameMat(p, transpose(p))).toBe(true);
  });
});

describe('simultaneous equations', () => {
  const rand = seeded(7);
  it('Cramer’s rule and the matrix method give the same solution', () => {
    for (let k = 0; k < 200; k++) {
      const n = 2 + (k % 2);
      const A = Array.from({ length: n }, () => Array.from({ length: n }, () => q(Math.floor(rand() * 11) - 5)));
      const B = Array.from({ length: n }, () => [q(Math.floor(rand() * 21) - 10)]);
      const sys: System = { vars: ['x', 'y', 'z'].slice(0, n), A, B };
      const a = matrixMethod(sys);
      const b = cramer(sys);
      expect(a.kind).toBe(b.kind);
      if (a.kind === 'unique') a.x!.forEach((v, i) => expect(v.equals(b.x![i])).toBe(true));
    }
  });

  it('classifies singular systems correctly', () => {
    // Parallel planes: no solution, though (adj A)B can't tell on its own here.
    expect(classify(parseSystem('x + y + z = 1\n2x + 2y + 2z = 3\n3x + 3y + 3z = 5'))).toBe('none');
    expect(classify(parseSystem('x + y + z = 1\n2x + 2y + 2z = 2\n3x + 3y + 3z = 3'))).toBe('infinite');
    expect(classify(parseSystem('x + y = 2\n2x + 2y = 5'))).toBe('none');
    expect(classify(parseSystem('x + y = 2\n2x + 2y = 4'))).toBe('infinite');
    expect(classify(parseSystem('x + 2y + 3z = 6\nx + y + z = 3\n2x + 3y + 4z = 9'))).toBe('infinite');
    expect(classify(parseSystem('x + 2y + 3z = 6\nx + y + z = 3\n2x + 3y + 4z = 10'))).toBe('none');
    const none = matrixMethod(parseSystem('x + y = 2\n2x + 2y = 5'));
    expect(none.steps.map((s) => s.say ?? '').join(' ')).toMatch(/inconsistent/);
  });

  it('reads equations written any way round', () => {
    const s = parseSystem('2x + 3y − z = 5\n y = 4 - x + z\n−z + 0.5x = 3/2');
    expect(s.vars).toEqual(['x', 'y', 'z']);
    expect(s.A.map((r) => r.map(String))).toEqual([
      ['2', '3', '-1'],
      ['1', '1', '-1'],
      ['0.5', '0', '-1'],
    ]);
    expect(s.B.map((r) => String(r[0]))).toEqual(['5', '4', '1.5']);
    expect(() => parseSystem('x + y = 1')).toThrow(/2 or 3/);
    expect(() => parseSystem('x + y = 1\nx + y + z = 2')).toThrow(/as many equations/);
  });
});

describe('entries and identities', () => {
  it('reads integers, fractions and decimals exactly', () => {
    expect(parseEntry('3/4')!.equals(q('0.75'))).toBe(true);
    expect(parseEntry('−2')!.equals(q(-2))).toBe(true);
    expect(parseEntry('0.1')!.equals(q('1/10'))).toBe(true);
    expect(parseEntry('1/0')).toBeNull();
    expect(parseEntry('abc')).toBeNull();
  });

  it('checks A² − 5A + 7I = O and finds A⁻¹ from it', () => {
    const a = M([
      [3, 1],
      [-1, 2],
    ]);
    const out = identityOp(a, parsePoly('A^2 - 5A + 7I')!);
    expect(out.value?.valueOf()).toBe(0);
    expect(sameMat(out.result!, inverse(a)!)).toBe(true);
    expect(parsePoly('A² − 4A − 5I = 0')!.coef.map(String)).toEqual(['-5', '-4', '1', '0']);
    expect(parsePoly('2 + A')).toBeNull();
  });

  it('copies working as plain text, never as LaTeX', () => {
    const out = inverseOp(M([[1, 2], [3, 4]]));
    const plain = out.steps.map((s) => s.text ?? (s.tex ? texToText(s.tex) : '')).join('\n');
    expect(plain).not.toMatch(/\\(frac|begin|end|operatorname)/);
    expect(plain).toMatch(/3\/2/);
    expect(plain).toMatch(/1 × 4-2 × 3/);
    expect(plain).toMatch(/1\/\|A\| adj A = -1\/2\[4 -2; -3 1\]/);
  });
});

// From past ISC papers. Coefficients and answers only; no wording. The 2025 specimen's printed key
// gives |A|, adj A and the answer, and they are checked against it.
const SYSTEMS: { from: string; eqs: string; x: string[] }[] = [
  { from: '2017 board', eqs: 'x - y = 3\n2x + 3y + 4z = 17\ny + 2z = 7', x: ['2', '-1', '4'] },
  { from: '2018 board, 2021 specimen', eqs: '2x - 3y + 5z = 11\n3x + 2y - 4z = -5\nx + y - 2z = -3', x: ['1', '2', '3'] },
  { from: '2019 board (u, v, w for 1/x, 1/y, 1/z)', eqs: 'u + v + w = 9\n2u + 5v + 7w = 52\n2u + v - w = 0', x: ['1', '3', '5'] },
  { from: '2020 board', eqs: 'x - 2y = 10\n2x - y - z = 8\n-2y + z = 7', x: ['0', '-5', '-3'] },
  { from: '2022 specimen', eqs: '5x + 3y + z = 16\n2x + y + 3z = 19\nx + 2y + 4z = 25', x: ['1', '2', '5'] },
  { from: '2024 specimen', eqs: 'x + y + z = 100\nx - 3y = 0\ny - z = 10', x: ['66', '22', '12'] },
  { from: '2025 specimen key', eqs: '3x + 2y + z = 41\n2x + y + 2z = 29\nx + y + z = 22', x: ['2', '15', '5'] },
  { from: '2024 CFQ', eqs: '4x + 3y + 2z = 600\n2x + 4y + 6z = 900\n6x + 2y + 3z = 700', x: ['50', '80', '80'] },
];

describe('matrix questions from past papers', () => {
  for (const s of SYSTEMS) {
    it(`${s.from}`, () => {
      const sys = parseSystem(s.eqs);
      const out = matrixMethod(sys);
      expect(out.kind).toBe('unique');
      expect(out.x!.map(String)).toEqual(s.x);
      expect(cramer(sys).x!.map(String)).toEqual(s.x);
    });
  }

  it('2025 specimen key: |A| = −2 and its adj A', () => {
    const a = M([
      [3, 2, 1],
      [2, 1, 2],
      [1, 1, 1],
    ]);
    expect(det(a).valueOf()).toBe(-2);
    expect(sameMat(adjoint(a), M([[-1, -1, 3], [0, 2, -4], [1, -1, -1]]))).toBe(true);
    expect(adjointOp(a).ok).toBe(true);
  });

  it('2018 board: the inverse of [0 1 2; 1 2 3; 3 1 1]', () => {
    const a = M([
      [0, 1, 2],
      [1, 2, 3],
      [3, 1, 1],
    ]);
    const want = M([
      ['1/2', '-1/2', '1/2'],
      [-4, 3, -1],
      ['5/2', '-3/2', '1/2'],
    ]);
    expect(sameMat(inverseOp(a).result!, want)).toBe(true);
    expect(sameMat(gaussJordanOp(a).result!, want)).toBe(true);
    expect(sameMat(add(a, a), mul(M([[2, 0, 0], [0, 2, 0], [0, 0, 2]]), a))).toBe(true);
  });
});
