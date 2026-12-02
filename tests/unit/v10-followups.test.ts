// v10 follow-ups: a number raised to a power is bracketed when written in standard form, and a
// simulator's numbers stay within their limits however they were entered.
import { describe, expect, it } from 'vitest';
import { texBase } from '../../src/sims/kit/num';
import { clampSim, validSim } from '../../src/sims/kit/codec';

describe('texBase', () => {
  it('leaves an ordinary positive number bare', () => {
    expect(texBase(3)).toBe('3');
    expect(texBase(0.5)).toBe('0.5');
  });
  it('brackets a negative number, so (−3)² is 9, not −9', () => {
    expect(texBase(-3)).toBe('(-3)');
  });
  it('brackets standard form, which would otherwise be 10^{13}^2 (not LaTeX)', () => {
    expect(texBase(1.672e13)).toBe('(1.672\\times10^{13})');
    expect(`${texBase(1.672e13)}^2`).not.toMatch(/\}\^\{?\d+\}?\^/);
  });
});

describe('clampSim and validSim', () => {
  const spec = { defaults: { zr: 3, zi: 4, op: 'add' }, limits: { zr: [-100, 100] as const, zi: [-100, 100] as const } };
  it('pulls a value back to its limit', () => {
    expect(clampSim(spec, { zr: 1.67e13, zi: -2e9, op: 'add' })).toEqual({ zr: 100, zi: -100, op: 'add' });
  });
  it('returns the same object when nothing is out of range', () => {
    const s = { zr: 5, zi: -5, op: 'add' };
    expect(clampSim(spec, s)).toBe(s);
  });
  it('refuses a saved visit from outside the limits', () => {
    expect(validSim(spec, { zr: 1.67e13, zi: 4, op: 'add' })).toBe(false);
    expect(validSim(spec, { zr: 99, zi: 4, op: 'add' })).toBe(true);
  });
});
