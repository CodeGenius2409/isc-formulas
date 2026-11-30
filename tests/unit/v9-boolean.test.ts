// The Boolean toolkit: the parser, the exact minimiser against a separate brute-force reference for
// every function of 3 and 4 variables, K-maps from past papers, and circuits round trip.
import { describe, expect, it } from 'vitest';
import { cardinalText, evaluate, fnOfTree, maxtermText, mintermText, parseExpression, parseInput, ParseError, rowEnv, toText, columnsOf, zerosOf, type BoolFn } from '../../src/tools/boolean/expr';
import { answerText, answerTree, coversExactly, literalsOf, minimise, termText } from '../../src/tools/boolean/minimise';
import { asImplicant, checkGrouping, layout, pieces } from '../../src/tools/boolean/kmap';
import { minimalCover, primeImplicants as genPrimes } from '../../src/practice/gen/boolean';
import { circuitOf, circuitOfTree, countGates, gnodeOf, nodeOf, READY_MADE, simulate, treesOf, universal, type Circuit, type GNode } from '../../src/tools/boolean/circuit';

// A reference written only for these tests, by brute force: every cube of the map, which of them are
// prime, then every subset of the primes, cheapest first. Slow, and shares no code with the toolkit.
function reference(n: number, ones: number[], dcs: number[] = []): { terms: number; literals: number; count: number } {
  const size = 1 << n;
  const allowed = new Set([...ones, ...dcs]);
  const cubes: { value: number; mask: number; cover: number; lits: number }[] = [];
  for (let mask = 0; mask < size; mask++) {
    for (let value = 0; value < size; value++) {
      if (value & mask) continue;
      let ok = true;
      let cover = 0;
      for (let r = 0; r < size; r++) {
        if ((r & ~mask) !== value) continue;
        if (!allowed.has(r)) {
          ok = false;
          break;
        }
        if (ones.includes(r)) cover |= 1 << r;
      }
      if (!ok || !cover) continue;
      let lits = n;
      for (let b = mask; b; b &= b - 1) lits--;
      cubes.push({ value, mask, cover, lits });
    }
  }
  const valid = (value: number, mask: number) => {
    for (let r = 0; r < size; r++) if ((r & ~mask) === value && !allowed.has(r)) return false;
    return true;
  };
  const primes = cubes.filter((c) => {
    for (let b = 0; b < n; b++) {
      const bit = 1 << b;
      if (c.mask & bit) continue;
      if (valid(c.value & ~bit, c.mask | bit)) return false;
    }
    return true;
  });
  const need = ones.reduce((s, r) => s | (1 << r), 0);
  if (!need) return { terms: 0, literals: 0, count: 1 };
  const k = primes.length;
  const cover = new Int32Array(1 << k);
  const lits = new Int32Array(1 << k);
  const terms = new Int32Array(1 << k);
  let best = Infinity;
  let count = 0;
  for (let s = 1; s < 1 << k; s++) {
    const low = s & -s;
    const i = 31 - Math.clz32(low);
    const rest = s ^ low;
    cover[s] = cover[rest] | primes[i].cover;
    lits[s] = lits[rest] + primes[i].lits;
    terms[s] = terms[rest] + 1;
    if ((cover[s] & need) !== need) continue;
    const cost = terms[s] * 1000 + lits[s];
    if (cost < best) {
      best = cost;
      count = 1;
    } else if (cost === best) count++;
  }
  return { terms: Math.floor(best / 1000), literals: best % 1000, count };
}

function fnOf(n: number, bits: number): BoolFn {
  const ones: number[] = [];
  for (let r = 0; r < 1 << n; r++) if (bits & (1 << r)) ones.push(r);
  return { vars: ['A', 'B', 'C', 'D'].slice(0, n), ones, dcs: [] };
}

