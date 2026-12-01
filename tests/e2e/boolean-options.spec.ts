// v9 fixes, part 6: on the Boolean toolkit's Expression tab, every letter and count button does
// something visible or is disabled with its reason; 2 to 5 variables update the truth table, the K-map
// and the circuit; a row too big for the count is a warning, not ignored; and the cardinal and
// canonical forms are typeset.
import { expect, test, type Page } from '@playwright/test';
import { openRoute } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

const input = (page: Page) => page.locator('#bool-input');
const group = (page: Page, name: string) => page.getByRole('group', { name });

async function open(page: Page, expr: string) {
  await page.goto('/');
  await openRoute(page, `tools/boolean?t=expression&e=${encodeURIComponent(expr)}`);
}

test('with F(A,B,C,D) = Σ(…), 3 and 4 rewrite the list; a row too big is a warning', async ({ page }) => {
  await open(page, 'F(A,B,C,D) = Σ(0,2,5,7)');
  const count = group(page, 'Variables in a list');
  await expect(count.getByRole('button', { name: '4' })).toHaveAttribute('aria-pressed', 'true');
  await count.getByRole('button', { name: '3', exact: true }).click();
  await expect(input(page)).toHaveValue('F(A,B,C) = Σ(0,2,5,7)');
  await expect(count.getByRole('button', { name: '3', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await count.getByRole('button', { name: '4', exact: true }).click();
  await expect(input(page)).toHaveValue('F(A,B,C,D) = Σ(0,2,5,7)');
  await count.getByRole('button', { name: '5', exact: true }).click();
  await expect(input(page)).toHaveValue('F(A,B,C,D,E) = Σ(0,2,5,7)');
  // The other tabs follow: 32 rows in the truth table.
  await page.getByRole('tab', { name: 'Truth table' }).click();
  await expect(page.locator('table.truth-table:not(.law-table) tbody tr')).toHaveCount(32);
  await page.getByRole('tab', { name: 'Expression' }).click();
  await input(page).fill('F(A,B,C,D) = Σ(0,2,15)');
  await group(page, 'Variables in a list').getByRole('button', { name: '3', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Row 15 is too big for 3 variables, which have rows 0 to 7.');
  await expect(input(page)).toHaveValue('F(A,B,C,D) = Σ(0,2,15)');
});

test('the letter buttons rename a list’s variables, and name a bare list’s', async ({ page }) => {
  await open(page, 'F(A,B,C,D) = Σ(0,2,5,7)');
  const letters = group(page, 'Letters for a list');
  await letters.getByRole('button', { name: 'PQRS' }).click();
  await expect(input(page)).toHaveValue('F(P,Q,R,S) = Σ(0,2,5,7)');
  await letters.getByRole('button', { name: 'XYZW' }).click();
  await expect(input(page)).toHaveValue('F(X,Y,Z,W) = Σ(0,2,5,7)');
  await letters.getByRole('button', { name: 'WXYZ' }).click();
  await expect(input(page)).toHaveValue('F(W,X,Y,Z) = Σ(0,2,5,7)');
  await input(page).fill('F = Σ(0,2,5)');
  await letters.getByRole('button', { name: 'PQRS' }).click();
  await expect(page.locator('.bool-big')).toContainText('F(P,Q,R)');
  await group(page, 'Variables in a list').getByRole('button', { name: '4', exact: true }).click();
  await expect(page.locator('.bool-big')).toContainText('F(P,Q,R,S)');
});

test('for an expression, both are disabled and say why', async ({ page }) => {
  await open(page, "F(A,B,C) = A.B' + C");
  for (const name of ['Letters for a list', 'Variables in a list']) {
    const g = group(page, name);
    for (const b of await g.getByRole('button').all()) await expect(b).toBeDisabled();
  }
  await expect(page.locator('.bool-option-hint').first()).toContainText('An expression uses its own letters');
});

test('the cardinal and canonical forms are typeset, as SOP and POS', async ({ page }) => {
  await open(page, 'F(A,B,C) = Σ(1,3,5)');
  const dl = page.locator('.bool-results');
  await expect(dl.locator('dt')).toContainText(['Minimal SOP', 'Minimal POS', 'Cardinal form', 'Canonical SOP', 'Canonical POS']);
  await expect(dl.locator('dd').nth(2).locator('.katex')).toHaveCount(1);
  await expect(dl.locator('dd').nth(3).locator('.katex')).toHaveCount(1);
  await expect(dl.locator('dd').nth(4).locator('.katex')).toHaveCount(1);
  await expect(dl).not.toContainText('Cardinal form' + 'F(A, B, C)');
});
