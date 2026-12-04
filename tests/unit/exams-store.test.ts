// v11 part 4: exams are saved, changed, deleted, and merged from a backup without deleting anything.
// Node has no IndexedDB, so this runs on the in-memory copy; the end-to-end test checks they survive a reload.
import { describe, expect, it } from 'vitest';
import { emptyDraft } from '../../src/exams/model';
import { deleteExam, examsStore, loadExams, mergeExams, saveExam } from '../../src/exams/store';

describe('the exams store', () => {
  it('saves, changes and deletes exams', async () => {
    await loadExams();
    const a = await saveExam({ ...emptyDraft(), date: '2027-02-15', paper: ' Paper I (Theory) ' }, undefined, new Date('2026-12-01T10:00:00Z'));
    expect(a.paper).toBe('Paper I (Theory)');
    expect(examsStore.get()).toHaveLength(1);
    const changed = await saveExam({ ...a, time: '09:00' }, a.id, new Date('2026-12-02T10:00:00Z'));
    expect(changed.id).toBe(a.id);
    expect(changed.created).toBe(a.created);
    expect(changed.updated > a.updated).toBe(true);
    expect(examsStore.get()).toHaveLength(1);
    await deleteExam(a.id);
    expect(examsStore.get()).toEqual([]);
  });

  it('merges a backup: adds new exams, takes newer edits, keeps everything else', async () => {
    const mine = await saveExam({ ...emptyDraft(), date: '2027-02-15', notes: 'mine' }, undefined, new Date('2026-12-03T10:00:00Z'));
    const older = { ...mine, notes: 'older', updated: '2026-11-01T00:00:00.000Z' };
    const added = { ...mine, id: 'from-backup', date: '2027-03-01', notes: 'new' };
    const broken = { id: 'x', date: 'later' };
    expect(await mergeExams([older, added, broken])).toBe(1);
    expect(examsStore.get().find((e) => e.id === mine.id)?.notes).toBe('mine');
    expect(examsStore.get().find((e) => e.id === 'from-backup')?.notes).toBe('new');
    const newer = { ...mine, notes: 'newer', updated: '2027-01-01T00:00:00.000Z' };
    expect(await mergeExams([newer])).toBe(1);
    expect(examsStore.get().find((e) => e.id === mine.id)?.notes).toBe('newer');
    expect(await mergeExams('not a list')).toBe(0);
    expect(examsStore.get()).toHaveLength(2);
  });
});
