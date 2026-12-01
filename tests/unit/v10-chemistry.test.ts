// v10 chemistry simulators: every calculation against values worked by hand, the edge cases the brief
// names (10⁻⁸ M acid), and past-paper numericals (numbers only; the papers stay out of the repository).
import { describe, expect, it } from 'vitest';
import { acidBuffer, arrhenius, baseBuffer, cell, concAt, ELECTRODES, equilibrate, halfLife, idealPressure, indicatorAt, kAt, kpOf, PH_INDICATORS, quotient, rateRatio, REACTIONS, saltPh, solution, strongAcid, strongBase, weakAcid, weakBase } from '../../src/sims/calc/chem';

const close = (a: number, b: number, rel = 1e-3) => expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.abs(b) * rel + 1e-12);
const E = (id: string) => ELECTRODES.find((e) => e.id === id)!;

describe('pH', () => {
  it('0.01 M HCl: pH 2; 0.01 M NaOH: pH 12', () => {
    close(strongAcid(0.01).pH, 2);
    close(strongBase(0.01).pH, 12);
  });
  it('10⁻⁸ M HCl is just acidic, pH 6.98, not 8', () => {
    const r = strongAcid(1e-8);
    close(r.pH, 6.978);
    expect(r.pH).toBeLessThan(7);
  });
  it('0.1 M acetic acid (Ka 1.8 × 10⁻⁵): [H⁺] = √(KaC), pH 2.87, α = 1.34%', () => {
    const r = weakAcid(0.1, 1.8e-5);
    close(r.h, 1.3416e-3);
    close(r.pH, 2.872);
    close(r.alpha!, 0.013416);
    expect(r.approx).toBe(true);
  });
  it('a weak acid too ionised for the shortcut uses the quadratic', () => {
    const r = weakAcid(0.001, 1e-3);
    expect(r.approx).toBe(false);
    close(r.h, 6.18e-4, 2e-3);
  });
  it('0.1 M NH₃ (Kb 1.8 × 10⁻⁵): pH 11.13', () => close(weakBase(0.1, 1.8e-5).pH, 11.128));
  it("Henderson's equation: equal acid and salt gives pH = pKa; tenfold salt adds 1", () => {
    close(acidBuffer(4.74, 0.1, 0.1).pH, 4.74);
    close(acidBuffer(4.74, 1, 0.1).pH, 5.74);
    close(baseBuffer(4.74, 0.1, 0.1).pH, 9.26);
  });
  it('salt hydrolysis at 0.1 M with pKa = pKb = 4.74', () => {
    close(saltPh('salt-wa-sb', 0.1, 4.74, 4.74).pH, 8.87);
    close(saltPh('salt-sa-wb', 0.1, 4.74, 4.74).pH, 5.13);
    close(saltPh('salt-wa-wb', 0.1, 4.74, 4.74).pH, 7);
  });
  it('indicators: methyl orange red at pH 2, phenolphthalein pink at 11', () => {
    expect(indicatorAt(PH_INDICATORS[0], 2).word).toBe('red');
    expect(indicatorAt(PH_INDICATORS[1], 11).word).toBe('pink');
    expect(indicatorAt(PH_INDICATORS[1], 7).word).toBe('colourless');
  });
});

describe('solution concentrations', () => {
  it('5.85 g NaCl in 250 mL (ρ = 1): 0.4 M, 0.410 m, 2.34%, x = 0.00732', () => {
    const r = solution(5.85, 58.5, 250, 1, 1);
    close(r.moles, 0.1);
    close(r.molarity, 0.4);
    close(r.molality, 0.40958);
    close(r.massPercent, 2.34);
    close(r.ppm, 23400);
    close(r.moleFraction, 0.007318);
  });
  it('oxalic acid: normality is twice molarity', () => {
    const r = solution(1.575, 126, 250, 1, 2);
    close(r.molarity, 0.05);
    close(r.normality, 0.1);
  });
});

describe('gases', () => {
  it('1 mol at 273 K in 22.4 L is 1 atm', () => close(idealPressure(1, 273, 22.4), 1.0006));
});

