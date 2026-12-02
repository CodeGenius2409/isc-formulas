// v10 physics simulators: every calculation against values worked by hand, the edge cases the brief
// names, and past-paper numericals (numbers only; the papers themselves stay out of the repository).
import { describe, expect, it } from 'vitest';
import { atwood, collide, effectiveK, slidesFromRest, slope, tableAtwood } from '../../src/sims/calc/mechanics';
import { beats, mode, omegaOf, shmAt, shmEnergy, stringSpeed } from '../../src/sims/calc/oscillations';
import { combine, lcr, plateCapacitance } from '../../src/sims/calc/electric';
import { apparentDepth, refract, wavelengthColor, ydse, ydseIntensity } from '../../src/sims/calc/optics';
import { bohrLevel, decay, photoelectric, transition } from '../../src/sims/calc/modern';
import { idealTrajectory } from '../../src/sims/lib/projectile';
import { labelBlocks, solveCircuit, toNetlist } from '../../src/sims/lib/circuit';
import { blockCurrent, encodeBlock, equivalentSteps, parseBlock, potentiometer, wheatstone } from '../../src/sims/lib/circuit-v10';
import { sig, tex, texSub } from '../../src/sims/kit/num';
import { readSim, writeSim } from '../../src/sims/kit/codec';

const close = (a: number, b: number, rel = 1e-3) => expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.abs(b) * rel + 1e-12);

describe('numbers as ISC writes them', () => {
  it('scientific notation with superscripts and a true minus', () => {
    expect(sig(1e-12)).toBe('1.00 × 10⁻¹²');
    expect(sig(-0.25)).toBe('−0.25');
    expect(sig(2.5)).toBe('2.5');
    expect(sig(6.02e23)).toBe('6.02 × 10²³');
    expect(sig(0)).toBe('0');
  });
  it('LaTeX never has a bare ^ or e', () => {
    expect(tex(1e-12)).toBe('1.00\\times10^{-12}');
    expect(tex(1e-5, 4)).toBe('1.00\\times10^{-5}');
    expect(tex(6.325e-5, 4)).toBe('6.325\\times10^{-5}');
    expect(texSub(-3, 3)).toBe('(-3)');
  });
});

describe('simulator state in the address', () => {
  const spec = { defaults: { mode: 'a', k: 1, on: false }, choices: { mode: ['a', 'b'] as const }, limits: { k: [0, 10] as const } };
  it('reads only what is named, clamps numbers and rejects unknown choices', () => {
    expect(readSim(spec, new URLSearchParams(''))).toBeNull();
    expect(readSim(spec, new URLSearchParams('k=50&mode=zzz&on=1'))).toEqual({ mode: 'a', k: 10, on: true });
  });
  it('writes only what differs from the defaults', () => {
    expect(writeSim(spec, { mode: 'b', k: 1, on: false })).toEqual({ mode: 'b', k: null, on: null });
  });
});

describe('Atwood machine', () => {
  it('5 kg and 3 kg: a = 2g/8, T = 2m₁m₂g/(m₁ + m₂)', () => {
    const r = atwood(5, 3, 9.8);
    close(r.a, 2.45);
    close(r.T, 36.75);
    expect(r.moves).toBe('m1');
  });
  it('equal masses: no acceleration, T = mg', () => {
    const r = atwood(4, 4, 9.8);
    expect(r.a).toBe(0);
    close(r.T, 39.2);
    expect(r.moves).toBe('none');
  });
  it('on a rough table: friction big enough holds it', () => {
    expect(tableAtwood(4, 1, 0.5, 10).a).toBe(0);
  });
  it('on a rough table: a = (m₂ − μm₁)g/(m₁ + m₂), T = m₁m₂g(1 + μ)/(m₁ + m₂)', () => {
    const r = tableAtwood(2, 3, 0.2, 10);
    close(r.a, 5.2);
    close(r.T, 14.4);
  });
});

