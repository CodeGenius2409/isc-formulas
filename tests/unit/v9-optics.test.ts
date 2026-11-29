// The optics bench: the lens and mirror formulas and their signs, for every object position and
// every element, against a table worked by hand; and the rays drawn agreeing with the readouts.
import { describe, expect, it } from 'vitest';
import { combination, image, nature, objectZone, prism, signedF, trace, working, type ElementKind } from '../../src/tools/optics/physics';

// f = 10 cm in size. u in cm, Cartesian. Worked by hand from 1/v − 1/u = 1/f (lens) and 1/v + 1/u = 1/f (mirror).
const TABLE: { kind: ElementKind; u: number; zone: string; v: number; m: number; nature: string }[] = [
  { kind: 'convex-lens', u: -30, zone: 'Beyond 2F', v: 15, m: -0.5, nature: 'Real, inverted, diminished' },
  { kind: 'convex-lens', u: -20, zone: 'At 2F', v: 20, m: -1, nature: 'Real, inverted, same size' },
  { kind: 'convex-lens', u: -15, zone: 'Between F and 2F', v: 30, m: -2, nature: 'Real, inverted, magnified' },
  { kind: 'convex-lens', u: -10, zone: 'At F', v: Infinity, m: Infinity, nature: 'At infinity' },
  { kind: 'convex-lens', u: -5, zone: 'Between F and the optical centre', v: -10, m: 2, nature: 'Virtual, upright, magnified' },
  { kind: 'concave-lens', u: -30, zone: 'Anywhere in front', v: -7.5, m: 0.25, nature: 'Virtual, upright, diminished' },
  { kind: 'concave-lens', u: -20, zone: 'Anywhere in front', v: -20 / 3, m: 1 / 3, nature: 'Virtual, upright, diminished' },
  { kind: 'concave-lens', u: -15, zone: 'Anywhere in front', v: -6, m: 0.4, nature: 'Virtual, upright, diminished' },
  { kind: 'concave-lens', u: -10, zone: 'Anywhere in front', v: -5, m: 0.5, nature: 'Virtual, upright, diminished' },
  { kind: 'concave-lens', u: -5, zone: 'Anywhere in front', v: -10 / 3, m: 2 / 3, nature: 'Virtual, upright, diminished' },
  { kind: 'concave-mirror', u: -30, zone: 'Beyond C', v: -15, m: -0.5, nature: 'Real, inverted, diminished' },
  { kind: 'concave-mirror', u: -20, zone: 'At C', v: -20, m: -1, nature: 'Real, inverted, same size' },
  { kind: 'concave-mirror', u: -15, zone: 'Between F and C', v: -30, m: -2, nature: 'Real, inverted, magnified' },
  { kind: 'concave-mirror', u: -10, zone: 'At F', v: Infinity, m: Infinity, nature: 'At infinity' },
  { kind: 'concave-mirror', u: -5, zone: 'Between F and the pole', v: 10, m: 2, nature: 'Virtual, upright, magnified' },
  { kind: 'convex-mirror', u: -30, zone: 'Anywhere in front', v: 7.5, m: 0.25, nature: 'Virtual, upright, diminished' },
  { kind: 'convex-mirror', u: -20, zone: 'Anywhere in front', v: 20 / 3, m: 1 / 3, nature: 'Virtual, upright, diminished' },
  { kind: 'convex-mirror', u: -15, zone: 'Anywhere in front', v: 6, m: 0.4, nature: 'Virtual, upright, diminished' },
  { kind: 'convex-mirror', u: -10, zone: 'Anywhere in front', v: 5, m: 0.5, nature: 'Virtual, upright, diminished' },
  { kind: 'convex-mirror', u: -5, zone: 'Anywhere in front', v: 10 / 3, m: 2 / 3, nature: 'Virtual, upright, diminished' },
  { kind: 'plane-mirror', u: -12, zone: 'In front of the mirror', v: 12, m: 1, nature: 'Virtual, upright, same size' },
];

describe('the lens and mirror formulas, case by case', () => {
  for (const row of TABLE) {
    it(`${row.kind}, u = ${row.u} cm: ${row.zone}`, () => {
      const f = signedF(row.kind, 10);
      const img = image(row.kind, row.u, f);
      expect(objectZone(row.kind, row.u, f)).toBe(row.zone);
      if (!Number.isFinite(row.v)) {
        expect(img.atInfinity).toBe(true);
      } else {
        expect(img.v).toBeCloseTo(row.v, 9);
        expect(img.m).toBeCloseTo(row.m, 9);
      }
      expect(nature(img).startsWith(row.nature)).toBe(true);
    });
  }

  it('shows the formula, the numbers, then v and m', () => {
    const steps = working('convex-lens', -15, 10);
    const all = steps.map((s) => `${s.say ?? ''} ${s.tex ?? ''}`).join(' | ');
    expect(all).toMatch(/\\frac\{1\}\{v\}-\\frac\{1\}\{u\}=\\frac\{1\}\{f\}/);
    expect(all).toMatch(/v=30\\text\{ cm\}/);
    expect(all).toMatch(/m=\\frac\{v\}\{u\}=\\frac\{30\}\{\(-15\)\}=-2/);
    expect(working('concave-mirror', -15, -10).map((s) => s.tex ?? '').join(' ')).toMatch(/m=-\\frac\{v\}\{u\}/);
  });
});

describe('the drawing agrees with the readouts', () => {
  const cases: [ElementKind, number][] = [
    ['convex-lens', -30],
    ['convex-lens', -15],
    ['convex-lens', -5],
    ['concave-lens', -20],
    ['concave-mirror', -30],
    ['concave-mirror', -5],
    ['convex-mirror', -15],
  ];
  for (const [kind, u] of cases) {
    it(`${kind}, u = ${u}: every traced ray passes through the computed image`, () => {
      const at = 60;
      const f = signedF(kind, 10);
      const img = image(kind, u, f);
      const h = 3;
      const ix = at + img.v;
      const iy = h * img.m;
      for (const slope of [-0.2, -0.05, 0, 0.07, 0.15]) {
        const ray = trace(at + u, h, slope, [{ kind, x: at, f }], [0, 150]);
        // The last segment (real) or its backward extension (virtual) passes through the image.
        const [p, q] = img.real ? ray.pts.slice(-2) : ray.virtual[0];
        const yAt = p[1] + ((q[1] - p[1]) / (q[0] - p[0])) * (ix - p[0]);
        expect(yAt).toBeCloseTo(iy, 6);
      }
    });
  }

  it('two lenses in contact add their powers', () => {
    const c = combination(20, -30, 0);
    expect(c.P).toBeCloseTo(5 - 10 / 3, 9);
    expect(c.F).toBeCloseTo(60, 9);
    const far = combination(20, 30, 10);
    expect(far.F).toBeCloseTo(1 / (1 / 20 + 1 / 30 - 10 / 600), 9);
  });

  it('the prism: deviation is least at r₁ = r₂, and gives n back', () => {
    const p = prism(60, 1.5, 48.59);
    expect(p.r1).toBeCloseTo(30, 1);
    expect(p.dMin).toBeCloseTo(37.18, 1);
    const n = Math.sin(((60 + p.dMin) / 2) * (Math.PI / 180)) / Math.sin(30 * (Math.PI / 180));
    expect(n).toBeCloseTo(1.5, 9);
    // Any other incidence deviates more.
    for (const i of [35, 40, 60, 70]) expect(prism(60, 1.5, i).delta!).toBeGreaterThan(p.dMin);
    expect(prism(60, 1.5, 20).e).toBeNull();
  });
});
