// v10 computer science simulators: every gate's truth table, the half and full adder against binary
// addition, the ripple-carry chain against ordinary addition, and past-paper truth tables (numbers only).
import { describe, expect, it } from 'vitest';
import { fullAdd, GATE_OPS, rippleAdd } from '../../src/sims/cs/gates';

const rows: [boolean, boolean][] = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
];
const table = (k: keyof typeof GATE_OPS) => rows.map(([a, b]) => Number(GATE_OPS[k](a, b)));

describe('gates', () => {
  it('truth tables, rows 00, 01, 10, 11', () => {
    expect(table('AND')).toEqual([0, 0, 0, 1]);
    expect(table('OR')).toEqual([0, 1, 1, 1]);
    expect(table('NAND')).toEqual([1, 1, 1, 0]);
    expect(table('NOR')).toEqual([1, 0, 0, 0]);
    expect(table('XOR')).toEqual([0, 1, 1, 0]);
    expect([GATE_OPS.NOT(false, false), GATE_OPS.NOT(true, false)].map(Number)).toEqual([1, 0]);
  });
});

describe('adders', () => {
  it('a full adder adds three bits: S + 2·Cout = A + B + Cin', () => {
    for (let n = 0; n < 8; n++) {
      const [a, b, c] = [Boolean(n & 4), Boolean(n & 2), Boolean(n & 1)];
      const r = fullAdd(a, b, c);
      expect(Number(r.s) + 2 * Number(r.c)).toBe(Number(a) + Number(b) + Number(c));
    }
  });
  it('the 4-bit ripple-carry adder matches ordinary addition for all 256 pairs', () => {
    for (let A = 0; A < 16; A++) for (let B = 0; B < 16; B++) expect(rippleAdd(A, B).sum).toBe(A + B);
  });
  it('15 + 1 carries through every stage', () => expect(rippleAdd(15, 1).carries).toEqual([true, true, true, true]));
});

describe('past papers (numbers only)', () => {
  it('ISC 2017: the 2-input XNOR truth table is 1, 0, 0, 1', () => expect(table('XNOR')).toEqual([1, 0, 0, 1]));
  it("ISC 2019: half adder, S = A'B + AB' and C = AB", () => {
    for (const [a, b] of rows) {
      const r = fullAdd(a, b, false);
      expect(r.s).toBe((!a && b) || (a && !b));
      expect(r.c).toBe(a && b);
    }
  });
  it('ISC 2020: full adder, S = Σ(1, 2, 4, 7) and Cout = Σ(3, 5, 6, 7)', () => {
    const s: number[] = [];
    const c: number[] = [];
    for (let n = 0; n < 8; n++) {
      const r = fullAdd(Boolean(n & 4), Boolean(n & 2), Boolean(n & 1));
      if (r.s) s.push(n);
      if (r.c) c.push(n);
    }
    expect(s).toEqual([1, 2, 4, 7]);
    expect(c).toEqual([3, 5, 6, 7]);
  });
});
