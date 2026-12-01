// Load once, go offline, reload, and confirm that everything still works.
import { expect, test, type Page } from '@playwright/test';
import { allFormulas, bookRoutes, openRoute, simulatorIds, waitForServiceWorker, watchProblems } from './helpers';
import { controls, fingerprint, use } from './sweep-lib';

test.describe.configure({ mode: 'serial' });

test('every page and simulator works with no connection', async ({ page, context }) => {
  test.setTimeout(600_000);
  await page.goto('/');
  await waitForServiceWorker(page);
  await context.setOffline(true);
  const problems = watchProblems(page);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.getByText('Everything in the book still works.')).toBeVisible();

  const { contents, units } = bookRoutes();
  for (const route of ['find', 'saved', 'practice', 'settings', 'tools', ...contents]) await openRoute(page, route);

  for (const { path, title } of units) {
    await openRoute(page, path);
    await expect(page.locator('main h1').first(), path).toContainText(title);
    await expect(page.locator('main .row').first(), path).toBeVisible();
    await expect(page.locator('main .katex, main .body-expr').first(), `${path}: formula drawn`).toBeVisible();
  }

  const sims = simulatorIds();
  expect(sims.length).toBe(46);
  for (const id of sims) {
    await openRoute(page, `tools/${id}`);
    await expect(page.locator('main h1').first(), id).not.toContainText('No tool');
    const body = await page.locator('main').innerText();
    expect(body.length, `${id} has content`).toBeGreaterThan(60);
  }
  expect(problems).toEqual([]);
});

test('search, the solver and practice work with no connection', async ({ page, context }) => {
  await page.goto('/');
  await waitForServiceWorker(page);
  await context.setOffline(true);
  const problems = watchProblems(page);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();

  // Search runs in a worker, whose code must also be in the cache.
  await page.keyboard.press('/');
  await page.getByRole('combobox', { name: 'Find a formula' }).fill('escape velocty');
  await expect(page.getByRole('listbox', { name: 'Results' }).getByRole('option').first()).toContainText(/escape/i);
  await page.keyboard.press('Escape');

  // The solver needs the maths engine, which loads lazily.
  await openRoute(page, 'f/p-xi-2-7');
  await page.goto('/#/?work=solve&wf=p-xi-2-7');
  await expect(page.locator('form button[type="submit"]')).toBeVisible();

  expect(problems).toEqual([]);
});

test('every formula opens and typesets with no connection', async ({ page, context }) => {
  test.setTimeout(1_500_000);
  const formulas = allFormulas();
  expect(formulas.length).toBe(7822);
  await page.goto('/');
  await waitForServiceWorker(page);
  await context.setOffline(true);
  const problems = watchProblems(page);
  await page.reload();
  await expect(page.locator('main h1')).toBeVisible();

  const failures = await page.evaluate(async (list) => {
    const failed: string[] = [];
    const pause = () => new Promise((done) => setTimeout(done, 0));
    for (const { id, name } of list) {
      location.hash = `#/f/${id}`;
      const opened = () => document.querySelector(`main [data-formula="${CSS.escape(id)}"]`);
      // Wait for this formula's own page, with its maths typeset.
      for (let tries = 0; tries < 2000 && !opened()?.querySelector('.big-formula .katex, .big-formula .katex-error, .big-formula .body-expr'); tries++) await pause();
      const page = opened();
      if (!page) failed.push(`${id}: its page did not open`);
      else if (!page.querySelector('h1')?.textContent?.includes(name.trim())) failed.push(`${id}: heading "${page.querySelector('h1')?.textContent}" instead of "${name}"`);
      else if (page.querySelector('.big-formula .katex-error')) failed.push(`${id}: KaTeX could not typeset it`);
      else if (!page.querySelector('.big-formula .katex, .big-formula .body-expr')) failed.push(`${id}: nothing shown`);
    }
    return failed;
  }, formulas);

  expect(failures, `${failures.length} formulas failed`).toEqual([]);
  expect(problems).toEqual([]);
});

/** Whether the page changes within about a second: a lazy panel, a typeset formula or a redraw can take a few frames, more on a busy machine. */
async function changedFrom(page: Page, before: string): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(100);
    if ((await fingerprint(page)) !== before) return true;
  }
  return false;
}

test('with no connection, every tool still answers its controls', async ({ page, context }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await waitForServiceWorker(page);
  await context.setOffline(true);
  const problems = watchProblems(page);
  await page.reload();
  const dead: string[] = [];
  for (const id of simulatorIds()) {
    await openRoute(page, `tools/${id}`);
    if (id === 'python') {
      // Python itself is saved for offline use only when the student turns that on, and says so.
      await expect(page.locator('main')).toContainText('Keep Python for offline use');
      continue;
    }
    // This tool's own page, not the last one still on screen: its heading, then its controls.
    await expect(page.locator(`main [data-morph-hero="tool:${id}"]`)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Opening', { exact: true })).toHaveCount(0, { timeout: 20_000 });
    await expect.poll(async () => (await controls(page)).filter((c) => !c.why).length + (await page.locator('main input.num:visible, main input[type=number]:visible').count()), { timeout: 20_000, message: `${id} has controls` }).toBeGreaterThan(0);
    // The first three controls that can be used: at least one must change what is on the page. A
    // calculator with only number boxes has a new number typed into its first box instead.
    let changed = false;
    const box = page.locator('main input.num:visible, main input[type=number]:visible').first();
    if ((await box.count()) && (await box.isEditable())) {
      const before = await fingerprint(page);
      const now = Number(await box.inputValue()) || 1;
      await box.fill(String(now + 1), { timeout: 5_000 });
      if (await changedFrom(page, before)) changed = true;
    }
    const list = (await controls(page)).filter((c) => !c.why).slice(0, 3);
    for (const c of list) {
      const before = await fingerprint(page);
      await use(page, c.index, 'mouse');
      if (await changedFrom(page, before)) changed = true;
      if (!(await page.evaluate((r) => location.hash.startsWith(`#/tools/${r}`), id))) await openRoute(page, `tools/${id}`);
    }
    if (!changed) dead.push(`${id}: ${list.map((c) => c.key).join(' | ')} (box: ${await box.count()})`);
  }
  expect(dead).toEqual([]);
  expect(problems).toEqual([]);
});
