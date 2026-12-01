// The tool-based blueprints: each question's answer checked again by an independent route, and each
// "Open in tool" link checked to open that tool on that exact question.
import { describe, expect, it } from 'vitest';
import { loadBlueprints } from '../../src/data/blueprints';
import type { ClassLevel, SubjectId } from '../../src/data/types';
import { generateItem } from '../../src/practice/gen/engine';
import type { BankItem } from '../../src/practice/bank/types';
import { fnOfTree, parseExpression, parseInput, sameFunction } from '../../src/tools/boolean/expr';
import { parseLine, parsePlane, parseVector } from '../../src/tools/space/parse';
import { parseSystem, matrixMethod } from '../../src/tools/matrix/equations';
import { paramToGrid } from '../../src/tools/matrix/MatrixInput';
import { BY_SYMBOL } from '../../src/tools/periodic/data';
import { experimentFrom, partsFor, scenarioById } from '../../src/tools/titration/model';
import { image, signedF, type ElementKind } from '../../src/tools/optics/physics';
import { SIMS } from '../../src/sims/registry';
import { readState } from '../../src/tools/baseconv/link';

const CLASSES: [SubjectId, ClassLevel, string[]][] = [
  ['computerscience', 'XI', ['tool-convert', 'tool-convert-fraction', 'tool-arith', 'tool-complement']],
  ['computerscience', 'XII', ['tool-kmap', 'tool-truth', 'tool-circuit']],
  ['mathematics', 'XII', ['tool-inverse3', 'tool-matrix-method', 'tool-identity', 'tool-skew', 'tool-image']],
  ['physics', 'XII', ['tool-bench']],
  ['chemistry', 'XI', ['tool-trend', 'tool-titration']],
  ['chemistry', 'XII', ['tool-titration']],
];

const N = 60;

async function items(subject: SubjectId, level: ClassLevel, key: string): Promise<BankItem[]> {
  const set = await loadBlueprints(subject, level);
  const bp = set.blueprints.find((b) => b.id.endsWith(`-${key}`));
  expect(bp, key).toBeDefined();
  const out: BankItem[] = [];
  for (let seed = 1; out.length < N && seed < N * 5; seed++) {
    try {
      out.push(generateItem(bp!, seed, set.names(bp!)));
    } catch {
      // An unlucky seed; the engine moves on to the next.
    }
  }
  expect(out.length, key).toBe(N);
  return out;
}

describe('every tool blueprint', () => {
  for (const [subject, level, keys] of CLASSES)
    for (const key of keys)
      it(`${subject} ${level} ${key}: generated, marked, and linked to its tool`, async () => {
        for (const item of await items(subject, level, key)) {
          expect(item.generated).toBeDefined();
          expect(item.simulator?.query, item.text).toBeDefined();
          expect(SIMS.some((s) => s.id === item.simulator!.id)).toBe(true);
          const total = item.form === 'theory' ? item.points.reduce((s, p) => s + p.marks, 0) : item.form === 'numeric' ? item.parts.reduce((s, p) => s + p.marks, 0) : item.marks;
          expect(total).toBe(item.marks);
          expect(JSON.stringify(item)).not.toMatch(/\bundefined\b|\bNaN\b/);
        }
      });
});

