// v9 fixes, part 2: the titration can be finished. Full practicals, start to marks: fill, remove the
// funnel, read A, pipette, acid, warm, titrate, end point, read B, record, repeat until two runs agree,
// state the titre, work the calculation, and get the mark. One test uses only "One drop"; another drips
// with "Drop by drop" and finishes with single drops; both run in practice and in exam mode.
import { expect, test, type Page } from '@playwright/test';
import { makeExperiment, partsFor, scenarioById } from '../../src/tools/titration/model';
import { openRoute } from './helpers';

const hundredths = (s: string) => Math.round(Number(s) * 100);
const asReading = (h: number) => (h / 100).toFixed(2).replace(/(\.\d)0$/, '$1');

async function readBurette(page: Page): Promise<number> {
  await page.getByRole('button', { name: /^Read the burette for me/ }).click();
  const text = await page.locator('.tit-messages').innerText();
  const m = /reads ([\d.]+) ml/.exec(text);
  expect(m, text).not.toBeNull();
  return hundredths(m![1]);
}

const describe = (page: Page) => page.locator('.titration-lab .tool-describe').first();

/** Single drops, pressed one at a time, until the flask's colour stays. */
async function dropsToEnd(page: Page) {
  const presses = await page.evaluate(async () => {
    const btn = [...document.querySelectorAll<HTMLButtonElement>('.titration-lab button')].find((b) => b.textContent?.trim() === 'One drop')!;
    const say = () => document.querySelector('.titration-lab .tool-describe')!.textContent ?? '';
    for (let i = 1; i <= 2000; i++) {
      btn.click();
      await new Promise((r) => setTimeout(r, 0));
      if (/and it stays/.test(say())) return i;
    }
    return -1;
  });
  expect(presses).toBeGreaterThan(0);
}

/**
 * Drop by drop, then single drops to the end, as a student does: the first run drips until the pink
 * lingers; later runs drip straight to about 1 ml short of the first titre. Time is run fast.
 */
let rough = 0;
async function dripThenDrops(page: Page, n: number) {
  await page.getByRole('button', { name: 'Drop by drop' }).click();
  if (n > 1 && rough > 2) {
    await page.clock.runFor(Math.floor(((rough - 1) / 0.05) * 450));
  } else {
    for (let i = 0; i < 400; i++) {
      await page.clock.runFor(2000);
      if (/has not mixed in|and it stays/.test(await describe(page).innerText())) break;
    }
  }
  await page.getByRole('button', { name: 'Tap closed' }).click();
  if (!/and it stays/.test(await describe(page).innerText())) await dropsToEnd(page);
}

async function oneRun(page: Page, n: number, how: (page: Page, n: number) => Promise<void>, sc: { warm?: boolean; self: boolean }) {
  if (n === 1) {
    await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
    await page.getByRole('button', { name: 'Remove the funnel' }).click();
  }
  const a = await readBurette(page);
  await page.getByLabel(`Run ${n}, initial burette reading in ml`).fill(asReading(a));
  await page.getByRole('button', { name: /^Pipette 20 ml of C-11/ }).click();
  await page.getByRole('button', { name: sc.self ? 'Add 20 ml of dilute sulphuric acid' : /^Add 2 drops of/ }).click();
  if (sc.warm) await page.getByRole('button', { name: 'Warm the flask to 60–70 °C' }).click();
  await how(page, n);
  await expect(describe(page)).toContainText('and it stays');
  await page.getByRole('button', { name: 'End point reached', exact: true }).click();
  const b = await readBurette(page);
  await page.getByLabel(`Run ${n}, final burette reading in ml`).fill(asReading(b));
  await page.getByLabel(`Run ${n}, difference in ml`).fill(asReading(b - a));
  await page.getByRole('button', { name: 'Record this run and refill' }).click();
  await expect(page.locator('.tit-table tbody tr')).toHaveCount(n + 1);
  if (n === 1) rough = (b - a) / 100;
  return b - a;
}

async function finish(page: Page, scId: string, seed: number, titres: number[], exam: boolean) {
  // The latest pair of consecutive equal titres.
  let titre = -1;
  for (let i = titres.length - 1; i > 0; i--) if (titres[i] === titres[i - 1]) {
    titre = titres[i];
    break;
  }
  expect(titre).toBeGreaterThan(0);
  await page.getByLabel('(a) Capacity of the pipette used').fill('20');
  await page.getByLabel('(b) The titre value you intend to use').fill(asReading(titre));
  const exp = makeExperiment(scenarioById(scId)!, seed, 20);
  const parts = partsFor(exp, titre / 100);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const text = p.kind === 'ions' ? `${(p.value / 10 ** Math.floor(Math.log10(p.value))).toFixed(3)}e${Math.floor(Math.log10(p.value))}` : p.value.toFixed(p.places);
    await page.locator(`#tit-ans-${i}`).fill(text);
  }
  await page.getByRole('button', { name: exam ? 'Hand in' : 'Mark it out of 7' }).click();
  const marks = page.locator('.tit-marks');
  await expect(marks).toBeVisible();
  await expect(marks.locator('.tit-marks-total')).toHaveText(`7 out of ${3 + parts.length}`);
}

