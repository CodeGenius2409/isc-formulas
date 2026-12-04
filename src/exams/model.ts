// Your exam timetable: what an exam is, when it counts as today or done, the countdown, and the calendar file.
// Pure functions of the exam and "now", so they can be tested at any moment, near midnight included.
// Times are the device's own: an exam at 09:00 is at 09:00 wherever the device is set (Dubai, for its owner).
import type { SubjectId } from '../data/types';

export type ExamType = 'board' | 'preboard' | 'school' | 'practical' | 'other';

export const EXAM_TYPES: { id: ExamType; label: string }[] = [
  { id: 'board', label: 'Board exam' },
  { id: 'preboard', label: 'Pre-board' },
  { id: 'school', label: 'School test' },
  { id: 'practical', label: 'Practical' },
  { id: 'other', label: 'Other' },
];

/**
 * The papers in the 2028 ISC syllabus for each subject, with the lengths it gives: 3 hours for every theory paper and
 * for the practical papers of Physics, Chemistry and Computer Science. Mathematics' Paper II is project work, with no length.
 */
export const PAPERS: Record<SubjectId, { name: string; minutes?: number }[]> = {
  physics: [{ name: 'Paper I (Theory)', minutes: 180 }, { name: 'Paper II (Practical)', minutes: 180 }],
  chemistry: [{ name: 'Paper I (Theory)', minutes: 180 }, { name: 'Paper II (Practical)', minutes: 180 }],
  mathematics: [{ name: 'Paper I (Theory)', minutes: 180 }, { name: 'Paper II (Project Work)' }],
  computerscience: [{ name: 'Paper I (Theory)', minutes: 180 }, { name: 'Paper II (Practical)', minutes: 180 }],
};

export interface Exam {
  id: string;
  /** A subject in the book, or "other" with its name in otherSubject. */
  subject: SubjectId | 'other';
  otherSubject?: string;
  paper: string;
  type: ExamType;
  /** The day, as YYYY-MM-DD on the device's calendar. */
  date: string;
  /** The start, as HH:MM on the device's clock, or '' when not known yet. */
  time: string;
  /** Length in minutes, or 0 when not known. */
  minutes: number;
  notes: string;
  /** Chapters it covers, as "XII-3" (class and unit number); none means the whole subject. */
  chapters: string[];
  created: string;
  updated: string;
}

export type ExamDraft = Omit<Exam, 'id' | 'created' | 'updated'>;

export const emptyDraft = (keep?: Pick<ExamDraft, 'subject' | 'type' | 'otherSubject'>): ExamDraft => ({
  subject: keep?.subject ?? 'physics',
  otherSubject: keep?.otherSubject ?? '',
  paper: '',
  type: keep?.type ?? 'board',
  date: '',
  time: '',
  minutes: 0,
  notes: '',
  chapters: [],
});

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parts(date: string): [number, number, number] | null {
  const m = DATE_RE.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(y, mo - 1, d);
  return check.getFullYear() === y && check.getMonth() === mo - 1 && check.getDate() === d ? [y, mo, d] : null;
}

/** Today's date on the device's calendar, as YYYY-MM-DD. */
export function localDay(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Whole calendar days from today to the exam's day: 0 today, 1 tomorrow, negative once past. Clock changes don't matter. */
export function daysUntil(date: string, now: Date): number {
  const p = parts(date);
  if (!p) return NaN;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - today) / 86_400_000);
}

/** When it starts, on the device's clock; midnight when the time isn't known. */
export function startOf(exam: Pick<Exam, 'date' | 'time'>): Date {
  const [y, mo, d] = parts(exam.date) ?? [1970, 1, 1];
  const t = TIME_RE.exec(exam.time);
  return new Date(y, mo - 1, d, t ? Number(t[1]) : 0, t ? Number(t[2]) : 0);
}

/** When it's over: start plus its length, or the end of its day when the time or length isn't known. */
export function endOf(exam: Pick<Exam, 'date' | 'time' | 'minutes'>): Date {
  const start = startOf(exam);
  if (TIME_RE.test(exam.time) && exam.minutes > 0) return new Date(start.getTime() + exam.minutes * 60_000);
  const [y, mo, d] = parts(exam.date) ?? [1970, 1, 1];
  return new Date(y, mo - 1, d + 1);
}

export type ExamStatus = 'upcoming' | 'today' | 'done';

export function statusOf(exam: Pick<Exam, 'date' | 'time' | 'minutes'>, now: Date): ExamStatus {
  if (now.getTime() >= endOf(exam).getTime()) return 'done';
  return daysUntil(exam.date, now) <= 0 ? 'today' : 'upcoming';
}

/** Upcoming first, soonest first; then done, most recent first. */
export function sortExams(exams: Exam[], now: Date): { upcoming: Exam[]; done: Exam[] } {
  const byStart = (a: Exam, b: Exam) => startOf(a).getTime() - startOf(b).getTime() || a.created.localeCompare(b.created);
  const upcoming = exams.filter((e) => statusOf(e, now) !== 'done').sort(byStart);
  const done = exams.filter((e) => statusOf(e, now) === 'done').sort((a, b) => byStart(b, a));
  return { upcoming, done };
}