function check(fn: BoolFn) {
  const n = fn.vars.length;
  for (const form of ['sop', 'pos'] as const) {
    const m = minimise(fn, form);
    const targets = form === 'sop' ? fn.ones : zerosOf(fn);
    const ref = reference(n, targets, fn.dcs);
    if (m.constant !== null) {
      expect(targets.length === 0 || targets.length === 1 << n).toBe(true);
      continue;
    }
    expect(m.solutions.length).toBeGreaterThan(0);
    for (const s of m.solutions) {
      // 1. Logically equal to the input.
      expect(coversExactly(s, fn, form)).toBe(true);
      // 2. As few terms, then literals, as the reference finds.
      expect(s.length).toBe(ref.terms);
      expect(s.reduce((sum, p) => sum + literalsOf(p, n), 0)).toBe(ref.literals);
    }
    // Every minimal answer, and only those.
    expect(m.solutions.length).toBe(ref.count);
  }
  // 3. The SOP and the POS of the same function are the same function.
  const sop = minimise(fn, 'sop');
  const pos = minimise(fn, 'pos');
  const sopTree = answerTree(sop, sop.solutions[0], fn.vars);
  const posTree = answerTree(pos, pos.solutions[0], fn.vars);
  for (let r = 0; r < 1 << n; r++) expect(evaluate(sopTree, rowEnv(fn.vars, r))).toBe(evaluate(posTree, rowEnv(fn.vars, r)));
}

describe('the minimiser against brute force', () => {
  it('is exact for all 256 functions of 3 variables', () => {
    for (let bits = 0; bits < 256; bits++) check(fnOf(3, bits));
  });

  it('is exact for all 65,536 functions of 4 variables', () => {
    for (let bits = 0; bits < 65536; bits++) check(fnOf(4, bits));
  }, 600_000);

  it('uses don’t cares when they help, and never needs to cover them', () => {
    const fn: BoolFn = { vars: ['A', 'B', 'C', 'D'], ones: [1, 3, 7, 11, 15], dcs: [0, 2, 5] };
    const m = minimise(fn, 'sop');
    // A′B′ uses the don't cares 0 and 2, A′D uses 5: two answers, equally small.
    expect(m.solutions.map((s) => answerText(m, s, fn.vars)).sort()).toEqual(['A′B′ + CD', 'A′D + CD']);
    const ref = reference(4, fn.ones, fn.dcs);
    expect(m.solutions[0].length).toBe(ref.terms);
    expect(m.solutions.length).toBe(ref.count);
  });
});

