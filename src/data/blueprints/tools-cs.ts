// Computer Science questions answered by the Boolean algebra toolkit's own solvers: K-maps in SOP and
// POS, logic circuits from an expression, NAND-only and NOR-only forms, and identities verified by
// truth table. Each opens the toolkit on its exact function.
import type { SketchMark } from '../../practice/bank/diagram';
import type { Gen } from '../../practice/gen/gen';
import { gnodeOf, nodeOf, universal, countGates } from '../../tools/boolean/circuit';
import { fnOfTree, parseExpression, sameFunction, toText, variablesOf, type BoolFn, type Node } from '../../tools/boolean/expr';
import { codeLabel, layout, pieces } from '../../tools/boolean/kmap';
import { answerText, groupName, minimise, type Form, type Implicant } from '../../tools/boolean/minimise';
import { blueprintsFor } from './dsl';
import { toolLink } from './tools-common';
import type { Blueprint, TheoryBody } from './types';

const { custom } = blueprintsFor('computerscience', 'XII');

const VARS = ['A', 'B', 'C', 'D'];

/** A K-map drawn as the answer shows it: the ISC layout, the 1s (or 0s), and each group outlined. */
export function kmapSketch(fn: BoolFn, form: Form, groups: Implicant[]): { kind: 'sketch'; w: number; h: number; alt: string; marks: SketchMark[] } {
  const lay = layout(fn.vars);
  const cell = 46;
  const left = 70;
  const top = 46;
  const rowsN = lay.rowCodes.length;
  const colsN = lay.colCodes.length;
  const marks: SketchMark[] = [];
  marks.push({ t: 'text', x: left - 8, y: top - 26, s: `${lay.rowVars.join('')} \\ ${lay.colVars.join('')}`, a: 'end' });
  lay.colCodes.forEach((code, c) => marks.push({ t: 'text', x: left + c * cell + cell / 2, y: top - 8, s: codeLabel(code, lay.colVars, form) }));
  lay.rowCodes.forEach((code, r) => marks.push({ t: 'text', x: left - 8, y: top + r * cell + cell / 2 + 5, s: codeLabel(code, lay.rowVars, form), a: 'end' }));
  for (let r = 0; r < rowsN; r++)
    for (let c = 0; c < colsN; c++) {
      marks.push({ t: 'box', x: left + c * cell, y: top + r * cell, w: cell, h: cell });
      const m = lay.cell[r][c];
      const one = fn.ones.includes(m);
      const shown = form === 'sop' ? (one ? '1' : '') : one ? '' : '0';
      if (shown) marks.push({ t: 'text', x: left + c * cell + cell / 2, y: top + r * cell + cell / 2 + 6, s: shown });
    }
  groups.forEach((g, i) => {
    // Each group a little further in than the last, so overlapping groups stay apart.
    const inset = 4 + (i % 4) * 4;
    for (const p of pieces(lay, g)) {
      const x = left + p.c0 * cell + inset;
      const y = top + p.r0 * cell + inset;
      const w = (p.c1 - p.c0 + 1) * cell - 2 * inset;
      const h = (p.r1 - p.r0 + 1) * cell - 2 * inset;
      const r = 9;
      marks.push({
        t: 'path',
        d: `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`,
        dash: i % 2 ? 1 : undefined,
      });
    }
  });
  const alt = `A ${fn.vars.length}-variable K-map with the ${form === 'sop' ? '1s' : '0s'} in cells ${(form === 'sop' ? fn.ones : allRows(fn.vars.length).filter((x) => !fn.ones.includes(x))).join(', ')}, grouped as ${groups.map((g) => `${groupName(g.cells.length).toLowerCase()} (${g.cells.join(', ')})`).join('; ')}.`;
  return { kind: 'sketch', w: left + colsN * cell + 10, h: top + rowsN * cell + 10, alt, marks };
}

const allRows = (n: number) => Array.from({ length: 2 ** n }, (_, i) => i);

function kmapTool(g: Gen): TheoryBody {
  const form: Form = g.chance(0.35) ? 'pos' : 'sop';
  const ones = g.sample(allRows(4), g.int(6, 10)).sort((a, b) => a - b);
  const fn: BoolFn = { vars: VARS, ones, dcs: [] };
  const m = minimise(fn, form);
  // One minimal answer, so the scheme can name its groups; at least three groups, so it's worth five marks.
  if (m.constant !== null || m.solutions.length !== 1 || m.solutions[0].length < 3) g.retry('not a clear map');
  const sol = m.solutions[0];
  const listed = form === 'sop' ? ones : allRows(4).filter((x) => !ones.includes(x));
  const sym = form === 'sop' ? 'Σ' : 'π';
  const label = form === 'sop' ? 'm' : 'M';
  const answer = answerText(m, sol, VARS);
  const groupsText = sol.map((p) => `${groupName(p.cells.length)} (${p.cells.map((c) => `${label}${c}`).join(' + ')})`).join('; ');
  return g.theory(
    `Reduce F(A, B, C, D) = ${sym}(${listed.join(', ')}) using a Karnaugh map, showing the groups you make, and write the simplified ${form === 'sop' ? 'sum-of-products' : 'product-of-sums'} expression.`,
    [
      [`A four-variable map in the right order, with the ${form === 'sop' ? '1s' : '0s'} in their cells.`, 1],
      [`Groups: ${groupsText}.`, 2],
      [`F(A, B, C, D) = ${answer}.`, 2],
    ],
    {
      model: [`The ${form === 'sop' ? '1s' : '0s'} are in cells ${listed.join(', ')}.`, ...sol.map((p) => `${groupName(p.cells.length)}: ${p.cells.join(', ')} gives ${answerText(m, [p], VARS)}.`), `So F = ${answer}.`].join('\n'),
      answerDiagram: kmapSketch(fn, form, sol),
      simulator: toolLink('boolean', { e: `F(A,B,C,D) = ${sym}(${listed.join(',')})`, t: 'kmap', f: form === 'pos' ? 'pos' : null }),
      facts: [`kmap-${form}`],
    },
  );
}

