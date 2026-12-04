// My exams: your timetable, to add to, change and download for a calendar. Phone first.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { CalendarArrowDown, CalendarPlus, Pencil, Trash2 } from 'lucide-react';
import { manifest } from '../data/book';
import type { SubjectId } from '../data/types';
import { href, navigate, useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { toast } from '../state/toast';
import { downloadIcs, icsName, SUBJECT_LABELS } from '../exams/download';
import { countdownText, emptyDraft, EXAM_TYPES, lengthText, PAPERS, problemsOf, sortExams, subjectName, whenText, type Exam, type ExamDraft } from '../exams/model';
import { deleteExam, examsLoadedStore, examsStore, loadExams, saveExam } from '../exams/store';
import '../exams/exams.css';

export default function ExamsView() {
  const exams = useStore(examsStore);
  const loaded = useStore(examsLoadedStore);
  const route = useRoute();
  const editing = route.query.get('edit');
  const adding = route.query.get('add') === '1';
  const now = new Date();

  useEffect(() => {
    void loadExams();
  }, []);
  useEffect(() => {
    document.title = adding ? 'Add an exam: ISC Formula Book' : editing ? 'Change an exam: ISC Formula Book' : 'My exams: ISC Formula Book';
  }, [adding, editing]);

  const { upcoming, done } = sortExams(exams, now);
  const editExam = editing ? exams.find((e) => e.id === editing) : undefined;

  if (adding || editing) {
    if (editing && !editExam) {
      return (
        <div className="page">
          <div className="page-pad exams-page">
            <h1 className="text-step-3">Change an exam</h1>
            <p className="empty">{loaded ? 'That exam is not in your timetable any more.' : 'Opening…'}</p>
            <a className="btn btn-line" href={href('exams')}>
              Back to my exams
            </a>
          </div>
        </div>
      );
    }
    return (
      <div className="page">
        <div className="page-pad exams-page">
          <ExamForm key={editing ?? 'new'} exam={editExam} />
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-pad exams-page">
        <h1 className="text-step-3">My exams</h1>
        <p className="mt-2 text-ink-2">Your timetable, kept on this device and in your Progress backup. Times are on this device’s clock.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-solid" href={href('exams', { add: '1' })}>
            <CalendarPlus size={16} aria-hidden /> Add an exam
          </a>
          {upcoming.length > 0 && (
            <button type="button" className="btn btn-line" onClick={() => downloadIcs(upcoming, icsName())}>
              <CalendarArrowDown size={16} aria-hidden /> Add all to a calendar
            </button>
          )}
        </div>

        {loaded && !exams.length && <p className="empty">No exams yet. Add each paper as its date is announced; you can change them any time.</p>}

        {upcoming.length > 0 && (
          <section className="today-section" aria-labelledby="exams-up-h">
            <h2 id="exams-up-h">Coming up</h2>
            <ul className="exam-list">
              {upcoming.map((e) => (
                <ExamRow key={e.id} exam={e} now={now} />
              ))}
            </ul>
          </section>
        )}
        {done.length > 0 && (
          <section className="today-section" aria-labelledby="exams-done-h">
            <h2 id="exams-done-h">Done</h2>
            <ul className="exam-list exam-list-done">
              {done.map((e) => (
                <ExamRow key={e.id} exam={e} now={now} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function ExamRow({ exam, now }: { exam: Exam; now: Date }) {
  const [confirming, setConfirming] = useState(false);
  const type = EXAM_TYPES.find((t) => t.id === exam.type)?.label;
  const count = countdownText(exam, now);
  const nameId = useId();
  return (
    <li className="exam-row" data-subject={exam.subject === 'other' ? undefined : exam.subject} aria-labelledby={nameId}>
      <div className="exam-row-main">
        <p id={nameId} className="exam-row-name">
          {subjectName(exam, SUBJECT_LABELS)}
          {exam.paper ? `: ${exam.paper}` : ''}
        </p>
        <p className="exam-row-when">
          {whenText(exam, true)}
          {exam.minutes ? ` · ${lengthText(exam.minutes)}` : ''}
        </p>
        <p className="exam-row-meta">
          {type}
          {count !== 'done' ? <span className="exam-row-count"> · {count}</span> : null}
          {exam.chapters.length ? ` · ${exam.chapters.length} ${exam.chapters.length === 1 ? 'chapter' : 'chapters'}` : ''}
        </p>
        {exam.notes && <p className="exam-row-notes">{exam.notes}</p>}
      </div>
      {confirming ? (
        <div className="exam-row-actions" role="group" aria-label="Delete this exam?">
          <span className="exam-row-ask">Delete this exam?</span>
          <button
            type="button"
            className="btn btn-solid"
            onClick={() => {
              void deleteExam(exam.id).then(() => toast('Exam deleted'));
            }}
          >
            Delete
          </button>
          <button type="button" className="btn btn-line" onClick={() => setConfirming(false)} autoFocus>
            Keep it
          </button>
        </div>
      ) : (
        <div className="exam-row-actions">
          <a className="btn btn-quiet" href={href('exams', { edit: exam.id })} aria-label={`Change ${subjectName(exam, SUBJECT_LABELS)} ${exam.paper}`.trim()}>
            <Pencil size={16} aria-hidden /> Change
          </a>
          <button type="button" className="btn btn-quiet" onClick={() => downloadIcs([exam], icsName(exam))} aria-label={`Add ${subjectName(exam, SUBJECT_LABELS)} ${exam.paper} to a calendar`.replace(/\s+/g, ' ')}>
            <CalendarArrowDown size={16} aria-hidden /> Calendar
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)} aria-label={`Delete ${subjectName(exam, SUBJECT_LABELS)} ${exam.paper}`.replace(/\s+/g, ' ').trim()}>
            <Trash2 size={16} aria-hidden /> Delete
          </button>
        </div>
      )}
    </li>
  );
}

const SUBJECTS: { id: SubjectId | 'other'; label: string }[] = [...manifest.subjects.map((s) => ({ id: s.id, label: s.label })), { id: 'other', label: 'Another subject' }];

function ExamForm({ exam }: { exam?: Exam }) {
  const [draft, setDraft] = useState<ExamDraft>(() => (exam ? { ...exam } : emptyDraft()));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const firstRef = useRef<HTMLSelectElement>(null);
  const problems = problemsOf(draft);
  const shown = tried ? problems : {};
  const set = <K extends keyof ExamDraft>(key: K, value: ExamDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const papers = draft.subject === 'other' ? [] : PAPERS[draft.subject];
  const listId = useId();

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const choosePaper = (paper: string) => {
    const known = papers.find((p) => p.name === paper);
    setDraft((d) => ({ ...d, paper, minutes: d.minutes || known?.minutes || 0 }));
  };

  const submit = async (another: boolean) => {
    setTried(true);
    if (Object.keys(problems).length) {
      const first = Object.keys(problems)[0];
      document.getElementById(`exam-${first}`)?.focus();
      return;
    }
    setSaving(true);
    const saved = await saveExam(draft, exam?.id);
    setSaving(false);
    toast(exam ? 'Exam changed' : `${subjectName(saved, SUBJECT_LABELS)} exam added`);
    if (another) {
      // The next paper is usually the same kind of exam, often in the same subject.
      setDraft(emptyDraft({ subject: draft.subject, type: draft.type, otherSubject: draft.otherSubject }));
      setTried(false);
      firstRef.current?.focus();
    } else navigate('exams');
  };

  return (
    <form
      className="exam-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit(false);
      }}
    >
      <h1 className="text-step-3">{exam ? 'Change an exam' : 'Add an exam'}</h1>

      <div className="exam-field">
        <label htmlFor="exam-subject">Subject</label>
        <select id="exam-subject" ref={firstRef} className="field" value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value as ExamDraft['subject'], chapters: [] }))}>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {draft.subject === 'other' && (
        <Field id="exam-otherSubject" label="Subject’s name" problem={shown.otherSubject}>
          <input id="exam-otherSubject" className="field" value={draft.otherSubject ?? ''} maxLength={60} autoComplete="off" onChange={(e) => set('otherSubject', e.target.value)} aria-invalid={Boolean(shown.otherSubject)} aria-describedby={shown.otherSubject ? 'exam-otherSubject-problem' : undefined} />
        </Field>
      )}

      <Field id="exam-paper" label="Paper" hint={papers.length ? 'Choose one or write your own.' : 'Optional.'} problem={shown.paper}>
        <input id="exam-paper" className="field" list={papers.length ? listId : undefined} value={draft.paper} maxLength={80} autoComplete="off" onChange={(e) => choosePaper(e.target.value)} aria-describedby="exam-paper-hint" />
        {papers.length > 0 && (
          <>
            <datalist id={listId}>
              {papers.map((p) => (
                <option key={p.name} value={p.name} />
              ))}
            </datalist>
            <div className="exam-chips" role="group" aria-label="Papers in the syllabus">
              {papers.map((p) => (
                <button key={p.name} type="button" className="exam-chip" aria-pressed={draft.paper === p.name} onClick={() => choosePaper(p.name)}>
                  {p.name}
                </button>
              ))}
            </div>
          </>
        )}
      </Field>

      <div className="exam-field">
        <label htmlFor="exam-type">Kind of exam</label>
        <select id="exam-type" className="field" value={draft.type} onChange={(e) => set('type', e.target.value as ExamDraft['type'])}>
          {EXAM_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="exam-pair">
        <Field id="exam-date" label="Day" problem={shown.date}>
          <input id="exam-date" type="date" className="field" value={draft.date} onChange={(e) => set('date', e.target.value)} aria-invalid={Boolean(shown.date)} aria-describedby={shown.date ? 'exam-date-problem' : undefined} required />
        </Field>
        <Field id="exam-time" label="Start time" hint="Optional." problem={shown.time}>
          <input id="exam-time" type="time" className="field" value={draft.time} onChange={(e) => set('time', e.target.value)} aria-invalid={Boolean(shown.time)} aria-describedby={shown.time ? 'exam-time-problem' : 'exam-time-hint'} />
        </Field>
      </div>

      <Field id="exam-minutes" label="Length in minutes" hint={draft.minutes ? lengthText(draft.minutes) : 'Optional. The syllabus gives 3 hours, 180 minutes, for theory and practical papers.'} problem={shown.minutes}>
        <input
          id="exam-minutes"
          className="field num"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft.minutes ? String(draft.minutes) : ''}
          onChange={(e) => set('minutes', e.target.value.trim() === '' ? 0 : /^\d+$/.test(e.target.value.trim()) ? Number(e.target.value.trim()) : NaN)}
          aria-invalid={Boolean(shown.minutes)}
          aria-describedby={shown.minutes ? 'exam-minutes-problem' : 'exam-minutes-hint'}
        />
      </Field>

      {draft.subject !== 'other' && <ChapterPicker subject={draft.subject} chosen={draft.chapters} onChange={(c) => set('chapters', c)} />}

      <Field id="exam-notes" label="Notes" hint="Optional: room, things to bring, what the teacher said." problem={shown.notes}>
        <textarea id="exam-notes" className="field exam-notes" rows={3} maxLength={1000} value={draft.notes} onChange={(e) => set('notes', e.target.value)} aria-describedby="exam-notes-hint" />
      </Field>

      {tried && Object.keys(problems).length > 0 && (
        <p className="notice" data-tone="bad" role="alert">
          Fix the {Object.keys(problems).length === 1 ? 'field' : 'fields'} marked above to save.
        </p>
      )}

      <div className="exam-form-actions">
        <button type="submit" className="btn btn-solid" disabled={saving}>
          {exam ? 'Save changes' : 'Save'}
        </button>
        {!exam && (
          <button type="button" className="btn btn-line" disabled={saving} onClick={() => void submit(true)}>
            Save and add another
          </button>
        )}
        <a className="btn btn-quiet" href={href('exams')}>
          Cancel
        </a>
      </div>
    </form>
  );
}

function Field({ id, label, hint, problem, children }: { id: string; label: string; hint?: string; problem?: string; children: ReactNode }) {
  return (
    <div className="exam-field" data-problem={problem ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !problem && (
        <p id={`${id}-hint`} className="exam-hint">
          {hint}
        </p>
      )}
      {problem && (
        <p id={`${id}-problem`} className="exam-problem">
          {problem}
        </p>
      )}
    </div>
  );
}

function ChapterPicker({ subject, chosen, onChange }: { subject: SubjectId; chosen: string[]; onChange: (c: string[]) => void }) {
  const classes = useMemo(() => manifest.subjects.find((s) => s.id === subject)?.classes ?? [], [subject]);
  const set = new Set(chosen);
  const toggle = (key: string) => onChange(set.has(key) ? chosen.filter((c) => c !== key) : [...chosen, key]);
  return (
    <fieldset className="exam-chapters">
      <legend>Chapters</legend>
      <p className="exam-hint">Optional. Choose the chapters this exam covers to aim your practice and mock papers at them. None chosen means all of Class XII.</p>
      {classes.map((c) => {
        const keys = c.units.map((u) => `${c.level}-${parseInt(u.name, 10)}`);
        const count = keys.filter((k) => set.has(k)).length;
        return (
          <details key={c.level} open={count > 0}>
            <summary>
              Class {c.level}
              {count ? <span className="exam-chapters-count">· {count} chosen</span> : null}
            </summary>
            <ul>
              {c.units.map((u, i) => (
                <li key={u.name}>
                  <label className="exam-check">
                    <input type="checkbox" checked={set.has(keys[i])} onChange={() => toggle(keys[i])} />
                    <span>{u.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      {chosen.length > 0 && (
        <button type="button" className="btn btn-quiet" onClick={() => onChange([])}>
          Clear chapters
        </button>
      )}
    </fieldset>
  );
}
