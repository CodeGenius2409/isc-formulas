// v11 part 6: the vernier caliper and screw gauge, worked in whole micrometres. Least counts, readings, zero
// errors and their correction for every vernier (10, 20, 50 divisions) and every screw gauge (pitch 0.5 or 1 mm,
// 50 or 100 divisions), positive and negative; the coinciding line is the only one that meets a mark; backlash;
// exact text; and the Practice and Exam set-ups.
import { describe, expect, it } from 'vitest';
import {
  areaPercentError,
  clampGap,
  cmText,
  decimalsFor,
  mmText,
  parseMm,
  parseWhole,
  screwLC,
  screwRead,
  screwSetup,
  screwZero,
  sigFigsOf,
  sigText,
  sphereVolumeCm3,
  spindleGap,
  touching,
  turnScrew,
  vernierLC,
  vernierRead,
  vernierSetup,
  vernierZero,
  VERNIER_NS,
  VERNIER_OBJECTS,
  type ScrewN,
  type ScrewPitch,
} from '../../src/sims/calc/measure';

const SCREWS: [ScrewPitch, ScrewN][] = [
  [500, 50],
  [500, 100],
  [1000, 50],
  [1000, 100],
];

describe('least counts', () => {
  it('is 1 MSD − 1 VSD = 1 mm/N for a vernier', () => {
    expect(VERNIER_NS.map(vernierLC)).toEqual([100, 50, 20]);
    for (const n of VERNIER_NS) {
      // N VSD = (N − 1) MSD, so 1 VSD = (N − 1)/N mm, and 1 MSD − 1 VSD = 1/N mm.
      const vsdUm = ((n - 1) * 1000) / n;
      expect(1000 - vsdUm).toBe(vernierLC(n));
    }
  });
  it('is pitch/N for a screw gauge', () => {
    expect(SCREWS.map(([p, n]) => screwLC(p, n))).toEqual([10, 5, 20, 10]);
  });
  it('sets the decimal places of a reading', () => {
    expect([100, 50, 20, 10, 5].map(decimalsFor)).toEqual([1, 2, 2, 2, 3]);
  });
});

describe('the vernier caliper', () => {
  it('reads MSR + VSC × LC, exactly, for every position', () => {
    for (const n of VERNIER_NS) {
      const lc = vernierLC(n);
      for (let u = -n; u <= 3 * n + 7; u++) {
        const R = u * lc;
        const { msr, vsc } = vernierRead(R, n);
        expect(vsc).toBeGreaterThanOrEqual(0);
        expect(vsc).toBeLessThan(n);
        expect(msr * 1000 + vsc * lc).toBe(R);
      }
    }
  });

  it('has exactly one vernier line on a main-scale mark: the coinciding division', () => {
    for (const n of VERNIER_NS) {
      const lc = vernierLC(n);
      for (const R of [0, 19_400, 25_300 - (25_300 % lc), 7 * lc, 1000 + 3 * lc]) {
        const { vsc, mark } = vernierRead(R, n);
        const on: number[] = [];
        for (let i = 0; i <= n; i++) {
          // Vernier line i stands at R + i (N − 1)/N mm; in µm that is R + i (N − 1) × LC, a whole number.
          const at = R + i * (n - 1) * lc;
          if (at % 1000 === 0) on.push(i);
        }
        // Line 0 and line N both meet marks when the reading is a whole millimetre.
        expect(on.filter((i) => i !== n && !(i === 0 && vsc === 0))).toEqual(vsc === 0 ? [] : [vsc]);
        expect(R + vsc * (n - 1) * lc).toBe(mark * 1000);
      }
    }
  });

  it('reads 19.4 mm, 19.40 mm and 19.40 mm on the three verniers', () => {
    expect(vernierRead(19_400, 10)).toEqual({ msr: 19, vsc: 4, mark: 23 });
    expect(vernierRead(19_400, 20)).toEqual({ msr: 19, vsc: 8, mark: 27 });
    expect(vernierRead(19_400, 50)).toEqual({ msr: 19, vsc: 20, mark: 39 });
    expect(vernierRead(19_450, 20)).toEqual({ msr: 19, vsc: 9, mark: 28 });
    expect(vernierRead(19_460, 50)).toEqual({ msr: 19, vsc: 23, mark: 42 });
    expect(() => vernierRead(19_450, 10)).toThrow();
  });

  it('reads a zero error the ISC way, positive and negative, for every vernier', () => {
    expect(vernierZero(300, 10)).toEqual({ side: 'positive', coinciding: 3, value: 300 });
    // Vernier zero 0.3 mm left of the main zero: division 7 coincides, so −(10 − 7) × 0.1 = −0.3 mm.
    expect(vernierZero(-300, 10)).toEqual({ side: 'negative', coinciding: 7, value: -300 });
    expect(vernierZero(-100, 20)).toEqual({ side: 'negative', coinciding: 18, value: -100 });
    expect(vernierZero(0, 50)).toEqual({ side: 'none', coinciding: 0, value: 0 });
    for (const n of VERNIER_NS) {
      const lc = vernierLC(n);
      for (let k = 1; k < n; k++) {
        expect(vernierZero(k * lc, n)).toEqual({ side: 'positive', coinciding: k, value: k * lc });
        expect(vernierZero(-k * lc, n)).toEqual({ side: 'negative', coinciding: n - k, value: -k * lc });
      }
    }
  });

  it('corrects a reading: corrected = observed − zero error, with its sign', () => {
    for (const n of VERNIER_NS) {
      const lc = vernierLC(n);
      for (const zero of [3 * lc, -3 * lc, 0]) {
        const size = 19_400;
        const observed = size + zero;
        const { msr, vsc } = vernierRead(observed, n);
        expect(msr * 1000 + vsc * lc - vernierZero(zero, n).value).toBe(size);
      }
    }
    // A worked case: N = 10, zero error −0.3 mm, the jaws on a 19.4 mm bob read 19.1 mm; 19.1 − (−0.3) = 19.4.
    expect(vernierRead(19_100, 10)).toEqual({ msr: 19, vsc: 1, mark: 20 });
    expect(19_100 - vernierZero(-300, 10).value).toBe(19_400);
  });

  it('stops the jaws on the object', () => {
    const sphere = { jaws: 'outer' as const, size: 19_400 };
    const ring = { jaws: 'inner' as const, size: 31_700 };
    expect(clampGap(5_000, 100, sphere)).toBe(19_400);
    expect(clampGap(20_030, 100, sphere)).toBe(20_000);
    expect(clampGap(40_000, 100, ring)).toBe(31_700);
    expect(clampGap(-5, 100, null)).toBe(0);
    expect(clampGap(200_000, 100, null)).toBe(150_000);
    expect(touching(19_400, sphere)).toBe(true);
    expect(touching(0, null)).toBe(true);
  });
});