describe('inclined plane', () => {
  const base = { m: 2, g: 9.8, F: 0, phi: 0 };
  it('slides from rest when tan θ > μ: a = g(sin θ − μ cos θ) down the slope', () => {
    const r = slope({ ...base, deg: 30, mu: 0.2, motion: 'rest' });
    expect(r.moving).toBe(true);
    close(r.a, -3.2026);
  });
  it('μ big enough that nothing moves: friction = mg sin θ, a = 0', () => {
    const r = slope({ ...base, deg: 20, mu: 0.5, motion: 'rest' });
    expect(r.moving).toBe(false);
    expect(r.a).toBe(0);
    close(r.f, 6.7036);
  });
  it('at exactly the angle of repose it just holds', () => {
    expect(slidesFromRest((Math.atan(0.5) * 180) / Math.PI, 0.5)).toBe(false);
    expect(slidesFromRest(30, 0.5)).toBe(true);
    expect(slidesFromRest(20, 0.5)).toBe(false);
  });
  it('projected up the slope: a = −g(sin θ + μ cos θ)', () => {
    close(slope({ ...base, deg: 30, mu: 0.2, motion: 'up' }).a, -6.5974);
  });
});

describe('collisions', () => {
  it('equal masses, elastic: the velocities swap', () => {
    const r = collide(2, 5, 2, 0, 1);
    close(r.v1, 0);
    close(r.v2, 5);
  });
  it('2 kg at 5 m/s hits 3 kg at rest, elastic: −1 and 4 m/s, KE kept', () => {
    const r = collide(2, 5, 3, 0, 1);
    close(r.v1, -1);
    close(r.v2, 4);
    close(r.pAfter, 10);
    close(r.keAfter, 25);
  });
  it('perfectly inelastic: they move together and 15 J is lost', () => {
    const r = collide(2, 5, 3, 0, 0);
    close(r.v1, 2);
    close(r.v2, 2);
    close(r.keLost, 15);
  });
  it('hitting a wall elastically reverses the velocity', () => {
    close(collide(2, 5, Infinity, 0, 1).v1, -5);
  });
});

describe('projectile', () => {
  it('20 m/s at 45°: T = 2u sin θ/g, H = u² sin² θ/2g, R = u² sin 2θ/g', () => {
    const r = idealTrajectory({ speed: 20, angle: 45, height: 0, g: 9.8, drag: 0 });
    close(r.flightTime, 2.8862);
    close(r.maxHeight, 10.204);
    close(r.range, 40.816);
  });
  it('θ and 90° − θ have the same range', () => {
    const a = idealTrajectory({ speed: 20, angle: 30, height: 0, g: 9.8, drag: 0 });
    const b = idealTrajectory({ speed: 20, angle: 60, height: 0, g: 9.8, drag: 0 });
    close(a.range, b.range, 1e-9);
  });
});

describe('springs and SHM', () => {
  it('two equal springs: k/2 in series, 2k in parallel', () => {
    expect(effectiveK('series', 100, 100)).toBe(50);
    expect(effectiveK('parallel', 100, 100)).toBe(200);
    expect(effectiveK('single', 100, 7)).toBe(100);
  });
  it('ω = √(k/m) and T = 2π/ω; a seconds pendulum is about 0.993 m long', () => {
    const w = omegaOf('spring', { k: 40, m: 1, L: 1, g: 9.8 });
    close(w, 6.3246);
    close((2 * Math.PI) / w, 0.99346);
    close((2 * Math.PI) / omegaOf('pendulum', { k: 1, m: 1, L: 0.993, g: 9.8 }), 2.0, 1e-3);
  });
  it('x, v and a a quarter-period in: at the extreme', () => {
    const r = shmAt(0.1, 2, 0, Math.PI / 4);
    close(r.x, 0.1);
    expect(Math.abs(r.v)).toBeLessThan(1e-12);
    close(r.a, -0.4);
  });
  it('KE + PE is constant, ½mω²A²', () => {
    const e = shmEnergy(1, Math.sqrt(40), 0.1, 0.06);
    close(e.total, 0.2);
    close(e.ke + e.pe, 0.2, 1e-12);
  });
});

describe('waves', () => {
  it('256 Hz and 260 Hz forks: 4 beats per second', () => {
    expect(beats(256, 260)).toEqual({ fBeat: 4, period: 0.25 });
    expect(beats(10, 10).period).toBe(Infinity);
  });
  it('a string in its third harmonic: λ = 2L/3, 4 nodes, 3 antinodes', () => {
    const r = mode('string', 1, 100, 3);
    close(r.lambda, 2 / 3);
    close(r.f, 150);
    expect([r.nodes, r.antinodes]).toEqual([4, 3]);
  });
  it("a closed pipe's second mode is its third harmonic, 3v/4L", () => {
    const r = mode('closed', 1, 340, 2);
    expect(r.harmonic).toBe(3);
    close(r.f, 255);
  });
  it('an open pipe has antinodes at both ends', () => {
    const r = mode('open', 1, 340, 1);
    close(r.f, 170);
    expect([r.nodes, r.antinodes]).toEqual([1, 2]);
  });
  it('v = √(T/μ)', () => close(stringSpeed(100, 0.01), 100));
});

