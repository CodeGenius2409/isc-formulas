// Today's exam part: the next exam with its countdown, how ready you are and what to do next, a calm word on the
// day itself, the exams already done, and an invitation when there are none. Also the formula of the day.
// Loaded after Today first draws, so the first load carries none of it.
import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, FileText, ListChecks, Target } from 'lucide-react';
import { loadPrintedUnits, manifest } from '../data/book';
import type { ClassLevel, Formula, SubjectId } from '../data/types';
import { useAsync } from '../lib/hooks';
import { CountUp } from '../lib/motion-kit';
import { href } from '../lib/router';
import { useStore } from '../lib/store';
import { readJson, writeJson } from '../lib/storage';
import { mistakesStore, srsStore, today } from '../practice/progress';
import { reviewOrder } from '../practice/srs';
import { startReviewNow, startUnitNow } from '../practice/session-link';
import { Math as MathTex } from '../components/Math';
import { SUBJECT_LABELS } from './download';
import { countdownText, daysUntil, EXAM_TYPES, lengthText, localDay, sortExams, statusOf, subjectName, whenText, type Exam } from './model';
import { dayIndex, levelsOf, planFor } from './plan';
import { examsLoadedStore, examsStore, loadExams } from './store';
import './exams.css';

const TICKED_KEY = 'isc-exam-ticked';
const INVITE_KEY = 'isc-exams-invite-hidden';
const DONE_SHOWN = 3;

