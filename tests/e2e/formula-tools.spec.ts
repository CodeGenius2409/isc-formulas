// v11 part 2: a formula page links only the tools that really use the formula, each set up for it.
import { expect, test } from '@playwright/test';
import { openRoute, watchProblems } from './helpers';

const toolLinks = (page: import('@playwright/test').Page) => page.locator('main a[href^="#/tools/"]');

test('a skew-lines formula opens Lines and planes on its skew-lines example', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('/');
  await openRoute(page, 'f/m-xii-4-14');
  await expect(toolLinks(page)).toHaveCount(1);
  await toolLinks(page).click();
  await expect(page).toHaveURL(/#\/tools\/lines-planes\?/);
  await expect(page.locator('.space-result')).toContainText('Skew; shortest distance 3/√2');
  await expect(page.locator('main input[value="r = (i + 2j + k) + λ(i − j + k)"]')).toHaveCount(1);
  expect(problems).toEqual([]);
});

test('De Morgan opens the Boolean tool with (A + B)′ on the truth table', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'f/cs-xi-1-13');
  await toolLinks(page).first().click();
  await expect(page).toHaveURL(/#\/tools\/boolean\?/);
  await expect(page.locator('main input:not([type]), main input[type="text"], main textarea').first()).toHaveValue("(A + B)'");
});

test('the lens maker’s formula offers no tool, since none uses it', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'f/p-xii-6-4');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(toolLinks(page)).toHaveCount(0);
});