async function practical(page: Page, scId: string, seed: number, exam: boolean, how: (page: Page, n: number) => Promise<void>) {
  const sc = scenarioById(scId)!;
  await page.goto('/');
  await openRoute(page, `tools/titration-lab?s=${scId}&seed=${seed}${exam ? '&mode=exam' : ''}`);
  const titres: number[] = [];
  for (let n = 1; n <= 6; n++) {
    titres.push(await oneRun(page, n, how, { warm: sc.warm, self: sc.indicator === 'self' }));
    // Three runs at least, then stop at the first two consecutive that agree.
    if (n >= 3 && titres[n - 1] === titres[n - 2]) break;
  }
  await finish(page, scId, seed, titres, exam);
}

test.describe('the titration can be finished', () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

  test('practice, KMnO₄ against oxalic acid, using only One drop: three runs, concordant, calculation, marks', async ({ page }) => {
    test.setTimeout(240_000);
    await practical(page, 'kmno4-oxalic', 42, false, dropsToEnd);
  });

  test('exam, KMnO₄ against oxalic acid, using only One drop, to the marks', async ({ page }) => {
    test.setTimeout(240_000);
    await practical(page, 'kmno4-oxalic', 42, true, dropsToEnd);
  });

  test('practice, Drop by drop then single drops, to the marks', async ({ page }) => {
    test.setTimeout(600_000);
    await page.clock.install();
    await practical(page, 'kmno4-fas', 6, false, dripThenDrops);
  });

  test('exam, acid–base with phenolphthalein, Drop by drop then single drops, to the marks', async ({ page }) => {
    test.setTimeout(600_000);
    await page.clock.install();
    await practical(page, 'hcl-naoh', 11, true, dripThenDrops);
  });

  test('practice, methyl orange, only One drop, to the marks', async ({ page }) => {
    test.setTimeout(240_000);
    await practical(page, 'hcl-na2co3', 5, false, dropsToEnd);
  });
});

test.describe('the bench never ignores a press', () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

  test('End point reached too early says “not yet” and leaves the run as it was', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
    await page.getByRole('button', { name: 'Remove the funnel' }).click();
    await page.getByLabel('Run 1, initial burette reading in ml').fill('0.5');
    await page.getByRole('button', { name: /^Pipette 20 ml/ }).click();
    await page.getByRole('button', { name: 'Add 20 ml of dilute sulphuric acid' }).click();
    await page.getByRole('button', { name: 'Warm the flask to 60–70 °C' }).click();
    // Swirling off: the pink of one drop stays until swirled.
    await page.getByLabel('Keep swirling').uncheck();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'One drop' }).click();
    await expect(describe(page)).toContainText('pink cloud');
    const before = await readBurette(page);
    await page.getByRole('button', { name: 'End point reached', exact: true }).click();
    await expect(page.locator('.tit-messages')).toContainText('Not yet: the colour still disappears on swirling');
    expect(await readBurette(page)).toBe(before);
    await expect(page.getByLabel('Run 1, final burette reading in ml')).toBeDisabled();
    // Swirling clears it, as it should before the end point.
    await page.getByRole('button', { name: 'Swirl', exact: true }).click();
    await expect(describe(page)).toHaveText('The flask: colourless.', { timeout: 10_000 });
  });

  test('a control that can’t be used yet says why', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    // aria-disabled, so Playwright won't press it unforced; a person can, and is told why.
    await expect(page.getByRole('button', { name: 'One drop' })).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('button', { name: 'One drop' }).click({ force: true });
    await expect(page.locator('.tit-messages')).toHaveText('“One drop”: Fill the burette first.');
    await page.getByRole('button', { name: 'Record this run and refill' }).click({ force: true });
    await expect(page.locator('.tit-messages')).toHaveText('“Record this run and refill”: Reach the end point first.');
    await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
    await page.getByRole('button', { name: 'Drop by drop' }).click({ force: true });
    await expect(page.locator('.tit-messages')).toHaveText('Remove the funnel first.');
    await expect(page.locator('.tit-guide')).toHaveText('Step 2 of 9: Remove the funnel before reading the burette.');
  });

  test('overshooting is said, recorded as overshot, and a repeat suggested', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
    await page.getByRole('button', { name: 'Remove the funnel' }).click();
    const a = await readBurette(page);
    await page.getByLabel('Run 1, initial burette reading in ml').fill(asReading(a));
    await page.getByRole('button', { name: /^Pipette 20 ml/ }).click();
    await page.getByRole('button', { name: 'Add 20 ml of dilute sulphuric acid' }).click();
    await page.getByRole('button', { name: 'Warm the flask to 60–70 °C' }).click();
    await dropsToEnd(page);
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'One drop' }).click();
    await expect(describe(page)).toContainText('dark pink');
    await page.getByRole('button', { name: 'End point reached', exact: true }).click();
    await expect(page.locator('.tit-messages')).toContainText('Overshot');
    const b = await readBurette(page);
    await page.getByLabel('Run 1, final burette reading in ml').fill(asReading(b));
    await page.getByLabel('Run 1, difference in ml').fill(asReading(b - a));
    await page.getByRole('button', { name: 'Record this run and refill' }).click();
    await expect(page.locator('.tit-table tbody tr').first()).toContainText('overshot');
    await expect(page.locator('.tit-messages')).toContainText('repeat it');
  });
});
