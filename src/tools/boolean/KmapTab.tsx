// The K-map tab: the map, every minimal answer, the groups explained row by row as an ISC answer
// sets them out, and a practice mode where the student draws the groups and the app checks them.
import { Check, ChevronLeft, ChevronRight, Dices, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { Choice } from '../../sims/lib/ui';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { BeyondSyllabus, Describe } from '../shared/ui';
import { cardinalText, zerosOf, type BoolFn } from './expr';
import { checkGrouping, layout, codeLabel, wraps, type GroupCheck } from './kmap';
import { KmapView, styleOf } from './KmapView';
import { answerTex, answerText, eliminated, groupName, minimise, termTex, termText, type Form } from './minimise';

interface Props {
  fn: BoolFn;
  name: string;
  form: Form;
  onForm: (f: Form) => void;
  answer: number;
  onAnswer: (i: number) => void;
  onToggleCell: (m: number) => void;
  onRandom: (n: 3 | 4, as: 'list' | 'expression') => void;
}

export function KmapTab({ fn, name, form, onForm, answer, onAnswer, onToggleCell, onRandom }: Props) {
  const n = fn.vars.length;
  const [mode, setMode] = useState<'solve' | 'practice'>('solve');
  const [showOptional, setShowOptional] = useState(false);
  const [own, setOwn] = useState<number[][]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<GroupCheck | null>(null);
  const [revealed, setRevealed] = useState(false);
  const fnKey = `${fn.vars.join('')}:${fn.ones.join(',')}:${fn.dcs.join(',')}`;
  const [practiceFor, setPracticeFor] = useState(fnKey);
  if (practiceFor !== fnKey) {
    setPracticeFor(fnKey);
    setOwn([]);
    setPicked([]);
    setVerdict(null);
    setRevealed(false);
  }

  const result = useMemo(() => (n >= 2 && n <= 4 ? minimise(fn, form) : null), [fn, form, n]);
  if (n < 2 || n > 4) {
    return (
      <p className="tool-note">
        A K-map needs 2 to 4 variables, the ISC limit; this function has {n}. The truth table and the circuit handle up to 5.
      </p>
    );
  }
  const m = result!;
  const solution = m.solutions[Math.min(answer, m.solutions.length - 1)] ?? [];
  const optional = m.primes.filter((p) => !solution.includes(p));
  const word = form === 'sop' ? '1' : '0';
  const lay = layout(fn.vars);
  const groups = [
    ...solution.map((g, i) => ({ group: g, label: String(i + 1) })),
    ...(showOptional ? optional.map((g, i) => ({ group: g, label: String.fromCharCode(97 + i), optional: true })) : []),
  ];
  const targets = form === 'sop' ? fn.ones : zerosOf(fn);
  const showGroups = mode === 'solve' || revealed;

  const steps: Step[] = [
    { say: `${form === 'sop' ? 'SOP' : 'POS'}: group the ${word}s.`, text: cardinalText(fn, name, form) },
    ...solution.map((g, i) => {
      const { gone } = eliminated(g, fn.vars);
      return {
        say: `${groupName(g.cells.length)} ${i + 1} (${g.cells.map((c) => `${form === 'sop' ? 'm' : 'M'}${c}`).join(' + ')})${gone.length ? `, ${gone.join(' and ')} eliminated` : ''}:`,
        tex: termTex(g, fn.vars, form),
        text: termText(g, fn.vars, form),
      } as Step;
    }),
    { say: `Hence ${name}(${fn.vars.join(', ')}) =`, tex: answerTex(m, solution, fn.vars), text: answerText(m, solution, fn.vars), result: true },
  ];

  const toggle = (cell: number) => {
    if (mode === 'solve') {
      onToggleCell(cell);
      return;
    }
    setVerdict(null);
    setPicked((p) => (p.includes(cell) ? p.filter((x) => x !== cell) : [...p, cell]));
  };

  const describe = m.constant !== null
    ? `Every cell is ${m.constant === 1 ? (form === 'sop' ? '1' : '0') : form === 'sop' ? '0' : '1'}, so ${name} = ${m.constant}.`
    : `${solution.length} ${solution.length === 1 ? 'group' : 'groups'}: ${solution.map((g, i) => `group ${i + 1}, a ${groupName(g.cells.length).toLowerCase()} of cells ${g.cells.join(', ')}${wraps(lay, g) ? `, wrapping round the ${wraps(lay, g) === 'corners' ? 'four corners' : wraps(lay, g) === 'sides' ? 'left and right edges' : 'top and bottom edges'}` : ''}, outlined ${styleOf(i).dashName}, gives ${termText(g, fn.vars, form)}`).join('; ')}. So ${name} = ${answerText(m, solution, fn.vars)}.`;

  return (
    <div className="kmap-tab">
      <div className="kmap-controls">
        <Choice
          label="Form"
          value={form}
          onChange={(f) => onForm(f)}
          options={[
            { id: 'sop', label: 'SOP: group the 1s' },
            { id: 'pos', label: 'POS: group the 0s' },
          ]}
        />
        <Choice
          label="Mode"
          value={mode}
          onChange={(v) => setMode(v)}
          options={[
            { id: 'solve', label: 'Solve' },
            { id: 'practice', label: 'Check my grouping' },
          ]}
        />
        <div>
          <span className="lbl">Random question</span>
          <div className="flex flex-wrap gap-1">
            <button type="button" className="btn btn-line" onClick={() => onRandom(4, 'list')}>
              <Dices size={16} aria-hidden /> 4 variables
            </button>
            <button type="button" className="btn btn-line" onClick={() => onRandom(3, 'list')}>
              3 variables
            </button>
            <button type="button" className="btn btn-line" onClick={() => onRandom(3, 'expression')}>
              From an expression
            </button>
          </div>
        </div>
      </div>

      <p className="kmap-question">
        <MathTex latex={`${name}(${fn.vars.join(',')})=${form === 'sop' ? '\\Sigma' : '\\pi'}(${targets.join(',')})${fn.dcs.length ? `+d(${fn.dcs.join(',')})` : ''}`} />
        {fn.dcs.length > 0 && <BeyondSyllabus>Don’t cares are beyond the syllabus</BeyondSyllabus>}
      </p>

      <div className="kmap-mapcol">
          <KmapView
            fn={fn}
            form={form}
            groups={showGroups ? groups : []}
            drawKey={`${fnKey}-${form}-${answer}-${showOptional}-${showGroups}`}
            mode={mode === 'solve' ? 'edit' : 'pick'}
            picked={new Set(picked)}
            ownGroups={mode === 'practice' ? own : undefined}
            onCell={toggle}
            onPickMany={(cells) => {
              setVerdict(null);
              setPicked(cells);
            }}
            caption={`${n}-variable K-map of ${name}. ${mode === 'solve' ? 'Press a cell to change its value.' : 'Press cells to pick a group, then Add this group.'}`}
          />
          {mode === 'solve' ? (
            <Describe>{describe}</Describe>
          ) : (
            <p className="tool-describe" aria-live="polite">
              {picked.length ? `Picked ${picked.length} ${picked.length === 1 ? 'cell' : 'cells'}: ${[...picked].sort((a, b) => a - b).join(', ')}.` : `Press or drag over cells to pick a group of ${word}s.`} You have {own.length} {own.length === 1 ? 'group' : 'groups'}.
            </p>
          )}
          <p className="tool-note mt-1">{mode === 'solve' ? 'Press a cell to change it: 0, then 1, then X for a don’t care. Arrow keys move round the map.' : 'Arrow keys move round the map; Enter picks a cell.'}</p>
      </div>

      <div className="kmap-side">
          {mode === 'solve' ? (
            <>
              {m.solutions.length > 1 && (
                <div className="kmap-answers" aria-live="polite">
                  <p>
                    <b>{m.solutions.length} equally minimal answers.</b> Each has {solution.length} groups and the same number of literals. This is answer {answer + 1}.
                  </p>
                  <div className="flex gap-1">
                    <button type="button" className="btn btn-line" aria-label="Previous answer" onClick={() => onAnswer((answer - 1 + m.solutions.length) % m.solutions.length)}>
                      <ChevronLeft size={16} aria-hidden />
                    </button>
                    <button type="button" className="btn btn-line" aria-label="Next answer" onClick={() => onAnswer((answer + 1) % m.solutions.length)}>
                      <ChevronRight size={16} aria-hidden />
                    </button>
                  </div>
                </div>
              )}
              <div className="table-wrap" tabIndex={0} role="region" aria-label="Table of groups">
                <table className="isc-table kmap-steps">
                  <caption className="sr-only">Groups, and the term each gives</caption>
                  <thead>
                    <tr>
                      <th scope="col">Group</th>
                      <th scope="col">Cells</th>
                      <th scope="col">Eliminated</th>
                      <th scope="col">Term</th>
                    </tr>
                  </thead>
                  <tbody>
                    {m.constant !== null ? (
                      <tr>
                        <td colSpan={4}>The whole map: {name} = {m.constant}</td>
                      </tr>
                    ) : (
                      solution.map((g, i) => {
                        const { gone } = eliminated(g, fn.vars);
                        return (
                          <tr key={i}>
                            <td>
                              <span className="kmap-swatch" style={{ color: styleOf(i).color }} data-dash={styleOf(i).dashName} aria-hidden /> {groupName(g.cells.length)} {i + 1}
                              {m.essential.includes(g) && <span className="kmap-essential"> essential</span>}
                            </td>
                            <td className="num">{g.cells.map((c) => `${form === 'sop' ? 'm' : 'M'}${c}`).join(' ')}</td>
                            <td>{gone.length ? gone.join(', ') : 'none'}</td>
                            <td className="math-host">
                              <MathTex latex={termTex(g, fn.vars, form)} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <p className="kmap-final">
                Hence{' '}
                <span className="math-host">
                  <MathTex latex={`${name}(${fn.vars.join(',')})=${answerTex(m, solution, fn.vars)}`} />
                </span>
              </p>
              <div className="tool-actions">
                <CopyWorking title={`Reducing ${cardinalText(fn, name, form)} by a ${n}-variable K-map`} steps={steps} />
                {optional.length > 0 && (
                  <label className="check-row">
                    <input type="checkbox" checked={showOptional} onChange={(e) => setShowOptional(e.target.checked)} /> Show groups not needed ({optional.length})
                  </label>
                )}
              </div>
              {showOptional && optional.length > 0 && (
                <ul className="kmap-optional">
                  {optional.map((g, i) => {
                    const r = m.redundant.find((x) => x.group === g);
                    const elsewhere = m.solutions.some((s) => s.includes(g));
                    return (
                      <li key={i}>
                        <b>
                          Group {String.fromCharCode(97 + i)}, {groupName(g.cells.length).toLowerCase()} {g.cells.join(', ')} ({termText(g, fn.vars, form)}).
                        </b>{' '}
                        {elsewhere ? 'It is in another equally minimal answer, instead of a group here.' : r?.why}
                      </li>
                    );
                  })}
                </ul>
              )}
              <details className="working">
                <summary>How the rows and columns are labelled</summary>
                <p className="tool-note mt-1">
                  Rows are {lay.rowVars.join('')} and columns {lay.colVars.join('')}, in Gray code ({lay.colCodes.map((c) => codeLabel(c, lay.colVars, form)).join(', ')}), so neighbouring cells differ in one variable, and the map’s edges count as neighbours too. {form === 'pos' ? 'For POS a 0 in a group gives the plain variable and a 1 its complement, so each group is a sum term.' : 'Each cell’s small number is its minterm.'}
                </p>
              </details>
            </>
          ) : (
            <Practice
              word={word}
              picked={picked}
              own={own}
              verdict={verdict}
              revealed={revealed}
              onAdd={() => {
                if (!picked.length) return;
                setOwn((o) => [...o, [...picked].sort((a, b) => a - b)]);
                setPicked([]);
                setVerdict(null);
              }}
              onRemove={(i) => {
                setOwn((o) => o.filter((_, j) => j !== i));
                setVerdict(null);
              }}
              onClear={() => {
                setOwn([]);
                setPicked([]);
                setVerdict(null);
                setRevealed(false);
              }}
              onCheck={() => setVerdict(checkGrouping(fn, form, own))}
              onReveal={() => setRevealed(true)}
              answer={answerText(m, solution, fn.vars)}
              name={name}
            />
          )}
      </div>
      {mode === 'solve' && (
        <details className="working kmap-working">
          <summary>Show working</summary>
          <div className="working-body">
            <WorkingLines steps={steps} />
          </div>
        </details>
      )}
    </div>
  );
}

function Practice({ word, picked, own, verdict, revealed, onAdd, onRemove, onClear, onCheck, onReveal, answer, name }: { word: string; picked: number[]; own: number[][]; verdict: GroupCheck | null; revealed: boolean; onAdd: () => void; onRemove: (i: number) => void; onClear: () => void; onCheck: () => void; onReveal: () => void; answer: string; name: string }) {
  return (
    <div className="kmap-practice">
      <p className="tool-note">
        Draw your own groups of {word}s: pick cells on the map, then add them as a group. When every {word} is in a group, check your grouping.
      </p>
      <div className="tool-actions">
        <button type="button" className="btn btn-solid" onClick={onAdd} disabled={!picked.length}>
          <Plus size={16} aria-hidden /> Add this group
        </button>
        <button type="button" className="btn btn-line" onClick={onCheck} disabled={!own.length}>
          <Check size={16} aria-hidden /> Check my grouping
        </button>
        <button type="button" className="btn btn-quiet" onClick={onClear}>
          <Trash2 size={16} aria-hidden /> Start again
        </button>
      </div>
      {own.length > 0 && (
        <ol className="kmap-own">
          {own.map((cells, i) => (
            <li key={i}>
              <span className="kmap-swatch" style={{ color: styleOf(i).color }} data-dash={styleOf(i).dashName} aria-hidden /> Group {i + 1}: cells {cells.join(', ')}
              <button type="button" className="btn btn-quiet" aria-label={`Remove group ${i + 1}`} onClick={() => onRemove(i)}>
                <X size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}
      {verdict && (
        <div className="kmap-verdict" role="status">
          {verdict.minimal ? (
            <p className="tool-good">
              <Check size={16} aria-hidden /> Right: every {word} is covered, every group is as large as it can be, and none is redundant. That is a minimal answer.
            </p>
          ) : (
            <>
              <p className="tool-error">
                <X size={16} aria-hidden /> Not yet. {verdict.problems.length === 1 ? 'One thing to fix:' : `${verdict.problems.length} things to fix:`}
              </p>
              <ul className="kmap-problems">
                {verdict.problems.map((p, i) => (
                  <li key={i}>{p.text}</li>
                ))}
              </ul>
            </>
          )}
          {!revealed && (
            <button type="button" className="btn btn-line mt-2" onClick={onReveal}>
              Show the correct grouping
            </button>
          )}
        </div>
      )}
      {revealed && (
        <p className="kmap-final">
          A minimal answer: {name} = {answer}
        </p>
      )}
    </div>
  );
}
