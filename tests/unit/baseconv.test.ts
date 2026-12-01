// The number base converter's maths, against answers worked by hand.
import { describe, expect, it } from 'vitest';
import { add, multiply, negative, plusOne, readTwos, signedAdd, signedRange, subtract, subtractByComplement, twosBits } from '../../src/tools/baseconv/arith';
import { javaProgram } from '../../src/tools/baseconv/java';
import { fracDigits, groupBits, makeNum, num, parseNumber, repeatingText, sameNum, spaced, splitDigits, toBase, written, type Num } from '../../src/tools/baseconv/numbers';
import { buildWorking, methodFor, workingText } from '../../src/tools/baseconv/working';
import { runProgram } from '../../src/java/trace';

const conv = (text: string, from: number, to: number, places = 6) => written(num(text, from), to, places);

describe('reading a number', () => {
  it('accepts the ways students write numbers', () => {
    for (const t of ['1011', '(1011)₂', '(1011)2', '1011₂', '0b1011', '10 11', '1 0 1 1']) expect(parseNumber(t, 2), t).toMatchObject({ ok: true, whole: '1011' });
    expect(parseNumber('ff', 16)).toMatchObject({ ok: true, whole: 'FF' });
    expect(parseNumber('0x1aF', 16)).toMatchObject({ ok: true, whole: '1AF' });
    expect(parseNumber('0o17', 8)).toMatchObject({ ok: true, whole: '17' });
    expect(parseNumber('-12.5', 10)).toMatchObject({ ok: true, value: { neg: true, whole: 12n, num: 1n, den: 2n } });
    expect(parseNumber('.5', 10)).toMatchObject({ ok: true, whole: '0', frac: '5' });
    expect(parseNumber('   ', 10)).toBeNull();
  });

  it('points at the wrong digit and says why', () => {
    expect(parseNumber('1081', 2)).toEqual({ ok: false, message: '8 isn’t a binary digit: binary uses only 0 and 1.', at: 2, length: 1 });
    expect(parseNumber('1G', 16)).toMatchObject({ ok: false, at: 1, message: 'G isn’t a hexadecimal digit: hexadecimal uses only 0 to 9 and A to F.' });
    expect(parseNumber('19', 8)).toMatchObject({ ok: false, at: 1, message: '9 isn’t an octal digit: octal uses only 0 to 7.' });
    expect(parseNumber('1.0.1', 2)).toMatchObject({ ok: false, at: 3, message: 'A number has only one point.' });
    expect(parseNumber('(1011)₈', 2)).toMatchObject({ ok: false, message: 'This says base 8, but this box is for binary numbers (base 2).' });
    expect(parseNumber('0x1F', 2)).toMatchObject({ ok: false, at: 1 });
    expect((parseNumber('0x1F', 2) as { message: string }).message).toContain('0x marks a hexadecimal number');
    expect(parseNumber('7', 5)).toMatchObject({ ok: false, message: '7 isn’t a base 5 digit: base 5 uses only 0 to 4.' });
  });
});