describe('the screw gauge', () => {
  it('reads PSR + CSR × LC, exactly, for every gauge', () => {
    for (const [p, n] of SCREWS) {
      const lc = screwLC(p, n);
      for (let u = -n; u <= 3 * n + 11; u++) {
        const t = u * lc;
        const { psr, csr } = screwRead(t, p, n);
        expect(Math.abs(psr % p)).toBe(0);
        expect(csr).toBeGreaterThanOrEqual(0);
        expect(csr).toBeLessThan(n);
        expect(psr + csr * lc).toBe(t);
      }
    }
    expect(screwRead(820, 500, 50)).toEqual({ psr: 500, csr: 32 });
    expect(screwRead(825, 500, 100)).toEqual({ psr: 500, csr: 65 });
    expect(screwRead(1_240, 1000, 100)).toEqual({ psr: 1000, csr: 24 });
  });

  it('reads a zero error with the ISC sign convention', () => {
    // Circular zero below the reference line, division 4 on the line: +4 × 0.01 = +0.04 mm.
    expect(screwZero(40, 500, 50)).toEqual({ side: 'positive', onLine: 4, value: 40 });
    // Circular zero above the line, division 46 on the line: −(50 − 46) × 0.01 = −0.04 mm.
    expect(screwZero(-40, 500, 50)).toEqual({ side: 'negative', onLine: 46, value: -40 });
    for (const [p, n] of SCREWS) {
      const lc = screwLC(p, n);
      for (let k = 1; k < n; k++) {
        expect(screwZero(k * lc, p, n).value).toBe(k * lc);
        expect(screwZero(-k * lc, p, n)).toEqual({ side: 'negative', onLine: n - k, value: -k * lc });
      }
    }
  });

  it('corrects a reading for the zero error', () => {
    for (const [p, n] of SCREWS) {
      const lc = screwLC(p, n);
      for (const zero of [4 * lc, -4 * lc]) {
        const size = 82 * lc;
        const { psr, csr } = screwRead(size + zero, p, n);
        expect(psr + csr * lc - screwZero(zero, p, n).value).toBe(size);
      }
    }
  });

  it('has backlash: after turning back, the thimble moves before the spindle does', () => {
    const opts = { lc: 10, zero: 0, size: 820, play: 3, max: 25_000 };
    // On the wire: t = 820, nothing to take up.
    let s = { t: 820, lag: 0 };
    expect(spindleGap(s.t, s.lag, 0)).toBe(820);
    // Open by two divisions: the play takes it all, the spindle hasn't moved.
    s = turnScrew(s, 840, opts);
    expect(s).toEqual({ t: 840, lag: 20 });
    expect(spindleGap(s.t, s.lag, 0)).toBe(820);
    // Open five more: one more division of play, then the spindle moves back four.
    s = turnScrew(s, 890, opts);
    expect(s).toEqual({ t: 890, lag: 30 });
    expect(spindleGap(s.t, s.lag, 0)).toBe(860);
    // Close three: the thimble takes up the play and the spindle stays where it was.
    s = turnScrew(s, 860, opts);
    expect(s).toEqual({ t: 860, lag: 0 });
    expect(spindleGap(s.t, s.lag, 0)).toBe(860);
    // Close well past the wire: it stops on the wire, and the scale reads its diameter.
    s = turnScrew(s, 100, opts);
    expect(s).toEqual({ t: 820, lag: 0 });
  });

  it('stops on the anvil with the zero error showing', () => {
    expect(turnScrew({ t: 500, lag: 0 }, -500, { lc: 10, zero: -40, size: null, play: 3, max: 25_000 })).toEqual({ t: -40, lag: 0 });
    expect(turnScrew({ t: 500, lag: 0 }, -500, { lc: 10, zero: 30, size: null, play: 3, max: 25_000 })).toEqual({ t: 30, lag: 0 });
  });
});

