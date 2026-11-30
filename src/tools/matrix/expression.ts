// Combined operations on A, B and C, such as A(B + C), 2A − 3B, AB − BA, A′B or A⁻¹B, worked one
// operation at a time.
import type { Step } from '../shared/Working';
import { addOp, inverseOp, mulOp, powerOp, scaleOp, transposeOp, type Outcome } from './ops';
import { matTex, matText, parseEntry, type Mat, type Q } from './rational';

type Tok = { t: 'm' | 'num' | '(' | ')' | '+' | '-' | "'" | '^' | 'end'; v: string; at: number };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (/\s|\*|·|\./.test(c)) continue;
    if (/[ABC]/.test(c)) out.push({ t: 'm', v: c, at: i });
    else if (/[\d/]/.test(c)) {
      let j = i;
      while (j < src.length && /[\d/]/.test(src[j])) j++;
      out.push({ t: 'num', v: src.slice(i, j), at: i });
      i = j - 1;
    } else if (c === '(' || c === ')' || c === '+' || c === '^') out.push({ t: c, v: c, at: i });
    else if (c === '-' || c === '−') out.push({ t: '-', v: '-', at: i });
    else if (c === "'" || c === '′' || c === 'ᵀ') out.push({ t: "'", v: c, at: i });
    else throw new Error(`"${c}" can't be used here. Use A, B and C with +, −, numbers, brackets, ′ for the transpose and ^−1 or ^2.`);
  }
  out.push({ t: 'end', v: '', at: src.length });
  return out;
}

interface Value {
  m: Mat;
  name: string;
}

export function evaluate(src: string, mats: Record<string, Mat | undefined>): { result: Mat; steps: Step[]; name: string } {
  const toks = lex(src);
  let i = 0;
  const steps: Step[] = [];
  const peek = () => toks[i];
  const take = () => toks[i++];
  let count = 0;
  const run = (o: Outcome, name: string): Value => {
    if (!o.ok || !o.result) throw new Error(o.problem ?? 'This step has no result.');
    steps.push(...o.steps.slice(0, -1), { ...o.steps[o.steps.length - 1], say: `${name}:`, result: false });
    count++;
    return { m: o.result, name };
  };

  function sum(): Value {
    let left = product();
    while (peek().t === '+' || peek().t === '-') {
      const op = take().t;
      const right = product();
      left = run(addOp(left.m, right.m, op === '-', [left.name, right.name]), `${left.name} ${op === '-' ? '−' : '+'} ${right.name}`);
    }
    return left;
  }

  function product(): Value {
    let k: Q | null = null;
    if (peek().t === '-') {
      take();
      k = parseEntry('-1');
    }
    if (peek().t === 'num') {
      const t = take();
      const v = parseEntry(t.v);
      if (!v) throw new Error(`"${t.v}" isn't a number.`);
      k = k ? k.mul(v) : v;
    }
    let left = postfix();
    while (peek().t === 'm' || peek().t === '(') {
      const right = postfix();
      left = run(mulOp(left.m, right.m, [left.name, right.name]), `${left.name}${right.name}`);
    }
    if (k) left = run(scaleOp(k, left.m, left.name), `${k.toFraction()}${left.name}`.replace(/^-1(?=[A-Z(])/, '−'));
    return left;
  }

  function postfix(): Value {
    let v = primary();
    for (;;) {
      if (peek().t === "'") {
        take();
        v = run(transposeOp(v.m, v.name), `${v.name}′`);
      } else if (peek().t === '^') {
        take();
        const neg = peek().t === '-' ? (take(), true) : false;
        const e = take();
        const n = Number(e.v);
        if (e.t !== 'num' || !Number.isInteger(n)) throw new Error('A power must be a whole number, such as ^2 or ^−1.');
        if (neg && n === 1) v = run(inverseOp(v.m, v.name), `${v.name}⁻¹`);
        else if (!neg && n >= 2 && n <= 5) v = run(powerOp(v.m, n, v.name), `${v.name}${['', '', '²', '³', '⁴', '⁵'][n]}`);
        else if (!neg && n === 1) continue;
        else throw new Error('Powers from 2 to 5, and −1 for the inverse, are supported.');
      } else return v;
    }
  }

  function primary(): Value {
    const t = take();
    if (t.t === 'm') {
      const m = mats[t.v];
      if (!m) throw new Error(`${t.v} isn't set. Show matrix ${t.v} and fill it in.`);
      return { m, name: t.v };
    }
    if (t.t === '(') {
      const v = sum();
      if (take().t !== ')') throw new Error('A bracket is never closed.');
      return { m: v.m, name: `(${v.name})` };
    }
    throw new Error(t.t === 'end' ? 'Type an expression in A, B and C, such as A(B + C).' : `"${t.v}" can't start a term here.`);
  }

  const v = sum();
  if (peek().t !== 'end') throw new Error(`Unexpected "${peek().v}".`);
  if (!count) steps.push({ tex: `${v.name}=${matTex(v.m)}`, text: `${v.name} = ${matText(v.m)}` });
  steps.push({ say: 'So', tex: `${src.replace(/'/g, "'").replace(/\^-1/g, '^{-1}')}=${matTex(v.m)}`, text: `${src} = ${matText(v.m)}`, result: true });
  return { result: v.m, steps, name: v.name };
}