describe('every conversion pair, worked by hand', () => {
  // [number, from, to, answer]
  const CASES: [string, number, number, string][] = [
    ['255', 10, 2, '11111111'],
    ['255', 10, 8, '377'],
    ['255', 10, 16, 'FF'],
    ['10.625', 10, 2, '1010.101'],
    ['10.625', 10, 8, '12.5'],
    ['10.625', 10, 16, 'A.A'],
    ['0', 10, 2, '0'],
    ['1010.101', 2, 10, '10.625'],
    ['11111111', 2, 8, '377'],
    ['11111111', 2, 16, 'FF'],
    ['10110.101', 2, 8, '26.5'],
    ['111011.11', 2, 16, '3B.C'],
    ['10111010101', 2, 8, '2725'],
    ['473', 8, 2, '100111011'],
    ['377', 8, 10, '255'],
    ['12.5', 8, 10, '10.625'],
    ['26.5', 8, 2, '10110.101'],
    ['7.4', 8, 16, '7.8'],
    ['1AF', 16, 10, '431'],
    ['A.A', 16, 10, '10.625'],
    ['3B.C', 16, 2, '111011.11'],
    ['A.8', 16, 8, '12.4'],
    ['FF', 16, 8, '377'],
    ['33', 8, 10, '27'],
  ];
  for (const [n, from, to, answer] of CASES) {
    it(`(${n})${from} = (${answer})${to}`, () => {
      expect(conv(n, from, to)).toBe(answer);
      const w = buildWorking({ whole: n.split('.')[0], frac: n.split('.')[1] ?? null, value: num(n, from) }, from, to, 6);
      expect(w.answer.whole + (w.answer.frac ? `.${w.answer.frac.digits}` : '')).toBe(answer);
      // The check converts the answer back and finds the starting number.
      expect(workingText(w)).toContain('✓');
    });
  }

  it('uses the method a student is taught for each pair', () => {
    expect(methodFor(10, 2)).toBe('division');
    expect(methodFor(2, 10)).toBe('expansion');
    expect(methodFor(2, 16)).toBe('grouping');
    expect(methodFor(8, 2)).toBe('grouping');
    expect(methodFor(8, 16)).toBe('via-binary');
    expect(methodFor(16, 8, 'decimal')).toBe('via-decimal');
    expect(methodFor(5, 7)).toBe('via-decimal');
    expect(methodFor(2, 2)).toBe('same');
  });

  it('draws the ladder with the remainders read upwards', () => {
    const w = buildWorking({ whole: '255', frac: null, value: num('255', 10) }, 10, 16, 6);
    const ladder = w.blocks.find((b) => b.kind === 'ladder');
    expect(ladder).toMatchObject({ base: 16, digits: 'FF', rows: [{ n: 255n, r: 15 }, { n: 15n, r: 15 }] });
    expect(workingText(w)).toContain('15 → F');
  });

  it('octal to hexadecimal goes through binary, or through decimal when chosen', () => {
    const viaBinary = buildWorking({ whole: '7', frac: '4', value: num('7.4', 8) }, 8, 16, 6);
    expect(viaBinary.blocks.filter((b) => b.kind === 'stage').map((b) => (b as { text: string }).text)).toEqual(['Step 1: octal to binary', 'Step 2: binary to hexadecimal, in groups of 4']);
    const viaDecimal = buildWorking({ whole: '7', frac: '4', value: num('7.4', 8) }, 8, 16, 6, 'decimal');
    expect(viaDecimal.blocks.some((b) => b.kind === 'ladder')).toBe(true);
    expect(viaDecimal.answer.whole + '.' + viaDecimal.answer.frac!.digits).toBe('7.8');
  });
});

describe('fractions that don’t end', () => {
  it('0.1 in binary repeats 0011 after the first 0', () => {
    const f = fracDigits(1n, 10n, 2, 6);
    expect(f.digits).toBe('000110');
    expect(f.ended).toBe('limit');
    expect(f.repeat).toEqual({ start: 1, length: 4, head: '0', digits: '0011' });
    expect(repeatingText(toBase(num('0.1', 10), 2, 6))).toBe('0.00̅0̅1̅1̅…');
  });

  it('stops when the fraction becomes 0', () => {
    const f = fracDigits(5n, 8n, 2, 6);
    expect(f).toMatchObject({ digits: '101', ended: 'exact', repeat: null });
    expect(f.rows.map((r) => r.digit)).toEqual([1, 0, 1]);
  });

  it('finds repeats in other bases', () => {
    expect(toBase(num('0.1', 3), 10, 6).frac).toMatchObject({ digits: '333333', repeat: { start: 0, digits: '3' } });
    expect(toBase(num('0.2', 10), 16, 6).frac).toMatchObject({ digits: '333333', repeat: { start: 0, digits: '3' } });
    expect(toBase(num('0.7', 10), 8, 4).frac).toMatchObject({ digits: '5463', repeat: { head: '5', digits: '4631' } });
  });

  it('says when a fraction ends, but past the places asked for', () => {
    const f = fracDigits(1n, 1024n, 2, 6);
    expect(f).toMatchObject({ ended: 'limit', endsAfter: 10, repeat: null, digits: '000000' });
  });

  it('cut-off answers are checked as close, not equal', () => {
    const w = buildWorking({ whole: '0', frac: '1', value: num('0.1', 10) }, 10, 2, 6);
    expect(w.answerText).toContain('≈');
    expect(workingText(w)).toContain('cut off at 6 places');
    expect(workingText(w)).not.toContain('✓');
  });
});