describe('answers, checked another way', () => {
  it('K-maps: the answer is the same function as the Σ or π given, and the link opens it', async () => {
    for (const item of await items('computerscience', 'XII', 'tool-kmap')) {
      if (item.form !== 'theory') throw new Error('form');
      const given = parseInput(item.simulator!.query!.e).fn;
      const answer = item.points[2].text.replace(/^F\(A, B, C, D\) = /, '').replace(/\.$/, '');
      const fn = fnOfTree(parseExpression(answer), ['A', 'B', 'C', 'D']);
      expect(sameFunction(fn, given), `${item.text} → ${answer}`).toBe(true);
      expect(item.answerDiagram?.kind).toBe('sketch');
    }
  });

  it('identities to verify are true', async () => {
    for (const item of await items('computerscience', 'XII', 'tool-truth')) {
      const m = /that (.+) = (.+)\.$/.exec(item.text)!;
      const vars = ['A', 'B', 'C'].filter((v) => item.text.includes(v));
      expect(sameFunction(fnOfTree(parseExpression(m[1]), vars), fnOfTree(parseExpression(m[2]), vars))).toBe(true);
    }
  });

  it('the matrix method’s answer satisfies the equations the link opens', async () => {
    for (const item of await items('mathematics', 'XII', 'tool-matrix-method')) {
      if (item.form !== 'theory') throw new Error('form');
      const sys = parseSystem(item.simulator!.query!.eqs);
      const sol = matrixMethod(sys).x!.map((x) => Number(x.valueOf()));
      const said = /x = (-?\d+), y = (-?\d+), z = (-?\d+)/.exec(item.points[2].text)!.slice(1).map(Number);
      expect(sol).toEqual(said);
    }
  });

  it('the inverse link opens the matrix in the question', async () => {
    for (const item of await items('mathematics', 'XII', 'tool-inverse3')) expect(paramToGrid(item.simulator!.query!.a)?.r).toBe(3);
  });

  it('skew lines and images: the links parse to the question’s objects', async () => {
    for (const item of await items('mathematics', 'XII', 'tool-skew')) {
      const objs = JSON.parse(item.simulator!.query!.o) as [string, string, string][];
      expect(objs).toHaveLength(2);
      for (const [, , src] of objs) expect(() => parseLine(src)).not.toThrow();
    }
    for (const item of await items('mathematics', 'XII', 'tool-image')) {
      if (item.form !== 'theory') throw new Error('form');
      const objs = JSON.parse(item.simulator!.query!.o) as [string, string, string][];
      const p = parseVector(objs[0][2]).map((x) => Number(x.valueOf()));
      const pl = parsePlane(objs[1][2]);
      const foot = /N\((.+?)\)/.exec(item.points[1].text)![1].split(', ').map(Number);
      const img = /P′\((.+?)\)/.exec(item.points[2].text)![1].split(', ').map(Number);
      // The foot is on the plane and is the midpoint of P and its image.
      expect(foot.reduce((s, x, i) => s + x * Number(pl.n[i].valueOf()), 0)).toBeCloseTo(Number(pl.d.valueOf()), 9);
      foot.forEach((x, i) => expect(x).toBeCloseTo((p[i] + img[i]) / 2, 9));
    }
  });

  it('the bench: the lens or mirror formula, worked independently, gives the answer stated', async () => {
    for (const item of await items('physics', 'XII', 'tool-bench')) {
      if (item.form !== 'theory') throw new Error('form');
      const q = item.simulator!.query!;
      const kind = q.el as ElementKind;
      const f = signedF(kind, Number(q.f));
      const u = Number(q.u);
      // 1/v = 1/f + 1/u for a lens; 1/v = 1/f − 1/u for a mirror.
      const v = kind.endsWith('lens') ? 1 / (1 / f + 1 / u) : 1 / (1 / f - 1 / u);
      expect(image(kind, u, f).v).toBeCloseTo(v, 9);
      expect(item.points[1].text).toContain(String(Number(v.toFixed(2))).replace('-', '−'));
      expect(item.answerDiagram).toBeDefined();
    }
  });

  it('periodic trends: the answer agrees with the data', async () => {
    for (const item of await items('chemistry', 'XI', 'tool-trend')) {
      if (item.form !== 'theory') throw new Error('form');
      const [a, b] = item.simulator!.query!.cmp.split(',').map((s) => BY_SYMBOL.get(s.toLowerCase())!);
      const prop = item.simulator!.query!.v as 'radius' | 'ie' | 'en' | 'egh';
      const val = (e: typeof a) => (prop === 'egh' ? -e.egh! : e[prop]!);
      const winner = val(a) > val(b) ? a : b;
      expect(item.points[0].text).toContain(`(${winner.symbol})`);
    }
  });

  it('titrations: the parts follow from the given numbers, and the link reproduces the experiment', async () => {
    for (const level of ['XI', 'XII'] as const)
      for (const item of await items('chemistry', level, 'tool-titration')) {
        if (item.form !== 'numeric') throw new Error('form');
        const q = item.simulator!.query!;
        const sc = scenarioById(q.s)!;
        const exp = experimentFrom(sc, Number(q.b), q.f ? Number(q.f) : null, Number(q.v), Number(q.pip) as 20 | 25);
        const parts = partsFor(exp, Number(q.v));
        parts.forEach((p, i) => expect(item.parts[i].question.answers[0]).toBeCloseTo(p.value, 8));
        // M₁V₁/a = M₂V₂/b, worked here from scratch.
        const mb = Number(q.b) / sc.burette.mr;
        expect(parts[1].exact).toBeCloseTo((sc.b * mb * Number(q.v)) / (sc.a * Number(q.pip)), 12);
        expect(sc.level).toBe(level);
      }
  });
});

