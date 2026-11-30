// v9 fixes, part 3: the titration bench drawn as a laboratory illustration. Its look at the main stages
// in both themes, the tap turned from the keyboard and Space for a drop, the reading lens's parallax,
// the words a screen reader hears, reduced motion, and smoothness on a slowed phone.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, setTheme } from './helpers';

async function readBurette(page: Page): Promise<number> {
  await page.getByRole('button', { name: /^Read the burette for me/ }).click();
  const m = /reads ([\d.]+) ml/.exec(await page.locator('.tit-messages').innerText());
  return Math.round(Number(m![1]) * 100);
}

async function ready(page: Page) {
  await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
  await page.getByRole('button', { name: 'Remove the funnel' }).click();
  await page.getByLabel('Run 1, initial burette reading in ml').fill('0.5');
  await page.getByRole('button', { name: /^Pipette 20 ml/ }).click();
  await page.getByRole('button', { name: 'Add 20 ml of dilute sulphuric acid' }).click();
  await page.getByRole('button', { name: 'Warm the flask to 60–70 °C' }).click();
}

async function dropsTo(page: Page, pattern: string) {
  await page.evaluate(async (p) => {
    const btn = [...document.querySelectorAll<HTMLButtonElement>('.titration-lab button')].find((b) => b.textContent?.trim() === 'One drop')!;
    for (let i = 0; i < 2000 && !new RegExp(p).test(document.querySelector('.titration-lab .tool-describe')!.textContent ?? ''); i++) {
      btn.click();
      await new Promise((r) => setTimeout(r, 0));
    }
  }, pattern);
}

for (const theme of ['paper', 'board'] as const) {
  test(`the apparatus at its main stages (${theme})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    await setTheme(context, theme);
    const page = await context.newPage();
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    const bench = page.locator('.tit-bench');
    await ready(page);
    await expect(bench).toHaveScreenshot(`bench-filled-${theme}.png`, { maxDiffPixelRatio: 0.01 });
    for (let i = 0; i < 100; i++) await page.getByRole('button', { name: 'One drop' }).click();
    await page.getByRole('button', { name: 'Swirl', exact: true }).click();
    await page.waitForTimeout(1700);
    await expect(bench).toHaveScreenshot(`bench-mid-${theme}.png`, { maxDiffPixelRatio: 0.01 });
    await dropsTo(page, 'and it stays');
    await expect(bench).toHaveScreenshot(`bench-endpoint-${theme}.png`, { maxDiffPixelRatio: 0.01 });
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'One drop' }).click();
    await expect(bench).toHaveScreenshot(`bench-overshoot-${theme}.png`, { maxDiffPixelRatio: 0.01 });
    const { violations } = await new AxeBuilder({ page }).include('.titration-lab').analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')}`)).toEqual([]);
    await context.close();
  });
}

test.describe('the bench by keyboard, for a screen reader, and with reduced motion', () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

  test('the tap turns with the arrow keys, and Space adds one drop', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    await ready(page);
    const tap = page.getByRole('slider', { name: /Burette tap/ });
    await tap.focus();
    const before = await readBurette(page);
    await tap.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Space');
    expect(await readBurette(page)).toBe(before + 10);
    await tap.focus();
    await page.keyboard.press('ArrowUp');
    await expect(tap).toHaveAttribute('aria-valuetext', 'slightly open, drop by drop');
    await page.keyboard.press('ArrowUp');
    await expect(tap).toHaveAttribute('aria-valuetext', 'fully open');
    await page.keyboard.press('Home');
    await expect(tap).toHaveAttribute('aria-valuetext', 'closed');
  });

  test('the drawing says what it shows, and keeps saying it as it changes', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    const bench = page.locator('.tit-bench');
    await expect(bench).toHaveAttribute('aria-label', 'Burette empty, tap closed. Flask empty.');
    await ready(page);
    await expect(bench).toHaveAttribute('aria-label', /^Burette at \d+\.\d{2} ml, tap closed\. Flask colourless\.$/);
    await dropsTo(page, 'and it stays');
    await expect(bench).toHaveAttribute('aria-label', /^Burette at \d+\.\d{2} ml, tap closed\. Flask pale pink, and it stays\.$/);
  });

  test('under reduced motion nothing moves, and a line says what happened', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
    await expect(page.locator('.tit-happened')).toHaveText(/The burette is filled through the funnel/);
    await page.getByRole('button', { name: 'Remove the funnel' }).click();
    await expect(page.locator('.tit-happened')).toHaveText('The funnel is taken out of the burette.');
    await page.getByLabel('Run 1, initial burette reading in ml').fill('0.5');
    await page.getByRole('button', { name: /^Pipette 20 ml/ }).click();
    await page.getByRole('button', { name: 'Add 20 ml of dilute sulphuric acid' }).click();
    await page.getByRole('button', { name: 'Warm the flask to 60–70 °C' }).click();
    await page.getByRole('button', { name: 'Run fast' }).click();
    await page.waitForTimeout(400);
    const running = await page.locator('.tit-bench').evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length);
    expect(running).toBe(0);
    await page.getByRole('button', { name: 'Tap closed' }).click();
  });

  test('the reading lens shows parallax: the eye above reads too small, below too large', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
    await ready(page);
    const read = page.locator('.tit-lens-read');
    await expect(read).toContainText('Eye level with the upper meniscus');
    await page.getByRole('button', { name: 'Higher', exact: true }).click();
    await expect(read).toContainText('too small');
    await page.getByRole('button', { name: 'Level', exact: true }).click();
    await page.getByRole('slider', { name: /Eye height/ }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(read).toContainText('too large');
    await page.keyboard.press('Home');
    await expect(read).toContainText('Eye level');
  });
});

test('the bench stays smooth with the CPU slowed four times, and fits a phone with no sideways scroll', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ready(page);
  await page.waitForTimeout(3500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.locator('.tit-bench').scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; stop_: boolean };
    w.frames_ = [];
    w.stop_ = false;
    let last = performance.now();
    const tick = (t: number) => {
      w.frames_.push(t - last);
      last = t;
      if (!w.stop_) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.getByRole('button', { name: 'Drop by drop' }).click();
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Run fast' }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: 'Tap closed' }).click();
  const f = await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; stop_: boolean };
    w.stop_ = true;
    const s = w.frames_.slice(2).sort((a, b) => a - b);
    return { median: s[Math.floor(s.length / 2)], p90: s[Math.floor(s.length * 0.9)] };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`titration frames at 4× slowdown: median ${f.median.toFixed(1)} ms, p90 ${f.p90.toFixed(1)} ms`);
  expect(f.median).toBeLessThan(50);
  expect(f.p90).toBeLessThan(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
