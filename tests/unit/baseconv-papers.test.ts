// Number-system questions from the Class XI papers (the 2019 and 2027 specimens and the 2026 item
// bank), stored as numbers only, against the answers worked by hand. Where a published key is wrong,
// the comment says so and the correct answer is used.
import { describe, expect, it } from 'vitest';
import { add, multiply, subtract, subtractByComplement } from '../../src/tools/baseconv/arith';
import { num, parseNumber, written } from '../../src/tools/baseconv/numbers';
import { buildWorking } from '../../src/tools/baseconv/working';

const convert = (n: string, from: number, to: number) => written(num(n, from), to, 8);

describe('conversions from the papers', () => {
  const CASES: [string, number, number, string][] = [
    // 2019 specimen
    ['10110.101', 2, 8, '26.5'],
    ['473', 8, 2, '100111011'],
    ['111011.11', 2, 16, '3B.C'],
    // 2027 specimen. Its MCQ's four options are all wrong: 34975 is 889F.
    ['34975', 10, 16, '889F'],
    ['10111010101', 2, 8, '2725'],
    // 2026 item bank
    ['101011', 2, 16, '2B'],
    ['33', 8, 10, '27'],
  ];
  for (const [n, from, to, answer] of CASES)
    it(`(${n})${from} → base ${to}`, () => {
      expect(convert(n, from, to)).toBe(answer);
      const p = parseNumber(n, from);
      if (!p || !p.ok) throw new Error('parse');
      expect(buildWorking({ whole: p.whole, frac: p.frac, value: p.value }, from, to, 8).answer.whole).toBe(answer.split('.')[0]);
    });
});

describe('arithmetic from the papers', () => {
  it('2027: (5B3C)16 − (2F19)16 = (2C23)16 (the key’s 583A7 is wrong)', () => {
    expect(subtract({ whole: '5B3C', frac: null }, { whole: '2F19', frac: null }, 16).result.whole).toBe('2C23');
  });
  it('2027: (5273)8 × (23)8 = (145741)8 (the key’s 145025 is wrong)', () => {
    expect(multiply('5273', '23', 8).result).toBe('145741');
  });
  it('2027: (1011010)2 − (0110111)2 by 1’s complement = (0100011)2', () => {
    expect(subtractByComplement('1011010', '0110111', 'ones', 7)).toMatchObject({ ones: '1001000', carryOut: true, bits: '0100011', negative: false });
  });
  it('2027: (11011110)2 + (101001)2 = (100000111)2', () => {
    expect(add({ whole: '11011110', frac: null }, { whole: '101001', frac: null }, 2).result.whole).toBe('100000111');
  });
  it('2019: 1101 − 11 by 1’s complement = 1010', () => {
    expect(subtractByComplement('1101', '11', 'ones', 4).bits).toBe('1010');
  });
  it('2019: 1101 × 111 = 1011011', () => {
    expect(multiply('1101', '111', 2).result).toBe('1011011');
  });
  it('item bank: 101 × 11 = 1111', () => {
    expect(multiply('101', '11', 2).result).toBe('1111');
  });
});

describe('reasoning about bases from the item bank', () => {
  it('1021 can’t be a binary number: 2 isn’t a binary digit', () => {
    expect(parseNumber('1021', 2)).toMatchObject({ ok: false, at: 2 });
    for (const b of [3, 8, 10, 16]) expect(parseNumber('1021', b)).toMatchObject({ ok: true });
  });
  it('of 101 in base 2, 23 in base 9, 128 in base 8 and 1AF in base 16, only 128 in base 8 is invalid', () => {
    expect(parseNumber('101', 2)?.ok).toBe(true);
    expect(parseNumber('23', 9)?.ok).toBe(true);
    expect(parseNumber('128', 8)).toMatchObject({ ok: false, at: 2 });
    expect(parseNumber('1AF', 16)?.ok).toBe(true);
  });
  it('7 bits give 128 ASCII codes', () => {
    expect(convert('1111111', 2, 10)).toBe('127');
  });
});
