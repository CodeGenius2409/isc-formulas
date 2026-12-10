// Automated accessibility rules on the main pages, in both themes and at two widths.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openRoute, setTheme } from './helpers';

const ROUTES = ['', 'book/physics/XI', 'book/physics/XI/1', 'book/chemistry/XII/0', 'f/p-xi-2-7', 'find?q=velocity', 'find', 'find?q=olgic', 'exams', 'exams?add=1', 'saved', 'practice', 'paper', 'generate', 'mine', 'mine/new', 'tools', 'tools/projectile', 'tools/circuits', 'tools/titration', 'tools/plotter', 'tools/java', 'tools/python', 'tools/lcr', 'tools/logic', 'settings', 'f/p-xi-2-7?work=solve&wf=p-xi-2-7', 'book/physics/XI/1?work=check', 'book/physics/XI/1?work=practice'];

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const width of [375, 1440]) {
  for (const theme of ['paper', 'board'] as const) {
    test(`${width}px ${theme}: no WCAG A or AA violations`, async ({ browser }) => {
      test.setTimeout(300_000);
      const context = await browser.newContext({ viewport: { width, height: width < 768 ? 780 : 900 }, hasTouch: width < 768, reducedMotion: 'reduce' });
      await setTheme(context, theme);
      const page = await context.newPage();
      await page.goto('/');
      const found: string[] = [];
      for (const route of ROUTES) {
        await openRoute(page, route);
        await page.waitForTimeout(250);
        // Colours are only meaningful at rest, not halfway through a fade. The toast can
        // begin fading in at any moment, so it gets its own check below.
        await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.toast').analyze();
        for (const v of violations) {
          found.push(`#/${route} ${v.id} (${v.impact}): ${v.nodes.length} node(s). e.g. ${v.nodes[0].target.join(' ')}: ${(v.nodes[0].failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 200)}`);
        }
      }
      expect(found).toEqual([]);

      // Saving shows a toast. Once it has settled, its colours can be measured.
      await openRoute(page, 'f/p-xi-2-7');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.locator('.toast')).toHaveText('Saved');
      await page.waitForTimeout(400);
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
      const toast = await new AxeBuilder({ page }).withTags(TAGS).include('.toast').analyze();
      expect(toast.violations.map((v) => v.id)).toEqual([]);
      await context.close();
    });
  }
}

// Settings is in ROUTES above. Its last box, About the Creator, is also checked on its own once scrolled into view,
// in high contrast too and at the narrowest phone width, since it is the one panel with its own background.
test('About the Creator on Settings: no WCAG A or AA violations in any theme or contrast, at 360 and 1440 px', async ({ browser }) => {
  test.setTimeout(180_000);
  const found: string[] = [];
  for (const width of [360, 1440]) {
    for (const theme of ['paper', 'board'] as const) {
      for (const contrast of ['normal', 'high']) {
        const context = await browser.newContext({ viewport: { width, height: width < 768 ? 780 : 900 }, hasTouch: width < 768, reducedMotion: 'reduce' });
        await setTheme(context, theme);
        await context.addInitScript((c) => localStorage.setItem('isc-contrast', c), contrast);
        const page = await context.newPage();
        await page.goto('/');
        await openRoute(page, 'settings');
        await page.getByTestId('about-creator').scrollIntoViewIfNeeded();
        await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).include('[data-testid="about-creator"]').analyze();
        for (const v of violations) found.push(`${width}px ${theme} ${contrast}: ${v.id}: ${(v.nodes[0].failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 200)}`);
        await context.close();
      }
    }
  }
  expect(found).toEqual([]);
});
