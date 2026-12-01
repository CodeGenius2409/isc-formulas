// v9.1: the number base converter. What a student does with it, and axe on every panel in both
// themes at a phone's width and a desktop's.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, setTheme, watchProblems } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function fresh(page: Page, query = '') {
  await page.goto('/');
  await openRoute(page, `tools/baseconv${query}`);
  await expect(page.locator('.bc-tool')).toBeVisible();
}

test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });

test('the boxes update together, and a wrong digit is pointed at', async ({ page }) => {
  const problems = watchProblems(page);
  await fresh(page);
  const binary = page.getByRole('textbox', { name: 'Binary base 2', exact: true });
  await binary.fill('11111111');
  await expect(page.getByRole('textbox', { name: 'Decimal base 10', exact: true })).toHaveValue('255');
  await expect(page.getByRole('textbox', { name: 'Octal base 8', exact: true })).toHaveValue('377');
  await expect(page.getByRole('textbox', { name: 'Hexadecimal base 16', exact: true })).toHaveValue('FF');
  // Typing in binary makes it "From", and the working is binary to decimal by place values.
  await expect(page.locator('.bc-result h2')).toHaveText('Binary to decimal');
  await expect(page.locator('.bc-expand-table')).toBeVisible();

  await binary.fill('1081');
  await expect(page.getByRole('alert').filter({ hasText: '8 isn’t a binary digit' })).toContainText('binary uses only 0 and 1');
  await expect(page.locator('.bc-error-text mark')).toHaveText('8');
  await expect(binary).toHaveAttribute('aria-invalid', 'true');

  // The papers' notation is accepted.
  await binary.fill('(10110.101)₂');
  await expect(page.getByRole('textbox', { name: 'Octal base 8', exact: true })).toHaveValue('26.5');
  expect(problems).toEqual([]);
});

test('the working for each method, with a check, and repeats marked', async ({ page }) => {
  await fresh(page, '?f=10&n=255&to=16');
  await expect(page.locator('.bc-ladder')).toBeVisible();
  await expect(page.locator('.bc-l-r').first()).toContainText('15 → F');
  await expect(page.locator('.bc-step[data-check]').first()).toContainText('Check');

  await openRoute(page, 'tools/baseconv?f=10&n=0.1&to=2');
  await expect(page.locator('.bc-mult-table tr')).toHaveCount(6);
  await expect(page.getByRole('textbox', { name: 'Binary base 2', exact: true })).toHaveValue('0.0001 10');
  await expect(page.locator('.bc-hint').first()).toContainText('It repeats: 0.0');

  await openRoute(page, 'tools/baseconv?f=8&n=473&to=16');
  await expect(page.locator('.bc-stage')).toHaveText(['Step 1: octal to binary', 'Step 2: binary to hexadecimal, in groups of 4']);
  await page.getByRole('button', { name: 'Through decimal' }).click();
  await expect(page.locator('.bc-stage')).toHaveText(['Step 1: octal to decimal', 'Step 2: decimal to hexadecimal']);
});

test('step through reveals one step per press, by pointer and by key', async ({ page }) => {
  await fresh(page, '?f=10&n=10.625&to=2');
  await page.getByLabel('Step through').check();
  const steps = page.locator('.bc-steps > li');
  await expect(steps).toHaveCount(1);
  const total = Number((await page.locator('.bc-stepcount').textContent())!.match(/of (\d+)/)![1]);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(steps).toHaveCount(2);
  await page.getByRole('button', { name: 'Next step' }).press('Enter');
  await expect(steps).toHaveCount(3);
  await page.getByRole('button', { name: 'Next step' }).press('ArrowRight');
  await expect(steps).toHaveCount(4);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(steps).toHaveCount(total);
  await expect(page.getByRole('button', { name: 'Next step' })).toBeDisabled();
});

test('practice marks an answer and names the slip', async ({ page }) => {
  await fresh(page, '?tab=practice');
  // Keep asking until a decimal-to-binary question comes up, to give the classic wrong answer.
  const q = page.locator('.bc-q-text');
  let n = 0;
  for (let i = 0; i < 200 && !n; i++) {
    await page.getByRole('button', { name: /Give me a question|Another question/ }).click();
    const [from, to, text] = await Promise.all([q.getAttribute('data-from'), q.getAttribute('data-to'), q.getAttribute('data-text')]);
    if (from === '10' && to === '2' && !text!.includes('.')) n = Number(text);
    // A palindrome reads the same either way: no slip to find.
    if (n && n.toString(2) === [...n.toString(2)].reverse().join('')) n = 0;
  }
  expect(n, 'a whole decimal-to-binary question').toBeGreaterThan(0);
  const right = n.toString(2);
  const reversed = [...right].reverse().join('');
  await page.getByLabel(/Your answer/).fill(reversed);
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.locator('.bc-verdict')).toContainText('You read the remainders from the top down');
  await expect(page.locator('.bc-q-working .bc-ladder')).toBeVisible();
  await page.getByLabel(/Your answer/).fill(right);
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.locator('.bc-verdict')).toContainText('Right');
  await expect(page.locator('.bc-score')).toHaveText('1 right out of 2 this session');
});