/** Two or three product terms over A, B, C, with at least one complement and no term containing another. */
function randomSop(g: Gen): Node {
  const terms = new Set<string>();
  const want = g.int(2, 3);
  while (terms.size < want) {
    const lits = g.sample(['A', 'B', 'C'], g.int(2, 3)).map((v) => (g.chance(0.45) ? `${v}′` : v));
    terms.add(lits.join(''));
  }
  const text = [...terms].join(' + ');
  if (!/′/.test(text)) g.retry('no complements');
  const tree = parseExpression(text);
  const fn = fnOfTree(tree, ['A', 'B', 'C']);
  if (fn.ones.length === 0 || fn.ones.length === 8 || variablesOf(tree).length < 3) g.retry('trivial');
  return tree;
}

function circuitTool(g: Gen): TheoryBody {
  const tree = randomSop(g);
  const text = toText(tree);
  const gate = g.pick(['basic', 'nand', 'nor'] as const);
  const products = text.split(' + ');
  const complements = [...new Set(text.match(/[A-D]′/g) ?? [])];
  if (gate === 'basic') {
    return g.theory(
      `Draw the logic circuit for F = ${text} using basic gates (NOT, AND and OR).`,
      [
        [`${complements.length} NOT gate${complements.length === 1 ? '' : 's'}, for ${complements.join(', ')}.`, 1],
        [`An AND gate for each product: ${products.join(', ')}.`, 1],
        [`One OR gate joining ${products.length} products, labelled F.`, 1],
      ],
      { simulator: toolLink('boolean', { e: `F = ${text}`, t: 'circuit' }), facts: ['circuit-basic'] },
    );
  }
  const g2 = universal(gnodeOf(tree), gate);
  const count = countGates(g2);
  const form = toText(nodeOf(g2));
  if (!sameFunction(fnOfTree(nodeOf(g2), ['A', 'B', 'C']), fnOfTree(tree, ['A', 'B', 'C']))) g.retry('conversion check');
  const upper = gate.toUpperCase();
  return g.theory(
    `Draw the logic circuit for F = ${text} using ${upper} gates only.`,
    [
      [
        gate === 'nand'
          ? `Each NOT made from a ${upper} gate with its inputs joined; each product from a ${upper} gate (AND followed by NOT).`
          : `Each NOT made from a ${upper} gate with its inputs joined; the sum of products rewritten by De Morgan's laws so that ${upper} gates build it.`,
        1,
      ],
      [`${count} ${upper} gates in all, for F = ${form}.`, 1],
      [`The output is labelled F and the circuit gives the same truth table as ${text}.`, 1],
    ],
    { simulator: toolLink('boolean', { e: `F = ${text}`, t: 'circuit', u: gate }), facts: [`circuit-${gate}`] },
  );
}

/** Identities from the syllabus's laws, each checked by the toolkit before it is asked. */
const IDENTITIES: [string, string, string][] = [
  ['A + A′B', 'A + B', 'the absorption law'],
  ['A(A′ + B)', 'AB', 'the absorption law'],
  ['(A + B)(A + C)', 'A + BC', 'the distributive law'],
  ['(A + B)′', 'A′B′', 'De Morgan’s law'],
  ['(AB)′', 'A′ + B′', 'De Morgan’s law'],
  ['AB + A′C + BC', 'AB + A′C', 'the consensus theorem'],
  ['(A + B)(A′ + C)(B + C)', '(A + B)(A′ + C)', 'the consensus theorem'],
  ['A′B′ + A′B + AB', 'A′ + B', 'a two-variable reduction'],
  ['AB + AB′ + A′B', 'A + B', 'a two-variable reduction'],
  ['A + AB', 'A', 'the absorption law'],
];

function truthTool(g: Gen): TheoryBody {
  const [lhs, rhs, law] = g.pick(IDENTITIES);
  const vars = ['A', 'B', 'C'].filter((v) => lhs.includes(v) || rhs.includes(v));
  const L = fnOfTree(parseExpression(lhs), vars);
  const R = fnOfTree(parseExpression(rhs), vars);
  if (!sameFunction(L, R)) throw new Error(`Not an identity: ${lhs} = ${rhs}`);
  const rows = 2 ** vars.length;
  return g.theory(
    `Verify, using a truth table, that ${lhs} = ${rhs}.`,
    [
      [`A truth table with all ${rows} rows of ${vars.join(', ')}, and a column for each part of the left-hand side.`, 1],
      [`The columns for ${lhs} and ${rhs} agree in every row (1 in rows ${L.ones.join(', ') || 'none'}), so the two are equal. This is ${law}.`, 1],
    ],
    { simulator: toolLink('boolean', { e: `F = ${lhs}`, t: 'truth' }), facts: [`verify-${lhs}`] },
  );
}

export const csTools: Blueprint[] = [
  custom('tool-kmap', [1, 'b', 5, 3], { type: 'short', format: 'long' }, kmapTool),
  custom('tool-truth', [1, 'b', 2, 1], { type: 'short', format: 'short' }, truthTool),
  custom('tool-circuit', [2, 'a', 3, 2], { type: 'short', format: 'short' }, circuitTool),
];
