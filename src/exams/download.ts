// Saves a calendar file made on this device, so it works with no connection.
import { manifest } from '../data/book';
import { toast } from '../state/toast';
import { toIcs, type Exam } from './model';

export const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(manifest.subjects.map((s) => [s.id, s.label]));

export function downloadIcs(exams: Exam[], fileName: string): void {
  if (!exams.length) return;
  const blob = new Blob([toIcs(exams, SUBJECT_LABELS, new Date())], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(exams.length === 1 ? 'Calendar file saved: open it to add the exam' : `Calendar file saved: open it to add ${exams.length} exams`);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const icsName = (exam?: Exam) => (exam ? `exam-${slug(exam.subject === 'other' ? exam.otherSubject || 'other' : exam.subject)}-${exam.date}.ics` : 'my-exams.ics');
