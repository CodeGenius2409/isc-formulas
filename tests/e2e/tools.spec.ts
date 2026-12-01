// The seven v9 tools in the browser: they open cleanly, pass axe in both themes at phone and desktop
// widths, work from the keyboard, snap under reduced motion, stay smooth while dragging on a slow
// CPU, and draw their 3D scenes the same each time.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, setTheme, watchProblems } from './helpers';

const TOOLS: { route: string; what: string }[] = [
  { route: 'tools/boolean', what: 'K-map' },
  { route: 'tools/boolean?e=F%20%3D%20AB%20%2B%20C%E2%80%B2&t=circuit', what: 'circuit' },
  { route: 'tools/matrices?op=inv&a=1,2,3;0,1,4;5,6,0', what: 'inverse' },
  { route: 'tools/lines-planes', what: '3D' },
  { route: 'tools/optics', what: 'bench' },
  { route: 'tools/optics?mode=practical', what: 'u–v practical' },
  { route: 'tools/periodic?v=ie&vals=1&anom=1&el=Cr', what: 'periodic table' },
  { route: 'tools/periodic?t=graph&g=p3&gp=ie', what: 'periodic graph' },
  { route: 'tools/periodic?t=quiz', what: 'periodic quiz' },
  { route: 'tools/titration-lab?s=kmno4-oxalic&seed=42', what: 'titration' },
  { route: 'tools/salt-analysis?n=12', what: 'salt analysis' },
  { route: 'tools/salt-analysis?mode=ion&ion=Zn', what: 'one-ion sheet' },
];

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function settle(page: Page) {
  await page.waitForTimeout(300);
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
}