describe('grouping bits', () => {
  it('pads the whole part on the left and the fraction on the right', () => {
    const g = groupBits('10110', '101', 3);
    expect(g.whole.map((x) => [x.bits, x.pad, x.digit])).toEqual([
      ['010', 1, '2'],
      ['110', 0, '6'],
    ]);
    expect(g.frac.map((x) => [x.bits, x.pad, x.digit])).toEqual([['101', 0, '5']]);
    const h = groupBits('111011', '11', 4);
    expect(h.whole.map((x) => x.bits)).toEqual(['0011', '1011']);
    expect(h.frac).toEqual([{ bits: '1100', pad: 2, digit: 'C' }]);
  });

  it('expands each digit into its bits', () => {
    expect(splitDigits('473', null, 3).whole.map((x) => x.bits)).toEqual(['100', '111', '011']);
    expect(splitDigits('3B', 'C', 4).frac[0].bits).toBe('1100');
  });

  it('groups digits for reading', () => {
    expect(spaced('101101', '1', 4, ' ')).toBe('10 1101.1');
    expect(spaced('11111111', null, 4, ' ')).toBe('1111 1111');
  });
});

describe('round trips', () => {
  // A fixed generator, so a failure can be repeated.
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  it('1000 numbers to every base and back', () => {
    for (let i = 0; i < 1000; i++) {
      const whole = BigInt(Math.floor(rand() * 1e9));
      // A fraction with a power-of-two denominator ends in every even base and in decimal.
      const k = Math.floor(rand() * 6);
      const den = 2n ** BigInt(k);
      const v: Num = { neg: rand() < 0.2, whole, num: den === 1n ? 0n : BigInt(Math.floor(rand() * Number(den))), den };
      const val = makeNum(v.neg, v.whole, v.num, v.den);
      for (const base of [2, 4, 8, 10, 16]) {
        const text = written(val, base, 12);
        const back = num(text.replace('−', '-'), base);
        expect(sameNum(back, val), `${text} in base ${base}`).toBe(true);
      }
    }
  });
});

describe('binary arithmetic against decimal', () => {
  it('adds with carries, column by column', () => {
    const s = add({ whole: '11011110', frac: null }, { whole: '101001', frac: null }, 2);
    expect(s.result.whole).toBe('100000111');
    expect(s.cols.at(-1)!.say).toBe('0 + 1 = 1: write 1');
    expect(s.cols.some((c) => c.say === '1 + 1 = 10: write 0, carry 1')).toBe(true);
    const f = add({ whole: '101', frac: '11' }, { whole: '1', frac: '1' }, 2);
    expect(f.result).toEqual({ whole: '111', frac: '01' });
  });

  it('adds in octal and hexadecimal', () => {
    expect(add({ whole: '765', frac: null }, { whole: '13', frac: null }, 8).result.whole).toBe('1000');
    const h = add({ whole: 'B7', frac: null }, { whole: '19', frac: null }, 16);
    expect(h.result.whole).toBe('D0');
    expect(h.cols[1].say).toBe('7 + 9 = 16 = 1 × 16 + 0: write 0, carry 1');
  });

  it('subtracts with borrows, and says when the answer is negative', () => {
    expect(subtract({ whole: '5B3C', frac: null }, { whole: '2F19', frac: null }, 16).result.whole).toBe('2C23');
    const b = subtract({ whole: '1000', frac: null }, { whole: '1', frac: null }, 2);
    expect(b.result.whole).toBe('111');
    expect(b.cols.filter((c) => c.borrowed)).toHaveLength(3);
    const n = subtract({ whole: '11', frac: null }, { whole: '101', frac: null }, 2);
    expect(n).toMatchObject({ swapped: true, neg: true, result: { whole: '10' } });
  });

  it('random sums and differences agree with decimal', () => {
    let s = 7;
    const r = (m: number) => (s = (s * 48271) % 2147483647) % m;
    for (let i = 0; i < 300; i++) {
      const a = r(5000);
      const b = r(5000);
      for (const base of [2, 8, 16]) {
        const A = a.toString(base).toUpperCase();
        const B = b.toString(base).toUpperCase();
        expect(parseInt(add({ whole: A, frac: null }, { whole: B, frac: null }, base).result.whole, base)).toBe(a + b);
        const d = subtract({ whole: A, frac: null }, { whole: B, frac: null }, base);
        expect((d.neg ? -1 : 1) * parseInt(d.result.whole, base)).toBe(a - b);
        expect(d.cols.map((c) => c.say).join(' ')).not.toMatch(/undefined|NaN/);
        expect(add({ whole: A, frac: null }, { whole: B, frac: null }, base).cols.map((c) => c.say).join(' ')).not.toMatch(/undefined|NaN/);
        expect(parseInt(multiply(A, B, base).result, base)).toBe(a * b);
      }
    }
  });

  it('multiplies as the papers do', () => {
    expect(multiply('101', '11', 2).result).toBe('1111');
    expect(multiply('1101', '111', 2).result).toBe('1011011');
    const m = multiply('5273', '23', 8);
    expect(m.partials.map((p) => p.value)).toEqual(['20061', '12566']);
    expect(m.result).toBe('145741');
  });
});

