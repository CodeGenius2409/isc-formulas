// v10: the upgraded simulators in the browser. Every one passes axe in both themes at phone and desktop
// widths with no errors; under reduced motion nothing moves by itself; keyboard changes never animate;
// and dragging stays smooth with the CPU slowed four times. (The control sweep, the state tests and
// the offline test already cover every simulator.)
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openRoute, setTheme, watchProblems } from './helpers';
import { UPGRADED } from './sweep-lib';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** A few set-ups beyond each tool's first view, where the drawing changes most. */
const EXTRA = ['circuits?mode=wheatstone&S=40', 'circuits?mode=pot&pTask=internal', 'snell?iDeg=50', 'snell?view=depth', 'wave?view=standing&column=closed&n=2', 'capacitor?mode=combo&n=3&arr=parallel', 'ph?mode=dilution', 'molality?mode=dilute', 'gaslaw?mode=combined', 'adder?mode=ripple', 'complex?op=sqrt&zr=5&zi=12', 'integral?mode=between', 'kinetics?order=2', 'shm?mode=pendulum'];

async function settle(page: Page) {
  await page.waitForTimeout(400);
}

for (const width of [375, 1280]) {
  for (const theme of ['paper', 'board'] as const) {
    test(`v10 simulators at ${width}px in ${theme}: no axe violations, no errors`, async ({ browser }) => {
      test.setTimeout(600_000);
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await context.addInitScript(() => localStorage.setItem('isc-tour', 'done'));
      await setTheme(context, theme);
      const page = await context.newPage();
      const problems = watchProblems(page);
      await page.goto('/');
      const found: string[] = [];
      for (const route of [...UPGRADED, ...EXTRA]) {
        await openRoute(page, `tools/${route}`);
        await page.locator('.sim').first().waitFor();
        await settle(page);
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).include('main').analyze();
        for (const v of violations) found.push(`#/tools/${route} ${v.id} (${v.impact}): ${v.nodes[0].target.join(' ')}: ${(v.nodes[0].failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
      }
      expect(found).toEqual([]);
      expect(problems).toEqual([]);
      await context.close();
    });
  }
}

const MOVING = ['atwood', 'projectile', 'collision', 'shm', 'wave', 'wave?view=standing', 'circuits', 'bohr', 'photoelectric', 'radioactive', 'gaslaw', 'nernst', 'adder?mode=ripple'];

test('reduced motion: the v10 simulators stay still until stepped', async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  await context.addInitScript(() => localStorage.setItem('isc-tour', 'done'));
  const page = await context.newPage();
  await page.goto('/');
  const moved: string[] = [];
  for (const route of MOVING) {
    await openRoute(page, `tools/${route}`);
    await page.locator('.sim').first().waitFor();
    await page.waitForTimeout(300);
    const shot = async () => page.evaluate(() => [document.querySelector('.anim-readout')?.textContent ?? '', ...[...document.querySelectorAll('main svg')].map((s) => s.outerHTML.length + ':' + s.outerHTML.slice(0, 4000))].join('|'));
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('.toast')).length);
    const a = await shot();
    await page.waitForTimeout(1200);
    const b = await shot();
    if (a !== b) moved.push(`${route}: the drawing changed by itself`);
    if (running) moved.push(`${route}: ${running} animations running`);
    // Step still works.
    const step = page.getByRole('button', { name: 'Step', exact: true });
    if (await step.count()) {
      await step.click();
      expect(await page.locator('.anim-readout').textContent(), `${route}: Step moves the time on`).not.toBe('t = 0.00 s');
    }
  }
  expect(moved).toEqual([]);
  await context.close();
});

test('keyboard changes in the v10 simulators never animate', async ({ browser }) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => localStorage.setItem('isc-tour', 'done'));
  const page = await context.newPage();
  await page.goto('/');
  const found: string[] = [];
  for (const route of ['inclined', 'spring', 'capacitor', 'lcr', 'snell', 'ydse', 'ph', 'quadratic', 'trig', 'vectors']) {
    await openRoute(page, `tools/${route}`);
    // The page's own arrival (the working unrolling once) is over before the key.
    await page.waitForTimeout(1200);
    const slider = page.locator('main input[type=range]').first();
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    // The app's own notices (such as "ready to work offline") come in on their own time, not the key's.
    const n = await page.evaluate(
      () =>
        document.getAnimations().filter((a) => {
          const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
          return !(a as CSSAnimation).animationName?.startsWith('sim-flow') && !target?.closest('.toast') && a.playState === 'running';
        }).length,
    );
    if (n) found.push(`${route}: ${n} animations after a key`);
  }
  expect(found).toEqual([]);
  await context.close();
});

test('dragging in the v10 simulators stays smooth with the CPU slowed four times', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem('isc-tour', 'done'));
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
      return { median: f[Math.floor(f.length / 2)], p90: f[Math.floor(f.length * 0.9)] };
    });
  };
  const results: string[] = [];
  // A slider dragged while the motion plays, and the shapes dragged by hand.
  for (const route of ['projectile', 'shm', 'circuits?mode=metre', 'derivative']) {
    await openRoute(page, `tools/${route}`);
    const slider = page.locator('main input[type=range]').first();
    const box = (await slider.boundingBox())!;
    const r = await measure(async () => {
      await page.mouse.move(box.x + 4, box.y + box.height / 2);
      await page.mouse.down();
      for (let i = 0; i < 30; i++) await page.mouse.move(box.x + 4 + i * (box.width / 32), box.y + box.height / 2);
      await page.mouse.up();
    });
    results.push(`${route}: median ${r.median.toFixed(1)} ms, p90 ${r.p90.toFixed(1)} ms`);
    expect(r.median, route).toBeLessThan(50);
    expect(r.p90, route).toBeLessThan(100);
  }
  for (const route of ['complex', 'vectors', 'trig']) {
    await openRoute(page, `tools/${route}`);
    const svg = page.locator('main svg.sim-figure').first();
    const box = (await svg.boundingBox())!;
    const handle = page.locator('main svg.sim-figure circle[style*="grab"]').first();
    const h = (await handle.boundingBox())!;
    const r = await measure(async () => {
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      for (let i = 0; i < 30; i++) await page.mouse.move(h.x + h.width / 2 - i * 3, h.y + h.height / 2 + i * 2);
      await page.mouse.up();
    });
    expect(box.width).toBeGreaterThan(0);
    results.push(`${route} drag: median ${r.median.toFixed(1)} ms, p90 ${r.p90.toFixed(1)} ms`);
    expect(r.median, route).toBeLessThan(50);
    expect(r.p90, route).toBeLessThan(100);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(results.join('\n'));
});
