// v11 part 4: My exams. Dates on the device's calendar (Dubai here), midnight, past exams, the calendar file,
// readiness, and mock papers limited to an exam's chapters.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanExam, countdownText, daysUntil, emptyDraft, endOf, lengthText, localDay, PAPERS, problemsOf, sortExams, statusOf, toIcs, type Exam } from '../../src/exams/model';
import { dayIndex, levelsOf, parseChapter, planFor } from '../../src/exams/plan';
import { loadBlueprints } from '../../src/data/blueprints';
import { loadBank } from '../../src/practice/bank';
import { assemblePaper, limitToUnits, unitWeightsForTest } from '../../src/practice/bank/paper';
import { seededRng } from '../../src/practice/questions';
import type { SrsItem } from '../../src/practice/srs';

const before = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Asia/Dubai';
});
afterAll(() => {
  process.env.TZ = before;
});

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: 'e1',
  subject: 'physics',
  paper: 'Paper I (Theory)',
  type: 'board',
  date: '2027-02-15',
  time: '09:00',
  minutes: 180,
  notes: '',
  chapters: [],
  created: '2026-12-01T00:00:00.000Z',
  updated: '2026-12-01T00:00:00.000Z',
  ...over,
});
const labels = { physics: 'Physics', chemistry: 'Chemistry', mathematics: 'Mathematics', computerscience: 'Computer Science' };

describe('the device’s time zone', () => {
  it('is Dubai in these tests, four hours ahead of UTC with no summer time', () => {
    expect(new Date(2027, 0, 15).getTimezoneOffset()).toBe(-240);
    expect(new Date(2027, 6, 15).getTimezoneOffset()).toBe(-240);
  });
});

describe('days until an exam', () => {
  it('counts calendar days on the device, not 24-hour spans', () => {
    // 23:59 the evening before is still one day away; one minute later it is today.
    expect(daysUntil('2027-02-15', new Date(2027, 1, 14, 23, 59))).toBe(1);
    expect(daysUntil('2027-02-15', new Date(2027, 1, 15, 0, 0))).toBe(0);
    expect(daysUntil('2027-02-15', new Date(2027, 1, 15, 0, 1))).toBe(0);
    expect(daysUntil('2027-02-15', new Date(2027, 1, 14, 0, 1))).toBe(1);
    expect(daysUntil('2027-02-15', new Date(2027, 1, 16, 0, 0))).toBe(-1);
  });

  it('crosses months, years and a leap day', () => {
    expect(daysUntil('2027-01-01', new Date(2026, 11, 31, 23, 30))).toBe(1);
    expect(daysUntil('2028-03-01', new Date(2028, 1, 28, 12))).toBe(2);
    expect(daysUntil('2028-02-29', new Date(2027, 1, 28, 12))).toBe(366);
  });

  it('is on the device’s calendar even where UTC is still on the day before', () => {
    // 02:00 in Dubai on 15 February is 22:00 UTC on the 14th; for the student it is already exam day.
    const now = new Date(Date.UTC(2027, 1, 14, 22, 0));
    expect(localDay(now)).toBe('2027-02-15');
    expect(daysUntil('2027-02-15', now)).toBe(0);
  });
});

