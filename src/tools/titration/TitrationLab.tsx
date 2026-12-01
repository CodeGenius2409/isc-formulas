// The volumetric practical, start to finish: the question as the paper sets it, the set-up, each
// run at the burette (fill, remove the funnel, read, pipette, add the acid or indicator, warm,
// titrate to the end point, read again, record and refill), the observation table with its
// concordant readings, and the calculations, checked and marked. In exam mode there are no hints and
// a clock runs. The run itself is bench.ts: this file only shows it and passes on what is pressed.
import { Check, Droplet, RefreshCw, RotateCw, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Math as MathTex } from '../../components/Math';
import { prefersReducedMotion } from '../../lib/motion';
import { Choice, Toggle } from '../../sims/lib/ui';
import { qNum, useToolState } from '../shared/state';
import { Describe, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { Bench, makeRunStore, MeniscusGuide, ReadingLens, type FlaskPlace } from './Apparatus';
import { drip, rememberSound, soundWanted, swish } from './sound';
import { addTitrant, blocks, claimEndpoint, describeBench, DRIP_SECONDS, DROP_ML, FAST_ML_PER_S, flaskLook, guide, settle, type Env, type Live, type RunFlags, type Tap } from './bench';
import {
  answerOk,
  averageOf,
  concordant,
  diagnose,
  experimentFrom,
  differenceOk,
  fillLevel,
  GOOD_PREP,
  liquidOf,
  makeExperiment,
  mark,
  parseReading,
  partsFor,
  PRACTICAL_RAM_TEXT,
  prepEffects,
  readingOk,
  readingText,
  scenarioById,
  SCENARIOS,
  trialEndpoint,
  working,
  type Prep,
  type Row,
  type ScenarioId,
} from './model';
import './titration.css';

interface Current extends RunFlags {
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

const EMPTY_RUN: Current = { phase: 'empty', funnel: false, a: '', b: '', d: '', added: 0, flaskIn: false, reagentIn: false, warmed: false, end: null };
/** A run after recording: the burette refilled and its funnel already off, the flask washed out. */
const REFILLED: Current = { ...EMPTY_RUN, phase: 'filled' };
const EXAM_MINUTES = 60;

const fresh = (sc: ScenarioId, seed = Math.floor(Math.random() * 1e6) + 1, mode: State['mode'] = 'guided'): State => {
  const s = scenarioById(sc)!;
  return { sc, seed, mode, pipette: 20, prep: GOOD_PREP(s), rows: [], cur: EMPTY_RUN, pipetteTyped: '', titreTyped: '', answers: s.parts.map(() => ''), checked: s.parts.map(() => false), started: null, handedIn: false };
};

type Message = { tone: 'good' | 'bad' | 'note'; text: string };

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
      return { ...base, pipette: pip };
    },
    write: (x) => ({ s: x.sc, seed: String(x.seed), mode: x.mode === 'exam' ? 'exam' : null, b: x.fixed ? String(x.fixed.b) : null, f: x.fixed?.f != null ? String(x.fixed.f) : null, v: x.fixed ? String(x.fixed.v) : null, pip: x.pipette === 25 ? '25' : null }),
    valid: (v): v is State => typeof v === 'object' && v !== null && 'cur' in v && 'rows' in v && Boolean(scenarioById((v as State).sc)),
  });
  const set = useCallback((patch: Partial<State> | ((x: State) => Partial<State>)) => setS((x) => ({ ...x, ...(typeof patch === 'function' ? patch(x) : patch) })), [setS]);
  const setCur = useCallback((patch: Partial<Current>) => set((x) => ({ cur: { ...x.cur, ...patch } })), [set]);

  const sc = scenarioById(s.sc)!;
  const exp = useMemo(() => (s.fixed ? experimentFrom(sc, s.fixed.b, s.fixed.f, s.fixed.v, s.pipette) : makeExperiment(sc, s.seed, s.pipette)), [sc, s.seed, s.pipette, s.fixed]);
  const exam = s.mode === 'exam';
  const trial = s.rows.length;
  const effects = prepEffects(sc, s.prep);
  const endpoint = trialEndpoint(exp, trial, s.seed) * effects.factor;
  const trueA = fillLevel(s.seed, trial);
  const prepLocked = s.rows.length > 0 || s.cur.phase !== 'empty';
  const liquid = liquidOf(sc);
  const filled = s.cur.phase !== 'empty';
  // Whether the flask was warmed is this run's, not the set-up's.
  const prepNow = useMemo(() => ({ ...s.prep, warmed: s.cur.warmed }), [s.prep, s.cur.warmed]);
  const env: Env = { sc, prep: prepNow, endpoint, room: 50 - trueA };
  const can = blocks(sc, s.cur, s.handedIn);

  // The run at the burette, frame by frame. Kept in refs: React hears only when something settles.
  const live = useRef<Live>({ added: s.cur.added, cloud: 0 });
  const tapRef = useRef<Tap>('closed');
  const [tap, setTap] = useState<Tap>('closed');
  const [keepSwirling, setKeepSwirling] = useState(true);
  const swirlUntil = useRef(0);
  const frame = useRef({ id: 0, last: 0, drip: 0 });
  const envRef = useRef(env);
  envRef.current = env;
  const flaskMl = (s.cur.flaskIn ? s.pipette : 0) + (s.cur.reagentIn ? (sc.indicator === 'self' ? 20 : 0.1) : 0);
  const benchRef = useRef({ flaskMl, indicatorIn: s.cur.reagentIn });
  benchRef.current = { flaskMl, indicatorIn: s.cur.reagentIn };
  const visible = useRef(true);
  const [sound, setSound] = useState(soundWanted);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [happened, setHappened] = useState('');
  const keepRef = useRef(keepSwirling);
  keepRef.current = keepSwirling;
  const examRef = useRef(exam);
  examRef.current = exam;
  const [look, setLook] = useState(() => flaskLook(sc, prepNow, live.current, endpoint, s.cur.reagentIn));
  const [message, setMessage] = useState<Message | null>(null);
  const [rowNotes, setRowNotes] = useState<string[]>([]);

  const store = useMemo(() => makeRunStore({ level: null, fill: look.fill, cloudFill: look.cloudFill, cloud: 0, flaskMl, tap: 'closed', swirling: false, drops: 0 }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const swirlingNow = () => (keepRef.current && (tapRef.current !== 'closed' || live.current.cloud > 0)) || performance.now() < swirlUntil.current;

  const paint = useCallback(() => {
    const e = envRef.current;
    const b = benchRef.current;
    const l = flaskLook(e.sc, e.prep, live.current, e.endpoint, b.indicatorIn);
    store.set({ fill: l.fill, cloudFill: l.cloudFill, cloud: l.cloud, flaskMl: b.flaskMl + live.current.added, tap: tapRef.current, swirling: swirlingNow() && !prefersReducedMotion() });
    setLook((old) => (old.words === l.words && old.permanent === l.permanent && old.fill === l.fill ? old : l));
  }, [store]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Titrant in, by whatever route: the one place the volume, the burette and the colour change. */
  const pour = useCallback(
    (ml: number, asDrop = false) => {
      const e = envRef.current;
      const before = flaskLook(e.sc, e.prep, live.current, e.endpoint).state;
      const r = addTitrant(live.current, ml, e);
      live.current = r.live;
      if (asDrop && r.added > 0) {
        store.set({ drops: store.get().drops + 1 });
        if (soundRef.current) drip();
      }
      const after = flaskLook(e.sc, e.prep, live.current, e.endpoint).state;
      if (!examRef.current && before !== 'over' && after === 'over')
        setMessage({ tone: 'bad', text: 'Past the end point: this titre will be too large. Press End point reached to record it as an overshot run, then repeat, going drop by drop near the end.' });
      if (r.empty) {
        tapRef.current = 'closed';
        setTap('closed');
        setMessage({ tone: 'bad', text: 'The burette has run dry. Record this run as it stands, and refill for the next.' });
      }
      return r.added;
    },
    [store],
  );

  const loop = useCallback(
    (t: number) => {
      const f = frame.current;
      const dt = f.last ? Math.min(0.1, (t - f.last) / 1000) : 0;
      f.last = t;
      if (tapRef.current === 'fast') pour(FAST_ML_PER_S * dt);
      if (tapRef.current === 'drop') {
        f.drip += dt;
        while (f.drip >= DRIP_SECONDS && tapRef.current === 'drop') {
          f.drip -= DRIP_SECONDS;
          pour(DROP_ML, true);
        }
      }
      live.current = settle(live.current, dt, envRef.current, swirlingNow());
      paint();
      const busy = tapRef.current !== 'closed' || (swirlingNow() && live.current.cloud > 0) || performance.now() < swirlUntil.current;
      // Off screen, the run keeps time on a slow timer and draws nothing it needn't.
      if (busy) f.id = visible.current ? requestAnimationFrame(loop) : window.setTimeout(() => loop(performance.now()), 200);
      else {
        f.id = 0;
        f.last = 0;
        setCur({ added: live.current.added });
      }
    },
    [paint, pour, setCur], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const kick = useCallback(() => {
    if (!frame.current.id) {
      frame.current.last = 0;
      frame.current.id = requestAnimationFrame(loop);
    }
  }, [loop]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current.id);
      window.clearTimeout(frame.current.id);
    },
    [],
  );
  const onVisible = useCallback((v: boolean) => {
    visible.current = v;
  }, []);

  // A new run, a reset, a link or a saved state arriving: the bench follows, but never while the tap runs.
  const runKey = `${s.sc}|${s.seed}|${trial}|${s.cur.phase === 'empty'}`;
  const lastKey = useRef(runKey);
  useEffect(() => {
    if (tapRef.current !== 'closed') return;
    const changedRun = lastKey.current !== runKey;
    if (changedRun || Math.abs(live.current.added - s.cur.added) > 1e-9) live.current = { added: s.cur.added, cloud: changedRun ? 0 : live.current.cloud };
    lastKey.current = runKey;
    store.set({ level: filled ? trueA + s.cur.added : null });
    paint();
  }, [runKey, s.cur.added, s.cur.flaskIn, s.cur.reagentIn, filled, trueA, prepNow, endpoint, store, paint]);

  // The level follows the run every frame too.
  useEffect(() => {
    const draw = () => {
      const lv = store.get();
      const want = filled ? trueA + live.current.added : null;
      if (lv.level !== want) store.set({ level: want });
    };
    return store.subscribe(draw);
  }, [store, filled, trueA]);

  const setTapTo = (t: Tap) => {
    if (can.titrate) {
      setMessage({ tone: 'note', text: can.titrate });
      return;
    }
    if (t !== 'closed' && tapRef.current === 'closed' && keepRef.current && soundRef.current) swish();
    tapRef.current = t;
    setTap(t);
    if (t === 'closed') {
      setCur({ added: live.current.added });
      paint();
    } else kick();
  };

  const oneDrop = () => {
    if (can.titrate) return setMessage({ tone: 'note', text: can.titrate });
    if (tapRef.current !== 'closed') return setMessage({ tone: 'note', text: 'Close the tap to add single drops.' });
    pour(DROP_ML, true);
    setCur({ added: live.current.added });
    paint();
    kick();
  };

  const swirlOnce = () => {
    if (!s.cur.flaskIn) return setMessage({ tone: 'note', text: 'There is nothing in the flask to swirl yet.' });
    swirlUntil.current = performance.now() + 1500;
    if (soundRef.current) swish();
    if (prefersReducedMotion()) setHappened('Swirled: the solution is mixed.');
    kick();
  };

  const endPoint = () => {
    if (can.endpoint) return setMessage({ tone: 'note', text: can.endpoint });
    const claim = claimEndpoint(sc, prepNow, live.current, endpoint, exam);
    if (!claim.ok) {
      setMessage({ tone: 'bad', text: claim.message });
      return;
    }
    tapRef.current = 'closed';
    setTap('closed');
    setMessage(exam ? { tone: 'note', text: 'Tap closed. Read the final reading (B) and write it in the table, with B − A.' } : { tone: claim.end === 'good' ? 'good' : 'bad', text: claim.message });
    setCur({ phase: 'done', added: live.current.added, end: claim.end });
    paint();
  };

  const saveRun = () => {
    if (can.record) return setMessage({ tone: 'note', text: can.record });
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
    live.current = { added: 0, cloud: 0 };
    const n = s.rows.length + 1;
    set((x) => ({ rows: [...x.rows, row], cur: REFILLED }));
    setMessage({
      tone: row.end === 'over' && !exam ? 'bad' : 'note',
      text: `Run ${n} recorded${row.end === 'over' && !exam ? ' as overshot: repeat it' : ''}. The burette is refilled and its funnel taken off, and the flask washed out. Write the initial reading (A) for run ${n + 1}.`,
    });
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

  /** Under reduced motion the drawing simply changes, so a line says what happened. */
  const note = (text: string) => setHappened(prefersReducedMotion() ? text : '');

  const stopBench = () => {
    cancelAnimationFrame(frame.current.id);
    frame.current = { id: 0, last: 0, drip: 0 };
    tapRef.current = 'closed';
    setTap('closed');
    live.current = { added: 0, cloud: 0 };
    swirlUntil.current = 0;
    setMessage(null);
    setRowNotes([]);
    setHappened('');
  };

  const newExperiment = (patch: Partial<State> = {}) => {
    stopBench();
    setS((x) => ({ ...fresh(patch.sc ?? x.sc, undefined, patch.mode ?? x.mode), ...patch }));
  };

  const handIn = () => {
    if (s.rows.length === 0) return setMessage({ tone: 'note', text: 'Nothing to mark yet: record at least one run first.' });
    stopBench();
    set({ handedIn: true });
  };

  const step = !exam && !s.handedIn ? guide(sc, s.cur, prepNow, trial, Boolean(conc)) : null;

  // Where the flask stands: filled and made up at the side, warmed on the tripod, then under the
  // burette once it is ready, or as soon as the student starts titrating it.
  const [onTripod, setOnTripod] = useState(false);
  useEffect(() => {
    if (!s.cur.warmed || s.cur.added > 0 || prefersReducedMotion()) {
      setOnTripod(false);
      return undefined;
    }
    setOnTripod(true);
    const t = window.setTimeout(() => setOnTripod(false), 2800);
    return () => window.clearTimeout(t);
  }, [s.cur.warmed, s.cur.added, trial]);
  const ready = s.cur.reagentIn && (!sc.warm || s.cur.warmed);
  const flaskAt: FlaskPlace = onTripod ? 'warm' : s.cur.phase === 'done' || s.cur.added > 0 || tap !== 'closed' || ready ? 'under' : 'prep';
  const level = filled ? trueA + (tap === 'closed' ? s.cur.added : live.current.added) : null;

  return (
    <div className="titration-lab">
      <ToolBar
        onReset={() => {
          stopBench();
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

      <Question exp={exp} prep={s.prep} />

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
              label="Rinse the burette with"
              value={s.prep.buretteRinse}
              options={[
                { id: 'solution', label: 'C-10 itself' },
                { id: 'water', label: 'Distilled water only' },
              ]}
              onChange={(buretteRinse) => set((x) => ({ prep: { ...x.prep, buretteRinse } }))}
            />
            <Choice
              label="Rinse the pipette with"
              value={s.prep.pipetteRinse}
              options={[
                { id: 'solution', label: 'C-11 itself' },
                { id: 'water', label: 'Distilled water only' },
              ]}
              onChange={(pipetteRinse) => set((x) => ({ prep: { ...x.prep, pipetteRinse } }))}
            />
            <Choice
              label="Rinse the conical flask with"
              value={s.prep.flaskRinse}
              options={[
                { id: 'water', label: 'Distilled water only' },
                { id: 'solution', label: 'C-11' },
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
        {step && (
          <p className="tit-guide" aria-live="polite">
            <strong>
              Step {step.n} of {step.total}:
            </strong>{' '}
            {step.text}.
          </p>
        )}
        <div className="tool-split tit-split">
          <div className="tit-stage">
            <Bench
              store={store}
              liquid={liquid}
              label={describeBench(level, tap, s.cur.flaskIn, look)}
              filled={filled}
              funnel={Boolean(s.cur.funnel)}
              flaskIn={s.cur.flaskIn}
              flaskAt={flaskAt}
              reagent={sc.indicator === 'self' ? 'acid' : 'indicator'}
              reagentIn={s.cur.reagentIn}
              warmed={s.cur.warmed}
              tapLive={!can.titrate}
              onTap={setTapTo}
              onDrop={oneDrop}
              onVisible={onVisible}
            />
            <div className="tit-stage-side">
              <ReadingLens store={store} liquid={liquid} />
              <MeniscusGuide />
            </div>
            {happened && (
              <p className="tit-happened" aria-live="polite">
                {happened}
              </p>
            )}
          </div>
          <div className="tit-panel">
            <ol className="tit-steps">
              <li>
                <Act why={can.fill} done={filled} onWhy={setMessage} onClick={() => {
                  setMessage(trial === 0 && !exam ? { tone: 'note', text: 'Tip: a first run done quickly finds roughly where the end point is. In the next runs, let it run fast to about 1 ml before that, then go drop by drop, swirling.' } : null);
                  set((x) => ({ cur: { ...EMPTY_RUN, phase: 'filled', funnel: true }, started: x.mode === 'exam' && !x.started ? Date.now() : x.started }));
                  note('The burette is filled through the funnel, to just below the zero mark.');
                }}>
                  Fill the burette with C-10
                </Act>
              </li>
              <li>
                <Act why={can.funnel} done={filled && !s.cur.funnel} onWhy={setMessage} onClick={() => {
                  setCur({ funnel: false });
                  note('The funnel is taken out of the burette.');
                }}>
                  Remove the funnel
                </Act>
              </li>
              <li>
                <Act why={can.pipette} done={s.cur.flaskIn} onWhy={setMessage} onClick={() => {
                  setCur({ flaskIn: true });
                  note(`${s.pipette} ml of C-11 is pipetted into the conical flask.`);
                }}>
                  Pipette {s.pipette} ml of C-11 into the flask
                </Act>
              </li>
              <li>
                <Act why={can.reagent} done={s.cur.reagentIn} onWhy={setMessage} onClick={() => {
                  setCur({ reagentIn: true });
                  note(sc.indicator === 'self' ? '20 ml of dilute sulphuric acid is added to the flask.' : `2 drops of ${s.prep.indicator === 'methyl-orange' ? 'methyl orange are added: the flask turns yellow' : 'phenolphthalein are added: the flask turns pink'}.`);
                }}>
                  Add {sc.indicator === 'self' ? sc.addFirst : `2 drops of ${s.prep.indicator === 'methyl-orange' ? 'methyl orange' : 'phenolphthalein'}`}
                </Act>
              </li>
              {sc.warm && (
                <li>
                  <Act why={can.warm} done={s.cur.warmed} onWhy={setMessage} onClick={() => {
                  setCur({ warmed: true });
                  note('The flask is warmed on the gauze to 65 °C, then put under the burette.');
                }}>
                    Warm the flask to 60–70 °C
                  </Act>
                </li>
              )}
              <li className="tit-titrate">
                <div className="seg" role="group" aria-label="Burette tap">
                  {(['closed', 'drop', 'fast'] as Tap[]).map((t) => (
                    <button key={t} type="button" aria-pressed={tap === t} aria-disabled={can.titrate ? true : undefined} onClick={() => setTapTo(t)}>
                      {t === 'closed' ? 'Tap closed' : t === 'drop' ? 'Drop by drop' : 'Run fast'}
                    </button>
                  ))}
                </div>
                <div className="tit-actions">
                  <Act why={can.titrate ?? (tap !== 'closed' ? 'Close the tap to add single drops.' : null)} onWhy={setMessage} onClick={oneDrop} icon={<Droplet size={16} aria-hidden />}>
                    One drop
                  </Act>
                  <Act why={s.cur.flaskIn ? null : 'There is nothing in the flask to swirl yet.'} onWhy={setMessage} onClick={swirlOnce} icon={<RotateCw size={16} aria-hidden />}>
                    Swirl
                  </Act>
                  <Toggle label="Keep swirling" checked={keepSwirling} onChange={(v) => {
                    setKeepSwirling(v);
                    keepRef.current = v;
                    kick();
                  }} />
                  <Toggle
                    label={
                      <>
                        <Volume2 size={16} aria-hidden /> Sound
                      </>
                    }
                    checked={sound}
                    onChange={(v) => {
                      setSound(v);
                      rememberSound(v);
                      if (v) drip();
                    }}
                  />
                </div>
                <Act solid why={can.endpoint} onWhy={setMessage} onClick={endPoint}>
                  End point reached
                </Act>
                {can.titrate && !s.handedIn && s.cur.phase !== 'done' && <p className="tit-why">{can.titrate}</p>}
              </li>
              <li>
                <Act why={can.record} onWhy={setMessage} onClick={saveRun}>
                  Record this run and refill
                </Act>
                {s.cur.phase === 'done' && can.record && <p className="tit-why">{can.record}</p>}
              </li>
              <li className="tit-read-for-me">
                <Act quiet why={!filled ? 'Fill the burette first.' : s.handedIn ? 'Handed in.' : null} onWhy={setMessage} onClick={() => setMessage({ tone: 'note', text: `The burette reads ${(trueA + live.current.added).toFixed(2)} ml.${exam ? ' (Read for you: in a real exam you read it yourself.)' : ''}` })}>
                  Read the burette for me{exam ? '' : ' (if you can’t see it)'}
                </Act>
              </li>
            </ol>
            <Describe>{s.cur.flaskIn ? `The flask: ${look.words}${look.permanent ? ', and it stays' : ''}.` : 'The flask is empty.'}</Describe>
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

      <ObservationTable s={s} exam={exam} onCur={setCur} initialWhy={can.initial} />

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
                      <Act why={s.handedIn ? 'Handed in.' : typed.trim() ? null : 'Type an answer first.'} onWhy={setMessage} onClick={() => set((x) => ({ checked: x.checked.map((c, j) => (j === i ? true : c)) }))}>
                        Check
                      </Act>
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
        {!s.handedIn && (
          <Act solid why={s.rows.length === 0 ? 'Record at least one run first.' : null} onWhy={setMessage} onClick={handIn}>
            {exam ? 'Hand in' : 'Mark it out of 7'}
          </Act>
        )}
        {marks && <MarksView marks={marks} parts={sc.parts.length} />}
        {showWorking && work && (
          <details className="working" open={s.handedIn}>
            <summary>Show working</summary>
            <div className="working-body">
              <p className="working-title">
                With the titre {readingText(usedTitre!)} ml and the pipette {exp.pipette} ml.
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
            {sc.trueX ? `, with x = ${sc.trueX}` : ''}. Start again with New solutions.
          </p>
        )}
      </section>
    </div>
  );
}

/**
 * A step's button. When it can't be used yet it stays in the tab order, marked unavailable, and
 * pressing it says why, so no press is ever silently ignored.
 */
function Act({ why, done, onWhy, onClick, children, icon, solid, quiet }: { why: string | null; done?: boolean; onWhy: (m: Message) => void; onClick: () => void; children: ReactNode; icon?: ReactNode; solid?: boolean; quiet?: boolean }) {
  const blocked = Boolean(why) && !done;
  return (
    <button
      type="button"
      className={`btn ${solid ? 'btn-solid' : quiet ? 'btn-quiet' : 'btn-line'}`}
      aria-disabled={blocked || done ? true : undefined}
      title={blocked ? (why ?? undefined) : undefined}
      onClick={() => {
        // The answer names the button, so a press always shows its own reply, even when another
        // button gave the same reason a moment ago.
        const said = (text: string) => onWhy({ tone: 'note', text: typeof children === 'string' ? `“${children}”: ${text}` : text });
        if (done) return said(why ?? 'Done.');
        if (why) return said(why);
        onClick();
      }}
    >
      {done ? <Check size={16} aria-hidden className="tit-done" /> : icon}
      {children}
    </button>
  );
}

function Question({ exp, prep }: { exp: ReturnType<typeof makeExperiment>; prep: Prep }) {
  const sc = exp.scenario;
  const flaskLine =
    sc.flaskGiven === 'hydrated'
      ? `C-11 is a solution prepared by dissolving ${exp.flaskPerL} g of ${sc.flask.name} crystals, ${sc.flask.formula}, per litre.`
      : sc.flaskGiven === 'impure'
        ? `C-11 is a solution prepared by dissolving ${exp.flaskPerL} g of an impure sample of ${sc.flask.name}${sc.flask.formula.includes('·') ? ' crystals' : ''} (${sc.flask.formula}) per litre.`
        : `C-11 is a solution of ${sc.flask.name}, ${sc.flask.formula}, of unknown concentration.`;
  const indicator = prep.indicator === 'phenolphthalein' ? 'phenolphthalein' : 'methyl orange';
  return (
    <details className="tit-question" open>
      <summary>The question</summary>
      <div className="tit-question-body">
        <p>
          C-10 is a solution containing {exp.burettePerL} g of {sc.burette.name} ({sc.burette.formula}) per litre.
        </p>
        <p>{flaskLine}</p>
        <p>
          Fill the burette with C-10. Pipette 20 ml or 25 ml of C-11 into a clean conical flask and add {sc.indicator === 'self' ? sc.addFirst : `2 drops of ${indicator}`}
          {sc.warm ? ', then warm the flask to 60–70 °C' : ''}. Titrate until {sc.indicator === 'self' || prep.indicator === sc.indicator ? sc.endColour : prep.indicator === 'phenolphthalein' ? 'the pink colour just disappears' : 'the yellow changes to orange-red'}. Repeat to get at least two concordant readings, and tabulate them.
        </p>
        <div className="tit-eq" tabIndex={0} role="region" aria-label="Equations">
          <MathTex latex={`\\mathrm{${sc.equation}}`} />
          {sc.ionic && <MathTex latex={`\\mathrm{${sc.ionic}}`} />}
        </div>
        <p className="tool-note">Relative atomic masses: {PRACTICAL_RAM_TEXT}. Molarity must be calculated to at least 4 decimal places.</p>
        {sc.level === 'XI' && <p className="tool-note">Class XI practical (acid–base, with {sc.indicator === 'phenolphthalein' ? 'phenolphthalein' : 'methyl orange'}). The ISC paper’s Question 1 is a Class XII redox titration.</p>}
      </div>
    </details>
  );
}

function ObservationTable({ s, exam, onCur, initialWhy }: { s: State; exam: boolean; onCur: (p: Partial<Current>) => void; initialWhy: string | null }) {
  const conc = concordant(s.rows);
  const mark = (ok: boolean) => (exam && !s.handedIn ? null : ok ? <Check size={14} aria-label="correct" className="tit-ok" /> : <X size={14} aria-label="wrong" className="tit-bad" />);
  return (
    <section className="tool-section" aria-labelledby="tit-table">
      <h2 id="tit-table">Observation table</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Burette readings">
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
                <tr key={i} data-concordant={inPair || undefined} data-end={r.end}>
                  <td>
                    {i + 1}
                    {inPair && !exam && <span className="tit-conc-mark"> concordant</span>}
                    {r.end === 'over' && !exam && <span className="tit-conc-mark"> overshot</span>}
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
                  <input
                    className="field num"
                    aria-label={`Run ${s.rows.length + 1}, initial burette reading in ml`}
                    title={initialWhy ?? undefined}
                    inputMode="decimal"
                    value={s.cur.a}
                    disabled={Boolean(initialWhy)}
                    onChange={(e) => onCur({ a: e.target.value })}
                  />
                </td>
                <td className="num">
                  <input className="field num" aria-label={`Run ${s.rows.length + 1}, final burette reading in ml`} title={s.cur.phase !== 'done' ? 'Reach the end point first.' : undefined} inputMode="decimal" value={s.cur.b} disabled={s.cur.phase !== 'done'} onChange={(e) => onCur({ b: e.target.value })} />
                </td>
                <td className="num">
                  <input className="field num" aria-label={`Run ${s.rows.length + 1}, difference in ml`} title={s.cur.phase !== 'done' ? 'Reach the end point first.' : undefined} inputMode="decimal" value={s.cur.d} disabled={s.cur.phase !== 'done'} onChange={(e) => onCur({ d: e.target.value })} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="tool-note">In ink, no overwriting: once a run is recorded it stays. Readings to 0.1 ml, estimated to 0.05 ml between marks.{initialWhy && s.cur.phase !== 'empty' ? ` ${initialWhy}` : ''}</p>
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
    if (titre !== null && Math.abs(titre - conc.value) < 1e-9) notes.push({ ok: true, text: `Concordant: runs ${conc.rows[0] + 1} and ${conc.rows[1] + 1} both give ${readingText(conc.value)} ml.` });
    else if (titre !== null && avg !== null && Math.abs(titre - avg) < 0.006) notes.push({ ok: false, text: `That is an average. The syllabus accepts only the concordant value: ${readingText(conc.value)} ml.` });
    else notes.push({ ok: false, text: `The concordant value is the one two consecutive runs share: ${readingText(conc.value)} ml.` });
  } else notes.push({ ok: true, text: `Runs ${conc.rows[0] + 1} and ${conc.rows[1] + 1} are concordant. Write ${readingText(conc.value)} ml as the titre.` });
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
