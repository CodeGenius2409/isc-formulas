// Chemistry questions answered from the tools' own data and solvers: periodic-trend comparisons from
// the Periodic table (whose every answer is checked against its data, anomalies included), and the
// practical's titration calculations from the Titration simulator's working. Each opens its tool.
import type { Gen } from '../../practice/gen/gen';
import { PROPS, QUIZ, quizQuestionText } from '../../tools/periodic/data';
import { makeExperiment, partsFor, SCENARIOS, working, type ScenarioId } from '../../tools/titration/model';
import type { ClassLevel } from '../types';
import { blueprintsFor } from './dsl';
import { solverSteps, toolLink } from './tools-common';
import type { Blueprint, NumericBody, TheoryBody } from './types';

function trendQuestion(g: Gen): TheoryBody {
  const q = g.pick(QUIZ);
  const def = PROPS[q.prop];
  const value = (e: typeof q.a) => {
    const v = def.value(e)!;
    return `${q.prop === 'en' ? v.toFixed(2) : String(v).replace('-', '−')}${def.unit ? ` ${def.unit}` : ''}`;
  };
  return g.theory(
    `${quizQuestionText(q)} Give a reason.`,
    [
      [`${q.answer.name} (${q.answer.symbol}).`, 1],
      [q.why, 1],
    ],
    {
      model: `${q.answer.name}. ${q.why}\nFor reference, ${def.label.toLowerCase()}: ${q.a.symbol} ${value(q.a)}, ${q.b.symbol} ${value(q.b)}.`,
      simulator: toolLink('periodic', { t: 'compare', cmp: `${q.a.symbol},${q.b.symbol}`, v: q.prop }),
      facts: [`trend-${q.id}`],
    },
  );
}

const ROMAN = ['(i)', '(ii)', '(iii)', '(iv)'];

function titrationQuestion(level: ClassLevel) {
  return (g: Gen): NumericBody => {
    const sc = g.pick(SCENARIOS.filter((s) => s.level === level));
    const pipette = g.pick([20, 25] as const);
    const exp = makeExperiment(sc, g.int(1, 1e6), pipette);
    const titre = Math.round(exp.trueTitre * 10) / 10;
    const flaskLine =
      sc.flaskGiven === 'hydrated'
        ? `Solution C-11 contains ${exp.flaskPerL} g of ${sc.flask.name} crystals, ${sc.flask.formula}, per litre.`
        : sc.flaskGiven === 'impure'
          ? `Solution C-11 contains ${exp.flaskPerL} g of an impure sample of ${sc.flask.name} (${sc.flask.formula}) per litre.`
          : `Solution C-11 is ${sc.flask.name}, ${sc.flask.formula}, of unknown concentration.`;
    const parts = partsFor(exp, titre);
    const work = working(exp, titre);
    const text = `Solution C-10 contains ${exp.burettePerL} g of ${sc.burette.name} (${sc.burette.formula}) per litre. ${flaskLine} ${pipette} ml of C-11 needed ${titre.toFixed(1)} ml of C-10 (the concordant titre). [Relative atomic masses: K = 39, Mn = 55, Fe = 56, S = 32, N = 14, Na = 23, Cl = 35.5, C = 12, O = 16, H = 1.] Calculate:\n${parts.map((p, i) => `${ROMAN[i]} ${p.ask}`).join('\n')}`;
    return {
      form: 'numeric',
      text,
      parts: parts.map((p, i) => {
        const unit = p.unit === 'M' ? 'M' : p.unit === 'g L⁻¹' ? 'g/L' : p.unit === 'g mol⁻¹' ? 'g/mol' : p.unit === '%' ? '%' : '';
        const shown = p.kind === 'ions' ? undefined : p.value.toFixed(p.places);
        return g.answerPart(`${ROMAN[i]} ${p.ask.replace(/\.$/, '')}`, p.value, 1, solverSteps(work[i].steps), unit, shown);
      }),
      simulator: toolLink('titration-lab', { s: sc.id as ScenarioId, b: String(exp.burettePerL), f: exp.flaskPerL === null ? null : String(exp.flaskPerL), v: String(titre), pip: String(pipette) }),
      facts: [`titration-${sc.id}`],
    };
  };
}

const xi = blueprintsFor('chemistry', 'XI');
const xii = blueprintsFor('chemistry', 'XII');

export const chemistryToolsXI: Blueprint[] = [
  xi.custom('tool-trend', [3, 'a', 2, 2], { type: 'short', format: 'short' }, trendQuestion),
  xi.custom('tool-titration', [10, 'a', 4, 2], { type: 'numerical', format: 'numerical' }, titrationQuestion('XI')),
];

export const chemistryToolsXII: Blueprint[] = [xii.custom('tool-titration', [11, 'a', 4, 2], { type: 'numerical', format: 'numerical' }, titrationQuestion('XII'))];