describe('status', () => {
  const e = exam();
  it('is upcoming, then today, then done when the paper ends', () => {
    expect(statusOf(e, new Date(2027, 1, 14, 23, 59))).toBe('upcoming');
    expect(statusOf(e, new Date(2027, 1, 15, 0, 0))).toBe('today');
    expect(statusOf(e, new Date(2027, 1, 15, 11, 59))).toBe('today');
    expect(statusOf(e, new Date(2027, 1, 15, 12, 0))).toBe('done');
  });

  it('runs to the end of the day when the time or length is not known', () => {
    const noTime = exam({ time: '', minutes: 0 });
    expect(statusOf(noTime, new Date(2027, 1, 15, 23, 59))).toBe('today');
    expect(statusOf(noTime, new Date(2027, 1, 16, 0, 0))).toBe('done');
    expect(endOf(exam({ minutes: 0 })).getTime()).toBe(new Date(2027, 1, 16).getTime());
  });

  it('puts past dates in Done, most recent first, and the rest soonest first', () => {
    const now = new Date(2027, 1, 20, 10);
    const list = [exam({ id: 'a', date: '2027-03-01' }), exam({ id: 'b', date: '2027-02-10' }), exam({ id: 'c', date: '2027-02-21' }), exam({ id: 'd', date: '2027-02-18' }), exam({ id: 'e', date: '2027-02-20', time: '' })];
    const { upcoming, done } = sortExams(list, now);
    expect(upcoming.map((x) => x.id)).toEqual(['e', 'c', 'a']);
    expect(done.map((x) => x.id)).toEqual(['d', 'b']);
  });
});

describe('the countdown in words', () => {
  const e = exam();
  it('says days, tomorrow, today and now', () => {
    expect(countdownText(e, new Date(2027, 1, 3, 8))).toBe('in 12 days');
    expect(countdownText(e, new Date(2027, 1, 14, 23, 59))).toBe('tomorrow at 09:00');
    expect(countdownText(e, new Date(2027, 1, 15, 0, 1))).toBe('today at 09:00');
    expect(countdownText(e, new Date(2027, 1, 15, 9, 30))).toBe('now');
    expect(countdownText(e, new Date(2027, 1, 15, 12, 0))).toBe('done');
    expect(countdownText(exam({ time: '' }), new Date(2027, 1, 14, 10))).toBe('tomorrow');
  });

  it('writes lengths in hours and minutes', () => {
    expect(lengthText(180)).toBe('3 hours');
    expect(lengthText(90)).toBe('1 hour 30 minutes');
    expect(lengthText(0)).toBe('');
  });
});

describe('checking a new exam', () => {
  it('needs a real day, and nothing else', () => {
    expect(problemsOf(emptyDraft())).toEqual({ date: 'Choose the day.' });
    expect(problemsOf({ ...emptyDraft(), date: '2027-02-30' }).date).toMatch(/real day/);
    expect(problemsOf({ ...emptyDraft(), date: '2027-02-15' })).toEqual({});
  });

  it('checks the time, the length and another subject’s name', () => {
    const d = { ...emptyDraft(), date: '2027-02-15' };
    expect(problemsOf({ ...d, time: '25:00' }).time).toBeTruthy();
    expect(problemsOf({ ...d, minutes: NaN }).minutes).toBeTruthy();
    expect(problemsOf({ ...d, minutes: 601 }).minutes).toBeTruthy();
    expect(problemsOf({ ...d, subject: 'other', otherSubject: ' ' }).otherSubject).toBeTruthy();
  });

  it('starts empty, with no date filled in, and "add another" keeps the subject and kind', () => {
    const fresh = emptyDraft();
    expect(fresh.date).toBe('');
    expect(fresh.time).toBe('');
    const next = emptyDraft({ subject: 'chemistry', type: 'preboard' });
    expect(next).toMatchObject({ subject: 'chemistry', type: 'preboard', date: '', paper: '', chapters: [] });
  });
});

describe('papers in the 2028 syllabus', () => {
  it('are 3 hours for theory and for practicals; Mathematics’ project work has no length', () => {
    for (const s of ['physics', 'chemistry', 'mathematics', 'computerscience'] as const) expect(PAPERS[s][0]).toEqual({ name: 'Paper I (Theory)', minutes: 180 });
    for (const s of ['physics', 'chemistry', 'computerscience'] as const) expect(PAPERS[s][1]).toEqual({ name: 'Paper II (Practical)', minutes: 180 });
    expect(PAPERS.mathematics[1]).toEqual({ name: 'Paper II (Project Work)' });
  });
});