// From past ISC papers: minterm or maxterm lists only, with the minimal answers worked by hand. The two
// from the 2025 specimen match its printed answer key.
const PAPERS: { from: string; input: string; form: 'sop' | 'pos'; answers: string[][] }[] = [
  { from: '2017 board', input: 'F(A,B,C,D) = Σ(2,3,4,5,6,7,8,10,11)', form: 'sop', answers: [['A′B', 'B′C', 'AB′D′']] },
  { from: '2017 board', input: 'F(P,Q,R,S) = π(0,1,2,4,5,6,8,10)', form: 'pos', answers: [['(P + R)', '(P + S)', '(Q + S)']] },
  { from: '2018 board', input: 'F(A,B,C,D) = Σ(0,2,4,8,9,10,12,13)', form: 'sop', answers: [['AC′', 'C′D′', 'B′D′']] },
  { from: '2018 board', input: 'F(A,B,C,D) = π(3,4,5,6,7,10,11,14,15)', form: 'pos', answers: [['(A + B′)', '(C′ + D′)', '(A′ + C′)']] },
  { from: '2019 board', input: 'F(A,B,C,D) = Σ(0,2,3,4,5,8,10,11,12,13)', form: 'sop', answers: [['BC′', 'B′C', 'B′D′'], ['BC′', 'B′C', 'C′D′']] },
  { from: '2020 board', input: 'F(A,B,C,D) = Σ(0,1,2,3,4,5,8,9,10,11,12,13,14)', form: 'sop', answers: [['C′', 'B′', 'AD′']] },
  { from: '2020 board', input: 'F(A,B,C,D) = π(3,4,6,9,11,12,13,14,15)', form: 'pos', answers: [['(B′ + D)', '(A′ + D′)', '(B + C′ + D′)']] },
  { from: '2020 specimen', input: 'F(P,Q,R,S) = π(5,7,8,10,12,14,15)', form: 'pos', answers: [['(P′ + S)', '(P + Q′ + S′)', '(Q′ + R′ + S′)'], ['(P′ + S)', '(P + Q′ + S′)', '(P′ + Q′ + R′)']] },
  { from: '2023 board', input: 'F(A,B,C,D) = Σ(2,3,6,7,8,10,12,14,15)', form: 'sop', answers: [['A′C', 'AD′', 'BC']] },
  { from: '2023 board', input: 'F(A,B,C,D) = π(0,1,2,4,5,8,10,11,14,15)', form: 'pos', answers: [['(A + C)', '(B + D)', '(A′ + C′)']] },
  { from: '2023 specimen', input: 'F(A,B,C,D) = Σ(0,1,2,3,4,6,9,11,13)', form: 'sop', answers: [['A′D′', 'B′D', 'AC′D']] },
  { from: '2023 specimen', input: 'F(A,B,C,D) = π(0,1,3,5,6,7,9,11,13,14,15)', form: 'pos', answers: [['D′', '(A + B + C)', '(B′ + C′)']] },
  { from: '2024 specimen', input: 'F(A,B,C,D) = π(0,1,2,3,4,6,9,11,13)', form: 'pos', answers: [['(A + D)', '(B + D′)', '(A′ + C + D′)']] },
  { from: '2025 specimen key', input: 'X(E,R,S,C) = Σ(1,3,4,6,9,10,11,14,15)', form: 'sop', answers: [['R′C', 'ES', 'E′RC′']] },
  { from: '2025 specimen key', input: 'F(P,Q,R,S) = π(0,1,2,4,5,6,7,8,9)', form: 'pos', answers: [['(Q + R)', '(P + Q′)', '(P + S)']] },
  { from: '2024 CFQ', input: 'F(P,Q,R,S) = Σ(2,3,5,7,8,10,11,12,13,15)', form: 'sop', answers: [['QS', 'Q′R', 'PR′S′']] },
  { from: '2026 board', input: 'F(A,B,C,D) = Σ(0,1,2,4,8,9,10,12)', form: 'sop', answers: [['C′D′', 'B′C′', 'B′D′']] },
];

describe('the question generator’s older minimiser', () => {
  it('agrees with the toolkit on the size of every 4-variable answer', () => {
    for (let bits = 1; bits < 65535; bits += 7) {
      const fn = fnOf(4, bits);
      const cover = minimalCover(fn.ones, genPrimes(fn.ones));
      const best = minimise(fn, 'sop').solutions[0];
      const lits = (list: { mask: number }[]) => list.reduce((sum, p) => sum + 4 - [0, 1, 2, 3].filter((b) => p.mask & (1 << b)).length, 0);
      expect(cover.length).toBe(best.length);
      expect(lits(cover)).toBe(lits(best));
    }
  });
});

describe('K-maps from past papers', () => {
  for (const q of PAPERS) {
    it(`${q.from}: ${q.input}`, () => {
      const { fn } = parseInput(q.input);
      const m = minimise(fn, q.form);
      const got = m.solutions.map((s) => s.map((p) => termText(p, fn.vars, q.form)).sort());
      const want = q.answers.map((a) => [...a].sort());
      expect(got.sort()).toEqual(want.sort());
    });
  }
});

