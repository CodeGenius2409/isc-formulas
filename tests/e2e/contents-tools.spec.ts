// v9 fixes, part 1: the Tools group at the foot of a subject's contents lists every tool the Tools page
// lists for that subject, in the same order and with the same names, under both classes. It folds to the
// first few, remembers being opened, marks the open tool, and scrolls with the chapters on a short screen.
import { expect, test, type Page } from '@playwright/test';
import { openRoute, simulatorIds } from './helpers';

const SUBJECTS = ['physics', 'chemistry', 'mathematics', 'computerscience'] as const;

async function toolsPageList(page: Page, subject: string): Promise<string[]> {
  await openRoute(page, 'tools');
  return page.locator(`section[data-subject="${subject}"] .tool-link b`).allInnerTexts();
}

async function sidebarList(page: Page): Promise<string[]> {
  const group = page.locator('.toc-col [data-testid="contents-tools"]');
  await expect(group).toBeVisible();
  const more = group.locator('.toc-tools-more');
  if ((await more.count()) && (await more.getAttribute('aria-expanded')) === 'false') await more.click();
  return group.locator('.toc-tool span:last-child').allInnerTexts();
}

test.describe('the contents sidebar lists every tool', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const subject of SUBJECTS) {
    test(`${subject}: the sidebar matches the Tools page, under Class XI and Class XII`, async ({ page }) => {
      await page.goto('/');
      const expected = await toolsPageList(page, subject);
      expect(expected.length).toBeGreaterThan(1);
      for (const level of ['XI', 'XII']) {
        await openRoute(page, `book/${subject}/${level}`);
        expect(await sidebarList(page)).toEqual(expected);
      }
    });
  }

  test('every tool in the registry appears in its subject’s sidebar', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools');
    const all = await page.locator('section[data-subject] .tool-link').evaluateAll((links) =>
      links.map((a) => ({ subject: a.closest('section')!.getAttribute('data-subject')!, title: a.querySelector('b')!.textContent! })),
    );
    // Every simulator in the registry's source is on the Tools page, so none can be missed by both.
    expect(all.length).toBe(simulatorIds().length);
    for (const subject of SUBJECTS) {
      await openRoute(page, `book/${subject}/XI`);
      const side = await sidebarList(page);
      for (const t of all.filter((x) => x.subject === subject)) expect(side, `${t.title} in ${subject}`).toContain(t.title);
    }
  });

  test('folded to the first few, with a Show all toggle that is remembered', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('isc:contents-tools-open'));
    await openRoute(page, 'book/physics/XII');
    const group = page.locator('.toc-col [data-testid="contents-tools"]');
    const more = group.locator('.toc-tools-more');
    await expect(more).toHaveText(/Show all \d+ tools/);
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(group.locator('.toc-tool')).toHaveCount(5);
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    const total = Number((await group.locator('.toc-tools-head .toc-count').innerText()).trim());
    await expect(group.locator('.toc-tool')).toHaveCount(total);
    await page.reload();
    await expect(page.locator('.toc-col [data-testid="contents-tools"] .toc-tool')).toHaveCount(total);
    // Folding again is remembered too.
    await page.locator('.toc-col .toc-tools-more').click();
    await page.reload();
    await expect(page.locator('.toc-col [data-testid="contents-tools"] .toc-tool')).toHaveCount(5);
  });

  test('works from the keyboard', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.removeItem('isc:contents-tools-open'));
    await openRoute(page, 'book/chemistry/XI');
    const more = page.locator('.toc-col .toc-tools-more');
    await more.focus();
    await page.keyboard.press('Enter');
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Space');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
  });
});

test('the open tool is marked in the contents, even when folded past it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('isc:contents-tools-open'));
  await openRoute(page, 'tools/radioactive');
  await page.locator('.dock').getByRole('button', { name: 'Book' }).click();
  const current = page.locator('.sheet-contents .toc-tool[aria-current="page"]');
  await expect(current).toHaveText('Radioactive decay');
  // The sheet shows the tool's own subject.
  await expect(page.locator('.sheet-contents .contents-title a').first()).toHaveText('Physics');
});

test('on a short screen the Tools group scrolls with the chapter list', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('isc:contents-tools-open', '1'));
  await openRoute(page, 'book/mathematics/XII');
  const toc = page.locator('.toc-col .toc');
  const last = page.locator('.toc-col .toc-tool').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  const scrolled = await toc.evaluate((el) => el.scrollTop);
  expect(scrolled).toBeGreaterThan(0);
  // Nothing in the page scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