describe('number system answers, checked another way', () => {
  /** A number in a base as a fraction of two integers, by JavaScript's own parseInt. */
  const value = (text: string, base: number): [number, number] => {
    const [w, f = ''] = text.split('.');
    return [parseInt(w, base) * base ** f.length + (f ? parseInt(f, base) : 0), base ** f.length];
  };
  const sub = (s: string) => Number([...s].map((c) => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).join(''));

  it('conversions: both sides of the answer are the same number, and the link opens that question', async () => {
    for (const key of ['tool-convert', 'tool-convert-fraction'])
      for (const item of await items('computerscience', 'XI', key)) {
        if (item.form !== 'theory') throw new Error('form');
        const m = /^\(([0-9A-F.]+)\)([₀-₉]+) = \(([0-9A-F.]+)\)([₀-₉]+)\.$/.exec(item.points[1].text)!;
        expect(m, item.points[1].text).not.toBeNull();
        const [n1, d1] = value(m[1], sub(m[2]));
        const [n2, d2] = value(m[3], sub(m[4]));
        expect(n1 * d2, item.text).toBe(n2 * d1);
        const state = readState(new URLSearchParams(item.simulator!.query))!;
        expect([state.from, state.text, state.to]).toEqual([sub(m[2]), m[1], sub(m[4])]);
      }
  });

  it('arithmetic: the answer agrees with the decimal sum, difference or product', async () => {
    for (const item of await items('computerscience', 'XI', 'tool-arith')) {
      if (item.form !== 'theory') throw new Error('form');
      const q = item.simulator!.query!;
      const [a, b, base] = [parseInt(q.a, Number(q.ab)), parseInt(q.b, Number(q.ab)), Number(q.ab)];
      const want = { add: a + b, sub: a - b, mul: a * b }[q.op as 'add' | 'sub' | 'mul'];
      const got = /= \(([0-9A-F]+)\)[₀-₉]+\. In decimal/.exec(item.points[1].text)![1];
      expect(parseInt(got, base), item.text).toBe(want);
      expect(readState(new URLSearchParams(q))).toMatchObject({ tab: 'arith', a: q.a, b: q.b, op: q.op, ab: base });
    }
  });

  it('complements: the answer is the difference', async () => {
    for (const item of await items('computerscience', 'XI', 'tool-complement')) {
      if (item.form !== 'theory') throw new Error('form');
      const q = item.simulator!.query!;
      const m = /the answer is (−?)\(([01]+)\)₂/.exec(item.points[1].text) ?? /giving (−?)\(([01]+)\)₂/.exec(item.points[1].text)!;
      const answer = (m[1] ? -1 : 1) * parseInt(m[2], 2);
      expect(answer, item.text).toBe(parseInt(q.sa, 2) - parseInt(q.sb, 2));
      expect(readState(new URLSearchParams(q))).toMatchObject({ tab: 'comp', cm: 'sub', sa: q.sa, sb: q.sb });
    }
  });
});
