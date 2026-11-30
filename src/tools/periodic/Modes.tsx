// The table's other ways of looking: a property against atomic number along a period or down a
// group, two to four elements side by side, and a quiz whose answers come from the same data.
import { Check, X } from 'lucide-react';
import { useMemo } from 'react';
import { Plot } from '../../sims/lib/plot';
import { Choice } from '../../sims/lib/ui';
import { BY_Z, compareSentence, formatValue, membersOf, PROPS, QUIZ, quizQuestionText, type Element, type GraphPick, type PropKey, type QuizProp } from './data';

// Graph ------------------------------------------------------------------------------------------

export function GraphMode({ prop, onProp, pick, onPick }: { prop: Exclude<PropKey, 'character'>; onProp: (p: Exclude<PropKey, 'character'>) => void; pick: GraphPick; onPick: (g: GraphPick) => void }) {
  const def = PROPS[prop];
  const members = membersOf(pick);
  const pts = members.map((e) => [e, def.value(e)] as const);
  const known = pts.filter((p): p is readonly [Element, number] => p[1] !== null);
  const runs: [number, number][][] = [];
  let run: [number, number][] = [];
  for (const [e, v] of pts) {
    if (v === null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push([e.z, v]);
  }
  if (run.length) runs.push(run);
  const ys = known.map((p) => p[1]);
  const lo = Math.min(...ys, prop === 'egh' ? 0 : Infinity);
  const hi = Math.max(...ys, prop === 'egh' ? 0 : -Infinity);
  const pad = (hi - lo || 1) * 0.12;
  const zs = members.map((e) => e.z);
  const where = pick.kind === 'period' ? `period ${pick.n}` : `group ${pick.n}`;
  const missing = pts.filter((p) => p[1] === null).map((p) => p[0].symbol);
  const said = `${def.label} along ${where}: ${known.map(([e]) => `${e.symbol} ${formatValue(prop, e)}`).join(', ')}${def.unit ? ` ${def.unit}` : ''}.${missing.length ? ` No reliable value for ${missing.join(', ')}.` : ''}`;
  return (
    <div className="pt-graph">
      <div className="pt-graph-controls">
        <Choice
          label="Property"
          value={prop}
          options={(['radius', 'ie', 'en', 'egh'] as const).map((k) => ({
            id: k,
            label: PROPS[k].short,
          }))}
          onChange={onProp}
        />
        <Choice
          label="Along"
          value={pick.kind}
          options={[
            { id: 'period', label: 'A period' },
            { id: 'group', label: 'A group' },
          ]}
          onChange={(kind) => onPick({ kind, n: kind === 'period' ? 3 : 17 })}
        />
        <label className="pt-graph-n">
          <span className="lbl">{pick.kind === 'period' ? 'Period' : 'Group'}</span>
          <select className="field" value={pick.n} onChange={(e) => onPick({ ...pick, n: Number(e.target.value) })}>
            {Array.from({ length: pick.kind === 'period' ? 7 : 18 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      {known.length > 0 ? (
        <Plot
          height={300}
          label={said}
          model={{
            x: [Math.min(...zs) - 1, Math.max(...zs) + 1],
            y: [lo - pad, hi + pad],
            series: runs.map((points) => ({
              points,
              color: 'pencil-1',
              width: 2,
            })),
            markers: known.map(([e, v]) => ({
              x: e.z,
              y: v,
              color: 'ink',
              label: e.symbol,
            })),
            xLabel: 'Atomic number, Z',
            yLabel: `${def.short}${def.unit ? ` (${def.unit})` : ''}`,
          }}
        />
      ) : (
        <p className="tool-note">No element in {where} has a reliable value for this.</p>
      )}
      <p className="tool-describe">{said}</p>
      {missing.length > 0 && <p className="tool-note">Gaps in the line are elements with no reliable value.</p>}
      <p className="tool-note">{pick.kind === 'period' ? `Across a period, ${def.label.toLowerCase()} ${def.across.dir}. ${def.across.why}` : `Down a group, ${def.label.toLowerCase()} ${def.down.dir}. ${def.down.why}`}</p>
    </div>
  );
}

// Compare ----------------------------------------------------------------------------------------

const COMPARED: PropKey[] = ['radius', 'ie', 'en', 'egh'];

export function CompareMode({ picked, onRemove }: { picked: number[]; onRemove: (z: number) => void }) {
  const els = picked.map((z) => BY_Z.get(z)!);
  if (els.length < 2) return <p className="tool-note">{els.length === 0 ? 'Pick two to four elements in the table to compare them.' : `${els[0].name} is picked. Pick one to three more.`}</p>;
  return (
    <div className="pt-compare">
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Comparison table">
        <table className="isc-table">
          <caption className="sr-only">Comparing {els.map((e) => e.name).join(', ')}</caption>
          <thead>
            <tr>
              <th scope="col">Property</th>
              {els.map((e, i) => (
                <th key={e.z} scope="col">
                  {i + 1}. {e.name} ({e.symbol}){' '}
                  <button type="button" className="btn btn-quiet pt-remove" onClick={() => onRemove(e.z)} aria-label={`Stop comparing ${e.name}`}>
                    <X size={14} aria-hidden />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Period, group</th>
              {els.map((e) => (
                <td key={e.z}>
                  {e.period}, {e.group}
                </td>
              ))}
            </tr>
            {COMPARED.map((k) => {
              const def = PROPS[k];
              const vals = els.map((e) => def.scaleValue(e));
              const top = Math.max(...vals.filter((v): v is number => v !== null));
              return (
                <tr key={k}>
                  <th scope="row">
                    {def.label}
                    {def.unit && <small> ({def.unit})</small>}
                  </th>
                  {els.map((e, i) => {
                    const v = formatValue(k, e);
                    return (
                      <td key={e.z} className="num">
                        {v ?? <span className="pt-none">no value</span>}
                        {vals[i] === top && vals.filter((x) => x === top).length === 1 && <strong className="pt-most"> {def.more === 'larger' ? 'largest' : def.more === 'higher' ? 'highest' : 'most negative'}</strong>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            <tr>
              <th scope="row">Metallic character</th>
              {els.map((e) => (
                <td key={e.z}>{e.character}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <ul className="pt-compare-notes">
        {COMPARED.map((k) => (
          <li key={k}>{compareSentence(k, els)}</li>
        ))}
      </ul>
    </div>
  );
}

// Quiz -------------------------------------------------------------------------------------------

export interface QuizState {
  prop: QuizProp | 'any';
  /** Position in the shuffled list. */
  at: number;
  chose: number | null;
  right: number;
  done: number;
}

/** A fixed shuffle, so a link reproduces the same question. */
function shuffled(prop: QuizProp | 'any') {
  const list = QUIZ.filter((q) => prop === 'any' || q.prop === prop);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function QuizMode({ quiz, onQuiz }: { quiz: QuizState; onQuiz: (q: QuizState) => void }) {
  const list = useMemo(() => shuffled(quiz.prop), [quiz.prop]);
  const q = list[quiz.at % list.length];
  const answered = quiz.chose !== null;
  const right = answered && quiz.chose === q.answer.z;
  const choose = (z: number) => {
    if (answered) return;
    onQuiz({
      ...quiz,
      chose: z,
      done: quiz.done + 1,
      right: quiz.right + (z === q.answer.z ? 1 : 0),
    });
  };
  return (
    <div className="pt-quiz">
      <Choice
        label="Ask about"
        value={quiz.prop}
        options={[
          { id: 'any', label: 'All four' },
          ...(['radius', 'ie', 'en', 'egh'] as const).map((k) => ({
            id: k,
            label: PROPS[k].short,
          })),
        ]}
        onChange={(prop) => onQuiz({ prop, at: 0, chose: null, right: 0, done: 0 })}
      />
      <p className="pt-quiz-q">{quizQuestionText(q)}</p>
      <div className="pt-quiz-choices">
        {[q.a, q.b].map((e) => (
          <button key={e.z} type="button" className="btn btn-line pt-quiz-choice" aria-pressed={quiz.chose === e.z} disabled={answered && quiz.chose !== e.z} onClick={() => choose(e.z)}>
            {e.name} ({e.symbol})
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {answered && (
          <div className="pt-quiz-feedback">
            <p className={right ? 'tool-good' : 'tool-error'}>
              {right ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
              {right ? 'Right.' : `Not quite: it’s ${q.answer.name}.`} {PROPS[q.prop].short}: {q.a.symbol} {formatValue(q.prop, q.a)}, {q.b.symbol} {formatValue(q.prop, q.b)}
              {PROPS[q.prop].unit ? ` ${PROPS[q.prop].unit}` : ''}.
            </p>
            <p>{q.why}</p>
          </div>
        )}
      </div>
      <div className="tool-actions">
        <button type="button" className="btn btn-solid" onClick={() => onQuiz({ ...quiz, at: (quiz.at + 1) % list.length, chose: null })} disabled={!answered}>
          Next question
        </button>
        <span className="pt-quiz-score" aria-live="polite">
          {quiz.done ? `${quiz.right} right out of ${quiz.done}` : `${list.length} questions in this set`}
        </span>
      </div>
    </div>
  );
}
