// v9 fixes, part 5: the 3D tool's relationship summary, the point that slides along a line, labels on
// hover and tap, measuring, fit, the picture download, and every new Work out item reaching an answer.
import { expect, test, type Page } from '@playwright/test';
import { openRoute } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

async function example(page: Page, title: string) {
  await page.locator('.space-example select').selectOption({ label: title });
}

test('the relationship summary says how each pair stands, and updates as objects change', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  const rel = page.getByTestId('relations');
  await expect(rel).toHaveText('L₁ and L₂ are skew.');
  await example(page, 'Two lines that meet: where?');
  await expect(rel).toHaveText('L₁ and L₂ intersect at (−1, −1, −1).');
  await example(page, 'A line lying in a plane');
  await expect(rel).toHaveText('L lies in π.');
  await example(page, 'Perpendicular planes');
  await expect(rel).toHaveText('π₁ and π₂ are perpendicular.');
  await example(page, 'Three planes meeting in a point');
  await expect(rel.locator('li')).toHaveCount(3);
  // Typing changes it.
  await example(page, 'Two skew lines');
  await page.locator('#space-src-1').fill('r = (i + 2j + k) + μ(2i − 2j + 2k)');
  await expect(rel).toHaveText('L₁ and L₂ are the same line.');
});

test('a point slides along a line with the λ slider, by keyboard too, its coordinates live', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  await page.locator('.space-move select').selectOption('L₁');
  const at = page.getByTestId('mover');
  await expect(at).toHaveText('At λ = 0.00, the point is (1, 2, 1).');
  const slider = page.locator('.space-slider input');
  await slider.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
  await expect(at).toHaveText('At λ = 1.00, the point is (2, 1, 2).');
  await expect(slider).toHaveAttribute('aria-valuetext', 'λ = 1.00, at (2, 1, 2)');
  await slider.fill('-2');
  await expect(at).toHaveText('At λ = −2.00, the point is (−1, 4, −1).');
});

test('hovering over an object shows its equation; measure gives distance and angle at once', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  await example(page, 'Image of a point in a plane');
  const canvas = page.locator('.space-canvas');
  const box = (await canvas.boundingBox())!;
  // Find the point P by sweeping the mouse over the canvas until its label shows.
  let found = false;
  for (let y = 10; y < box.height && !found; y += 12)
    for (let x = 10; x < box.width && !found; x += 12) {
      await page.mouse.move(box.x + x, box.y + y);
      const tip = page.locator('.space-tip');
      if ((await tip.count()) && /^P \(1, 2, 3\)$/.test(await tip.innerText())) found = true;
    }
  expect(found).toBe(true);
  await page.getByRole('button', { name: 'Measure' }).click();
  await page.locator('.space-measure-pick').getByRole('button', { name: 'P', exact: true }).click();
  await page.locator('.space-measure-pick').getByRole('button', { name: 'π', exact: true }).click();
  await expect(page.locator('.space-measure')).toContainText('P and π: distance √21 (≈ 4.583) units');
});

test('Fit view, double-click to reset, the label and grid switches, and the picture download', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  const canvas = page.locator('.space-canvas');
  const before = await canvas.screenshot();
  await page.getByRole('button', { name: 'Fit view' }).click();
  await page.waitForTimeout(300);
  expect(Buffer.compare(before, await canvas.screenshot())).not.toBe(0);
  await canvas.dblclick();
  await page.waitForTimeout(900);
  await page.getByLabel('Show grid').uncheck();
  await page.getByLabel('Show labels').uncheck();
  await page.waitForTimeout(200);
  expect(Buffer.compare(before, await canvas.screenshot())).not.toBe(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download picture' }).click();
  expect((await download).suggestedFilename()).toMatch(/^3d-.*\.png$/);
});

test('hiding an object takes it out of the view but keeps it in the list and the summary', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  await page.getByRole('button', { name: 'Hide L₂' }).click();
  await expect(page.getByRole('button', { name: 'Show L₂' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.space-canvas')).toHaveAttribute('aria-label', /L₂, a line, hidden/);
  await expect(page.getByTestId('relations')).toHaveText('L₁ and L₂ are skew.');
});

test('every example reaches an answer with no error', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/lines-planes');
  const titles = await page.locator('.space-example select option').allInnerTexts();
  for (const t of titles.slice(1)) {
    await example(page, t);
    await expect(page.locator('.space-answer'), t).toBeVisible();
    await expect(page.locator('.space-result .math-error, .katex-error'), t).toHaveCount(0);
  }
  expect(titles.length).toBeGreaterThan(25);
});