describe('complements', () => {
  it('2’s complement of every value at 4 and 8 bits', () => {
    for (const width of [4, 8]) {
      const { lo, hi } = signedRange(width, 'twos');
      for (let x = lo; x <= hi; x++) {
        const bits = twosBits(x, width);
        expect(readTwos(bits)).toBe(x);
        if (x < 0n) {
          // Flip the bits of the size, then add 1.
          const n = negative(x, width);
          expect(n.twos.result, String(x)).toBe(bits);
          expect(n.overflow).toBeNull();
        }
      }
      expect(negative(hi + 1n, width).overflow).toContain('outside the range');
      expect(negative(lo - 1n, width).overflow).toContain('outside the range');
    }
  });

  it('adding 1 shows the carries', () => {
    expect(plusOne('0111')).toEqual({ carries: [1, 1, 1, 1], result: '1000', out: false });
    expect(plusOne('1111').out).toBe(true);
  });

  it('subtracts by 1’s complement with the end-around carry', () => {
    const s = subtractByComplement('1011010', '0110111', 'ones', 7);
    expect(s).toMatchObject({ ones: '1001000', carryOut: true, bits: '0100011', negative: false });
    expect(s.sum.extra + s.sum.cols.map((c) => c.digit).join('')).toBe('10100010');
    expect(subtractByComplement('1101', '11', 'ones', 4).bits).toBe('1010');
    const neg = subtractByComplement('0011', '1101', 'ones', 4);
    expect(neg).toMatchObject({ carryOut: false, negative: true, magnitude: '1010' });
  });

  it('subtracts by 2’s complement, discarding the carry', () => {
    for (let a = 0; a < 16; a++)
      for (let b = 0; b < 16; b++) {
        const s = subtractByComplement(a.toString(2), b.toString(2), 'twos', 4);
        const value = s.negative ? -parseInt(s.magnitude!, 2) : parseInt(s.bits, 2);
        expect(value, `${a} − ${b}`).toBe(a - b);
        const o = subtractByComplement(a.toString(2), b.toString(2), 'ones', 4);
        expect(o.negative ? -parseInt(o.magnitude!, 2) : parseInt(o.bits, 2), `${a} − ${b} by 1's`).toBe(a - b);
      }
  });

  it('warns of overflow when a signed sum leaves the range', () => {
    expect(signedAdd(100n, 50n, 8)).toMatchObject({ overflow: true, reads: -106n });
    expect(signedAdd(-100n, 50n, 8)).toMatchObject({ overflow: false, reads: -50n });
    expect(signedAdd(-128n, -1n, 8).overflow).toBe(true);
    expect(signedAdd(300n, 1n, 8).outOfRange).toContain('300 is outside the range for 8 bits');
  });
});

describe('the Java programs give the converter’s answers in the Java tracer', () => {
  const CASES: [string, number, number][] = [
    ['255', 10, 2],
    ['255', 10, 16],
    ['0', 10, 8],
    ['10.625', 10, 2],
    ['0.1', 10, 2],
    ['1011', 2, 10],
    ['1AF', 16, 10],
    ['10110.101', 2, 8],
    ['473', 8, 16],
    ['3B.C', 16, 2],
    ['121', 3, 7],
  ];
  for (const [n, from, to] of CASES) {
    it(`(${n})${from} to base ${to}`, () => {
      const [whole, frac = null] = n.split('.');
      const code = javaProgram({ whole, frac, from, to, places: 6 });
      const run = runProgram(code);
      expect(run.error, code).toBeFalsy();
      const out = run.output.trim();
      const want = written(num(n, from), to, 6);
      if (to === 10) expect(Number(out)).toBeCloseTo(Number(want), 9);
      else expect(out).toBe(want);
    });
  }
});