/** The time, refreshed each minute and when the page comes back, so "today" turns over at midnight. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

const isBookSubject = (s: Exam['subject']): s is SubjectId => s !== 'other';

export function ExamsToday() {
  const exams = useStore(examsStore);
  const loaded = useStore(examsLoadedStore);
  const [inviteHidden, setInviteHidden] = useState(() => readJson<boolean>(INVITE_KEY, false));
  const now = useNow();
  useEffect(() => {
    void loadExams();
  }, []);

  if (!loaded) return null;

  if (!exams.length) {
    if (inviteHidden) return null;
    return (
      <section className="today-section exam-invite" aria-labelledby="exam-invite-h">
        <h2 id="exam-invite-h">Your exams</h2>
        <p className="mt-2 text-ink-2">Add your timetable to count down to each paper and see what to work on first, chapter by chapter.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-solid" href={href('exams', { add: '1' })}>
            <CalendarPlus size={16} aria-hidden /> Add your exams
          </a>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              writeJson(INVITE_KEY, true);
              setInviteHidden(true);
            }}
          >
            Not now
          </button>
        </div>
      </section>
    );
  }

  const { upcoming, done } = sortExams(exams, now);
  const [next, ...later] = upcoming;

  return (
    <section className="today-section" aria-labelledby="exam-h" data-testid="exams-today">
      <div className="exam-head">
        <h2 id="exam-h">{next ? 'Next exam' : 'Your exams'}</h2>
        <a className="text-action" href={href('exams')}>
          All exams
        </a>
      </div>
      {next ? <NextExam exam={next} now={now} /> : <p className="empty">No exams ahead. <a href={href('exams', { add: '1' })}>Add the next one</a>.</p>}
      {later.length > 0 && (
        <p className="exam-then">
          Then {subjectName(later[0], SUBJECT_LABELS)}
          {later[0].paper ? `, ${later[0].paper}` : ''}, {countdownText(later[0], now)}
          {later.length > 1 ? `, and ${later.length - 1} more` : ''}.
        </p>
      )}
      {done.length > 0 && (
        <div className="exam-done">
          <h3>Done</h3>
          <ul>
            {done.slice(0, DONE_SHOWN).map((e) => (
              <li key={e.id} data-subject={isBookSubject(e.subject) ? e.subject : undefined}>
                <span className="exam-done-name">
                  {subjectName(e, SUBJECT_LABELS)}
                  {e.paper ? `: ${e.paper}` : ''}
                </span>
                <span className="exam-done-when">{whenText({ date: e.date, time: '' }, true)}</span>
              </li>
            ))}
          </ul>
          {done.length > DONE_SHOWN && (
            <a className="text-action" href={href('exams')}>
              {done.length - DONE_SHOWN} more done
            </a>
          )}
        </div>
      )}
    </section>
  );
}

function NextExam({ exam, now }: { exam: Exam; now: Date }) {
  const status = statusOf(exam, now);
  const days = daysUntil(exam.date, now);
  // The number counts up the first time this exam is shown, and never again.
  const [first] = useState(() => !readJson<string[]>(TICKED_KEY, []).includes(exam.id));
  useEffect(() => {
    const ticked = readJson<string[]>(TICKED_KEY, []);
    if (!ticked.includes(exam.id)) writeJson(TICKED_KEY, [exam.id, ...ticked].slice(0, 50));
  }, [exam.id]);
  const type = EXAM_TYPES.find((t) => t.id === exam.type)?.label;

  return (
    <article className="exam-next" data-subject={isBookSubject(exam.subject) ? exam.subject : undefined} aria-labelledby="exam-next-name">
      <div className="exam-count" aria-hidden={days > 1 ? undefined : true}>
        {days > 1 ? (
          <>
            <CountUp value={days} from={first ? 0 : undefined} className="exam-count-n num" />
            <span className="exam-count-unit">days</span>
          </>
        ) : (
          <span className="exam-count-word">{days === 1 ? 'Tomorrow' : 'Today'}</span>
        )}
      </div>
      <div className="exam-next-body">
        <p id="exam-next-name" className="exam-next-name">
          {subjectName(exam, SUBJECT_LABELS)}
          {exam.paper ? <span className="exam-next-paper">{exam.paper}</span> : null}
        </p>
        <p className="exam-next-when">
          {days <= 1 && <span className="sr-only">{countdownText(exam, now)}: </span>}
          {whenText(exam)}
          {exam.minutes ? ` · ${lengthText(exam.minutes)}` : ''}
          {type ? ` · ${type}` : ''}
        </p>
      </div>
      {status === 'today' ? (
        <div className="exam-calm" role="note">
          <p className="exam-calm-title">It’s exam day.</p>
          <p>Nothing new today. Look over your formula list once, then put it away. Eat something, drink water and get there in good time. When the paper comes, read it all before you start, and begin with a question you are sure of.</p>
        </div>
      ) : isBookSubject(exam.subject) ? (
        <ExamPlanView exam={exam} subject={exam.subject} />
      ) : null}
    </article>
  );
}

function ExamPlanView({ exam, subject }: { exam: Exam; subject: SubjectId }) {
  const srs = useStore(srsStore);
  const mistakes = useStore(mistakesStore);
  const levels = levelsOf(exam);
  const units = useAsync(async () => Object.fromEntries(await Promise.all(levels.map(async (l) => [l, await loadPrintedUnits(subject, l)] as const))) as Partial<Record<ClassLevel, Awaited<ReturnType<typeof loadPrintedUnits>>>>, `${subject}:${levels.join()}`);
  const plan = useMemo(() => (units.status === 'ready' ? planFor(exam, units.value, srs, mistakes) : null), [units, exam, srs, mistakes]);
  const due = useMemo(() => reviewOrder(Object.values(srs), today()).length, [srs]);

  if (!plan) return <p className="exam-plan-loading text-ink-3">Working out your readiness…</p>;
  const share = plan.total ? plan.learned / plan.total : 0;
  const scope = exam.chapters.length ? `${plan.chapters.length} ${plan.chapters.length === 1 ? 'chapter' : 'chapters'}` : `all of Class ${levels[0]}`;
  const paperQuery: Record<string, string> = { subject, level: plan.mock.level, ...(plan.mock.units.length ? { units: plan.mock.units.join(',') } : {}) };

  return (
    <div className="exam-plan">
      <div className="exam-ready">
        <p>
          <span className="font-semibold">Ready: </span>
          <span className="num">{plan.learned.toLocaleString('en-GB')}</span> of <span className="num">{plan.total.toLocaleString('en-GB')}</span> formulas learned in {scope}
          {plan.total ? <span className="text-ink-3"> ({Math.round(share * 100)}%)</span> : null}.
        </p>
        <div className="exam-meter" aria-hidden>
          <span style={{ transform: `scaleX(${share})` }} />
        </div>
        <p className="exam-ready-note text-ink-3">Learned means recalled correctly twice in a row in practice.</p>
      </div>
      <ul className="exam-actions">
        {due > 0 && (
          <li>
            <button type="button" className="exam-action" onClick={startReviewNow}>
              <ListChecks size={18} aria-hidden />
              <span>
                <span className="exam-action-title">Review {due} due {due === 1 ? 'card' : 'cards'}</span>
                <span className="exam-action-why">Before they slip away.</span>
              </span>
            </button>
          </li>
        )}
        {plan.weakest && (
          <li>
            <button type="button" className="exam-action" onClick={() => startUnitNow(subject, plan.weakest!.level, plan.weakest!.index)}>
              <Target size={18} aria-hidden />
              <span>
                <span className="exam-action-title">Practise {plan.weakest.name}</span>
                <span className="exam-action-why">
                  {plan.weakest.open
                    ? `Your weakest chapter: ${plan.weakest.open} ${plan.weakest.open === 1 ? 'mistake' : 'mistakes'} to put right.`
                    : `Your weakest chapter: ${plan.weakest.learned} of ${plan.weakest.total} learned.`}
                </span>
              </span>
            </button>
          </li>
        )}
        <li>
          <a className="exam-action" href={href('paper', paperQuery)}>
            <FileText size={18} aria-hidden />
            <span>
              <span className="exam-action-title">Sit a mock paper</span>
              <span className="exam-action-why">{plan.mock.units.length ? `On this exam’s Class ${plan.mock.level} chapters only.` : `On all of Class ${plan.mock.level}, set out like the real paper.`}</span>
            </span>
          </a>
        </li>
      </ul>
    </div>
  );
}

/** One formula from the whole book each day, the same all day and different tomorrow. */
async function formulaFor(day: string): Promise<Formula | null> {
  const classes = manifest.subjects.flatMap((s) => s.classes.map((c) => ({ subject: s.id, level: c.level, count: c.count })));
  let n = dayIndex(day, classes.reduce((sum, c) => sum + c.count, 0));
  for (const c of classes) {
    if (n < c.count) {
      const all = (await loadPrintedUnits(c.subject, c.level)).flatMap((u) => u.subtopics.flatMap((s) => s.formulas));
      return all.length ? all[n % all.length] : null;
    }
    n -= c.count;
  }
  return null;
}

export function FormulaOfTheDay() {
  const day = localDay(useNow());
  const state = useAsync(() => formulaFor(day), day);
  if (state.status !== 'ready' || !state.value) return null;
  const f = state.value;
  return (
    <section className="today-section" aria-labelledby="fotd-h">
      <h2 id="fotd-h">Formula of the day</h2>
      <a className="fotd" data-subject={f.subject} href={href(`f/${f.id}`)}>
        <span className="fotd-name">{f.name}</span>
        <span className="fotd-where">
          {manifest.subjects.find((s) => s.id === f.subject)?.label} {f.classLevel}
        </span>
      </a>
      <div className="math-host fotd-math">
        <MathTex latex={f.latex} />
      </div>
    </section>
  );
}