describe('DC circuits', () => {
  it('the circuit text round-trips', () => {
    const text = 'S(E12r0.5,R2,P(S(R3),S(R6)),R4)';
    expect(encodeBlock(parseBlock(text)!)).toBe(text);
    expect(parseBlock('S(R2')).toBeNull();
    expect(parseBlock('nonsense')).toBeNull();
  });
  it('series and parallel: 2 + (3 ∥ 6) + 4 = 8 Ω, I = 12/(8 + 0.5)', () => {
    const root = parseBlock('S(E12r0.5,R2,P(S(R3),S(R6)),R4)')!;
    const labels = labelBlocks(root);
    expect(equivalentSteps(root, labels)!.total).toBeCloseTo(8, 12);
    const sol = solveCircuit(toNetlist(root));
    const results = new Map(sol.elements.map((e) => [e.id, e]));
    close(blockCurrent(root, results), 12 / 8.5);
    // The 3 Ω carries twice the 6 Ω's current.
    const r2 = sol.elements.find((e) => e.label === 'R2')!;
    const r3 = sol.elements.find((e) => e.label === 'R3')!;
    close(r2.current / r3.current, 2);
  });
  it('a balanced Wheatstone bridge: no galvanometer current', () => {
    expect(Math.abs(wheatstone({ P: 10, Q: 20, R: 15, S: 30, G: 50, E: 6, r: 1 }).ig)).toBeLessThan(1e-12);
    expect(Math.abs(wheatstone({ P: 10, Q: 20, R: 15, S: 40, G: 50, E: 6, r: 1 }).ig)).toBeGreaterThan(1e-4);
  });
  it('a metre bridge balances at l = 100R/(R + S): 40 cm for 4 Ω and 6 Ω', () => {
    expect(Math.abs(wheatstone({ P: 4, Q: 6, R: 0.8, S: 1.2, G: 50, E: 2, r: 1 }).ig)).toBeLessThan(1e-12);
  });
  it('potentiometer, internal resistance: l₁ = 90 cm, l₂ = 75 cm, r = R(l₁ − l₂)/l₂ = 1 Ω', () => {
    const base = { E0: 2, Rh: 2, Rw: 10, L: 100, E1: 1.5, r1: 1, G: 20, l: 50 };
    const open = potentiometer({ ...base, shunt: 0 });
    const shut = potentiometer({ ...base, shunt: 5 });
    close(open.balance, 90);
    close(shut.balance, 75);
    close((5 * (open.balance - shut.balance)) / shut.balance, 1);
    expect(Math.abs(potentiometer({ ...base, shunt: 0, l: 90 }).ig)).toBeLessThan(1e-9);
  });
});

describe('LCR and capacitors', () => {
  const L = 0.1;
  const C = 10e-6;
  it('at resonance: f₀ = 1/2π√(LC), Z = R, φ = 0, Q = (1/R)√(L/C), Δf = R/2πL', () => {
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
    close(f0, 159.155);
    const r = lcr(50, L, C, 10, f0);
    close(r.Z, 50);
    close(r.I, 0.2);
    expect(Math.abs(r.phi)).toBeLessThan(1e-9);
    expect(r.nature).toBe('resistive');
    close(r.Q, 2);
    close(r.bandwidth, 79.577);
  });
  it('below resonance it is capacitive', () => {
    const r = lcr(50, L, C, 10, 60);
    close(r.XL, 37.699);
    close(r.XC, 265.26);
    expect(r.nature).toBe('capacitive');
    expect(r.phi).toBeLessThan(0);
  });
  it('parallel plates with a dielectric slab: C = ε₀A/(d − t + t/K)', () => {
    close(plateCapacitance(0.01, 0.002, 5, 0, 0), 4.425e-11);
    close(plateCapacitance(0.01, 0.002, 5, 0.002, 1), 2.2125e-10);
    close(plateCapacitance(0.01, 0.002, 5, 0.001, 1), 7.375e-11);
  });
  it('2 μF and 4 μF in series across 12 V: 16 μC on each, 8 V and 4 V', () => {
    const r = combine([2e-6, 4e-6], 'series', 12);
    close(r.C, 4e-6 / 3);
    close(r.Q, 1.6e-5);
    close(r.each[0].V, 8);
    close(r.each[1].V, 4);
  });
  it('in parallel the charges add', () => {
    const r = combine([2e-6, 4e-6, 6e-6], 'parallel', 12);
    close(r.C, 12e-6);
    close(r.each[0].Q, 24e-6);
  });
});

