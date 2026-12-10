// Settings: the About the Creator box at the end of the page. Its words come from src/content/about-creator.ts,
// so they are read from there and editing the file never breaks this test.
import { expect, test } from '@playwright/test';
import { ABOUT } from '../../src/content/about-creator';
import { openRoute, setTheme } from './helpers';

test('About the Creator is the last section of Settings, with its heading and name', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'settings');
  const box = page.getByTestId('about-creator');
  await box.scrollIntoViewIfNeeded();
  await expect(box.getByRole('heading', { level: 2, name: ABOUT.headings.title })).toBeVisible();
  if (ABOUT.name) await expect(box.getByText(ABOUT.name, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.querySelector('.page-pad')!.lastElementChild!.matches('[data-testid="about-creator"]'))).toBe(true);
  // The box sits after "Your data", in the page's own order.
  expect(await page.evaluate(() => {
    const data = document.getElementById('data-h')!.closest('section')!;
    return Boolean(data.compareDocumentPosition(document.querySelector('[data-testid="about-creator"]')!) & Node.DOCUMENT_POSITION_FOLLOWING);
  })).toBe(true);
  await expect(box.getByRole('listitem')).toHaveCount(ABOUT.problems.filter((p) => p.trim()).length);
});

for (const [width, padding] of [[360, '16px'], [1440, '20px']] as const) {
  test(`${width}px: the box fits without sideways scroll in every theme`, async ({ browser }) => {
    for (const theme of ['paper', 'board'] as const) {
      for (const contrast of ['normal', 'high']) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: width < 768, reducedMotion: 'reduce' });
        await setTheme(context, theme);
        await context.addInitScript((c) => localStorage.setItem('isc-contrast', c), contrast);
        const page = await context.newPage();
        await page.goto('/');
        await openRoute(page, 'settings');
        const box = page.getByTestId('about-creator');
        await box.scrollIntoViewIfNeeded();
        await expect(box).toBeVisible();
        const fits = await page.evaluate(() => {
          const main = document.querySelector('main')!;
          const rect = document.querySelector('[data-testid="about-creator"]')!.getBoundingClientRect();
          return { page: document.documentElement.scrollWidth <= innerWidth, main: main.scrollWidth <= main.clientWidth, box: rect.right <= innerWidth && rect.left >= 0 };
        });
        expect(fits, `${theme} ${contrast}`).toEqual({ page: true, main: true, box: true });
        const style = await box.evaluate((el) => {
          const s = getComputedStyle(el);
          // The 1.5px border is snapped to whole device pixels at a pixel ratio of 1, so it reads 1px there.
          return { padding: s.paddingTop, left: s.borderLeftWidth, top: ['1px', '1.5px'].includes(s.borderTopWidth), shadow: s.boxShadow, image: s.backgroundImage };
        });
        expect(style, `${theme} ${contrast}`).toEqual({ padding, left: '4px', top: true, shadow: 'none', image: 'none' });
        // The text column is no wider than the measure.
        const column = await box.locator('.about-body').evaluate((el) => el.getBoundingClientRect().width <= parseFloat(getComputedStyle(el).maxWidth) + 0.5);
        expect(column).toBe(true);
        await context.close();
      }
    }
  });
}