test('the quick reference opens and prints on its own', async ({ page }) => {
  await fresh(page);
  await page.getByText('Quick reference: 0 to 15, and powers of 2').click();
  await expect(page.locator('.bc-ref-table').first().locator('tbody tr')).toHaveCount(16);
  await expect(page.locator('.bc-ref-table').nth(1).locator('tbody tr')).toHaveCount(17);
  await page.evaluate(() => (window.print = () => undefined));
  await page.getByRole('button', { name: 'Print the table' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-print', 'bc-ref');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.bc-ref-body')).toBeVisible();
  await expect(page.locator('.bc-inputs')).toBeHidden();
});

test('“Open in Java tracer” runs the program with this number', async ({ page }) => {
  await fresh(page, '?f=10&n=255&to=16&tab=java');
  await expect(page.locator('.bc-java')).toContainText('long n = 255;');
  await page.getByRole('link', { name: 'Open in Java tracer' }).click();
  await expect(page.locator('#java-program')).toHaveValue('linked');
  await expect(page.locator('#java-program option:checked')).toHaveText('From the number base converter');
  await expect(page.locator('.tracer')).toContainText('class DecimalToHex');
  // Run it to the end: the output is the converter's answer ("FF" appears nowhere in the program).
  await page.getByRole('button', { name: 'Run to the end' }).click();
  await expect(page.locator('.tracer')).toContainText('FF');
});

test('the place-value chart flips bits from the keyboard', async ({ page }) => {
  await fresh(page, '?f=10&n=0&to=2&tab=chart');
  const bits = page.getByRole('group', { name: /Bits of the number/ });
  await bits.getByRole('button').first().focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('textbox', { name: 'Decimal base 10', exact: true })).toHaveValue('128');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page.getByRole('textbox', { name: 'Decimal base 10', exact: true })).toHaveValue('192');
  await page.keyboard.press('End');
  await page.keyboard.press('Space');
  await expect(page.getByRole('textbox', { name: 'Hexadecimal base 16', exact: true })).toHaveValue('C1');
});

const STATES = [
  '',
  '?f=2&n=1081&to=10',
  '?f=10&n=0.1&to=2&s=1',
  '?f=8&n=473.4&to=16',
  '?f=16&n=1AF.8&to=10&ref=1',
  '?tab=arith&op=sub&ab=16&a=5B3C&b=2F19',
  '?tab=arith&op=mul&ab=8&a=5273&b=23',
  '?tab=comp',
  '?tab=comp&cm=neg&nx=-45',
  '?tab=comp&cm=add&xa=100&xb=50',
  '?tab=codes',
  '?tab=practice',
  '?tab=java',
];

for (const width of [375, 1280]) {
  for (const theme of ['paper', 'board'] as const) {
    test(`axe: ${width}px ${theme}, every panel`, async ({ browser }) => {
      test.setTimeout(240_000);
      const context = await browser.newContext({ viewport: { width, height: width < 768 ? 780 : 900 }, hasTouch: width < 768, reducedMotion: 'reduce' });
      await setTheme(context, theme);
      const page = await context.newPage();
      await page.goto('/');
      const found: string[] = [];
      for (const q of STATES) {
        await openRoute(page, `tools/baseconv${q}`);
        await expect(page.locator('.bc-tool')).toBeVisible();
        if (q === '?tab=practice') {
          await page.getByRole('button', { name: 'Give me a question' }).click();
          await page.getByLabel(/Your answer/).fill('1');
          await page.getByRole('button', { name: 'Check' }).click();
        }
        if (q === '?tab=java') await expect(page.locator('.bc-java')).toBeVisible();
        await page.waitForTimeout(250);
        await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.toast').analyze();
        for (const v of violations) found.push(`${q} ${v.id}: ${v.nodes.length} node(s), e.g. ${v.nodes[0].target.join(' ')}: ${(v.nodes[0].failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 200)}`);
        // Nothing may scroll the page sideways; wide drawings scroll inside their own boxes.
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (sideways > 0) found.push(`${q}: the page scrolls sideways by ${sideways}px`);
      }
      expect(found).toEqual([]);
      await context.close();
    });
  }
}
