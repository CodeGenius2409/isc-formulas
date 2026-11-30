// v9 fixes, part 4: salt analysis follows the student's laboratory notes. Following "Next" alone, the
// table fills under the notes' headings with the notes' columns, in the notes' order, and ends with the
// notes' result; the one-ion sheet is set out the same way.
import { expect, test } from '@playwright/test';
import { openRoute } from './helpers';

test.use({ viewport: { width: 1280, height: 900 } });

const ORDER = [
  'I. Preliminary examination',
  'Systematic analysis of anions',
  'Confirmatory test for anions',
  'Confirmatory test for sulphate (SO₄²⁻)',
  'Analysis of cations',
  'Analysis of zero group cation',
  'Preparation of the original solution',
  'General group analysis of cations',
  'Analysis of Group IV cations',
];

test('practice: following Next fills the notes’ table, under the notes’ headings, to the result', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/salt-analysis?n=12');
  for (let i = 0; i < 60; i++) {
    const next = page.locator('.salt-suggest button');
    if (!(await next.count())) break;
    await next.click();
  }
  await expect(page.locator('.salt-suggest')).toHaveCount(0);
  await expect(page.locator('.salt-table thead th')).toHaveText(['Experiment', 'Observation', 'Inference']);
  const heads = await page.locator('.salt-table .salt-head th').allInnerTexts();
  // Every heading shown is one of the notes', and they come in the notes' order.
  const all = [...ORDER.slice(0, 3), 'Confirmatory test for', ...ORDER.slice(4)];
  let last = -1;
  for (const h of heads) {
    const i = all.findIndex((x) => h.startsWith(x));
    expect(i, h).toBeGreaterThanOrEqual(0);
    expect(i, `${h} out of order`).toBeGreaterThanOrEqual(last);
    last = i;
  }
  expect(heads[0]).toBe('I. Preliminary examination');
  await expect(page.locator('.salt-formula')).toHaveText(/^The given salt contains …… as the cation and …… as the anion\./);
});

test('the one-ion sheet is set out under the notes’ headings', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/salt-analysis?mode=ion&ion=SO4');
  const heads = await page.locator('.salt-print .salt-head th').allInnerTexts();
  expect(heads).toEqual(['Systematic analysis of anions', 'Confirmatory test for anions', 'Confirmatory test for sulphate (SO₄²⁻)']);
  await expect(page.locator('.salt-print')).toContainText('White precipitate, insoluble in conc. HCl.');
  await expect(page.locator('.salt-print')).toContainText('Presence of Sulphate confirmed');
  await openRoute(page, 'tools/salt-analysis?mode=ion&ion=Zn');
  const zn = await page.locator('.salt-print .salt-head th').allInnerTexts();
  expect(zn).toEqual(['Analysis of cations', 'Analysis of zero group cation', 'General group analysis of cations', 'Analysis of Group IV cations']);
});

test('there is no dry heating test and no ion the notes don’t have', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/salt-analysis?n=3');
  await expect(page.locator('.salt-bench')).not.toContainText(/dry heat/i);
  const options = await page.locator('.salt-conclusion select').first().locator('option').allInnerTexts();
  expect(options.slice(1)).toEqual(['CO₃²⁻ (carbonate)', 'CH₃COO⁻ (acetate)', 'Cl⁻ (chloride)', 'NO₃⁻ (nitrate)', 'SO₄²⁻ (sulphate)']);
});