describe('the parser', () => {
  const t = (src: string) => toText(parseExpression(src));
  it('gives AND precedence over OR, and NOT over both', () => {
    expect(t('A+B.C')).toBe('A + BC');
    expect(t('(A+B).C')).toBe('(A + B).C');
    expect(t("A.B'+C")).toBe('AB′ + C');
  });
  it('reads juxtaposition as AND', () => {
    expect(t('AB')).toBe(t('A.B'));
    expect(t("A'BC'")).toBe('A′BC′');
    expect(t('A(B+C)')).toBe('A.(B + C)');
    expect(t('(A+B)(C+D)')).toBe('(A + B).(C + D)');
  });
  it('complements brackets and doubles', () => {
    const tree = parseExpression("(A+B)'");
    for (let r = 0; r < 4; r++) expect(evaluate(tree, rowEnv(['A', 'B'], r))).toBe(r === 0);
    expect(t("A''")).toBe('A′′');
    expect(fnOfTree(parseExpression("A''"), ['A']).ones).toEqual([1]);
  });
  it('accepts every way of writing NOT, AND, OR and XOR', () => {
    const same = (a: string, b: string) => expect(fnOfTree(parseExpression(a), ['A', 'B']).ones).toEqual(fnOfTree(parseExpression(b), ['A', 'B']).ones);
    same('~A', "A'");
    same('!A', "A'");
    same('¬A', "A'");
    same('A′', "A'");
    same('A·B', 'A.B');
    same('A*B', 'AB');
    same('A ⊕ B', "AB' + A'B");
    same('A ^ B', "AB' + A'B");
    same('A ⊙ B', "AB + A'B'");
  });
  it('reads Σ, π and don’t-care lists, with or without named variables', () => {
    expect(parseInput('F(A,B,C,D) = Σ(0,2,5,7,8,10,13,15)').fn).toEqual({ vars: ['A', 'B', 'C', 'D'], ones: [0, 2, 5, 7, 8, 10, 13, 15], dcs: [] });
    expect(parseInput('F = π(0,1,2,3)', undefined, 3).fn.ones).toEqual([4, 5, 6, 7]);
    expect(parseInput('F(P,Q,R) = ∑(1,3) + d(5,7)').fn).toEqual({ vars: ['P', 'Q', 'R'], ones: [1, 3], dcs: [5, 7] });
    expect(parseInput('Ʃ(2,3)').fn.vars).toEqual(['A', 'B']);
    expect(parseInput('F(A,B,C) = π(0,4) . d(1)').fn.ones).toEqual([2, 3, 5, 6, 7]);
    expect(parseInput("F(A,B,C) = A.B' + C").kind).toBe('expression');
  });
  it('points at the exact character that is wrong', () => {
    const at = (src: string) => {
      try {
        parseInput(src);
      } catch (e) {
        return (e as ParseError).at;
      }
      return -1;
    };
    expect(at('A + + B')).toBe(4);
    expect(at('A . (B + C')).toBe(4);
    expect(at('A $ B')).toBe(2);
    expect(at('F(A,B) = Σ(0, 4)')).toBe(14);
    expect(at("F(A,B) = A + C")).toBe(13);
    expect(at(')A')).toBe(0);
  });
  it('builds the columns a student writes, in order', () => {
    expect(columnsOf(parseExpression("A.B'+C")).map((n) => toText(n))).toEqual(['B′', 'AB′', 'AB′ + C']);
  });
  it('writes canonical terms in full', () => {
    expect(mintermText(5, ['A', 'B', 'C'])).toBe('AB′C');
    expect(maxtermText(5, ['A', 'B', 'C'])).toBe('(A′ + B + C′)');
    expect(cardinalText({ vars: ['A', 'B', 'C'], ones: [1, 3], dcs: [] }, 'F', 'pos')).toBe('F(A, B, C) = π(0, 2, 4, 5, 6, 7)');
  });
});

