// v11 part 6: the vernier caliper and screw gauge. What is drawn is what is read: the coinciding line in the
// magnifier meets its main-scale mark exactly, and the readouts agree with the calculation. Dragging and the
// keyboard, state in the link through a reload, Practice checking each step, Exam marking the table, the
// ratchet and backlash, axe in both themes, 44 px targets, offline, and smooth dragging at a 4× CPU slowdown.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mmText, screwRead, screwSetup, vernierLC, vernierRead, vernierSetup, vernierZero, decimalsFor, screwLC, screwZero } from '../../src/sims/calc/measure';
import { openRoute, setTheme, waitForServiceWorker, watchProblems } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function readout(page: Page, name: string): Promise<string> {
  // The names asked for are plain words, so they can go straight into the pattern.
  const dt = page.locator('.readouts dt').filter({ hasText: new RegExp(`^${name}$`) });
  return (await dt.locator('xpath=following-sibling::dd[1]').innerText()).trim();
}

/** In a lens, the x of the lit vernier line and of the lit main-scale mark. */
async function litLines(page: Page, lensIndex: number) {
  return page.locator('.measure-lens svg').nth(lensIndex).evaluate((svg) => {
    const lit = [...svg.querySelectorAll('line')].filter((l) => l.getAttribute('stroke') === 'var(--accent)');
    return lit.map((l) => ({ x: Number(l.getAttribute('x1')), y1: Number(l.getAttribute('y1')), y2: Number(l.getAttribute('y2')) }));
  });
}

