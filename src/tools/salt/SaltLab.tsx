// Salt analysis, as the student's laboratory notes set it out: the student chooses each experiment,
// the bench says only what is seen, and the student writes the inference, in the notes' table of
// Experiment, Observation and Inference under the notes' headings, ending with the notes' result.
// Practice mode checks each inference, explains, and suggests what comes next; exam mode is silent,
// timed and marked out of 4; "One ion" prints a revision sheet of every test for one ion.
import { Check, FlaskConical, Printer, RefreshCw, RotateCcw, TriangleAlert, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Math as MathTex } from '../../components/Math';
import { Choice } from '../../sims/lib/ui';
import { qNum, useToolState } from '../shared/state';
import { ToolBar } from '../shared/ui';
import { ANIONS, CATIONS, formulaOf, LEFT_OUT, nameOf, SALTS, type Anion, type Cation, type Salt } from './chemistry';
import { CATIONS_TITLE, COLUMNS, confirmFor, confirmTitle, EXPERIMENTS, expById, HEADINGS, markAnalysis, NEW_BENCH, resultSentence, suggestNext, type Bench, type Experiment, type Heading } from './tests';
import './salt.css';

type Mode = 'guided' | 'exam' | 'ion';

interface RowRec {
  id: string;
  observation: string;
  warning?: string;
}

interface State {
  mode: Mode;
  n: number;
  bench: Bench;
  rows: RowRec[];
  inferences: Record<string, string>;
  answer: { anion: Anion | null; cation: Cation | null };
  concluded: boolean;
  started: number | null;
  handedIn: boolean;
  ion: string;
}

const EXAM_MINUTES = 30;

/** Lower-cases the first letter only, so iron(III) keeps its numeral. */
const lc = (t: string) => t[0].toLowerCase() + t.slice(1);

/** The unknown salt for a number: shuffled, so consecutive numbers aren't neighbouring salts. */
export function saltFor(n: number): Salt {
  const i = Math.abs(Math.imul(Math.floor(n) || 1, 2654435761)) % SALTS.length;
  return SALTS[i];
}

const fresh = (mode: Mode = 'guided', n = Math.floor(Math.random() * 1e6) + 1, ion = 'Cl'): State => ({
  mode,
  n,
  bench: NEW_BENCH,
  rows: [],
  inferences: {},
  answer: { anion: null, cation: null },
  concluded: false,
  started: null,
  handedIn: false,
  ion,
});

const HEADING_ORDER = HEADINGS.map((h) => h.id);
const titleOf = (h: Heading) => HEADINGS.find((x) => x.id === h)!.title;

/** Rows in the notes' order: by heading, then by anion for the confirmatory tests, then as done. */
function grouped<T>(items: T[], exp: (t: T) => Experiment): { heading: Heading; sub?: string; items: T[] }[] {
  const out: { heading: Heading; sub?: string; items: T[] }[] = [];
  const sorted = [...items].sort((a, b) => HEADING_ORDER.indexOf(exp(a).heading) - HEADING_ORDER.indexOf(exp(b).heading));
  for (const it of sorted) {
    const e = exp(it);
    const sub = e.heading === 'anion-confirm' && e.confirms ? confirmTitle(e.confirms as Anion) : undefined;
    const last = out[out.length - 1];
    if (last && last.heading === e.heading && last.sub === sub) last.items.push(it);
    else out.push({ heading: e.heading, sub, items: [it] });
  }
  if (out.some((g) => g.heading === 'anion-confirm')) {
    const order = ['CO3', 'CH3COO', 'Cl', 'NO3', 'SO4'].map((a) => confirmTitle(a as Anion));
    out.sort((a, b) => HEADING_ORDER.indexOf(a.heading) - HEADING_ORDER.indexOf(b.heading) || order.indexOf(a.sub ?? '') - order.indexOf(b.sub ?? ''));
  }
  return out;
}

