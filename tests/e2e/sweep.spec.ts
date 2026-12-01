// v9 fixes, part 7: the "click every control" sweep. Every tool is opened, and every button, tab,
// switch, slider and drop-down in it is used in turn. Each one must change something on the page (the
// text, a value, a drawing, the address) or be disabled. Nothing may throw. The mouse sweep covers every
// tool; the seven study tools are swept again by touch and from the keyboard.
import { expect, test, type Page } from '@playwright/test';
import { openRoute, simulatorIds, watchProblems } from './helpers';
import { controls, fingerprint, STUDY, use, type Mode } from './sweep-lib';

/** Controls that rightly change nothing when the sweep reaches them, and why. */
const ALLOWED: Record<string, string> = {
  // Re-tracing an unchanged program from its first step gives the same first step.
  'java: button[button] Trace again #1': 'same trace',
  'python: button[button] Trace again #1': 'same trace',
};

async function sweep(page: Page, id: string, mode: Mode): Promise<string[]> {
  const route = `tools/${id}`;
  await openRoute(page, route);
  const done = new Set<string>();
  const dead: string[] = [];
  for (let step = 0; step < 220; step++) {
    const list = await controls(page);
    const next = list.find((c) => !done.has(c.key));
    if (!next) break;
    done.add(next.key);
    if (next.why) continue;
    const before = await fingerprint(page);
    try {
      await use(page, next.index, mode);
    } catch (e) {
      dead.push(`${id} (${mode}): ${next.key}: could not be used: ${String(e).split('\n')[0].slice(0, 120)}`);
      continue;
    }
    // A change may come a frame or two later (a lazy panel, a typeset formula, a canvas redraw).
    let after = await fingerprint(page);
    for (let i = 0; i < 6 && after === before; i++) {
      await page.waitForTimeout(80);
      after = await fingerprint(page);
    }
    if (after === before && !ALLOWED[`${id}: ${next.key}`]) dead.push(`${id} (${mode}): ${next.key} did nothing`);
    // A dialog or sheet opened by the control is closed again, and a link away is come back from.
    if (await page.locator('dialog[open], [role=dialog]:visible').count()) await page.keyboard.press('Escape');
    if (!(await page.evaluate((r) => location.hash.startsWith(`#/${r}`), route))) await openRoute(page, route);
  }
  return dead;
}

test.describe('every control does something', () => {
  for (const id of simulatorIds()) {
    test(`${id}: mouse`, async ({ browser }) => {
      test.setTimeout(240_000);
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
      const page = await context.newPage();
      const problems = watchProblems(page);
      await page.goto('/');
      const dead = await sweep(page, id, 'mouse');
      expect(dead).toEqual([]);
      expect(problems).toEqual([]);
      await context.close();
    });
  }
  for (const id of STUDY) {
    for (const mode of ['touch', 'key'] as const) {
      test(`${id}: ${mode}`, async ({ browser }) => {
        test.setTimeout(240_000);
        const context = await browser.newContext({ viewport: mode === 'touch' ? { width: 390, height: 844 } : { width: 1280, height: 900 }, hasTouch: mode === 'touch', isMobile: mode === 'touch', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
        const page = await context.newPage();
        const problems = watchProblems(page);
        await page.goto('/');
        if (mode === 'key') await page.keyboard.press('Tab');
        const dead = await sweep(page, id, mode);
        expect(dead).toEqual([]);
        expect(problems).toEqual([]);
        await context.close();
      });
    }
  }
});