describe('numbers as text', () => {
  it('writes millimetres and centimetres exactly', () => {
    expect(mmText(-300, 1)).toBe('−0.3');
    expect(mmText(19_400, 2)).toBe('19.40');
    expect(mmText(825, 3)).toBe('0.825');
    expect(mmText(0, 2)).toBe('0.00');
    expect(() => mmText(19_450, 1)).toThrow();
    expect(cmText(19_400, 2)).toBe('1.940');
    expect(cmText(19_400, 1)).toBe('1.94');
    expect(cmText(820, 2)).toBe('0.082');
    expect(cmText(-300, 1)).toBe('−0.03');
  });
  it('reads what a student types without floating point', () => {
    expect(parseMm('19.40')).toEqual({ um: 19_400, places: 2 });
    expect(parseMm('-0.3')).toEqual({ um: -300, places: 1 });
    expect(parseMm('−0.05')).toEqual({ um: -50, places: 2 });
    expect(parseMm('+0.04')).toEqual({ um: 40, places: 2 });
    expect(parseMm('0,82')).toEqual({ um: 820, places: 2 });
    expect(parseMm('1.2345')).toBeNull();
    expect(parseMm('abc')).toBeNull();
    expect(parseWhole('07')).toBe(7);
    expect(parseWhole('7.5')).toBeNull();
  });
  it('rounds to significant figures and counts them', () => {
    expect(sigText(3.8227, 3)).toBe('3.82');
    expect(sigText(0.02439, 3)).toBe('0.0244');
    expect(sigText(4.0001, 3)).toBe('4.00');
    expect(sigFigsOf('3.80')).toBe(3);
    expect(sigFigsOf('0.024')).toBe(2);
    expect(sigFigsOf('19.40')).toBe(4);
    expect(sigFigsOf('2.44')).toBe(3);
  });
  it('works out the results the experiments ask for', () => {
    // A 1.940 cm bob: V = πd³/6 = 3.823 cm³.
    expect(sigText(sphereVolumeCm3(19_400), 4)).toBe('3.823');
    // A 0.82 mm wire read to 0.01 mm: ΔA/A = 2 × 0.01/0.82 × 100 = 2.44 %.
    expect(sigText(areaPercentError(820, 10), 3)).toBe('2.44');
  });
});

describe('Practice and Exam set-ups', () => {
  it('gives sizes and zero errors that are whole least counts, the same for the same seed', () => {
    for (const n of VERNIER_NS) {
      for (let seed = 1; seed <= 40; seed++) {
        const s = vernierSetup(seed, n);
        const lc = vernierLC(n);
        expect(s).toEqual(vernierSetup(seed, n));
        expect(s.size % lc).toBe(0);
        expect(Math.abs(s.zero % lc)).toBe(0);
        expect(Math.abs(s.zero)).toBeLessThanOrEqual((n / 2) * lc);
        const [lo, hi] = VERNIER_OBJECTS[s.object].range;
        expect(s.size).toBeGreaterThanOrEqual(lo);
        expect(s.size).toBeLessThanOrEqual(hi);
        expect(s.places.reduce((a, b) => a + b, 0)).toBe(4 * s.size);
        for (const p of s.places) expect(p % lc).toBe(0);
      }
    }
    for (const [p, n] of SCREWS) {
      for (let seed = 1; seed <= 40; seed++) {
        const s = screwSetup(seed, p, n);
        const lc = screwLC(p, n);
        expect(s.size % lc).toBe(0);
        expect(Math.abs(s.zero % lc)).toBe(0);
        expect(s.places.reduce((a, b) => a + b, 0)).toBe(4 * s.size);
      }
    }
  });
  it('gives both signs of zero error and none', () => {
    const signs = new Set(Array.from({ length: 60 }, (_, i) => Math.sign(vernierSetup(i + 1, 20).zero)));
    expect(signs).toEqual(new Set([1, -1, 0]));
  });
});