describe('equilibrium', () => {
  const hi = REACTIONS.find((r) => r.id === 'hi')!;
  const nh3 = REACTIONS.find((r) => r.id === 'nh3')!;
  it('H₂ + I₂ ⇌ 2HI from 1 M each, Kc = 50: (2x)²/(1 − x)² = 50, x = 0.780', () => {
    const c = equilibrate(hi, [1, 1, 0], 50);
    close(c[0], 1 - 0.77952);
    close(c[2], 2 * 0.77952);
    close(quotient(hi, c), 50);
  });
  it('Kp = Kc(RT)^Δn: for NH₃, Δn = −2', () => {
    const { Kp, dn } = kpOf(nh3, 0.5, 673);
    expect(dn).toBe(-2);
    close(Kp, 1.6378e-4);
  });
  it('heating an exothermic reaction lowers K', () => {
    expect(kAt(nh3, 723)).toBeLessThan(nh3.Kc);
    expect(kAt(REACTIONS.find((r) => r.id === 'n2o4')!, 348)).toBeGreaterThan(4.6e-3);
  });
});

describe('rate laws', () => {
  it('first order: after one half-life (0.693/k) half is left', () => {
    close(halfLife(1, 1, 0.1), 6.9315);
    close(concAt(1, 1, 0.1, 6.9315), 0.5);
  });
  it('zero order: [A] = [A]₀ − kt, t½ = [A]₀/2k, and never below zero', () => {
    close(concAt(0, 1, 0.05, 10), 0.5);
    close(halfLife(0, 1, 0.05), 10);
    expect(concAt(0, 1, 0.05, 100)).toBe(0);
  });
  it('second order: 1/[A] = 1/[A]₀ + kt', () => {
    close(concAt(2, 1, 0.1, 10), 0.5);
    close(halfLife(2, 1, 0.1), 10);
  });
});

describe('Arrhenius', () => {
  it('k = Ae^(−Ea/RT): A = 10¹⁰, Ea = 50 kJ/mol, 298 K gives 17.2 s⁻¹', () => close(arrhenius(1e10, 50000, 298), 17.19));
  it('50 kJ/mol: 298 K to 308 K nearly doubles k', () => close(rateRatio(50000, 298, 308), 1.926, 2e-3));
});

describe('cells and the Nernst equation', () => {
  it('Daniell cell at 1 M: E° = E = 1.10 V, n = 2, ΔG = −212 kJ', () => {
    const c = cell(E('Zn'), E('Cu'), 1, 1);
    close(c.E0, 1.1);
    close(c.E, 1.1);
    expect(c.n).toBe(2);
    close(c.dG, -212300);
    expect(c.anode.id).toBe('Zn');
  });
  it('less Zn²⁺ raises E: [Zn²⁺] = 0.001 M gives 1.19 V', () => close(cell(E('Zn'), E('Cu'), 0.001, 1).E, 1.18865));
  it('the anode is whichever has the lower E°, in either order', () => {
    expect(cell(E('Ag'), E('Cu'), 1, 1).anode.id).toBe('Cu');
    expect(cell(E('Al'), E('Cu'), 1, 1).n).toBe(6);
  });
  it('Cu | Cu²⁺ || Ag⁺ | Ag: Q = [Cu²⁺]/[Ag⁺]²', () => {
    const c = cell(E('Cu'), E('Ag'), 0.1, 0.1);
    close(c.Q, 10);
    close(c.E, 0.46 - (0.0591 / 2) * 1);
  });
});

describe('past papers (numbers only)', () => {
  it('ISC 2018: 40% of a first-order reaction in 50 min, so 80% in 158 min', () => {
    const k = (2.303 / 50) * Math.log10(100 / 60);
    const t80 = (2.303 / k) * Math.log10(100 / 20);
    close(t80, 157.5, 2e-3);
    // The tool's own rate law agrees: [A] after t80 is a fifth of [A]₀.
    close(concAt(1, 1, Math.log(100 / 60) / 50, t80), 0.2, 2e-3);
  });
  it('ISC 2020: half-lives of 30 min at 300 K and 10 min at 320 K: Ea = 43.8 kJ/mol', () => {
    const Ea = (2.303 * 8.314 * Math.log10(3)) / (1 / 300 - 1 / 320);
    close(Ea, 43850, 2e-3);
    close(rateRatio(Ea, 300, 320), 3);
  });
  it('ISC 2024: k = 0.02 s⁻¹ at 500 K and 0.07 s⁻¹ at 700 K: Ea = 18.2 kJ/mol', () => {
    const Ea = (2.303 * 8.314 * Math.log10(0.07 / 0.02)) / (1 / 500 - 1 / 700);
    close(Ea, 18230, 2e-3);
    close(rateRatio(Ea, 500, 700), 3.5);
  });
});
