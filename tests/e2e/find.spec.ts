// v11 part 3: Find before you type, its titles, and the help when nothing matches.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openRoute, watchProblems } from './helpers';

test('the empty Find page offers suggestions, tips and every chapter, and a suggestion searches', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await openRoute(page, 'find');
  await expect(page).toHaveTitle('Find: ISC Formula Book');
  await expect(page.locator('main h1')).toHaveText('Find');
  for (const q of ['lens formula', 'molarity', 'integration by parts', 'De Morgan']) await expect(page.getByRole('button', { name: q, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tips' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Browse by chapter' })).toBeVisible();
  await page.locator('.find-browse summary', { hasText: 'Physics' }).click();
  await expect(page.locator('.find-browse a', { hasText: 'Laws of Motion' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'molarity', exact: true }).click();
  await expect(page).toHaveURL(/#\/find\?q=molarity$/);
  await expect(page).toHaveTitle('Results for molarity: ISC Formula Book');
  await expect(page.locator('main h1')).toHaveText('Results for “molarity”');
  await expect(page.locator('.unit-title p').first()).toContainText(/\d+ formulas/);
  expect(problems).toEqual([]);
});

test('recent searches: newest first, at most eight, each removable, and Clear all', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('isc-searches', JSON.stringify(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']));
  });
  await page.goto('/');
  await openRoute(page, 'find');
  const rows = page.locator('.find-recent li');
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toContainText('one');

  await page.locator('#find-q').fill('lens formula');
  await page.locator('#find-q').press('Enter');
  await expect(page).toHaveTitle('Results for lens formula: ISC Formula Book');
  await openRoute(page, 'find');
  await expect(rows).toHaveCount(8);
  await expect(rows.first()).toContainText('lens formula');

  await page.getByRole('button', { name: 'Remove “lens formula” from recent searches' }).click();
  await expect(rows).toHaveCount(7);
  await expect(rows.first()).toContainText('one');
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page.getByRole('heading', { name: 'Recent searches' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('isc-searches'))).toBe('[]');
});

test('recently viewed shows the last six formulas opened', async ({ page }) => {
  await page.goto('/');
  for (const id of ['p-xi-2-7', 'p-xi-2-8', 'p-xi-2-9', 'p-xi-2-10', 'p-xii-6-3', 'c-xi-7-3', 'm-xi-2-20']) await openRoute(page, `f/${id}`);
  await openRoute(page, 'find');
  const viewed = page.locator('.find-viewed li');
  await expect(viewed).toHaveCount(6);
  await expect(viewed.first()).toContainText('Combinations');
  await viewed.first().locator('a').click();
  await expect(page).toHaveURL(/#\/f\/m-xi-2-20/);
});

test('a search that finds nothing offers the nearest names and what to try', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'find?q=olgic');
  await expect(page.getByRole('heading', { name: 'Nothing matches “olgic”' })).toBeVisible();
  await expect(page.getByText('Did you mean')).toBeVisible();
  const respelt = page.locator('.find-none p', { hasText: 'Did you mean' }).locator('a');
  const suggestion = (await respelt.innerText()).trim();
  expect(suggestion).not.toBe('olgic');
  await expect(page.getByRole('heading', { name: 'Closest names in the book' })).toBeVisible();
  await expect(page.locator('.find-none .find-viewed li').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What to try' })).toBeVisible();
  await respelt.click();
  await expect(page.locator('main h1')).toHaveText(`Results for “${suggestion}”`);
  await expect(page.locator('.unit-title p').first()).toContainText(/[1-9]\d* formulas?/);
  await openRoute(page, 'find?q=olgic&mine=1');
  await expect(page.getByRole('link', { name: 'Search the whole book' })).toBeVisible();
});

test('the palette shows the same start, and a suggestion fills the box', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'book/physics/XI');
  await page.keyboard.press('/');
  const input = page.getByRole('combobox', { name: 'Find a formula' });
  await expect(input).toBeFocused();
  const dialog = page.locator('dialog.palette');
  await expect(dialog.getByRole('heading', { name: 'Try' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Browse by chapter' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'lens formula', exact: true }).click();
  await expect(input).toHaveValue('lens formula');
  await expect(input).toBeFocused();
  await expect(dialog.getByRole('option').first()).toContainText(/lens/i);
  await input.press('Enter');
  await expect(page).toHaveURL(/#\/(f|tools)\//);
  await page.keyboard.press('/');
  await input.fill('');
  await expect(dialog.locator('.find-recent li').first()).toContainText('lens formula');
});

test('at 360 px on a touch screen, nothing overflows and every target is at least 44 px', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await context.addInitScript(() => localStorage.setItem('isc-searches', JSON.stringify(['molarity', 'a much longer search about projectile motion on an incline'])));
  const page = await context.newPage();
  await page.goto('/');
  await openRoute(page, 'find');
  await expect(page.locator('.find-recent li')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const small = await page.locator('.find-start button, .find-start a, .find-start summary, .find-form button, .find-form input').evaluateAll((els) =>
    els
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) => ({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width }))
      .filter((r) => r.h < 44 || r.w < 44),
  );
  expect(small).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await context.close();
});
