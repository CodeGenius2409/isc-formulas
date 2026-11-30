// The volumetric practical, start to finish: the question as the paper sets it, the set-up, each
// run at the burette (fill, read, pipette, titrate drop by drop to the end point, read again), the
// observation table with its concordant readings, and the calculations, checked, with the working.
// In exam mode there are no hints, a clock runs, and the answer is marked out of 7 at the end.
import { Check, Droplet, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { prefersReducedMotion } from '../../lib/motion';
import { Choice, Toggle } from '../../sims/lib/ui';
import { qNum, useToolState } from '../shared/state';
import { Describe, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { Burette, makeRunStore, Meniscus } from './Apparatus';
import {
  answerOk,
  averageOf,
  concordant,
  diagnose,
  experimentFrom,
  differenceOk,
  fadeRate,
  fillLevel,
  flaskColour,
  GOOD_PREP,
  judgeEndpoint,
  liquidOf,
  makeExperiment,
  mark,
  parseReading,
  partsFor,
  PRACTICAL_RAM_TEXT,
  prepEffects,
  readingOk,
  scenarioById,
  SCENARIOS,
  trialEndpoint,
  working,
  type Prep,
  type Row,
  type ScenarioId,
} from './model';
import './titration.css';

type Phase = 'empty' | 'filled' | 'done';
type Tap = 'closed' | 'drop' | 'fast';

interface Current {
  phase: Phase;
  a: string;
  b: string;
  d: string;
  added: number;
  flaskIn: boolean;
  reagentIn: boolean;
  warmed: boolean;
  end: Row['end'] | null;
}

interface State {
  sc: ScenarioId;
  seed: number;
  mode: 'guided' | 'exam';
  pipette: 20 | 25;
  prep: Prep;
  rows: Row[];
  cur: Current;
  pipetteTyped: string;
  titreTyped: string;
  answers: string[];
  checked: boolean[];
  started: number | null;
  handedIn: boolean;
  /** Set by a practice question's "Open in tool": its given masses and titre, instead of random ones. */
  fixed?: { b: number; f: number | null; v: number };
}

const EMPTY_RUN: Current = { phase: 'empty', a: '', b: '', d: '', added: 0, flaskIn: false, reagentIn: false, warmed: false, end: null };
const EXAM_MINUTES = 60;
/** Below the scale: an empty burette shows no liquid. */
const EMPTY_LEVEL = 60;

const fresh = (sc: ScenarioId, seed = Math.floor(Math.random() * 1e6) + 1, mode: State['mode'] = 'guided'): State => {
  const s = scenarioById(sc)!;
  return { sc, seed, mode, pipette: 20, prep: GOOD_PREP(s), rows: [], cur: EMPTY_RUN, pipetteTyped: '', titreTyped: '', answers: s.parts.map(() => ''), checked: s.parts.map(() => false), started: null, handedIn: false };
};

export function TitrationLab() {
  const [s, setS, reset] = useToolState<State>('titration-lab', () => fresh('kmno4-oxalic'), {
    read: (p) => {
      const sc = scenarioById(p.get('s') ?? '');
      const seed = qNum(p, 'seed');
      if (!sc && seed === null && !p.get('mode')) return null;
      const base = fresh(sc?.id ?? 'kmno4-oxalic', seed ?? undefined, p.get('mode') === 'exam' ? 'exam' : 'guided');
      const b = qNum(p, 'b');
      const v = qNum(p, 'v');
      const pip = qNum(p, 'pip') === 25 ? 25 : 20;
      if (b !== null && v !== null && b > 0 && v > 1 && v < 49) return { ...base, pipette: pip, fixed: { b, f: qNum(p, 'f'), v } };
      return base;
    },
    write: (x) => ({ s: x.sc, seed: String(x.seed), mode: x.mode === 'exam' ? 'exam' : null, b: x.fixed ? String(x.fixed.b) : null, f: x.fixed?.f != null ? String(x.fixed.f) : null, v: x.fixed ? String(x.fixed.v) : null, pip: x.fixed ? String(x.pipette) : null }),
    valid: (v): v is State => typeof v === 'object' && v !== null && 'cur' in v && 'rows' in v && Boolean(scenarioById((v as State).sc)),
  });
  const set = useCallback((patch: Partial<State> | ((x: State) => Partial<State>)) => setS((x) => ({ ...x, ...(typeof patch === 'function' ? patch(x) : patch) })), [setS]);
  const setCur = (patch: Partial<Current>) => set((x) => ({ cur: { ...x.cur, ...patch } }));

  const sc = scenarioById(s.sc)!;
  const exp = useMemo(() => (s.fixed ? experimentFrom(sc, s.fixed.b, s.fixed.f, s.fixed.v, s.pipette) : makeExperiment(sc, s.seed, s.pipette)), [sc, s.seed, s.pipette, s.fixed]);
  const exam = s.mode === 'exam';
  const trial = s.rows.length;
  const effects = prepEffects(sc, s.prep);
  const endpoint = trialEndpoint(exp, trial, s.seed) * effects.factor;
  const trueA = fillLevel(s.seed, trial);
  const prepLocked = s.rows.length > 0 || s.cur.phase !== 'empty';
  const liquid = liquidOf(sc);
  const B = 'C-10';
  const F = 'C-11';

  // The run at the burette, frame by frame. Kept in a ref: React hears only when the tap closes.
  const store = useMemo(() => makeRunStore({ level: s.cur.phase === 'empty' ? EMPTY_LEVEL : trueA + s.cur.added, fill: flaskColour(sc, s.prep, s.cur.added - endpoint, 0).fill, flaskIn: s.cur.flaskIn, dropping: false, swirling: false }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = useRef({ added: s.cur.added, flash: 0, tap: 'closed' as Tap, dropClock: 0, last: 0, frame: 0 });
  const [tap, setTap] = useState<Tap>('closed');
  const [swirl, setSwirl] = useState(true);
  const [words, setWords] = useState('');
  const [message, setMessage] = useState<{ tone: 'good' | 'bad' | 'note'; text: string } | null>(null);
  const filled = s.cur.phase !== 'empty';
  const ctx = useRef({ sc, prep: s.prep, endpoint, trueA, swirl, exam, filled });
  ctx.current = { sc, prep: s.prep, endpoint, trueA, swirl, exam, filled };

  const paint = useCallback(() => {
    const r = run.current;
    const c = ctx.current;
    const colour = flaskColour(c.sc, c.prep, r.added - c.endpoint, r.flash);
    store.set({ level: c.filled ? c.trueA + r.added : EMPTY_LEVEL, fill: colour.fill, dropping: r.tap !== 'closed' && !prefersReducedMotion(), swirling: c.swirl && r.tap !== 'closed' && !prefersReducedMotion() });
    setWords((w) => (w === colour.words ? w : colour.words));
  }, [store]);

  const add = (ml: number) => {
    const r = run.current;
    const room = 50 - ctx.current.trueA - r.added;
    const v = Math.max(0, Math.min(ml, room));
    r.added += v;
    r.flash = Math.min(1, r.flash + v * 12);
    if (!ctx.current.exam && r.added - ctx.current.endpoint >= 0.15 && r.added - v - ctx.current.endpoint < 0.15)
      setMessage({
        tone: 'bad',
        text: `Past the end point: the colour is darker than ${ctx.current.sc.indicator === 'self' ? 'pale pink' : 'orange-red'}. This titre will be too large. Finish this run and use it as a rough value; go drop by drop near the end next time.`,
      });
    if (room <= v + 1e-9) {
      r.tap = 'closed';
      setTap('closed');
      setMessage({ tone: 'bad', text: 'The burette is empty. Refill it for the next run.' });
    }
  };

  const loop = useCallback(
    (t: number) => {
      const r = run.current;
      const dt = r.last ? Math.min(0.1, (t - r.last) / 1000) : 0;
      r.last = t;
      if (r.tap === 'fast') add(1.0 * dt);
      if (r.tap === 'drop') {
        r.dropClock += dt;
        while (r.dropClock >= 0.45) {
          r.dropClock -= 0.45;
          add(0.05);
        }
      }
      const c = ctx.current;
      r.flash *= Math.exp(-fadeRate(c.sc, c.prep, c.endpoint - r.added, c.swirl) * dt);
      paint();
      if (r.tap !== 'closed' || r.flash > 0.01) r.frame = requestAnimationFrame(loop);
      else {
        r.frame = 0;
        r.last = 0;
      }
    },
    [paint], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const kick = () => {
    if (!run.current.frame) {
      run.current.last = 0;
      run.current.frame = requestAnimationFrame(loop);
    }
  };
  useEffect(() => () => cancelAnimationFrame(run.current.frame), []);

  // When the run changes another way (a new run, Reset, a link), the bench follows.
  useEffect(() => {
    if (run.current.tap !== 'closed') return;
    run.current.added = s.cur.added;
    run.current.flash = 0;
    store.set({ flaskIn: s.cur.flaskIn });
    paint();
  }, [s.cur.added, s.cur.flaskIn, s.cur.phase, s.seed, s.sc, trial, store, paint]);

  const setTapTo = (t: Tap) => {
    run.current.tap = t;
    setTap(t);
    if (t === 'closed') {
      setCur({ added: run.current.added });
      paint();
    } else kick();
  };

  const canTitrate = s.cur.phase === 'filled' && s.cur.flaskIn && s.cur.reagentIn && !s.handedIn;

  const endPoint = () => {
    setTapTo('closed');
    const verdict = judgeEndpoint(run.current.added, endpoint);
    if (!exam && verdict === 'early') {
      const cold = sc.warm && !s.cur.warmed;
      setMessage({
        tone: 'bad',
        text: cold
          ? 'Not yet: swirl and the pink slowly goes. Cold, permanganate reacts with oxalic acid very slowly at first, so the pink lingers and looks like an end point. Warm the flask to 60–70 °C before titrating.'
          : `Not yet: swirl, and the colour goes. The end point is when ${sc.endColour}.`,
      });
      return;
    }
    if (!exam)
      setMessage(
        verdict === 'good'
          ? { tone: 'good', text: `End point: ${sc.endColour}. Close the tap and read the burette.` }
          : { tone: 'bad', text: 'This run went past the end point. Record it, then repeat: it can’t be one of the concordant pair unless another run gives exactly the same.' },
      );
    setCur({ phase: 'done', added: run.current.added, end: verdict });
  };

  const [rowNotes, setRowNotes] = useState<string[]>([]);
  const saveRun = () => {
    const row: Row = { a: s.cur.a, b: s.cur.b, d: s.cur.d, trueA, trueB: trueA + s.cur.added, end: s.cur.end ?? 'good' };
    if (!exam) {
      const notes: string[] = [];
      if (!readingOk(row.a, row.trueA))
        notes.push(
          `Initial reading: look again. ${liquid === 'kmno4' ? 'KMnO₄ is too dark to see the bottom of the meniscus, so read the upper meniscus, where the liquid meets the glass.' : 'Read the bottom of the meniscus, with your eye level with it.'} Readings are to 0.1 ml, estimated between marks to 0.05.`,
        );
      if (!readingOk(row.b, row.trueB))
        notes.push(`Final reading: look again. ${liquid === 'kmno4' ? 'Read the upper meniscus.' : 'Read the bottom of the meniscus.'} The burette reads downwards: 0 at the top, so the numbers grow as the level falls.`);
      if (readingOk(row.a, row.trueA) && readingOk(row.b, row.trueB) && !differenceOk(row)) notes.push('The difference must be exactly B − A.');
      setRowNotes(notes);
      if (notes.length) return;
    }
    setRowNotes([]);
    setMessage(null);
    run.current.added = 0;
    run.current.flash = 0;
    set((x) => ({ rows: [...x.rows, row], cur: EMPTY_RUN }));
  };

  const conc = concordant(s.rows);
  const titre = parseReading(s.titreTyped) ?? null;
  const usedTitre = titre ?? conc?.value ?? null;

  // The exam clock.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!exam || !s.started || s.handedIn) return undefined;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [exam, s.started, s.handedIn]);
  const left = exam && s.started ? Math.max(0, EXAM_MINUTES * 60 - Math.floor((now - s.started) / 1000)) : EXAM_MINUTES * 60;
  useEffect(() => {
    if (exam && s.started && left === 0 && !s.handedIn) set({ handedIn: true });
  }, [exam, s.started, left, s.handedIn, set]);

  const marks = s.handedIn ? mark(exp, s.rows, s.titreTyped, s.answers) : null;
  const work = usedTitre !== null ? working(exp, usedTitre) : null;
  const allSteps: Step[] = work ? work.flatMap((w, i) => [{ say: `(${['i', 'ii', 'iii', 'iv'][i]}) ${w.part.ask}` }, ...w.steps]) : [];
  const showWorking = !exam || s.handedIn;

  const newExperiment = (patch: Partial<State> = {}) => {
    run.current = { ...run.current, added: 0, flash: 0, tap: 'closed' };
    setTap('closed');
    setMessage(null);
    setRowNotes([]);
    setS((x) => ({ ...fresh(patch.sc ?? x.sc, undefined, patch.mode ?? x.mode), ...patch }));
  };

  return (
    <div className="titration-lab">
      <ToolBar
        onReset={() => {
          run.current = { ...run.current, added: 0, flash: 0, tap: 'closed' };
          setTap('closed');
          setMessage(null);
          reset();
        }}
      >
        <label className="tit-scenario">
          <span className="lbl">Titration</span>
          <select className="field" value={s.sc} onChange={(e) => newExperiment({ sc: e.target.value as ScenarioId })}>
            <optgroup label="Class XII: redox">
              {SCENARIOS.filter((x) => x.level === 'XII').map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Class XI: acid–base">
              {SCENARIOS.filter((x) => x.level === 'XI').map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <Choice
          label="Mode"
          value={s.mode}
          options={[
            { id: 'guided', label: 'Practice' },
            { id: 'exam', label: 'Exam' },
          ]}
          onChange={(mode) => newExperiment({ mode })}
        />
        <button type="button" className="btn btn-line" onClick={() => newExperiment()}>
          <RefreshCw size={16} aria-hidden /> New solutions
        </button>
      </ToolBar>

      {exam && (
        <p className="tit-clock" aria-live="off">
          <strong>Exam.</strong> No hints until you hand in.{' '}
          {s.started ? (s.handedIn ? 'Handed in.' : `Time left: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`) : `The clock (${EXAM_MINUTES} minutes) starts when you fill the burette.`}
        </p>
      )}

      <Question exp={exp} />

      {!prepLocked && (
        <section className="tool-section tit-setup" aria-labelledby="tit-setup">
          <h2 id="tit-setup">Before you start</h2>
          <div className="tit-setup-grid">
            {!s.fixed && (
              <Choice
                label="Pipette"
                value={String(s.pipette)}
                options={[
                  { id: '20', label: '20 ml' },
                  { id: '25', label: '25 ml' },
                ]}
                onChange={(v) => set({ pipette: v === '25' ? 25 : 20 })}
              />
            )}
            <Choice
              label={`Rinse the burette with`}
              value={s.prep.buretteRinse}
              options={[
                { id: 'solution', label: `${B} itself` },
                { id: 'water', label: 'Distilled water only' },
              ]}
              onChange={(buretteRinse) => set((x) => ({ prep: { ...x.prep, buretteRinse } }))}
            />
            <Choice
              label="Rinse the pipette with"
              value={s.prep.pipetteRinse}
              options={[
                { id: 'solution', label: `${F} itself` },
                { id: 'water', label: 'Distilled water only' },
              ]}
              onChange={(pipetteRinse) => set((x) => ({ prep: { ...x.prep, pipetteRinse } }))}
            />
            <Choice
              label="Rinse the conical flask with"
              value={s.prep.flaskRinse}
              options={[
                { id: 'water', label: 'Distilled water only' },
                { id: 'solution', label: `${F}` },
              ]}
              onChange={(flaskRinse) => set((x) => ({ prep: { ...x.prep, flaskRinse } }))}
            />
            {sc.indicator !== 'self' && (
              <Choice
                label="Indicator"
                value={s.prep.indicator}
                options={[
                  { id: 'methyl-orange', label: 'Methyl orange' },
                  { id: 'phenolphthalein', label: 'Phenolphthalein' },
                ]}
                onChange={(indicator) => set((x) => ({ prep: { ...x.prep, indicator } }))}
              />
            )}
          </div>
          <p className="tool-note">These are fixed once the burette is filled. {sc.indicator === 'self' ? 'No indicator: KMnO₄ is its own; its first permanent pink shows the end point.' : ''}</p>
        </section>
      )}

      <section className="tool-section" aria-labelledby="tit-bench">
        <h2 id="tit-bench">Run {trial + 1}</h2>
        <div className="tool-split tit-split">
          <div className="tit-stage">
            <Burette store={store} liquid={liquid} label={`A burette of ${sc.burette.formula} over a conical flask. The flask is ${s.cur.flaskIn ? words || 'empty' : 'empty'}.`} />
            <figure className="tit-zoom-fig">
              <Meniscus store={store} liquid={liquid} label={`A close view of the burette at the liquid level, divided to 0.1 ml. ${liquid === 'kmno4' ? 'Read the upper meniscus.' : 'Read the bottom of the meniscus.'}`} />
              <figcaption>{liquid === 'kmno4' ? 'Read the upper meniscus: KMnO₄ is too dark to see the bottom.' : 'Read the bottom of the meniscus, eye level with it.'}</figcaption>
            </figure>
          </div>
          <div className="tit-panel">
            <RunSteps
              s={s}
              exam={exam}
              canTitrate={canTitrate}
              tap={tap}
              swirl={swirl}
              onSwirl={setSwirl}
              onFill={() => {
                setMessage(
                  trial === 0 && !exam ? { tone: 'note', text: 'Tip: a first run done quickly finds roughly where the end point is. In the next runs, let it run fast to about 1 ml before that, then go drop by drop, swirling.' } : null,
                );
                set((x) => ({ cur: { ...EMPTY_RUN, phase: 'filled' }, started: x.mode === 'exam' && !x.started ? Date.now() : x.started }));
              }}
              onPipette={() => setCur({ flaskIn: true })}
              onReagent={() => setCur({ reagentIn: true })}
              onWarm={() => setCur({ warmed: true })}
              onTap={setTapTo}
              onDrop={() => {
                add(0.05);
                setCur({ added: run.current.added });
                kick();
              }}
              onEnd={endPoint}
              onSave={saveRun}
              onRead={() => setMessage({ tone: 'note', text: `The burette reads ${(trueA + run.current.added).toFixed(2)} ml.${exam ? ' (Read for you: in a real exam you read it yourself.)' : ''}` })}
            />
            <Describe>{s.cur.flaskIn ? `The flask: ${words || '…'}.` : 'The flask is empty.'}</Describe>
            <div aria-live="polite" className="tit-messages">
              {message && <p className={message.tone === 'good' ? 'tool-good' : message.tone === 'bad' ? 'tool-error' : 'tool-note'}>{message.text}</p>}
              {rowNotes.map((n) => (
                <p key={n} className="tool-error">
                  {n}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <ObservationTable s={s} exam={exam} onCur={setCur} />

      <section className="tool-section" aria-labelledby="tit-obs">
        <h2 id="tit-obs">Observations</h2>
        <div className="tit-observe">
          <label className="tit-field">
            <span>(a) Capacity of the pipette used</span>
            <span className="tit-input-unit">
              <input className="field num" inputMode="decimal" value={s.pipetteTyped} onChange={(e) => set({ pipetteTyped: e.target.value })} disabled={s.handedIn} />
              ml
            </span>
          </label>
          <label className="tit-field">
            <span>(b) The titre value you intend to use</span>
            <span className="tit-input-unit">
              <input className="field num" inputMode="decimal" value={s.titreTyped} onChange={(e) => set({ titreTyped: e.target.value })} disabled={s.handedIn} />
              ml
            </span>
          </label>
        </div>
        {!exam && <ConcordanceNote rows={s.rows} titreTyped={s.titreTyped} pipetteTyped={s.pipetteTyped} pipette={s.pipette} />}
      </section>

      <section className="tool-section" aria-labelledby="tit-calc">
        <h2 id="tit-calc">Calculations</h2>
        {usedTitre === null ? (
          <p className="tool-note">Get two concordant readings and state the titre first: the calculations use your titre, as an examiner marks them.</p>
        ) : (
          <ol className="tit-parts">
            {partsFor(exp, usedTitre).map((part, i) => {
              const typed = s.answers[i] ?? '';
              const shown = (!exam && s.checked[i]) || s.handedIn;
              const ok = answerOk(part, typed);
              const why = shown && !ok ? diagnose(exp, usedTitre, part, typed) : null;
              return (
                <li key={part.kind}>
                  <label htmlFor={`tit-ans-${i}`} className="tit-ask">
                    {part.ask}
                  </label>
                  <span className="tit-input-unit">
                    <input
                      id={`tit-ans-${i}`}
                      className="field num tit-answer"
                      inputMode={part.kind === 'ions' ? 'text' : 'decimal'}
                      value={typed}
                      disabled={s.handedIn}
                      onChange={(e) => set((x) => ({ answers: x.answers.map((a, j) => (j === i ? e.target.value : a)), checked: x.checked.map((c, j) => (j === i ? false : c)) }))}
                      placeholder={part.kind === 'ions' ? 'e.g. 6.02 × 10^22' : part.kind.startsWith('m-') ? '4 decimal places' : ''}
                    />
                    {part.unit}
                    {!exam && (
                      <button type="button" className="btn btn-line" onClick={() => set((x) => ({ checked: x.checked.map((c, j) => (j === i ? true : c)) }))} disabled={!typed.trim()}>
                        Check
                      </button>
                    )}
                  </span>
                  <div aria-live="polite">
                    {shown && typed.trim() !== '' && (
                      <p className={ok ? 'tool-good' : 'tool-error'}>
                        {ok ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
                        {ok ? 'Right.' : (why ?? `Not quite. Check against the working below.`)}
                      </p>
                    )}
                    {shown && typed.trim() === '' && s.handedIn && <p className="tool-error">Not answered.</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {exam && !s.handedIn && (
          <button type="button" className="btn btn-solid mt-2" onClick={() => set({ handedIn: true })} disabled={!s.started}>
            Hand in
          </button>
        )}
        {marks && <MarksView marks={marks} parts={sc.parts.length} />}
        {showWorking && work && (
          <details className="working" open={s.handedIn}>
            <summary>Show working</summary>
            <div className="working-body">
              <p className="working-title">
                With the titre {usedTitre!.toFixed(1)} ml and the pipette {exp.pipette} ml.
              </p>
              <WorkingLines steps={allSteps} />
              <div className="mt-2">
                <CopyWorking title={sc.title} steps={allSteps} />
              </div>
            </div>
          </details>
        )}
        {s.handedIn && effects.notes.length > 0 && (
          <div className="tit-prep-notes">
            <h3>What the set-up did</h3>
            {effects.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        )}
        {s.handedIn && (
          <p className="tool-note">
            The true titre for these solutions was {exp.trueTitre.toFixed(2)} ml{exp.truePurity ? `, and the sample was ${exp.truePurity}% pure` : ''}
            {sc.trueX ? `, with x = ${sc.trueX}` : ''}.
          </p>
        )}
      </section>
    </div>
  );
}

function Question({ exp }: { exp: ReturnType<typeof makeExperiment> }) {
  const sc = exp.scenario;
  const flaskLine =
    sc.flaskGiven === 'hydrated'
      ? `C-11 is a solution prepared by dissolving ${exp.flaskPerL} g of ${sc.flask.name} crystals, ${sc.flask.formula}, per litre.`
      : sc.flaskGiven === 'impure'
        ? `C-11 is a solution prepared by dissolving ${exp.flaskPerL} g of an impure sample of ${sc.flask.name}${sc.flask.formula.includes('·') ? ' crystals' : ''} (${sc.flask.formula}) per litre.`
        : `C-11 is a solution of ${sc.flask.name}, ${sc.flask.formula}, of unknown concentration.`;
  return (
    <details className="tit-question" open>
      <summary>The question</summary>
      <div className="tit-question-body">
        <p>
          C-10 is a solution containing {exp.burettePerL} g of {sc.burette.name} ({sc.burette.formula}) per litre.
        </p>
        <p>{flaskLine}</p>
        <p>
          Fill the burette with C-10. Pipette 20 ml or 25 ml of C-11 into a clean conical flask and add {sc.addFirst}
          {sc.warm ? ', then warm the flask to 60–70 °C' : ''}. Titrate until {sc.endColour}. Repeat to get at least two concordant readings, and tabulate them.
        </p>
        <div className="tit-eq" tabIndex={0} role="region" aria-label="Equations">
          <MathTex latex={`\\mathrm{${sc.equation}}`} />
          {sc.ionic && <MathTex latex={`\\mathrm{${sc.ionic}}`} />}
        </div>
        <p className="tool-note">Relative atomic masses: {PRACTICAL_RAM_TEXT}. Molarity must be calculated to at least 4 decimal places.</p>
        {sc.level === 'XI' && <p className="tool-note">Class XI practical (acid–base, methyl orange). The ISC paper’s Question 1 is a Class XII redox titration.</p>}
      </div>
    </details>
  );
}

interface StepsProps {
  s: State;
  exam: boolean;
  canTitrate: boolean;
  tap: Tap;
  swirl: boolean;
  onSwirl: (v: boolean) => void;
  onFill: () => void;
  onPipette: () => void;
  onReagent: () => void;
  onWarm: () => void;
  onTap: (t: Tap) => void;
  onDrop: () => void;
  onEnd: () => void;
  onSave: () => void;
  onRead: () => void;
}

function RunSteps({ s, exam, canTitrate, tap, swirl, onSwirl, onFill, onPipette, onReagent, onWarm, onTap, onDrop, onEnd, onSave, onRead }: StepsProps) {
  const sc = scenarioById(s.sc)!;
  const cur = s.cur;
  const done = (b: boolean) => (b ? <Check size={16} aria-hidden className="tit-done" /> : null);
  const filled = cur.phase !== 'empty';
  const locked = s.handedIn;
  return (
    <ol className="tit-steps">
      <li>
        <button type="button" className="btn btn-line" onClick={onFill} disabled={filled || locked}>
          {done(filled)} Fill the burette with C-10
        </button>
        {filled && cur.phase !== 'done' && <p className="tool-note tit-step-hint">Now write the initial reading (A) in the table.</p>}
      </li>
      <li>
        <button type="button" className="btn btn-line" onClick={onPipette} disabled={!filled || cur.flaskIn || locked}>
          {done(cur.flaskIn)} Pipette {s.pipette} ml of C-11 into the flask
        </button>
      </li>
      <li>
        <button type="button" className="btn btn-line" onClick={onReagent} disabled={!cur.flaskIn || cur.reagentIn || locked}>
          {done(cur.reagentIn)} Add {sc.indicator === 'self' ? sc.addFirst : `2 drops of ${s.prep.indicator === 'methyl-orange' ? 'methyl orange' : 'phenolphthalein'}`}
        </button>
      </li>
      {sc.warm && (
        <li>
          <button type="button" className="btn btn-line" onClick={onWarm} disabled={!cur.reagentIn || cur.warmed || cur.added > 0 || locked}>
            {done(cur.warmed)} Warm to 60–70 °C
          </button>
        </li>
      )}
      <li className="tit-titrate">
        <div className="seg" role="group" aria-label="Burette tap">
          {(['closed', 'drop', 'fast'] as Tap[]).map((t) => (
            <button key={t} type="button" aria-pressed={tap === t} disabled={!canTitrate || cur.phase === 'done'} onClick={() => onTap(t)}>
              {t === 'closed' ? 'Tap closed' : t === 'drop' ? 'Drop by drop' : 'Run fast'}
            </button>
          ))}
        </div>
        <div className="tit-actions">
          <button type="button" className="btn btn-line" onClick={onDrop} disabled={!canTitrate || cur.phase === 'done' || tap !== 'closed'}>
            <Droplet size={16} aria-hidden /> One drop
          </button>
          <Toggle label="Keep swirling" checked={swirl} onChange={onSwirl} />
        </div>
        <button type="button" className="btn btn-solid" onClick={onEnd} disabled={!canTitrate || cur.phase === 'done' || cur.added <= 0}>
          End point reached
        </button>
      </li>
      <li>
        <button type="button" className="btn btn-line" onClick={onSave} disabled={cur.phase !== 'done' || locked}>
          Record this run and refill
        </button>
        {cur.phase === 'done' && <p className="tool-note tit-step-hint">Write the final reading (B) and B − A in the table first.</p>}
      </li>
      <li className="tit-read-for-me">
        <button type="button" className="btn btn-quiet" onClick={onRead} disabled={!filled || locked}>
          Read the burette for me{exam ? '' : ' (if you can’t see it)'}
        </button>
      </li>
    </ol>
  );
}

function ObservationTable({ s, exam, onCur }: { s: State; exam: boolean; onCur: (p: Partial<Current>) => void }) {
  const conc = concordant(s.rows);
  const mark = (ok: boolean) => (exam && !s.handedIn ? null : ok ? <Check size={14} aria-label="correct" className="tit-ok" /> : <X size={14} aria-label="wrong" className="tit-bad" />);
  const filled = s.cur.phase !== 'empty';
  return (
    <section className="tool-section" aria-labelledby="tit-table">
      <h2 id="tit-table">Observation table</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Observation table">
        <table className="isc-table tit-table">
          <thead>
            <tr>
              <th scope="col">S. No.</th>
              <th scope="col" className="tit-th-num">
                (A) Initial burette reading (ml)
              </th>
              <th scope="col" className="tit-th-num">
                (B) Final burette reading (ml)
              </th>
              <th scope="col" className="tit-th-num">
                (B − A) Difference (ml)
              </th>
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r, i) => {
              const inPair = conc && (conc.rows[0] === i || conc.rows[1] === i);
              return (
                <tr key={i} data-concordant={inPair || undefined}>
                  <td>
                    {i + 1}
                    {inPair && !exam && <span className="tit-conc-mark"> concordant</span>}
                  </td>
                  <td className="num">
                    {r.a} {mark(readingOk(r.a, r.trueA))}
                  </td>
                  <td className="num">
                    {r.b} {mark(readingOk(r.b, r.trueB))}
                  </td>
                  <td className="num">
                    {r.d} {mark(differenceOk(r))}
                  </td>
                </tr>
              );
            })}
            {!s.handedIn && (
              <tr className="tit-current">
                <td>{s.rows.length + 1}</td>
                <td className="num">
                  <input className="field num" aria-label={`Run ${s.rows.length + 1}, initial burette reading in ml`} inputMode="decimal" value={s.cur.a} disabled={!filled} onChange={(e) => onCur({ a: e.target.value })} />
                </td>
                <td className="num">
                  <input className="field num" aria-label={`Run ${s.rows.length + 1}, final burette reading in ml`} inputMode="decimal" value={s.cur.b} disabled={s.cur.phase !== 'done'} onChange={(e) => onCur({ b: e.target.value })} />
                </td>
                <td className="num">
                  <input className="field num" aria-label={`Run ${s.rows.length + 1}, difference in ml`} inputMode="decimal" value={s.cur.d} disabled={s.cur.phase !== 'done'} onChange={(e) => onCur({ d: e.target.value })} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="tool-note">In ink, no overwriting: once a run is recorded it stays. Readings to 0.1 ml, estimated to 0.05 ml between marks.</p>
    </section>
  );
}

function ConcordanceNote({ rows, titreTyped, pipetteTyped, pipette }: { rows: Row[]; titreTyped: string; pipetteTyped: string; pipette: number }) {
  const conc = concordant(rows);
  const titre = parseReading(titreTyped);
  const avg = averageOf(rows);
  const notes: { ok: boolean; text: string }[] = [];
  if (pipetteTyped.trim()) notes.push(Number(pipetteTyped) === pipette ? { ok: true, text: 'Pipette capacity right.' } : { ok: false, text: `You used the ${pipette} ml pipette.` });
  if (!conc) notes.push({ ok: false, text: rows.length < 2 ? 'Two consecutive runs with exactly the same difference are needed: keep going.' : 'No two consecutive differences are exactly the same yet. Repeat the titration.' });
  else if (titreTyped.trim()) {
    if (titre !== null && Math.abs(titre - conc.value) < 1e-9) notes.push({ ok: true, text: `Concordant: runs ${conc.rows[0] + 1} and ${conc.rows[1] + 1} both give ${conc.value.toFixed(1)} ml.` });
    else if (titre !== null && avg !== null && Math.abs(titre - avg) < 0.006) notes.push({ ok: false, text: `That is an average. The syllabus accepts only the concordant value: ${conc.value.toFixed(1)} ml.` });
    else notes.push({ ok: false, text: `The concordant value is the one two consecutive runs share: ${conc.value.toFixed(1)} ml.` });
  } else notes.push({ ok: true, text: `Runs ${conc.rows[0] + 1} and ${conc.rows[1] + 1} are concordant. Write ${conc.value.toFixed(1)} ml as the titre.` });
  return (
    <div aria-live="polite" className="tit-conc">
      {notes.map((n) => (
        <p key={n.text} className={n.ok ? 'tool-good' : 'tool-note'}>
          {n.ok && <Check size={16} aria-hidden />}
          {n.text}
        </p>
      ))}
    </div>
  );
}

function MarksView({ marks, parts }: { marks: ReturnType<typeof mark>; parts: number }) {
  return (
    <div className="tit-marks" role="status">
      <p className="tit-marks-total">
        {marks.total} out of {3 + parts}
      </p>
      <table className="isc-table">
        <tbody>
          <tr>
            <th scope="row">Observation table</th>
            <td className="num">{marks.table} / 1</td>
          </tr>
          <tr>
            <th scope="row">Concordant titre stated</th>
            <td className="num">{marks.concordance} / 1</td>
          </tr>
          <tr>
            <th scope="row">Accuracy of the titre</th>
            <td className="num">{marks.accuracy} / 1</td>
          </tr>
          {marks.parts.map((m, i) => (
            <tr key={i}>
              <th scope="row">Calculation ({['i', 'ii', 'iii', 'iv'][i]})</th>
              <td className="num">{m} / 1</td>
            </tr>
          ))}
        </tbody>
      </table>
      {marks.notes.map((n) => (
        <p key={n} className="tool-note">
          {n}
        </p>
      ))}
      <p className="tool-note">The council doesn’t publish how Question 1’s marks are split; this split is ours.</p>
    </div>
  );
}
