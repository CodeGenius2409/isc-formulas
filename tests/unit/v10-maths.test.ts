// v10 maths simulators: every calculation against values worked by hand, the edge cases the brief
// names (n = 0, zero discriminant), and past-paper numericals (numbers only).
import { describe, expect, it } from 'vitest';
import { binomialPmf, binomialTerms, CALC_FNS, cAbs, cArg, cDiv, cMul, cSqrt, factorial, LIMITS, middleTerms, nCr, nPr, pascal, quadrant, quadratic, rForPower } from '../../src/sims/calc/maths';
import { integrate } from '../../src/sims/lib/calculus';

const close = (a: number, b: number, rel = 1e-6) => expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.abs(b) * rel + 1e-9);

describe('counting', () => {
  it('ⁿPᵣ, ⁿCᵣ and factorials', () => {
    expect(nPr(5, 3)).toBe(60);
    expect(nCr(5, 3)).toBe(10);
    expect(nCr(10, 5)).toBe(252);
    expect(nCr(7, 0)).toBe(1);
    expect(nCr(3, 5)).toBe(0);
    expect(factorial(6)).toBe(720);
    expect(factorial(0)).toBe(1);
  });
  it("Pascal's triangle row 6", () => expect(pascal(6)[6]).toEqual([1, 6, 15, 20, 15, 6, 1]));
});

describe('binomial expansion', () => {
  it('n = 0: a single term, 1', () => {
    expect(binomialTerms(0, 2, 1, -3, 0)).toEqual([{ r: 0, C: 1, coefficient: 1, power: 0 }]);
    expect(middleTerms(0)).toEqual([0]);
  });
  it('coefficient of x⁷ in (2x − 3)⁹ is ⁹C₂ 2⁷ (−3)² = 41472', () => {
    const r = rForPower(9, 1, 0, 7)!;
    expect(r).toBe(2);
    expect(binomialTerms(9, 2, 1, -3, 0)[r].coefficient).toBe(41472);
  });
  it('term independent of x in (x + 1/x)¹⁰ is ¹⁰C₅ = 252', () => {
    const r = rForPower(10, 1, -1, 0)!;
    expect(r).toBe(5);
    expect(binomialTerms(10, 1, 1, 1, -1)[r].coefficient).toBe(252);
  });
  it('no x⁴ term in (x + 1/x)⁷: the power is always odd', () => expect(rForPower(7, 1, -1, 4)).toBeNull());
  it('n odd has two middle terms, n even one', () => {
    expect(middleTerms(7)).toEqual([3, 4]);
    expect(middleTerms(6)).toEqual([3]);
  });
});

describe('binomial probability', () => {
  it('5 heads in 10 tosses: 252/1024', () => close(binomialPmf(10, 0.5, 5), 252 / 1024));
  it('at least one six in four throws: 1 − (5/6)⁴', () => close(1 - binomialPmf(4, 1 / 6, 0), 1 - (5 / 6) ** 4));
  it('the probabilities add to 1', () => close(Array.from({ length: 11 }, (_, k) => binomialPmf(10, 0.3, k)).reduce((a, b) => a + b, 0), 1));
});

describe('quadratics', () => {
  it('x² − 3x + 2: D = 1, roots 1 and 2, factors (x − 1)(x − 2)', () => {
    const q = quadratic(1, -3, 2);
    expect(q.D).toBe(1);
    expect(q.roots.map((r) => r.re)).toEqual([1, 2]);
    expect(q.factors).toEqual([1, -1, 1, -2]);
    expect(q.sum).toBe(3);
    expect(q.product).toBe(2);
  });
  it('zero discriminant: x² − 4x + 4 has the equal roots 2, 2', () => {
    const q = quadratic(1, -4, 4);
    expect(q.D).toBe(0);
    expect(q.nature).toBe('real and equal');
    expect(q.roots).toEqual([
      { re: 2, im: 0 },
      { re: 2, im: 0 },
    ]);
  });
  it('x² + 2x + 5: complex roots −1 ± 2i, vertex (−1, 4)', () => {
    const q = quadratic(1, 2, 5);
    expect(q.D).toBe(-16);
    expect(q.roots).toEqual([
      { re: -1, im: -2 },
      { re: -1, im: 2 },
    ]);
    expect(q.vertex).toEqual([-1, 4]);
  });
  it('6x² − x − 2 factors as (2x + 1)(3x − 2)', () => {
    const f = quadratic(6, -1, -2).factors!;
    // (px + q)(rx + s) multiplies back to 6x² − x − 2.
    expect([f[0] * f[2], f[0] * f[3] + f[1] * f[2], f[1] * f[3]]).toEqual([6, -1, -2]);
  });
});

