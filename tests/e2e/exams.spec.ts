// v11 part 4: My exams on a 360 px phone set to Dubai time: adding, changing and deleting exams, the countdown on
// Today near midnight, past exams, the calendar file offline, the backup, and a mock paper on the exam's chapters.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, waitForServiceWorker, watchProblems } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, timezoneId: 'Asia/Dubai', locale: 'en-GB' });

async function addPhysics(page: Page, another = false) {
  await page.getByRole('button', { name: 'Paper I (Theory)' }).click();
  await expect(page.locator('#exam-minutes')).toHaveValue('180');
  await page.locator('#exam-date').fill('2027-02-15');
  await page.locator('#exam-time').fill('09:00');
  await page.locator('.exam-chapters summary', { hasText: 'Class XII' }).click();
  await page.getByRole('checkbox', { name: /^1\. / }).first().check();
  await page.getByRole('checkbox', { name: /^2\. / }).first().check();
  await page.getByRole('button', { name: another ? 'Save and add another' : 'Save', exact: true }).click();
  if (another) await expect(page.locator('#exam-date')).toHaveValue('');
  else await expect(page).toHaveTitle('My exams: ISC Formula Book');
}

async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test('a new student is invited, adds two exams, and Today counts down to the next one', async ({ page }) => {
  const problems = watchProblems(page);
  // 23:30 in Dubai, the evening before the first exam.
  await page.clock.setFixedTime(new Date('2027-02-14T23:30:00+04:00'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your exams' })).toBeVisible();
  await page.getByRole('link', { name: 'Add your exams' }).click();
  await expect(page).toHaveTitle('Add an exam: ISC Formula Book');
  await expect(page.locator('main h1')).toHaveText('Add an exam');
  // Nothing filled in for you, the date least of all.
  await expect(page.locator('#exam-date')).toHaveValue('');
  await expect(page.locator('#exam-time')).toHaveValue('');
  await noSideScroll(page);

  // Saving with no day says what is missing.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Choose the day.')).toBeVisible();
  await expect(page.locator('#exam-date')).toBeFocused();

  await page.locator('#exam-type').selectOption('preboard');
  await addPhysics(page, true);
  await expect(page.locator('.toast')).toContainText('Physics exam added');
  // "Add another" keeps the subject and the kind, and nothing else.
  await expect(page.locator('#exam-subject')).toHaveValue('physics');
  await expect(page.locator('#exam-type')).toHaveValue('preboard');
  await expect(page.locator('#exam-date')).toHaveValue('');
  await expect(page.locator('#exam-paper')).toHaveValue('');
  await page.getByRole('button', { name: 'Paper II (Practical)' }).click();
  await expect(page.locator('#exam-minutes')).toHaveValue('180');
  await page.locator('#exam-date').fill('2027-03-01');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page).toHaveTitle('My exams: ISC Formula Book');
  const rows = page.locator('.exam-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Physics: Paper I (Theory)');
  await expect(rows.first()).toContainText('Mon 15 Feb 2027 at 09:00 · 3 hours');
  await expect(rows.first()).toContainText('tomorrow at 09:00');
  await expect(rows.first()).toContainText('2 chapters');
  await expect(rows.nth(1)).toContainText('in 15 days');
  await noSideScroll(page);

  // Kept in IndexedDB: still there after a reload.
  await page.reload();
  await expect(page.locator('.exam-row')).toHaveCount(2);

  await openRoute(page, '');
  const today = page.getByTestId('exams-today');
  await expect(today.getByRole('heading', { name: 'Next exam' })).toBeVisible();
  await expect(today.locator('.exam-count-word')).toHaveText('Tomorrow');
  await expect(today).toContainText('Monday 15 February 2027 at 09:00');
  await expect(today).toContainText(/Ready: \d+ of \d+ formulas learned in 2 chapters/);
  await expect(today).toContainText('Then Physics, Paper II (Practical), in 15 days.');
  await noSideScroll(page);

  // The mock paper is limited to the exam's chapters.
  await today.getByRole('link', { name: /Sit a mock paper/ }).click();
  await expect(page).toHaveURL(/#\/paper\?subject=physics&level=XII&units=1%2C2|units=1,2/);
  await expect(page.getByTestId('paper-units')).toContainText('Only these chapters');
  expect(problems).toEqual([]);
});

test('on exam day Today is calm, and once the paper ends it moves to Done', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-15T00:05:00+04:00'));
  await page.goto('/');
  await openRoute(page, 'exams?add=1');
  await addPhysics(page);
  await expect(page.locator('.exam-row')).toHaveCount(1);
  await expect(page.locator('.exam-row')).toContainText('today at 09:00');

  await openRoute(page, '');
  const today = page.getByTestId('exams-today');
  await expect(today.locator('.exam-count-word')).toHaveText('Today');
  await expect(today.getByRole('note')).toContainText('It’s exam day.');
  await expect(today.getByRole('link', { name: /Sit a mock paper/ })).toHaveCount(0);

  // 12:00 is when a 3-hour paper from 09:00 ends.
  await page.clock.setFixedTime(new Date('2027-02-15T12:00:00+04:00'));
  await page.reload();
  await expect(page.getByTestId('exams-today')).toContainText('No exams ahead.');
  await expect(page.locator('.exam-done li')).toContainText('Physics: Paper I (Theory)');
  await openRoute(page, 'exams');
  await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Coming up' })).toHaveCount(0);
});

test('an exam can be changed and deleted', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00+04:00'));
  await page.goto('/');
  await openRoute(page, 'exams?add=1');
  await page.locator('#exam-subject').selectOption('other');
  await page.locator('#exam-date').fill('2027-02-20');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Write the subject’s name.')).toBeVisible();
  await page.locator('#exam-otherSubject').fill('English');
  await page.locator('#exam-notes').fill('Hall B');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.exam-row')).toContainText('English');

  await page.getByRole('link', { name: /^Change English/ }).click();
  await expect(page.locator('main h1')).toHaveText('Change an exam');
  await expect(page.getByRole('button', { name: 'Save and add another' })).toHaveCount(0);
  await page.locator('#exam-paper').fill('Paper 1');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.exam-row')).toContainText('English: Paper 1');
  await expect(page.locator('.exam-row')).toContainText('Hall B');

  await page.getByRole('button', { name: /^Delete English/ }).click();
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.exam-row')).toHaveCount(0);
  await expect(page.getByText(/^No exams yet/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^No exams yet/)).toBeVisible();
});

