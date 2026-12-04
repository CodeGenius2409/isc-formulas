// v11 part 5: the Data page. Opened from Tools and from Find, at a row from a formula's Where list, searched by symbol
// and by name, every row copied, axe clean in both themes, nothing wider than a 360 px phone, and offline.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, setTheme, waitForServiceWorker, watchProblems } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });

  test('opens from Tools, searches by symbol and by name, and copies a value', async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto('/');
    await openRoute(page, 'tools');
    await page.getByRole('link', { name: /^Data/ }).click();
    await expect(page).toHaveTitle('Data: ISC Formula Book');
    await expect(page.locator('main h1')).toHaveText('Data');
    await noSideScroll(page);
    for (const heading of ['Physical constants', 'Atomic masses', 'Electrode potentials', 'Common values and conversions']) await expect(page.getByRole('heading', { name: heading, level: 2 })).toBeVisible();
    // Every row has its Copy button, at least 44 px tall on a touch screen.
    const rows = page.locator('.data-row');
    expect(await rows.count()).toBeGreaterThan(100);
    expect(await page.locator('.data-row .data-copy').count()).toBe(await rows.count());
    const box = await page.locator('.data-copy').first().boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);

    const search = page.getByRole('searchbox', { name: 'Search the data' });
    await search.fill('ε0');
    await expect(page.locator('.data-row').first()).toHaveAttribute('id', 'd-eps0');
    await expect(page.locator('.data-count')).toContainText('match');
    await search.fill('Planck');
    await expect(page.locator('#d-h')).toBeVisible();
    await expect(page.locator('#d-hbar')).toBeVisible();
    await expect(page.locator('#d-c')).toHaveCount(0);
    // The search is kept in the link.
    expect(page.url()).toContain('q=Planck');
    await search.fill('copper');
    await expect(page.locator('#d-m-Cu')).toBeVisible();
    await expect(page.locator('#d-m-Cu')).toContainText('63.5');
    await page.locator('#d-m-Cu').getByRole('button', { name: 'Copy value: Copper' }).click();
    await expect(page.locator('.toast')).toContainText('Copied 63.5');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('63.5');
    await search.fill('zzqx');
    await expect(page.locator('.data-count')).toContainText('Nothing matches');
    await search.fill('');
    await expect(page.locator('.data-row')).toHaveCount(await rows.count());
    expect(problems).toEqual([]);
  });

  test("a constant in a formula's Where list opens its row, which lists the formulas that use it", async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto('/');
    await openRoute(page, 'f/p-xii-7-1');
    const link = page.locator('.where-const').first();
    await expect(link).toHaveAttribute('aria-label', /on the Data page/);
    await page.locator('.where-const', { hasText: '6.6 × 10⁻³⁴ J s' }).click();
    await expect(page).toHaveTitle('Data: ISC Formula Book');
    const row = page.locator('#d-h');
    await expect(row).toBeFocused();
    await expect(row).toHaveAttribute('data-target', 'true');
    await expect(row).toBeInViewport();
    await expect(row).toContainText('6.6 × 10⁻³⁴ J s');
    await expect(row).toContainText('6.626 070 15 × 10⁻³⁴ J s (exact)');
    await expect(row).toContainText('Physics specimen 2022');
    await row.locator('summary').click();
    await expect(row.locator('summary')).toContainText(/\(\d+\)/);
    await expect(row.getByRole('link', { name: 'Einstein’s photoelectric equation' })).toBeVisible();
    await noSideScroll(page);
    expect(problems).toEqual([]);
  });

  test('Find lists Data rows, and one opens its row', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'find?q=Avogadro');
    await expect(page.getByRole('heading', { name: 'Data', level: 2 })).toBeVisible();
    await page.locator('.tool-link', { hasText: 'Avogadro constant' }).click();
    await expect(page.locator('#d-NA')).toBeFocused();
    await expect(page.locator('#d-NA')).toContainText('6.023 × 10²³ mol⁻¹');
  });
});

for (const theme of ['paper', 'board'] as const) {
  test(`the Data page is axe clean in the ${theme} theme, searching and opened at a row`, async ({ context, page }) => {
    await setTheme(context, theme);
    await page.goto('/');
    await openRoute(page, 'data');
    expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);
    await openRoute(page, 'data?c=F');
    await expect(page.locator('#d-F')).toBeFocused();
    await page.locator('#d-F summary').click();
    await expect(page.locator('#d-F .data-uses li').first()).toBeVisible();
    // The opened list fades in; measure its colours once nothing is moving.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);
    await page.getByRole('searchbox', { name: 'Search the data' }).fill('log');
    expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations).toEqual([]);
  });
}

test('the Data page works offline', async ({ context, page }) => {
  await page.goto('/');
  await waitForServiceWorker(page);
  await page.reload();
  await openRoute(page, 'data');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('main h1')).toHaveText('Data');
  await expect(page.locator('#d-c')).toContainText('299 792 458');
  await context.setOffline(false);
});