test.describe('the vernier caliper', () => {
  test('reads what it draws, by drag and by keyboard, for each vernier', async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto('/');
    await openRoute(page, 'tools/vernier');
    await expect(page.getByRole('heading', { name: 'Vernier caliper and screw gauge', level: 1 })).toBeVisible();
    // The first visit: a 19.4 mm bob, no zero error.
    await expect.poll(() => readout(page, 'Observed reading')).toBe('19.4 mm');
    await expect.poll(() => readout(page, 'Vernier division that coincides')).toBe('4');
    for (const n of ['20', '50'] as const) {
      await page.getByRole('button', { name: new RegExp(`^${n} \\(`) }).click();
      // Open the jaws by keyboard, then close them on the bob again.
      const jaw = page.getByRole('slider', { name: 'Sliding jaw' });
      await jaw.focus();
      await page.keyboard.press('Shift+ArrowRight');
      await page.keyboard.press('ArrowRight');
      const lc = vernierLC(Number(n) as 20 | 50);
      const R = 19_400 + 1000 + lc;
      const r = vernierRead(R, Number(n) as 20 | 50);
      await expect.poll(() => readout(page, 'Observed reading')).toBe(`${mmText(R, 2)} mm`);
      await expect.poll(() => readout(page, 'Vernier division that coincides')).toBe(String(r.vsc));
      // The hint lights the coinciding line, and in the magnifier it meets the lit main-scale mark exactly.
      await page.getByLabel(/Hint: mark the line that coincides/).check();
      const lit = await litLines(page, 1);
      expect(lit.length).toBe(2);
      expect(lit[0].x).toBeCloseTo(lit[1].x, 6);
      await expect(page.locator('.measure-lens figcaption').nth(1)).toHaveText(`Division ${r.vsc} coincides`);
      await page.getByLabel(/Hint: mark the line that coincides/).uncheck();
      await page.getByRole('button', { name: 'Close on the object' }).click();
      await expect.poll(() => readout(page, 'Observed reading')).toBe('19.40 mm');
    }
    // Dragging the jaw opens it; it never closes through the bob.
    const box = (await page.locator('.measure-figure').first().boundingBox())!;
    const handle = page.getByRole('slider', { name: 'Sliding jaw' });
    const hb = (await handle.boundingBox())!;
    await page.mouse.move(hb.x + 30, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + 30 + box.width * 0.1, hb.y + hb.height / 2, { steps: 8 });
    await page.mouse.up();
    const opened = await readout(page, 'Observed reading');
    expect(Number(opened.replace(' mm', ''))).toBeGreaterThan(19.4);
    const hb2 = (await handle.boundingBox())!;
    await page.mouse.move(hb2.x + 30, hb2.y + hb2.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb2.x - 200, hb2.y + hb2.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => readout(page, 'Observed reading')).toBe('19.40 mm');
    expect(problems).toEqual([]);
  });

  test('reads a negative zero error and corrects for it; the link keeps it through a reload', async ({ page }) => {
    await page.goto('/');
    await openRoute(page, 'tools/vernier');
    await page.getByRole('button', { name: 'Negative zero error' }).click();
    await expect.poll(() => readout(page, 'Zero error')).toBe('−0.3 mm');
    // Jaws closed, nothing in them: the vernier zero is left of the main zero and division 7 coincides.
    await expect.poll(() => readout(page, 'Vernier division that coincides')).toBe('7');
    await expect.poll(() => readout(page, 'Main scale reading')).toBe('−1 mm');
    await page.getByRole('button', { name: 'Put the object in' }).click();
    await page.getByRole('button', { name: 'Close on the object' }).click();
    await expect.poll(() => readout(page, 'Observed reading')).toBe('19.1 mm');
    await expect.poll(() => readout(page, 'Corrected reading')).toBe('19.4 mm');
    await expect.poll(() => page.url()).toContain('vze=negative');
    await page.reload();
    await expect.poll(() => readout(page, 'Corrected reading')).toBe('19.4 mm');
    await expect.poll(() => readout(page, 'Observed reading')).toBe('19.1 mm');
    // Reset goes back to the first visit.
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect.poll(() => readout(page, 'Zero error')).toBe('0.0 mm');
  });

  test('Practice checks each step and says which one is wrong', async ({ page }) => {
    await page.goto('/');
    const seed = 4242;
    await openRoute(page, `tools/vernier?mode=practice&seed=${seed}&vn=20`);
    const setup = vernierSetup(seed, 20);
    const lc = vernierLC(20);
    const places = decimalsFor(lc);
    // Read the zero error: object out, jaws closed.
    await page.getByRole('button', { name: 'Take the object out' }).click();
    await page.getByRole('button', { name: 'Close the jaws' }).click();
    await page.getByRole('button', { name: 'Put the object in' }).click();
    await page.getByRole('button', { name: 'Close on the object' }).click();
    const R = setup.size + setup.zero;
    const r = vernierRead(R, 20);
    const z = vernierZero(setup.zero, 20).value;
    // A wrong sign on the zero error, and the wrong division.
    await page.getByRole('textbox', { name: 'Zero error', exact: true }).fill(setup.zero === 0 ? '0.05' : mmText(-z, places));
    await page.getByLabel('Main scale reading (MSR)').fill(String(r.msr));
    await page.getByLabel('Vernier division that coincides (VSC)').fill(String((r.vsc + 3) % 20));
    await page.getByLabel('Corrected reading').fill(mmText(setup.size, places));
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('#pr-zero-v')).toContainText(setup.zero === 0 ? 'Zero error: not' : 'the sign is wrong');
    await expect(page.locator('#pr-main-v')).toContainText('right');
    await expect(page.locator('#pr-div-v')).toContainText(`Line ${r.vsc} is the one`);
    await expect(page.locator('#pr-final-v')).toContainText('right');
    // Now all right.
    await page.getByRole('textbox', { name: 'Zero error', exact: true }).fill(mmText(z, places));
    await page.getByLabel('Vernier division that coincides (VSC)').fill(String(r.vsc));
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('.measure-summary')).toContainText('All four right');
    // The working now shows the reading.
    await page.locator('.sim-working summary').click();
    await expect(page.locator('.sim-working')).toContainText('Corrected');
  });

  test('Exam marks the observation table, and the volume to the right figures', async ({ page }) => {
    await page.goto('/');
    const seed = 777;
    await openRoute(page, `tools/vernier?mode=exam&seed=${seed}`);
    const setup = vernierSetup(seed, 10, 'sphere');
    const lc = vernierLC(10);
    for (let i = 0; i < 4; i++) {
      const r = vernierRead(setup.places[i] + setup.zero, 10);
      await page.getByLabel(`Reading ${i + 1}: MSR (mm)`).fill(String(r.msr));
      await page.getByLabel(`Reading ${i + 1}: VSC`).fill(String(r.vsc));
      await page.getByLabel(`Reading ${i + 1}: observed reading in mm`).fill(mmText(setup.places[i] + setup.zero, 1));
    }
    const mean = setup.places.reduce((a, b) => a + b, 0) / 4 + setup.zero;
    await page.getByLabel('Mean observed reading (mm)').fill(mmText(mean, 1));
    await page.getByLabel('Zero error, with its sign (mm)').fill(mmText(setup.zero, 1));
    await page.getByLabel(/Corrected diameter of the sphere/).fill(mmText(setup.size, 1));
    const d = setup.size / 10_000;
    const sf = mmText(setup.size, 1).replace('.', '').replace(/^0+/, '').length;
    const V = (Math.PI * d ** 3) / 6;
    const p = Math.floor(Math.log10(V));
    await page.getByLabel(/Volume, V/).fill(V.toFixed(Math.max(0, sf - 1 - p)));
    await page.getByRole('button', { name: 'Mark my table' }).click();
    await expect(page.locator('.measure-summary')).toHaveText('16 of 16 marks. Full marks.');
    // A reading not written to the least count is marked wrong, and shows how it should be written.
    await page.getByLabel('Reading 1: observed reading in mm').fill(String((setup.places[0] + setup.zero) / 1000) + '0');
    await page.getByRole('button', { name: 'Mark my table' }).click();
    await expect(page.locator('.measure-summary')).toContainText('15 of 16 marks');
    void lc;
  });
});

