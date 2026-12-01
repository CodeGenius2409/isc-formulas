// Class XI System of Numeration questions answered by the number base converter's own working:
// conversions (with fractions, as the papers ask), arithmetic in a base, and subtraction by
// complement. Each opens the converter on its exact question.
import type { Gen } from '../../practice/gen/gen';
import { add, multiply, subtract, subtractByComplement } from '../../tools/baseconv/arith';
import { baseName, num, parseNumber, subscript, written } from '../../tools/baseconv/numbers';
import { blockText, buildWorking, type Working } from '../../tools/baseconv/working';
import type { Step } from '../../tools/shared/Working';
import { blueprintsFor } from './dsl';
import { modelOf, toolLink } from './tools-common';
import type { Blueprint, TheoryBody } from './types';

const { custom } = blueprintsFor('computerscience', 'XI');

const shown = (text: string, base: number) => `(${text})${subscript(base)}`;

/** The working as model-answer lines: maths as LaTeX, everything else as its plain text. */
function stepsOf(w: Working): Step[] {
  return [...w.blocks, ...w.check].flatMap((b): Step[] => (b.kind === 'math' ? [{ say: b.say, tex: b.tex }] : blockText(b).map((text) => ({ text }))));
}

/** The first mark: the method, named as the working does it. */
function methodPoint(w: Working, from: number, to: number): string {
  switch (w.method) {
    case 'division':
      return `Repeated division by ${to}, with the remainders read from the bottom up${w.blocks.some((b) => b.kind === 'mult') ? `, and repeated multiplication of the fraction by ${to}, reading the whole-number parts from the top down` : ''}.`;
    case 'expansion':
      return `Each digit multiplied by its place value, a power of ${from}, and the products added.`;
    case 'grouping': {
      const g = w.blocks.find((b) => b.kind === 'groups');
      const groups = g && g.kind === 'groups' ? `${g.whole.map((x) => x.bits).join(' ')}${g.frac.length ? ` . ${g.frac.map((x) => x.bits).join(' ')}` : ''}` : '';
      return from === 2 ? `Bits grouped in ${to === 8 ? 3 : 4}s from the point, padded with zeros: ${groups}.` : `Each digit written as ${from === 8 ? 3 : 4} bits: ${groups}.`;
    }
    case 'via-binary':
      return `Converted to binary first (each digit as ${from === 8 ? 3 : 4} bits), then regrouped in ${to === 8 ? 3 : 4}s.`;
    default:
      return `Converted through decimal.`;
  }
}

function conversion(g: Gen, fraction: boolean): TheoryBody {
  const pairs: [number, number][] = fraction
    ? [
        [10, 2],
        [2, 10],
        [2, 8],
        [2, 16],
        [8, 2],
        [16, 2],
        [8, 16],
        [16, 8],
      ]
    : [
        [10, 2],
        [10, 8],
        [10, 16],
        [2, 10],
        [8, 10],
        [16, 10],
        [2, 8],
        [2, 16],
        [8, 2],
        [16, 2],
        [8, 16],
        [16, 8],
      ];
  const [from, to] = g.pick(pairs);
  const whole = from === 10 && to === 16 ? g.int(300, 4095) : g.int(20, 1023);
  let text: string;
  if (!fraction) text = whole.toString(from).toUpperCase();
  else if (from === 10) text = `${g.int(5, 99)}.${g.pick(['5', '25', '75', '125', '375', '625', '875'])}`;
  else {
    // A fraction of up to 4 bits, written in the question's base.
    const bits = g.int(1, 15).toString(2).padStart(4, '0').replace(/0+$/, '');
    text = written(num(`${whole.toString(2)}.${bits}`, 2), from, 8);
  }
  const parsed = parseNumber(text, from);
  if (!parsed || !parsed.ok) g.retry('unreadable number');
  const w = buildWorking({ whole: parsed.whole, frac: parsed.frac, value: parsed.value }, from, to, 8);
  if (w.answer.frac && w.answer.frac.ended !== 'exact') g.retry('an answer that does not end');
  const answer = written(parsed.value, to, 8);
  return g.theory(
    `Convert the ${baseName(from)} number ${shown(text, from)} to ${baseName(to)}, showing your working.`,
    [
      [methodPoint(w, from, to), 1],
      [`${shown(text, from)} = ${shown(answer, to)}.`, 1],
    ],
    { model: modelOf(stepsOf(w)), simulator: toolLink('baseconv', { f: String(from), n: text, to: String(to) }), facts: [`convert-${from}-${to}${fraction ? '-fraction' : ''}`] },
  );
}