describe('optics', () => {
  it("Snell's law, glass to air at 30°: r = 48.6°, i_c = 41.8°", () => {
    const r = refract(1.5, 1, 30);
    close(r.r!, 48.59);
    close(r.critical!, 41.81);
  });
  it('at exactly the critical angle the ray grazes the surface', () => {
    const c = (Math.asin(1 / 1.5) * 180) / Math.PI;
    const r = refract(1.5, 1, c);
    expect(r.grazing).toBe(true);
    expect(r.r).toBe(90);
    expect(r.tir).toBe(false);
  });
  it('past the critical angle: total internal reflection', () => {
    expect(refract(1.5, 1, 50).tir).toBe(true);
    expect(refract(1, 1.5, 89).tir).toBe(false);
  });
  it('into glass the ray bends towards the normal', () => close(refract(1, 1.5, 40).r!, 25.374));
  it('20 cm of water looks 15.0 cm deep', () => close(apparentDepth(20, 1.33).apparent, 15.038));
  it('YDSE intensity is greatest at the centre and zero half a fringe out', () => {
    expect(ydseIntensity(0, 6e-7, 5e-4, 1)).toBe(1);
    expect(ydseIntensity(ydse(6e-7, 5e-4, 1, 1).dark, 6e-7, 5e-4, 1)).toBeLessThan(1e-12);
    expect(wavelengthColor(300)).toBeNull();
    expect(wavelengthColor(650)).toMatch(/^rgb\(255, 0, 0\)$/);
  });
});

describe('modern physics', () => {
  it('Bohr: r₃ = 0.476 nm, E₃ = −1.51 eV', () => {
    close(bohrLevel(3).r, 0.4761);
    close(bohrLevel(3).E, -1.5111);
  });
  it('3 → 2 is the red Balmer line, 656 nm', () => {
    const t = transition(3, 2);
    close(t.dE, 1.8889);
    close(t.lambda, 656.33);
    expect(t.series).toBe('Balmer');
    expect(t.region).toBe('visible');
  });
  it('2 → 1, Lyman alpha: 10.2 eV, 122 nm, ultraviolet', () => {
    const t = transition(2, 1);
    close(t.dE, 10.2);
    close(t.lambda, 121.54);
    expect(t.region).toBe('ultraviolet');
  });
  it('photoelectric: 8 × 10¹⁴ Hz on 2.3 eV gives 1.02 eV; below the threshold, nothing', () => {
    const p = photoelectric(8e14, 2.3);
    close(p.photon, 3.315);
    close(p.kmax, 1.015);
    close(p.f0, 5.5505e14);
    expect(photoelectric(4.3e14, 2.3).emits).toBe(false);
    expect(photoelectric(4.3e14, 2.3).kmax).toBe(0);
  });
  it('decay: after one half-life, half is left; λ = ln 2/T½; τ = 1/λ', () => {
    const d = decay(1000, 10, 10);
    close(d.N, 500);
    close(d.lambda, 0.069315);
    close(d.activity, 34.657);
    close(d.mean, 14.427);
  });
});

describe('past papers (numbers only)', () => {
  it('ISC 2020: YDSE with D = 1.2 m, d = 5 mm, λ = 600 nm: β = 0.144 mm, 10th bright at 1.44 mm', () => {
    const r = ydse(600e-9, 5e-3, 1.2, 10);
    close(r.beta, 1.44e-4);
    close(r.bright, 1.44e-3);
  });
  it('ISC 2018: potentiometer balances 2 V at 120 cm, so 1.5 V at 90 cm', () => {
    // A driver that gives 2 V at 120 cm: k = 1/60 V cm⁻¹ on a 200 cm, 10 Ω wire with 4 V and 2 Ω.
    const base = { E0: 4, Rh: 2, Rw: 10, L: 200, r1: 0, shunt: 0, G: 20, l: 50 };
    close(potentiometer({ ...base, E1: 2 }).balance, 120);
    close(potentiometer({ ...base, E1: 1.5 }).balance, 90);
  });
  it('ISC 2018: the shortest Balmer wavelength (series limit) is 4/R = 365 nm', () => {
    close(transition(Infinity, 2).lambda, 364.63);
  });
});