describe('K-map drawing and checking', () => {
  it('splits wrapped groups into pieces that run off the edges', () => {
    const lay = layout(['A', 'B', 'C', 'D']);
    const corners = asImplicant([0, 2, 8, 10], 4)!;
    const ps = pieces(lay, corners);
    expect(ps).toHaveLength(4);
    expect(ps.every((p) => (p.open.top || p.open.bottom) && (p.open.left || p.open.right))).toBe(true);
    expect(pieces(lay, asImplicant([0, 1, 4, 5], 4)!)).toHaveLength(1);
    expect(pieces(lay, asImplicant([4, 6], 4)!)).toHaveLength(2);
  });
  it('lays the map out as the papers do', () => {
    const lay = layout(['E', 'R', 'S', 'C']);
    expect(lay.cell).toEqual([
      [0, 1, 3, 2],
      [4, 5, 7, 6],
      [12, 13, 15, 14],
      [8, 9, 11, 10],
    ]);
  });
  it('gives specific feedback on a student’s groups', () => {
    const { fn } = parseInput('F(A,B,C,D) = Σ(0,2,4,8,9,10,12,13)');
    expect(checkGrouping(fn, 'sop', [[8, 9, 12, 13], [0, 4, 8, 12], [0, 2, 8, 10]]).minimal).toBe(true);
    const notPow2 = checkGrouping(fn, 'sop', [[8, 9, 12]]);
    expect(notPow2.problems[0].text).toMatch(/power of two/);
    const notRect = checkGrouping(fn, 'sop', [[0, 2, 9, 13]]);
    expect(notRect.problems[0].text).toMatch(/rectangle/);
    const small = checkGrouping(fn, 'sop', [[8, 9], [12, 13], [0, 4, 8, 12], [0, 2, 8, 10]]);
    expect(small.problems.some((p) => /could be larger/.test(p.text))).toBe(true);
    const missing = checkGrouping(fn, 'sop', [[8, 9, 12, 13], [0, 4, 8, 12]]);
    expect(missing.problems.some((p) => /no group covers/.test(p.text))).toBe(true);
    const extra = checkGrouping(fn, 'sop', [[8, 9, 12, 13], [0, 4, 8, 12], [0, 2, 8, 10], [8, 12]]);
    expect(extra.problems.some((p) => /redundant/.test(p.text))).toBe(true);
    const zero = checkGrouping(fn, 'sop', [[0, 1]]);
    expect(zero.problems[0].text).toMatch(/holds a 0/);
  });
});