for (const width of [375, 1280]) {
  for (const theme of ['paper', 'board'] as const) {
    test(`tools at ${width}px in ${theme}: no axe violations, no errors`, async ({ browser }) => {
      test.setTimeout(300_000);
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, reducedMotion: 'reduce' });
      await setTheme(context, theme);
      const page = await context.newPage();
      const problems = watchProblems(page);
      await page.goto('/');
      const found: string[] = [];
      for (const { route } of TOOLS) {
        await openRoute(page, route);
        await settle(page);
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude('.toast').analyze();
        for (const v of violations) found.push(`#/${route} ${v.id} (${v.impact}): ${v.nodes[0].target.join(' ')}: ${(v.nodes[0].failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
      }
      expect(found).toEqual([]);
      expect(problems).toEqual([]);
      await context.close();
    });
  }
}

test('the periodic table works from the keyboard and says what each cell holds', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/periodic?v=ie');
  const h = page.locator('[data-z="1"]');
  await h.focus();
  await expect(h).toHaveAccessibleName(/Hydrogen, H, atomic number 1, first ionisation enthalpy 1312 kilojoules per mole/);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-z="2"]')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-z="3"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Lithium' })).toBeVisible();
  // A blank, never a guess: helium has no electronegativity.
  await page.goto('/#/tools/periodic?v=en');
  await page.reload();
  await expect(page.locator('[data-z="2"]')).toContainText(/no reliable value/);
});

test('the optics bench moves with the arrow keys, and the readouts follow', async ({ page }) => {
  await page.goto('/');
  await openRoute(page, 'tools/optics?el=convex-lens&f=15&u=-30');
  const object = page.getByRole('slider').first();
  await object.focus();
  const before = await object.getAttribute('aria-valuenow');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(object).not.toHaveAttribute('aria-valuenow', before ?? '');
});

test('reduced motion: the tools snap, with no animations running', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  for (const route of ['tools/boolean', 'tools/matrices?op=inv&a=1,2,3;0,1,4;5,6,0', 'tools/periodic?el=Fe', 'tools/salt-analysis?n=3']) {
    await openRoute(page, route);
    await page.waitForTimeout(120);
    // Reduced motion takes away movement; colour changes and fades stay (DESIGN.md), such as the rail
    // taking the open tool's subject colour. So only an animation that moves or resizes something fails.
    const moving = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running')
        .flatMap((a) => ((a.effect as KeyframeEffect | null)?.getKeyframes() ?? []).flatMap((f) => Object.keys(f)))
        .filter((k) => /^(transform|translate|scale|rotate|top|left|right|bottom|width|height|inset|offset-?(path|distance))$/i.test(k) || k === 'd'),
    );
    expect(moving, route).toEqual([]);
  }
  await context.close();
});

test('keyboard actions in the tools never animate', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.goto('/');
  await openRoute(page, 'tools/boolean');
  const tab = page.getByRole('tab', { name: 'Truth table' });
  await tab.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(60);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !(a.effect as KeyframeEffect | null)?.pseudoElement).length);
  expect(running).toBe(0);
  await context.close();
});

test('dragging on the bench, turning the 3D view and the titration tap stay smooth with the CPU slowed four times', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  const measure = async (drag: () => Promise<void>) => {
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
    await drag();
    return page.evaluate(() => {
      const w = window as unknown as { frames_: number[]; stop_: boolean };
      w.stop_ = true;
      const f = w.frames_.slice(2).sort((a, b) => a - b);
      return { median: f[Math.floor(f.length / 2)], p90: f[Math.floor(f.length * 0.9)], n: f.length };
    });
  };

  await openRoute(page, 'tools/optics?el=convex-lens&f=15&u=-30');
  const handle = page.getByRole('slider').first();
  const box = (await handle.boundingBox())!;
  const bench = await measure(async () => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 40; i++) await page.mouse.move(box.x + box.width / 2 - i * 4, box.y + box.height / 2);
    await page.mouse.up();
  });

  await openRoute(page, 'tools/lines-planes');
  const canvas = page.locator('canvas').first();
  const c = (await canvas.boundingBox())!;
  const view = await measure(async () => {
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 40; i++) await page.mouse.move(c.x + c.width / 2 + i * 5, c.y + c.height / 2 + i);
    await page.mouse.up();
  });
  // The titration bench's tap, turned by dragging, redraws the whole apparatus.
  await openRoute(page, 'tools/titration-lab?s=kmno4-oxalic&seed=42');
  const tap = (await page.getByRole('slider', { name: /Burette tap/ }).boundingBox())!;
  const titration = await measure(async () => {
    await page.mouse.move(tap.x + tap.width / 2, tap.y + tap.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 40; i++) await page.mouse.move(tap.x + tap.width / 2 + (i % 20) * 3, tap.y + tap.height / 2 - (i % 20) * 2);
    await page.mouse.up();
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`titration tap: median ${titration.median.toFixed(1)} ms, p90 ${titration.p90.toFixed(1)} ms`);
  expect(titration.median).toBeLessThan(50);
  expect(titration.p90).toBeLessThan(100);
  console.log(`bench frames: median ${bench.median.toFixed(1)} ms, p90 ${bench.p90.toFixed(1)} ms; 3D: median ${view.median.toFixed(1)} ms, p90 ${view.p90.toFixed(1)} ms`);
  // Smooth enough to feel attached to the pointer: most frames well under a tenth of a second.
  expect(bench.median).toBeLessThan(50);
  expect(view.median).toBeLessThan(50);
  expect(bench.p90).toBeLessThan(100);
  expect(view.p90).toBeLessThan(100);
});

for (const theme of ['paper', 'board'] as const) {
  test(`3D scenes draw the same each time (${theme})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await setTheme(context, theme);
    const page = await context.newPage();
    await page.goto('/');
    const scenes: [string, string][] = [
      ['skew', 'tools/lines-planes?o=%5B%5B%22line%22%2C%22L%E2%82%81%22%2C%22r%20%3D%20(i%20%2B%202j%20%2B%20k)%20%2B%20%CE%BB(i%20%E2%88%92%20j%20%2B%20k)%22%5D%2C%5B%22line%22%2C%22L%E2%82%82%22%2C%22r%20%3D%20(2i%20%E2%88%92%20j%20%E2%88%92%20k)%20%2B%20%CE%BC(2i%20%2B%20j%20%2B%202k)%22%5D%5D&calc=sd&a=L%E2%82%81&b=L%E2%82%82&v=35,25,1.00'],
      ['image', 'tools/lines-planes?o=%5B%5B%22point%22%2C%22P%22%2C%22(1%2C%202%2C%203)%22%5D%2C%5B%22plane%22%2C%22%CF%80%22%2C%22x%20%2B%202y%20%2B%204z%20%3D%2038%22%5D%5D&calc=point-plane&a=P&b=%CF%80&v=35,25,1.00'],
    ];
    for (const [name, route] of scenes) {
      await openRoute(page, route);
      await page.waitForTimeout(500);
      await expect(page.locator('canvas').first()).toHaveScreenshot(`3d-${name}-${theme}.png`, { maxDiffPixelRatio: 0.02 });
    }
    await context.close();
  });
}

/** One file out of a .docx, which is a zip. */
function zipEntry(buffer: Buffer, name: string): string {
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  let at = buffer.readUInt32LE(end + 16);
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    const nameLength = buffer.readUInt16LE(at + 28);
    const fileName = buffer.toString('utf8', at + 46, at + 46 + nameLength);
    if (fileName === name) {
      const offset = buffer.readUInt32LE(at + 42);
      const start = offset + 30 + buffer.readUInt16LE(offset + 26) + buffer.readUInt16LE(offset + 28);
      const raw = buffer.subarray(start, start + buffer.readUInt32LE(at + 20));
      return (buffer.readUInt16LE(at + 10) === 8 ? inflateRawSync(raw) : raw).toString('utf8');
    }
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  throw new Error(`No ${name}`);
}

test('a teacher’s Word key writes tool questions in plain maths, with their Open in tool line', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('/#/generate');
  await page.locator('#gen-subject').selectOption('computerscience');
  await page.getByLabel('Class XII', { exact: true }).check();
  await page.getByTestId('chapter-picker').locator('summary').click();
  await page.getByLabel('Boolean Algebra', { exact: false }).first().check();
  await page.getByLabel('Boolean algebra and Karnaugh maps', { exact: true }).check();
  await page.getByLabel('Long answer', { exact: true }).check();
  await page.getByTestId('share-slider').locator('input[type="range"]').evaluate((el) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '100');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#gen-amount').fill('4');
  await page.getByRole('button', { name: 'Generate the questions' }).click();
  await expect(page.getByTestId('review-item').first()).toBeVisible();
  const ids = await page.getByTestId('review-item').evaluateAll((els) => els.map((e) => e.getAttribute('data-key') ?? ''));
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Word: the answer key' }).click();
  const path = info.outputPath('tool-key.docx');
  await (await waiting).saveAs(path);
  const xml = zipEntry(readFileSync(path), 'word/document.xml');
  expect(xml).not.toMatch(/\$|\\(frac|times|begin|mathrm|sqrt)/);
  if (ids.some((id) => id.includes('-tool-'))) expect(xml).toContain('Open in tool:');
});