test('the calendar file is made offline, in UTC from Dubai time', async ({ page, context }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00+04:00'));
  await page.goto('/');
  await waitForServiceWorker(page);
  await openRoute(page, 'exams?add=1');
  await addPhysics(page);
  await context.setOffline(true);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add all to a calendar' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('my-exams.ics');
  const text = readFileSync((await file.path())!, 'utf8');
  expect(text).toContain('BEGIN:VCALENDAR\r\n');
  expect(text).toContain('DTSTART:20270215T050000Z');
  expect(text).toContain('DTEND:20270215T080000Z');
  const one = page.waitForEvent('download');
  await page.getByRole('button', { name: /^Add Physics Paper I \(Theory\) to a calendar/ }).click();
  expect((await one).suggestedFilename()).toBe('exam-physics-2027-02-15.ics');
});

test('exams travel in the Progress backup and merge back without deleting', async ({ page, browser }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00+04:00'));
  await page.goto('/');
  await openRoute(page, 'exams?add=1');
  await addPhysics(page);
  await openRoute(page, 'practice');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a backup' }).click();
  const path = (await (await download).path())!;
  const backup = JSON.parse(readFileSync(path, 'utf8')) as { exams?: { paper: string }[] };
  expect(backup.exams?.map((e) => e.paper)).toEqual(['Paper I (Theory)']);

  const other = await browser.newContext({ viewport: { width: 360, height: 760 }, timezoneId: 'Asia/Dubai' });
  const fresh = await other.newPage();
  await fresh.clock.setFixedTime(new Date('2027-01-10T10:00:00+04:00'));
  await fresh.goto('/');
  await openRoute(fresh, 'practice');
  await fresh.locator('input[type=file][accept*="json"]').first().setInputFiles(path);
  await expect(fresh.locator('.notice[data-tone="good"]')).toContainText('1 exam');
  await openRoute(fresh, 'exams');
  await expect(fresh.locator('.exam-row')).toContainText('Physics: Paper I (Theory)');
  // The same file again adds nothing.
  await openRoute(fresh, 'practice');
  await fresh.locator('input[type=file][accept*="json"]').first().setInputFiles(path);
  await expect(fresh.locator('.notice[data-tone="good"]')).not.toContainText('exam');
  await other.close();
});

test('the countdown counts up the first time only, and never under reduced motion', async ({ browser }) => {
  for (const motion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({ viewport: { width: 360, height: 760 }, timezoneId: 'Asia/Dubai', reducedMotion: motion });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+04:00'));
    await page.addInitScript(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      new MutationObserver(() => {
        const n = document.querySelector('.exam-count-n')?.textContent;
        if (n && w.seen[w.seen.length - 1] !== n) w.seen.push(n);
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto('/');
    await openRoute(page, 'exams?add=1');
    await addPhysics(page);
    // Back to Today by a click, as a student would; a key press would skip the count.
    await page.goto('/');
    await expect(page.locator('.exam-count-n')).toHaveText('45');
    await page.waitForTimeout(300);
    const first = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    if (motion === 'reduce') expect(first).toEqual(['45']);
    else expect(first.length).toBeGreaterThan(2);
    await page.reload();
    await expect(page.locator('.exam-count-n')).toHaveText('45');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['45']);
    await context.close();
  }
});

test('My exams and its form have no WCAG A or AA problems, in both themes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00+04:00'));
  await page.goto('/');
  await openRoute(page, 'exams?add=1');
  await addPhysics(page);
  for (const theme of ['paper', 'board']) {
    await page.evaluate((t) => localStorage.setItem('isc-theme', t), theme);
    await page.reload();
    for (const route of ['exams', 'exams?add=1', '']) {
      await openRoute(page, route);
      await page.waitForTimeout(300);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.toast').analyze();
      expect(violations.map((v) => `${theme} #/${route} ${v.id}: ${v.nodes[0].target.join(' ')}`)).toEqual([]);
    }
  }
  // Every control on the form is at least 44 px tall on a touch screen.
  await openRoute(page, 'exams?add=1');
  await page.locator('.exam-chapters summary').first().click();
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.exam-form button, .exam-form select, .exam-form input:not([type=checkbox]), .exam-form summary, .exam-check, .exam-form a')]
      .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height < 44)
      .map((el) => `${el.tagName}.${el.className}: ${Math.round(el.getBoundingClientRect().height)}`),
  );
  expect(small).toEqual([]);
});