describe('complex numbers', () => {
  it('√(5 + 12i) = ±(3 + 2i); √(−8 − 6i) = ±(1 − 3i)', () => {
    const [a] = cSqrt({ re: 5, im: 12 });
    close(a.re, 3);
    close(a.im, 2);
    const [b] = cSqrt({ re: -8, im: -6 });
    close(b.re, 1);
    close(b.im, -3);
  });
  it('arg(−1 − i) = −3π/4, |3 + 4i| = 5', () => {
    close(cArg({ re: -1, im: -1 }), (-3 * Math.PI) / 4);
    close(cAbs({ re: 3, im: 4 }), 5);
  });
  it('(3 + 4i)/(1 + 2i) = 2.2 − 0.4i; i × (3 + i) = −1 + 3i', () => {
    const d = cDiv({ re: 3, im: 4 }, { re: 1, im: 2 })!;
    close(d.re, 2.2);
    close(d.im, -0.4);
    expect(cMul({ re: 0, im: 1 }, { re: 3, im: 1 })).toEqual({ re: -1, im: 3 });
    expect(cDiv({ re: 1, im: 0 }, { re: 0, im: 0 })).toBeNull();
  });
});

describe('trigonometry', () => {
  it('quadrants by ASTC', () => {
    expect([quadrant(30), quadrant(150), quadrant(210), quadrant(330), quadrant(90), quadrant(-30)]).toEqual([1, 2, 3, 4, 0, 4]);
  });
});

describe('calculus functions', () => {
  it("each f′ matches the slope worked numerically, and each F′ is f", () => {
    for (const fn of CALC_FNS) {
      for (const x of [0.3, 1.1, 2.4]) {
        const h = 1e-5;
        close(fn.df(x), (fn.f(x + h) - fn.f(x - h)) / (2 * h), 1e-5);
        if (fn.F) close(fn.F(x + h) - fn.F(x - h), fn.f(x) * 2 * h, 1e-4);
      }
    }
  });
  it('∫₀² x² dx = 8/3', () => {
    const x2 = CALC_FNS.find((f) => f.id === 'x2')!;
    close(x2.F!(2) - x2.F!(0), 8 / 3);
  });
  it('limits: the function closes in on the stated one-sided limits', () => {
    for (const l of LIMITS) {
      const lv = l.f(l.a - 1e-6);
      const rv = l.f(l.a + 1e-6);
      if (Number.isFinite(l.left!)) close(lv, l.left!, 1e-4);
      else expect(Math.sign(lv)).toBe(Math.sign(l.left!));
      if (Number.isFinite(l.right!)) close(rv, l.right!, 1e-4);
      else expect(Math.sign(rv)).toBe(Math.sign(l.right!));
    }
  });
});

describe('past papers (numbers only)', () => {
  it('ISC 2018: the scalar projection of λi + j + 4k on 2i + 6j + 3k is 4 when λ = 5', () => {
    const a = [5, 1, 4];
    const b = [2, 6, 3];
    const dot = a.reduce((s, v, i) => s + v * b[i], 0);
    close(dot / Math.hypot(...b), 4);
  });
  it('ISC 2019: the area between y = x² and x + y = 2 is 9/2', () => close(integrate((x) => Math.abs(2 - x - x * x), -2, 1), 4.5, 1e-6));
  it('ISC 2017: the area between y² = 4x and y = x is 8/3', () => close(integrate((x) => Math.abs(2 * Math.sqrt(x) - x), 0, 4), 8 / 3, 1e-4));
});