test.describe('the screw gauge', () => {
  test('closes with the ratchet, shows backlash, and reads by keyboard', async ({ page }) => {
    const problems = watchProblems(page);
    await page.goto('/');
    await openRoute(page, 'tools/vernier?tab=screw');
    await expect(page.getByRole('tab', { name: 'Screw gauge' })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => readout(page, 'Observed reading')).toBe('0.82 mm');
    await expect.poll(() => readout(page, 'Circular division on the line')).toBe('32');
    await expect(page.locator('.measure-status').first()).toContainText('The ratchet clicks');
    // Open two divisions by keyboard: the play is taken up first, so the gap is unchanged and the warning shows.
    await page.getByRole('slider', { name: 'Thimble' }).focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => readout(page, 'Observed reading')).toBe('0.84 mm');
    await expect(page.locator('.measure-warn')).toContainText('2 divisions of play');
    // The ratchet closes back onto the wire: the reading is the wire again.
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await expect.poll(() => readout(page, 'Observed reading')).toBe('0.82 mm');
    await expect(page.locator('.measure-warn')).toHaveCount(0);
    // A positive zero error: the circular zero below the line.
    await page.getByRole('button', { name: 'Positive zero error' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    const z = screwZero(40, 500, 50);
    await expect.poll(() => readout(page, 'Zero error')).toBe(`+${mmText(z.value, 2)} mm`);
    await expect.poll(() => readout(page, 'Circular division on the line')).toBe(String(z.onLine));
    await page.getByRole('button', { name: 'Put the object in' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await page.getByRole('button', { name: 'Ratchet: close one turn' }).click();
    await expect.poll(() => readout(page, 'Observed reading')).toBe('0.86 mm');
    await expect.poll(() => readout(page, 'Corrected reading')).toBe('0.82 mm');
    // 100 divisions, pitch 0.5 mm: the least count is 0.005 mm.
    await page.getByRole('button', { name: '100', exact: true }).click();
    await expect.poll(() => readout(page, 'Least count')).toBe('0.005 mm');
    expect(problems).toEqual([]);
  });

  test('Exam marks the wire table and the percentage error in its area', async ({ page }) => {
    await page.goto('/');
    const seed = 31;
    await openRoute(page, `tools/vernier?tab=screw&mode=exam&seed=${seed}`);
    const setup = screwSetup(seed, 500, 50, 'wire');
    const lc = screwLC(500, 50);
    for (let i = 0; i < 4; i++) {
      const r = screwRead(setup.places[i] + setup.zero, 500, 50);
      await page.getByLabel(`Reading ${i + 1}: PSR (mm)`).fill(mmText(r.psr, 1));
      await page.getByLabel(`Reading ${i + 1}: CSR`).fill(String(r.csr));
      await page.getByLabel(`Reading ${i + 1}: observed reading in mm`).fill(mmText(setup.places[i] + setup.zero, 2));
    }
    await page.getByLabel('Mean observed reading (mm)').fill(mmText(setup.size + setup.zero, 2));
    await page.getByLabel('Zero error, with its sign (mm)').fill(mmText(setup.zero, 2));
    await page.getByLabel(/Corrected diameter of the wire/).fill(mmText(setup.size, 2));
    const pct = ((2 * lc) / setup.size) * 100;
    const p = Math.floor(Math.log10(pct));
    await page.getByLabel(/Percentage error in the area/).fill(pct.toFixed(Math.max(0, 2 - p)));
    await page.getByRole('button', { name: 'Mark my table' }).click();
    await expect(page.locator('.measure-summary')).toHaveText('16 of 16 marks. Full marks.');
  });
});

for (const theme of ['paper', 'board'] as const) {
  test(`both tabs are axe clean in every mode, in the ${theme} theme`, async ({ context, page }) => {
    await setTheme(context, theme);
    await page.goto('/');
    for (const q of ['', '?mode=practice', '?mode=exam', '?tab=screw', '?tab=screw&mode=practice', '?tab=screw&mode=exam']) {
      await openRoute(page, `tools/vernier${q}`);
      await page.locator('.measure-explain summary').click();
      // The opened panel fades in; measure its colours once nothing is moving.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
      expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations, q).toEqual([]);
    }
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true });
  test('fits, and every control is at least 44 px tall', async ({ page }) => {
    await page.goto('/');
    for (const q of ['', '?mode=practice', '?tab=screw&mode=exam']) {
      await openRoute(page, `tools/vernier${q}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const small = await page.locator('.sim button:visible, .sim input:visible, .sim summary:visible, .sim [role="tab"]:visible').evaluateAll((els) =>
        els
          .filter((e) => !(e as HTMLInputElement).type || !['checkbox', 'radio'].includes((e as HTMLInputElement).type))
          .map((e) => ({ h: e.getBoundingClientRect().height, t: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40) }))
          .filter((x) => x.h > 0 && x.h < 43.5),
      );
      expect(small, q).toEqual([]);
    }
  });
});

test('the tool works offline', async ({ context, page }) => {
  await page.goto('/');
  await waitForServiceWorker(page);
  await openRoute(page, 'tools/vernier');
  await page.reload();
  await context.setOffline(true);
  await openRoute(page, 'tools/vernier?tab=screw');
  await expect.poll(() => readout(page, 'Observed reading')).toBe('0.82 mm');
  await page.getByRole('button', { name: 'Open one turn' }).click();
  await expect.poll(() => readout(page, 'Observed reading')).toBe('1.32 mm');
  await context.setOffline(false);
});

test('dragging stays smooth with the CPU slowed four times', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await openRoute(page, 'tools/vernier?vin=0&vg=10000');
  const handle = page.getByRole('slider', { name: 'Sliding jaw' });
  await handle.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; stop_: boolean };
    w.frames_ = [];
    w.stop_ = false;
    let last = performance.now();
    const tick = (t: number) => {
      w.frames_.push(t - last);
      last = t;
      if (!w.stop_) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const hb = (await handle.boundingBox())!;
  const y = hb.y + hb.height / 2;
  await page.mouse.move(hb.x + 20, y);
  await page.mouse.down();
  for (let i = 1; i <= 60; i++) await page.mouse.move(hb.x + 20 + i * 4, y);
  for (let i = 59; i >= 0; i--) await page.mouse.move(hb.x + 20 + i * 4, y);
  await page.mouse.up();
  const f = await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; stop_: boolean };
    w.stop_ = true;
    const s = w.frames_.slice(2).sort((a, b) => a - b);
    return { median: s[Math.floor(s.length / 2)], p90: s[Math.floor(s.length * 0.9)] };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`vernier drag frames at 4× slowdown: median ${f.median.toFixed(1)} ms, p90 ${f.p90.toFixed(1)} ms`);
  expect(f.median).toBeLessThan(50);
  expect(f.p90).toBeLessThan(100);
  // Back where it started.
  await expect.poll(() => readout(page, 'Observed reading')).toBe('10.0 mm');
});