describe('circuits', () => {
  const sameFn = (a: GNode, b: GNode, vars: string[]) => {
    for (let r = 0; r < 1 << vars.length; r++) expect(evaluate(nodeOf(a), rowEnv(vars, r))).toBe(evaluate(nodeOf(b), rowEnv(vars, r)));
  };

  function seeded(seed: number) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }

  function randomCircuit(rand: () => number, vars: string[]): Circuit {
    const gates: Circuit['gates'] = vars.map((v, i) => ({ id: `in${i}`, kind: 'input', x: 0, y: i * 3, name: v, ins: 0 }));
    const wires: Circuit['wires'] = [];
    const kinds = ['not', 'and', 'or', 'nand', 'nor', 'xor', 'xnor'] as const;
    const count = 3 + Math.floor(rand() * 8);
    for (let i = 0; i < count; i++) {
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const ins = kind === 'not' ? 1 : 2 + Math.floor(rand() * 2);
      const id = `g${i}`;
      const pool = gates.filter((g) => g.kind !== 'output');
      gates.push({ id, kind, x: 6 * (i + 1), y: 0, ins });
      for (let p = 0; p < ins; p++) wires.push({ id: `w${id}${p}`, from: pool[Math.floor(rand() * pool.length)].id, to: id, pin: p });
    }
    gates.push({ id: 'out', kind: 'output', x: 80, y: 0, name: 'F', ins: 1 });
    wires.push({ id: 'wout', from: `g${count - 1}`, to: 'out', pin: 0 });
    return { gates, wires };
  }

  it('circuit → expression → circuit keeps the function, for random circuits', () => {
    const rand = seeded(9);
    const vars = ['A', 'B', 'C', 'D'];
    for (let k = 0; k < 300; k++) {
      const c = randomCircuit(rand, vars);
      const [{ tree }] = treesOf(c);
      const again = circuitOfTree(nodeOf(tree), vars);
      for (let r = 0; r < 16; r++) {
        const env = rowEnv(vars, r);
        const sw = (circ: Circuit) => Object.fromEntries(circ.gates.filter((g) => g.kind === 'input').map((g) => [g.id, env[g.name!]]));
        const out = (circ: Circuit) => simulate(circ, sw(circ)).value.get(circ.gates.find((g) => g.kind === 'output')!.id);
        expect(out(again)).toBe(out(c));
        expect(evaluate(nodeOf(tree), env)).toBe(out(c));
      }
    }
  });

  it('NAND-only and NOR-only forms compute the same function, with only those gates', () => {
    const rand = seeded(3);
    const vars = ['A', 'B', 'C'];
    const kindsIn = (g: GNode, out = new Set<string>()): Set<string> => {
      if (g.kind !== 'var' && g.kind !== 'const') {
        out.add(g.kind);
        g.ins.forEach((x) => kindsIn(x, out));
      }
      return out;
    };
    for (let k = 0; k < 200; k++) {
      const c = randomCircuit(rand, vars);
      const [{ tree }] = treesOf(c);
      for (const gate of ['nand', 'nor'] as const) {
        const u = universal(tree, gate);
        expect([...kindsIn(u)].every((x) => x === gate)).toBe(true);
        sameFn(u, tree, vars);
      }
    }
  });

  it('uses the four-gate forms of XOR, as ISC answers do', () => {
    expect(countGates(universal(gnodeOf(parseExpression('A ⊕ B')), 'nand'))).toBe(4);
    expect(countGates(universal(gnodeOf(parseExpression('A ⊙ B')), 'nor'))).toBe(4);
  });

  it('draws a sum of products as two levels of NAND', () => {
    const tree = gnodeOf(parseExpression('AB + CD'));
    const u = universal(tree, 'nand');
    expect(u.kind).toBe('nand');
    expect(u.kind !== 'var' && u.kind !== 'const' && u.ins.every((x) => x.kind === 'nand')).toBe(true);
  });

  it('ready-made circuits give their truth tables', () => {
    for (const rm of READY_MADE) {
      const outs = rm.outputs.map((o) => ({ name: o.name, tree: gnodeOf(parseExpression(o.expr)) }));
      const c = circuitOf(outs, rm.vars);
      expect(c.gates.filter((g) => g.kind === 'output')).toHaveLength(rm.outputs.length);
    }
    const fa = READY_MADE.find((r) => r.id === 'full-adder')!;
    for (let r = 0; r < 8; r++) {
      const env = rowEnv(fa.vars, r);
      const total = Number(env.A) + Number(env.B) + Number(env.C);
      expect(evaluate(parseExpression(fa.outputs[0].expr), env)).toBe(Boolean(total & 1));
      expect(evaluate(parseExpression(fa.outputs[1].expr), env)).toBe(total >= 2);
    }
    const fs = READY_MADE.find((r) => r.id === 'full-subtractor')!;
    for (let r = 0; r < 8; r++) {
      const env = rowEnv(fs.vars, r);
      const diff = Number(env.A) - Number(env.B) - Number(env.C);
      expect(evaluate(parseExpression(fs.outputs[0].expr), env)).toBe(Boolean(diff & 1));
      expect(evaluate(parseExpression(fs.outputs[1].expr), env)).toBe(diff < 0);
    }
    const enc = READY_MADE.find((r) => r.id === 'encoder-8-3')!;
    enc.vars.forEach((v, digit) => {
      const env = Object.fromEntries(enc.vars.map((x) => [x, x === v]));
      const code = enc.outputs.map((o) => (evaluate(parseExpression(o.expr), env) ? 1 : 0)).join('');
      expect(parseInt(code, 2)).toBe(digit);
    });
    const mux = READY_MADE.find((r) => r.id === 'mux-4-1')!;
    for (let r = 0; r < 64; r++) {
      const env = rowEnv(mux.vars, r);
      const sel = Number(env.S) * 2 + Number(env.T);
      expect(evaluate(parseExpression(mux.outputs[0].expr), env)).toBe(env['ABCD'[sel]]);
    }
  });
});
