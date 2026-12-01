// Practice: a random conversion of a kind ISC asks; the answer is marked at once, and a wrong one
// shows the working and the step that most likely went wrong. The score lasts for the session.
import { Check as CheckIcon, Dices, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { num, parseNumber } from './numbers';
import { check, makeQuestion, type Verdict } from './practice';
import { WorkView } from './Work';
import { buildWorking } from './working';
import { baseName } from './numbers';

export interface Score {
  right: number;
  tried: number;
}

export function PracticePanel({ score, setScore, places }: { score: Score; setScore: (s: Score | ((s: Score) => Score)) => void; places: number }) {
  const id = useId();
  const [seed, setSeed] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const q = useMemo(() => (seed === null ? null : makeQuestion(seed)), [seed]);
  const working = useMemo(() => {
    if (!q) return null;
    const p = parseNumber(q.text, q.from);
    if (!p || !p.ok) return null;
    return buildWorking({ whole: p.whole, frac: p.frac, value: num(q.text, q.from) }, q.from, q.to, Math.max(places, 8), 'binary', 0);
  }, [q, places]);

  const next = () => {
    setSeed(Math.floor(Math.random() * 2 ** 31));
    setTyped('');
    setVerdict(null);
  };
  const mark = () => {
    if (!q) return;
    const v = check(q, typed);
    setVerdict(v);
    // A blank or unreadable answer isn't a try.
    if (v.right || v.step !== null || v.why !== 'Type your answer first.') {
      if (!(verdict && verdict.right)) setScore((s) => ({ right: s.right + (v.right ? 1 : 0), tried: s.tried + 1 }));
    }
  };

  return (
    <div className="bc-panel bc-practice">
      <div className="bc-practice-head">
        <button type="button" className="btn btn-solid" onClick={next}>
          <Dices size={16} aria-hidden /> {q ? 'Another question' : 'Give me a question'}
        </button>
        <p className="bc-score" aria-live="polite">
          {score.tried ? `${score.right} right out of ${score.tried} this session` : 'Questions like the papers’: conversions between binary, octal, decimal and hexadecimal, some with fractions.'}
        </p>
      </div>
      {q && (
        <form
          className="bc-question"
          onSubmit={(e) => {
            e.preventDefault();
            mark();
          }}
        >
          <p className="bc-q-text" data-text={q.text} data-from={q.from} data-to={q.to}>
            Convert{' '}
            <span className="math-host">
              <MathTex latex={`(\\mathrm{${q.text}})_{${q.from}}`} />
            </span>{' '}
            to {baseName(q.to)}.
          </p>
          <div className="bc-q-answer">
            <label className="lbl" htmlFor={`${id}-ans`}>
              Your answer, in {baseName(q.to)}
            </label>
            <span className="bc-box-row">
              <input id={`${id}-ans`} className="field num" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} aria-describedby={verdict ? `${id}-v` : undefined} />
              <button type="submit" className="btn btn-line">
                Check
              </button>
            </span>
          </div>
          {verdict && (
            <div id={`${id}-v`} className="bc-verdict" role="status">
              {verdict.right ? (
                <p className="tool-good">
                  <CheckIcon size={16} aria-hidden /> Right: ({q.text})<sub>{q.from}</sub> = ({q.answer})<sub>{q.to}</sub>.
                </p>
              ) : (
                <>
                  <p className="tool-error">
                    <X size={16} aria-hidden /> {verdict.why}
                  </p>
                  {verdict.step && (
                    <p className="bc-where">
                      <span className="bc-say">Where it went wrong: </span>
                      {verdict.step}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          {verdict && !verdict.right && verdict.why !== 'Type your answer first.' && working && (
            <section className="bc-q-working" aria-label="The working">
              <h3 className="tool-subhead">The working</h3>
              <WorkView working={working} stepThrough={false} label="The working for this question" />
            </section>
          )}
        </form>
      )}
    </div>
  );
}