/** "in 12 days", "tomorrow", "today at 09:00", "now", in plain words. */
export function countdownText(exam: Exam, now: Date): string {
  const status = statusOf(exam, now);
  if (status === 'done') return 'done';
  const days = daysUntil(exam.date, now);
  if (days > 1) return `in ${days} days`;
  if (days === 1) return exam.time ? `tomorrow at ${exam.time}` : 'tomorrow';
  if (exam.time && now.getTime() >= startOf(exam).getTime()) return 'now';
  return exam.time ? `today at ${exam.time}` : 'today';
}

/** 180 → "3 hours", 90 → "1 hour 30 minutes". */
export function lengthText(minutes: number): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '';
  const mins = m ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : '';
  return [hours, mins].filter(Boolean).join(' ');
}

const LONG_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** "Monday 15 February 2027 at 09:00", on the device's calendar. */
export function whenText(exam: Pick<Exam, 'date' | 'time'>, short = false): string {
  const day = (short ? SHORT_DATE : LONG_DATE).format(startOf(exam)).replace(',', '');
  return exam.time ? `${day} at ${exam.time}` : day;
}

export function subjectName(exam: Pick<Exam, 'subject' | 'otherSubject'>, labels: Record<string, string>): string {
  return exam.subject === 'other' ? exam.otherSubject?.trim() || 'Another subject' : labels[exam.subject] ?? exam.subject;
}

/** What's wrong with a draft, field by field, in words; empty when it can be saved. */
export function problemsOf(d: ExamDraft): Partial<Record<keyof ExamDraft, string>> {
  const out: Partial<Record<keyof ExamDraft, string>> = {};
  if (d.subject === 'other' && !d.otherSubject?.trim()) out.otherSubject = 'Write the subject’s name.';
  if (!d.date) out.date = 'Choose the day.';
  else if (!parts(d.date)) out.date = 'That isn’t a real day.';
  if (d.time && !TIME_RE.test(d.time)) out.time = 'Write the time as HH:MM, such as 09:00.';
  if (!Number.isInteger(d.minutes) || d.minutes < 0 || d.minutes > 600) out.minutes = 'Write the length in minutes, up to 600.';
  if (d.paper.length > 80) out.paper = 'Keep the paper’s name under 80 characters.';
  if (d.notes.length > 1000) out.notes = 'Keep notes under 1,000 characters.';
  return out;
}

/** Keeps only what a saved exam may hold: anything else in a backup file is dropped. */
export function cleanExam(raw: unknown): Exam | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const str = (k: string, max: number) => (typeof r[k] === 'string' ? (r[k] as string).slice(0, max) : '');
  const subject = (['physics', 'chemistry', 'mathematics', 'computerscience', 'other'] as const).find((s) => s === r.subject);
  const type = EXAM_TYPES.find((t) => t.id === r.type)?.id ?? 'other';
  const exam: Exam = {
    id: str('id', 64),
    subject: subject ?? 'other',
    otherSubject: str('otherSubject', 60),
    paper: str('paper', 80),
    type,
    date: str('date', 10),
    time: str('time', 5),
    minutes: typeof r.minutes === 'number' && Number.isInteger(r.minutes) ? Math.max(0, Math.min(600, r.minutes)) : 0,
    notes: str('notes', 1000),
    chapters: Array.isArray(r.chapters) ? r.chapters.filter((c): c is string => typeof c === 'string' && /^(XI|XII)-\d{1,2}$/.test(c)).slice(0, 40) : [],
    created: str('created', 40) || new Date(0).toISOString(),
    updated: str('updated', 40) || new Date(0).toISOString(),
  };
  if (!exam.id || !parts(exam.date) || (exam.time && !TIME_RE.test(exam.time))) return null;
  if (exam.subject === 'other' && !exam.otherSubject) exam.otherSubject = 'Another subject';
  return exam;
}

// The calendar file ------------------------------------------------------------------------------------------

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Lines longer than 75 bytes are folded, as the calendar format requires, without splitting a character. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    const limit = out.length ? 74 : 75;
    if (bytes.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dayStamp = (date: string) => date.replace(/-/g, '');

/**
 * A calendar file for these exams, made on the device, so it works offline. Timed exams are written in UTC, worked
 * out from the device's clock, so any calendar shows them at the right moment; an exam without a time is all-day.
 */
export function toIcs(exams: Exam[], labels: Record<string, string>, now: Date): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ISC Formula Book//My exams//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of exams) {
    const title = [subjectName(e, labels), e.paper.trim()].filter(Boolean).join(': ');
    const type = EXAM_TYPES.find((t) => t.id === e.type)?.label ?? '';
    lines.push('BEGIN:VEVENT', `UID:${e.id}@isc-formula-book`, `DTSTAMP:${utcStamp(now)}`);
    if (e.time) {
      lines.push(`DTSTART:${utcStamp(startOf(e))}`, `DTEND:${utcStamp(e.minutes > 0 ? endOf(e) : new Date(startOf(e).getTime() + 3_600_000))}`);
    } else {
      const [y, mo, d] = parts(e.date)!;
      lines.push(`DTSTART;VALUE=DATE:${dayStamp(e.date)}`, `DTEND;VALUE=DATE:${localDay(new Date(y, mo - 1, d + 1)).replace(/-/g, '')}`);
    }
    lines.push(`SUMMARY:${icsText(`${title} (${type})`)}`);
    if (e.notes.trim()) lines.push(`DESCRIPTION:${icsText(e.notes.trim())}`);
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`${title} tomorrow`)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