function arithmetic(g: Gen): TheoryBody {
  const base = g.pick([2, 2, 2, 8, 16]);
  const op = g.pick(['add', 'sub', 'mul'] as const);
  const lo = base === 2 ? 5 : 40;
  const hi = base === 2 ? (op === 'mul' ? 31 : 255) : op === 'mul' ? 400 : 4000;
  let x = g.int(lo, hi);
  let y = op === 'mul' ? g.int(base === 2 ? 3 : 5, base === 2 ? 15 : 60) : g.int(lo, hi);
  if (op === 'sub' && y > x) [x, y] = [y, x];
  if (x === y) g.retry('the same number twice');
  const a = x.toString(base).toUpperCase();
  const b = y.toString(base).toUpperCase();
  const sign = { add: '+', sub: '−', mul: '×' }[op];
  let result: string;
  let says: string[];
  let way: string;
  if (op === 'add') {
    const s = add({ whole: a, frac: null }, { whole: b, frac: null }, base);
    result = s.result.whole;
    says = [...s.cols].reverse().map((c) => c.say);
    way = `Added column by column from the right, with each carry written above the next column.`;
  } else if (op === 'sub') {
    const s = subtract({ whole: a, frac: null }, { whole: b, frac: null }, base);
    result = s.result.whole;
    says = [...s.cols].reverse().map((c) => c.say);
    way = `Subtracted column by column from the right, borrowing ${base} from the next column where needed.`;
  } else {
    const m = multiply(a, b, base);
    result = m.result;
    says = m.partials.map((p) => `${a} × ${p.by} = ${p.value}${p.shift ? `, shifted ${p.shift} place${p.shift > 1 ? 's' : ''} left` : ''}`);
    way = `One partial product for each digit of ${shown(b, base)}, each shifted one place left, then added: ${m.partials.map((p) => p.value).join(', ')}.`;
  }
  const exact = { add: x + y, sub: x - y, mul: x * y }[op];
  if (parseInt(result, base) !== exact) throw new Error(`Arithmetic disagrees: ${a} ${sign} ${b} in base ${base}`);
  return g.theory(
    `Find ${shown(a, base)} ${sign} ${shown(b, base)}, giving your answer in ${baseName(base)}. Check it in decimal.`,
    [
      [way, 1],
      [`${shown(a, base)} ${sign} ${shown(b, base)} = ${shown(result, base)}. In decimal, ${x} ${sign} ${y} = ${exact}.`, 1],
    ],
    { model: [...says, `So ${shown(a, base)} ${sign} ${shown(b, base)} = ${shown(result, base)}.`, `Check: ${x} ${sign} ${y} = ${exact}, and ${shown(result, base)} = ${exact}.`].join('\n'), simulator: toolLink('baseconv', { tab: 'arith', ab: String(base), op, a, b }), facts: [`arith-${base}-${op}`] },
  );
}

function complement(g: Gen): TheoryBody {
  const kind = g.chance(0.6) ? 'ones' : 'twos';
  const width = g.int(5, 8);
  const x = g.int(2 ** (width - 2), 2 ** width - 1);
  const y = g.int(1, 2 ** width - 1);
  if (x === y) g.retry('zero');
  const a = x.toString(2).padStart(width, '0');
  const b = y.toString(2).padStart(width, '0');
  const s = subtractByComplement(a, b, kind, width);
  const name = kind === 'ones' ? '1’s' : '2’s';
  const answer = s.negative ? `−(${s.magnitude})₂` : `(${s.bits})₂`;
  const value = s.negative ? -parseInt(s.magnitude!, 2) : parseInt(s.bits, 2);
  if (value !== x - y) throw new Error(`Complement subtraction disagrees: ${a} − ${b}`);
  const sum = `${s.sum.extra}${s.sum.cols.map((c) => c.digit).join('')}`;
  const third = s.carryOut
    ? kind === 'ones'
      ? `There is a carry, so it is added back (the end-around carry): the answer is ${answer}.`
      : `The carry out is discarded: the answer is ${answer}.`
    : `There is no carry, so the answer is negative: its size is the ${name} complement of the sum, giving ${answer}.`;
  return g.theory(
    `Subtract (${b})₂ from (${a})₂ using ${name} complement.`,
    [
      [`The ${name} complement of ${b} is ${s.twos ? s.twos.result : s.ones}${s.twos ? ` (1’s complement ${s.ones}, plus 1)` : ''}, and adding it to ${a} gives ${sum}.`, 1],
      [third, 1],
    ],
    {
      model: [`Step 1: the 1’s complement of ${b} is ${s.ones}.`, ...(s.twos ? [`Adding 1 gives the 2’s complement, ${s.twos.result}.`] : []), `Step 2: ${a} + ${s.twos ? s.twos.result : s.ones} = ${sum}.`, `Step 3: ${third}`, `Check: ${x} − ${y} = ${x - y}.`].join('\n'),
      simulator: toolLink('baseconv', { tab: 'comp', cm: 'sub', ck: kind, cw: '0', sa: a, sb: b }),
      facts: [`complement-${kind}`],
    },
  );
}

export const numberTools: Blueprint[] = [
  custom('tool-convert', [1, 'a', 2, 1], { type: 'short', format: 'short' }, (g) => conversion(g, false)),
  custom('tool-convert-fraction', [1, 'a', 2, 2], { type: 'short', format: 'short' }, (g) => conversion(g, true)),
  custom('tool-arith', [1, 'a', 2, 2], { type: 'short', format: 'short' }, arithmetic),
  custom('tool-complement', [1, 'a', 2, 2], { type: 'short', format: 'short' }, complement),
];
