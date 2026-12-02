// v9 fixes, part 7: state. For each study tool, a few controls are used, and then:
// - a reload brings back exactly what was on screen;
// - Copy link copies the address, and opening it on a fresh device brings back exactly what was on screen;
// - Reset gives exactly what a first visit gives.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { openRoute, watchProblems } from './helpers';
import { controls, stateOf, STUDY, UPGRADED, use } from './sweep-lib';

async function fresh(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => localStorage.setItem('isc-tour', 'done'));
  const page = await context.newPage();
  await page.goto('/');
  return { context, page };
}

/**
 * Uses the first few controls that aren't tabs, so the set-up is not the default one. The "Try this"
 * presets are left out: each sets a whole set-up, and a run of them can end on the first-visit one.
 */
async function change(page: Page, n: number, upgraded: boolean) {
  let used = 0;
  const done = new Set<string>();
  const ALL = 'main button, main [role=tab], main [role=switch], main [role=slider], main input[type=range], main input[type=checkbox], main input[type=radio], main select, main summary';
  // In the simulators, the choices made at the start are never pressed again (going back to one would
  // undo the change), nor is the playback (Step, Play, the time), which is not part of a set-up.
  const startChoices = new Set(upgraded ? (await controls(page)).filter((c) => c.why === 'chosen').map((c) => c.key) : []);
  const skip = upgraded ? /\[tab\]|summary|copy|step|play|pause|restart|time/i : /\[tab\]|summary|copy/i;
  for (let step = 0; step < 40 && used < n; step++) {
    const presets = await page.locator(ALL).evaluateAll((els) => els.map((e, i) => (e.closest('.try-this') ? i : -1)).filter((i) => i >= 0));
    const next = (await controls(page)).find((c) => !done.has(c.key) && !c.why && !startChoices.has(c.key) && !skip.test(c.key) && !presets.includes(c.index));
    if (!next) break;
    done.add(next.key);
    await use(page, next.index, 'mouse');
    used++;
  }
  // The address is written a moment after the last change.
  await page.waitForTimeout(500);
}

async function settled(page: Page) {
  await page.waitForTimeout(600);
  return stateOf(page);
}

for (const id of [...STUDY, ...UPGRADED]) {
  test(`${id}: reload, Copy link and Reset`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await fresh(browser);
    const problems = watchProblems(page);
    await openRoute(page, `tools/${id}`);
    const first = await settled(page);
    await change(page, 5, UPGRADED.includes(id));
    const changed = await settled(page);
    expect(changed, 'the controls changed something').not.toBe(first);

    await page.reload();
    await openRoute(page, (await page.evaluate(() => location.hash)).slice(2));
    expect(await settled(page), 'a reload brings it back').toBe(changed);

    await page.getByRole('button', { name: 'Copy link' }).click();
    await page.waitForTimeout(500);
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toBe(page.url());
    const other = await fresh(browser);
    await openRoute(other.page, new URL(link).hash.slice(2));
    expect(await settled(other.page), 'the link opens the same set-up').toBe(changed);
    await other.context.close();

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    const reset = await settled(page);
    const third = await fresh(browser);
    await openRoute(third.page, `tools/${id}`);
    // A first visit to the titration sets a new random question, and so does Reset: the same apart from its numbers.
    const plain = (t: string) => (id === 'titration-lab' ? t.replace(/\d+(\.\d+)?/g, '#') : t);
    expect(plain(reset), 'Reset gives a first visit').toBe(plain(await settled(third.page)));
    await third.context.close();
    expect(problems).toEqual([]);
    await context.close();
  });
}

test('a reload keeps a titration in progress; a link to another set-up starts afresh', async ({ browser }) => {
  const { context, page } = await fresh(browser);
  await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
  await page.getByRole('button', { name: 'Fill the burette with C-10' }).click();
  await expect(page.locator('.tit-guide')).toContainText('Step 2 of 9');
  await page.waitForTimeout(500);
  await page.reload();
  await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
  await expect(page.locator('.tit-guide')).toContainText('Step 2 of 9');
  await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=43');
  await expect(page.locator('.tit-guide')).toContainText('Step 1 of 9');
  await context.close();
});