describe('exams from a backup file', () => {
  it('keep what an exam may hold and drop the rest', () => {
    const e = cleanExam({ ...exam(), extra: 'x', chapters: ['XII-3', 'nonsense', 4], minutes: 99999 });
    expect(e).not.toBeNull();
    expect(e).not.toHaveProperty('extra');
    expect(e!.chapters).toEqual(['XII-3']);
    expect(e!.minutes).toBe(600);
  });

  it('refuse one with no id or no real day', () => {
    expect(cleanExam({ ...exam(), id: '' })).toBeNull();
    expect(cleanExam({ ...exam(), date: 'soon' })).toBeNull();
    expect(cleanExam('exam')).toBeNull();
  });
});

describe('the calendar file', () => {
  const now = new Date(Date.UTC(2026, 11, 4, 8, 0));

  it('writes a timed exam in UTC from the device’s clock', () => {
    const ics = toIcs([exam()], labels, now);
    // 09:00 in Dubai is 05:00 UTC; three hours later is 08:00 UTC.
    expect(ics).toContain('DTSTART:20270215T050000Z');
    expect(ics).toContain('DTEND:20270215T080000Z');
    expect(ics).toContain('UID:e1@isc-formula-book');
    expect(ics).toContain('DTSTAMP:20261204T080000Z');
    expect(ics).toContain('SUMMARY:Physics: Paper I (Theory) (Board exam)');
    expect(ics).toContain('TRIGGER:-P1D');
  });

  it('writes an exam without a time as all-day, ending the next day', () => {
    const ics = toIcs([exam({ time: '', date: '2027-02-28' })], labels, now);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270228');
    expect(ics).toContain('DTEND;VALUE=DATE:20270301');
  });

  it('uses CRLF, escapes text and folds long lines', () => {
    const ics = toIcs([exam({ notes: 'Room 4; bring a ruler, pencil\nand a calculator. '.repeat(3) })], labels, now);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('DESCRIPTION:Room 4\\; bring a ruler\\, pencil\\nand a calculator.');
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('never splits a character when folding', () => {
    const ics = toIcs([exam({ subject: 'other', otherSubject: 'हिन्दी', notes: 'λ μ₀ ΔH '.repeat(20) })], labels, now);
    expect(ics.replace(/\r\n /g, '')).toContain('λ μ₀ ΔH λ μ₀ ΔH');
    expect(ics).toContain('SUMMARY:हिन्दी: Paper I (Theory) (Board exam)');
  });
});

describe('readiness and the weakest chapter', () => {
  const unit = (index: number, ids: string[]) => ({ index, number: String(index + 1), name: `${index + 1}. Unit ${index + 1}`, subtopics: [{ formulas: ids.map((id) => ({ id })) }] });
  const units = { XII: [unit(0, ['a', 'b', 'c', 'd']), unit(1, ['e', 'f']), unit(2, ['g', 'h', 'i'])], XI: [unit(0, ['x', 'y'])] };
  const item = (id: string, repetitions: number): SrsItem => ({ id, ef: 2.5, interval: 6, repetitions, due: '2027-01-01', lapses: 0, lastReviewed: '2026-12-01' });
  const srs = { a: item('a', 2), b: item('b', 3), e: item('e', 1), g: item('g', 2), x: item('x', 5) };

  it('counts learned formulas over the exam’s chapters, or all of Class XII', () => {
    const all = planFor({ subject: 'physics', chapters: [] }, units, srs, []);
    expect(all.total).toBe(9);
    expect(all.learned).toBe(3);
    const two = planFor({ subject: 'physics', chapters: ['XII-1', 'XII-2'] }, units, srs, []);
    expect(two.total).toBe(6);
    expect(two.learned).toBe(2);
    expect(two.mock).toEqual({ level: 'XII', units: [1, 2] });
  });

  it('names the chapter with the most open mistakes, else the least learned', () => {
    const plan = planFor({ subject: 'physics', chapters: [] }, units, srs, []);
    expect(plan.weakest?.number).toBe(2);
    const withMistakes = planFor({ subject: 'physics', chapters: [] }, units, srs, [
      { formulaId: 'c', resolved: false },
      { formulaId: 'c', resolved: false },
      { formulaId: 'f', resolved: true },
    ]);
    expect(withMistakes.weakest).toMatchObject({ number: 1, open: 2 });
  });

  it('reads chapters across both classes and sets the mock on the class with more', () => {
    expect(levelsOf({ chapters: [] })).toEqual(['XII']);
    expect(levelsOf({ chapters: ['XII-2', 'XI-1'] })).toEqual(['XI', 'XII']);
    expect(parseChapter('XI-12')).toEqual({ level: 'XI', number: 12 });
    expect(parseChapter('X-1')).toBeNull();
    const mixed = planFor({ subject: 'physics', chapters: ['XI-1', 'XII-3'] }, units, srs, []);
    expect(mixed.total).toBe(5);
    expect(mixed.mock.level).toBe('XII');
  });

  it('picks the formula of the day the same way all day', () => {
    expect(dayIndex('2027-02-15', 7818)).toBe(dayIndex('2027-02-15', 7818));
    expect(dayIndex('2027-02-15', 7818)).not.toBe(dayIndex('2027-02-16', 7818));
    expect(dayIndex('2027-02-15', 7818)).toBeLessThan(7818);
  });
});

describe('a mock paper on chosen chapters', () => {
  const bank = { defs: [{ unit: 1 }, { unit: 2 }, { unit: 3 }, { unit: 3 }] } as unknown as Parameters<typeof limitToUnits>[0];
  const weights = new Map([
    [1, 10],
    [2, 20],
    [3, 40],
  ]);
  const set = { blueprints: [{ unit: 1 }, { unit: 3 }] };

  it('keeps only those chapters’ questions and weights', () => {
    const out = limitToUnits(bank, weights, set, [3, 1]);
    expect(out.bank.defs.map((d) => d.unit)).toEqual([1, 3, 3]);
    expect([...out.weights.keys()]).toEqual([1, 3]);
    expect(out.set.blueprints.map((b) => b.unit)).toEqual([1, 3]);
  });

  for (const subject of ['physics', 'chemistry', 'mathematics', 'computerscience'] as const) {
    it(`${subject}: a real Class XII paper on two chapters asks only about them`, async () => {
      const [allBank, allSet, allWeights] = await Promise.all([loadBank(subject, 'XII'), loadBlueprints(subject, 'XII'), unitWeightsForTest(subject, 'XII')]);
      const chosen = [...allWeights.keys()].sort((a, b) => a - b).slice(0, 2);
      const { bank, weights, set } = limitToUnits(allBank, allWeights, allSet, chosen);
      for (const share of [0, 100]) {
        const paper = assemblePaper(subject, 'XII', bank, weights, seededRng(7), 0, { set, share, units: chosen });
        const units = paper.sections.flatMap((s) => [...s.questions, ...Object.values(s.alternatives ?? {})].map((q) => (q.item as { unit: number }).unit));
        expect(units.length).toBeGreaterThan(0);
        expect(units.filter((u) => !chosen.includes(u))).toEqual([]);
        // Computer Science leaves out the sections none of whose chapters is chosen, and the total and time follow.
        if (subject === 'computerscience') {
          expect(paper.sections.map((s) => s.name)).toEqual(['Part I', 'Part II, Section A']);
          expect(paper.total).toBe(40);
          expect(paper.endsAt).toBe(Math.round((180 * 40) / 70) * 60_000);
        } else expect(paper.total).toBe(subject === 'mathematics' ? 80 : 70);
      }
    }, 60_000);
  }

  it('uses the whole syllabus when none of the chapters is in it', () => {
    const out = limitToUnits(bank, weights, set, [9]);
    expect(out.bank).toBe(bank);
    expect(out.weights).toBe(weights);
  });
});