/** The heading rows of the notes' table, then its rows. */
function TableBody<T>({ items, exp, render }: { items: T[]; exp: (t: T) => Experiment; render: (t: T) => React.ReactNode }) {
  const groups = grouped(items, exp);
  let cationsShown = false;
  return (
    <>
      {groups.map((g, i) => {
        const showCations = !cationsShown && HEADINGS.find((h) => h.id === g.heading)!.section === 'cation';
        if (showCations) cationsShown = true;
        const showHeading = i === 0 || groups[i - 1].heading !== g.heading;
        return (
          <tbody key={`${g.heading}-${g.sub ?? ''}`}>
            {showCations && (
              <tr className="salt-head salt-head-top">
                <th scope="colgroup" colSpan={3}>
                  {CATIONS_TITLE}
                </th>
              </tr>
            )}
            {showHeading && (
              <tr className="salt-head">
                <th scope="colgroup" colSpan={3}>
                  {titleOf(g.heading)}
                </th>
              </tr>
            )}
            {g.sub && (
              <tr className="salt-head salt-head-sub">
                <th scope="colgroup" colSpan={3}>
                  {g.sub}
                </th>
              </tr>
            )}
            {g.items.map(render)}
          </tbody>
        );
      })}
    </>
  );
}

export function SaltLab() {
  const [s, setS, reset] = useToolState<State>('salt-analysis', () => fresh(), {
    read: (p) => {
      const n = qNum(p, 'n');
      const mode = (['guided', 'exam', 'ion'] as Mode[]).find((m) => m === p.get('mode'));
      const ion = p.get('ion');
      if (n === null && !mode && !ion) return null;
      return fresh(mode ?? (ion ? 'ion' : 'guided'), n ?? undefined, ion && (ion in ANIONS || ion in CATIONS) ? ion : 'Cl');
    },
    write: (x) => ({ n: x.mode === 'ion' ? null : String(x.n), mode: x.mode === 'guided' ? null : x.mode, ion: x.mode === 'ion' ? x.ion : null }),
    valid: (v): v is State => typeof v === 'object' && v !== null && 'bench' in v && 'rows' in v && 'answer' in v,
  });
  const salt = saltFor(s.n);
  const exam = s.mode === 'exam';

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!exam || !s.started || s.handedIn) return undefined;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [exam, s.started, s.handedIn]);
  const left = exam && s.started ? Math.max(0, EXAM_MINUTES * 60 - Math.floor((now - s.started) / 1000)) : EXAM_MINUTES * 60;
  useEffect(() => {
    if (exam && s.started && left === 0 && !s.handedIn) setS((x) => ({ ...x, handedIn: true }));
  }, [exam, s.started, left, s.handedIn, setS]);

  const [blocked, setBlocked] = useState<string | null>(null);
  const run = (id: string) => {
    const e = expById(id)!;
    const r = e.run(salt, s.bench);
    if (r.blocked) {
      setBlocked(r.blocked);
      return;
    }
    setBlocked(null);
    setS((x) => ({ ...x, bench: r.bench, rows: [...x.rows, { id, observation: r.observation, warning: r.warning }], started: x.started ?? (x.mode === 'exam' ? Date.now() : null) }));
  };

  const suggestion = !exam && !s.concluded ? suggestNext(salt, s.bench) : null;
  const marks = s.handedIn ? markAnalysis(salt, s.bench, s.inferences, s.answer, s.rows.map((r) => r.warning ?? '').filter(Boolean)) : null;

  return (
    <div className="salt-lab">
      <ToolBar onReset={reset}>
        <Choice
          label="Mode"
          value={s.mode}
          options={[
            { id: 'guided', label: 'Practice' },
            { id: 'exam', label: 'Exam' },
            { id: 'ion', label: 'One ion' },
          ]}
          onChange={(mode) => setS((x) => ({ ...fresh(mode, x.n, x.ion) }))}
        />
        {s.mode !== 'ion' && (
          <>
            <button type="button" className="btn btn-line" onClick={() => setS((x) => fresh(x.mode))}>
              <RefreshCw size={16} aria-hidden /> New salt
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setS((x) => fresh(x.mode, x.n))}>
              <RotateCcw size={16} aria-hidden /> Start this salt again
            </button>
          </>
        )}
      </ToolBar>

      {s.mode === 'ion' ? (
        <IonSheet ion={s.ion} onIon={(ion) => setS((x) => ({ ...x, ion }))} />
      ) : (
        <>
          <div className="salt-task">
            <p>
              <strong>Substance C-15</strong> contains one anion and one cation. Analyse it qualitatively and identify both. For the anion, say how each gas was identified and give the confirmatory test; for the cation, how the original
              solution was prepared, the formal group analysis with its reagents, and the confirmatory test.
            </p>
            {exam && (
              <p className="salt-clock">
                {s.handedIn ? 'Handed in.' : s.started ? `Time left: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `Exam: no hints. The clock (${EXAM_MINUTES} minutes) starts with your first experiment.`}
              </p>
            )}
          </div>

          <div className="tool-split salt-split">
            <section className="salt-record" aria-labelledby="salt-record-h">
              <h2 id="salt-record-h">Record</h2>
              {s.rows.length === 0 ? (
                <p className="tool-note">Choose an experiment. What you see appears here; write the inference beside it.</p>
              ) : (
                <RecordTable s={s} salt={salt} exam={exam} onInfer={(id, v) => setS((x) => ({ ...x, inferences: { ...x.inferences, [id]: v } }))} />
              )}
              <div aria-live="polite">
                {blocked && (
                  <p className="tool-error">
                    <TriangleAlert size={16} aria-hidden />
                    {blocked}
                  </p>
                )}
              </div>
            </section>
            <section className="salt-bench" aria-labelledby="salt-bench-h">
              <h2 id="salt-bench-h">
                <FlaskConical size={18} aria-hidden /> Experiments
              </h2>
              <div aria-live="polite" className="salt-last">
                {s.rows.length > 0 && (
                  <p>
                    <strong>{expById(s.rows[s.rows.length - 1].id)!.short}:</strong> {s.rows[s.rows.length - 1].observation}
                  </p>
                )}
              </div>
              {suggestion && (
                <p className="salt-suggest">
                  Next:{' '}
                  <button type="button" className="btn btn-line" onClick={() => run(suggestion.id)} disabled={s.handedIn}>
                    {expById(suggestion.id)!.short}
                  </button>{' '}
                  <span className="tool-note">{suggestion.why}</span>
                </p>
              )}
              {HEADINGS.map((h) => (
                <fieldset key={h.id} className="salt-group">
                  <legend>{h.id === 'zero' ? `${CATIONS_TITLE}: ${h.title.toLowerCase()}` : h.title}</legend>
                  <div className="salt-buttons">
                    {EXPERIMENTS.filter((e) => e.heading === h.id).map((e) => {
                      const did = s.bench.done.includes(e.id);
                      return (
                        <button key={e.id} type="button" className="btn btn-line salt-exp" aria-pressed={did} disabled={did || s.handedIn} onClick={() => run(e.id)}>
                          {did && <Check size={14} aria-hidden />}
                          {e.heading === 'anion-confirm' && e.confirms ? `${ANIONS[e.confirms as Anion].label}: ` : ''}
                          {e.short}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </section>
          </div>

          <Conclusion s={s} salt={salt} exam={exam} marks={marks} onAnswer={(answer) => setS((x) => ({ ...x, answer }))} onConclude={() => setS((x) => ({ ...x, concluded: true, handedIn: x.mode === 'exam' ? true : x.handedIn }))} />
        </>
      )}
    </div>
  );
}

function RecordTable({ s, salt, exam, onInfer }: { s: State; salt: Salt; exam: boolean; onInfer: (id: string, v: string) => void }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Experiment, observation and inference">
      <table className="isc-table salt-table">
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <TableBody items={s.rows} exp={(r) => expById(r.id)!} render={(r) => <Row key={r.id} r={r} s={s} salt={salt} exam={exam} onInfer={onInfer} />} />
      </table>
    </div>
  );
}

function Row({ r, s, salt, exam, onInfer }: { r: RowRec; s: State; salt: Salt; exam: boolean; onInfer: (id: string, v: string) => void }) {
  const e = expById(r.id)!;
  const [chem, setChem] = useState(false);
  const chosen = s.inferences[r.id] ?? '';
  // The bench as it was right after this experiment, for judging its inference.
  const benchAfter = useMemo(() => {
    let b = NEW_BENCH;
    for (const row of s.rows) {
      b = expById(row.id)!.run(salt, b).bench;
      if (row.id === r.id) break;
    }
    return b;
  }, [s.rows, salt, r.id]);
  const right = e.right(salt, benchAfter);
  const reveal = !exam || s.handedIn;
  const ok = right.includes(chosen);
  const equations = e.chemistry?.(salt, benchAfter) ?? [];
  return (
    <tr>
      <td>
        {e.text}
        {e.safety && <p className="salt-safety">Safety: {e.safety}</p>}
      </td>
      <td>
        {r.observation}
        {r.warning && !exam && (
          <p className="salt-warning">
            <TriangleAlert size={14} aria-hidden /> {r.warning}
          </p>
        )}
      </td>
      <td>
        <select className="field salt-infer" aria-label={`Inference for: ${e.short}`} value={chosen} disabled={s.handedIn} onChange={(ev) => onInfer(r.id, ev.target.value)}>
          <option value="">Choose…</option>
          {e.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {reveal && chosen && (
          <p className={ok ? 'tool-good' : 'tool-error'}>
            {ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
            {ok ? 'Right.' : `Better: ${right[0]}.`}
          </p>
        )}
        {reveal && (
          <button type="button" className="btn btn-quiet salt-chem-btn" aria-expanded={chem} onClick={() => setChem((c) => !c)}>
            Show chemistry
          </button>
        )}
        {reveal && chem && <Chem>{equations.length ? equations.map((q) => <MathTex key={q} latex={q} />) : <p className="tool-note">No reaction to write: nothing happened with this salt.</p>}</Chem>}
      </td>
    </tr>
  );
}

const ANION_KEYS = Object.keys(ANIONS) as Anion[];
const CATION_KEYS = Object.keys(CATIONS) as Cation[];

function Conclusion({ s, salt, exam, marks, onAnswer, onConclude }: { s: State; salt: Salt; exam: boolean; marks: ReturnType<typeof markAnalysis> | null; onAnswer: (a: State['answer']) => void; onConclude: () => void }) {
  const a = s.answer;
  const both = a.anion && a.cation;
  const right = a.anion === salt.anion && a.cation === salt.cation;
  return (
    <section className="tool-section salt-conclusion" aria-labelledby="salt-conc-h">
      <h2 id="salt-conc-h">Result</h2>
      <div className="salt-conc-row">
        <label>
          <span className="lbl">The anion is</span>
          <select className="field" value={a.anion ?? ''} disabled={s.handedIn} onChange={(e) => onAnswer({ ...a, anion: (e.target.value || null) as Anion | null })}>
            <option value="">Choose…</option>
            {ANION_KEYS.map((k) => (
              <option key={k} value={k}>
                {ANIONS[k].label} ({ANIONS[k].name})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="lbl">The cation is</span>
          <select className="field" value={a.cation ?? ''} disabled={s.handedIn} onChange={(e) => onAnswer({ ...a, cation: (e.target.value || null) as Cation | null })}>
            <option value="">Choose…</option>
            {CATION_KEYS.map((k) => (
              <option key={k} value={k}>
                {CATIONS[k].label} ({CATIONS[k].name})
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="salt-formula">
        {resultSentence(a.cation ? CATIONS[a.cation].label : '……', a.anion ? ANIONS[a.anion].label : '……')}
        {both && (
          <>
            {' '}
            The salt is {lc(nameOf(a.cation!, a.anion!))}, <strong>{formulaOf(a.cation!, a.anion!)}</strong>.
          </>
        )}
      </p>
      <button type="button" className="btn btn-solid" disabled={!both || s.handedIn} onClick={onConclude}>
        {exam ? 'Hand in' : 'Check my conclusion'}
      </button>
      <div aria-live="polite">
        {s.concluded && !exam && (
          <p className={right ? 'tool-good' : 'tool-error'}>
            {right ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
            {right
              ? `Right: ${lc(nameOf(salt.cation, salt.anion))}, ${formulaOf(salt.cation, salt.anion)}.`
              : `Not this salt. Look again at the confirmatory tests${s.bench.done.includes(confirmFor(salt.anion)) ? '' : ' (the anion’s hasn’t been done)'}${s.bench.done.includes(confirmFor(salt.cation)) ? '' : ' (the cation’s hasn’t been done)'}.`}
          </p>
        )}
        {marks && (
          <div className="salt-marks" role="status">
            <p className="salt-marks-total">{marks.total} out of 4</p>
            <p>
              Anion {marks.anion} / 2, cation {marks.cation} / 2. The salt was {lc(nameOf(salt.cation, salt.anion))}, {formulaOf(salt.cation, salt.anion)}.
            </p>
            {marks.notes.map((n) => (
              <p key={n} className="tool-note">
                {n}
              </p>
            ))}
            <p className="tool-note">The council doesn’t publish how Question 3’s 4 marks are split; this split is ours.</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Every test for one ion, set out as the answer is written, with its equations: for revision, and printing. */
function IonSheet({ ion, onIon }: { ion: string; onIon: (ion: string) => void }) {
  const isAnion = ion in ANIONS;
  const info = isAnion ? ANIONS[ion as Anion] : CATIONS[ion as Cation];
  const example = SALTS.find((x) => (isAnion ? x.anion === ion : x.cation === ion))!;
  const rows = useMemo(() => {
    let b = NEW_BENCH;
    const ids: string[] = [];
    for (let i = 0; i < 40; i++) {
      const next = suggestNext(example, b);
      if (!next) break;
      const r = expById(next.id)!.run(example, b);
      b = r.bench;
      ids.push(next.id);
    }
    const relevant = ids.filter((id) => {
      const e = expById(id)!;
      if (isAnion) return e.section === 'anion';
      return e.section === 'cation' && e.id !== 'os';
    });
    let bench = NEW_BENCH;
    const out: { e: ReturnType<typeof expById>; obs: string; inference: string; eqs: string[] }[] = [];
    for (const id of ids) {
      const e = expById(id)!;
      const r = e.run(example, bench);
      bench = r.bench;
      if (relevant.includes(id)) out.push({ e, obs: r.observation, inference: e.right(example, bench)[0], eqs: e.chemistry?.(example, bench) ?? [] });
    }
    return out;
  }, [example, isAnion]);
  return (
    <div className="salt-sheet">
      <div className="salt-sheet-controls">
        <label>
          <span className="lbl">Ion</span>
          <select className="field" value={ion} onChange={(e) => onIon(e.target.value)}>
            <optgroup label="Anions">
              {ANION_KEYS.map((k) => (
                <option key={k} value={k}>
                  {ANIONS[k].label} {ANIONS[k].name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Cations">
              {CATION_KEYS.map((k) => (
                <option key={k} value={k}>
                  {CATIONS[k].label} {CATIONS[k].name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <button type="button" className="btn btn-line" onClick={() => window.print()}>
          <Printer size={16} aria-hidden /> Print this sheet
        </button>
      </div>
      <article className="salt-print">
        <h2>
          Testing for {info.label}, {info.name}
        </h2>
        <p className="tool-note">
          {isAnion
            ? `Found by the action with ${{ dil: 'dil. HCl', conc: 'conc. H₂SO₄', bacl2: 'BaCl₂' }[ANIONS[ion as Anion].test]}.`
            : `${CATIONS[ion as Cation].group === 0 ? 'Zero group' : `Group ${['0', 'I', 'II', 'III', 'IV', 'V', 'VI'][CATIONS[ion as Cation].group]}`}.`}{' '}
          Set out as in the laboratory notes, with {lc(nameOf(example.cation, example.anion))} ({formulaOf(example.cation, example.anion)}) as the example salt.
        </p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Experiment, observation and inference">
          <table className="isc-table salt-table">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <TableBody
              items={rows}
              exp={(r) => r.e!}
              render={({ e, obs, inference, eqs }) => (
                <tr key={e!.id}>
                  <td>
                    {e!.text}
                    {e!.safety && <p className="salt-safety">Safety: {e!.safety}</p>}
                  </td>
                  <td>{obs}</td>
                  <td>
                    {inference}
                    {eqs.map((q) => (
                      <Chem key={q}>
                        <MathTex latex={q} />
                      </Chem>
                    ))}
                  </td>
                </tr>
              )}
            />
          </table>
        </div>
      </article>
      <details className="salt-left-out">
        <summary>Not in your notes</summary>
        <p className="tool-note">These are left out, because your laboratory notes don’t test them.</p>
        <ul>
          {LEFT_OUT.map((l) => (
            <li key={l.id}>
              <strong>{l.id}.</strong> {l.why}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/**
 * Equations, which scroll sideways when they are wider than a phone. Only then can they take focus, so
 * the keyboard can scroll them too; otherwise they are plain text.
 */
function Chem({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    const check = () => setWide(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const child of el.children) ro.observe(child);
    return () => ro.disconnect();
  });
  return (
    <div ref={ref} className="salt-chem" tabIndex={wide ? 0 : undefined} role={wide ? 'group' : undefined} aria-label={wide ? 'Equation, wider than the screen: scroll sideways to read it' : undefined}>
      {children}
    </div>
  );
}
