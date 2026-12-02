// The controls of a tool page, and a fingerprint of what the reader sees: shared by the control sweep
// and the state tests.
import type { Page } from '@playwright/test';

export const STUDY = ['boolean', 'baseconv', 'matrices', 'lines-planes', 'optics', 'periodic', 'titration-lab', 'salt-analysis'];

/** The v10 simulators: upgraded to keep their set-up in the address, with Copy link and Reset. */
export const UPGRADED = [
  'atwood', 'inclined', 'collision', 'projectile', 'spring', 'shm', 'wave', 'circuits', 'capacitor', 'lcr', 'snell', 'ydse', 'bohr', 'photoelectric', 'radioactive',
  'ph', 'molality', 'titration', 'gaslaw', 'equilibrium', 'kinetics', 'arrhenius', 'nernst',
  'binomial', 'binomialprob', 'quadratic', 'complex', 'trig', 'combinatorics', 'derivative', 'integral', 'limits', 'vectors', 'plotter',
  'logic', 'adder',
];

/** Controls that act outside the page, or are checked by their own tests (Reset, in the state tests). */
export const SKIP = /download|print|word|export|reset|start again|new salt|copy link|copy working|copied|share|save picture|install/i;

export type Mode = 'mouse' | 'touch' | 'key';

/** A hash of what the reader can see and use: text, values, states, drawings, and the address. */
export function fingerprint(page: Page): Promise<string> {
  return page.evaluate(() => {
    const hash = (s: string) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
      return (h >>> 0).toString(36);
    };
    const parts: string[] = [location.hash, document.body.innerText];
    for (const el of document.querySelectorAll<HTMLInputElement>('input, select, textarea')) parts.push(el.type === 'checkbox' || el.type === 'radio' ? String(el.checked) : el.value);
    for (const el of document.querySelectorAll('[aria-pressed], [aria-selected], [aria-checked], [aria-expanded], [aria-valuenow], [aria-current], details'))
      parts.push(['aria-pressed', 'aria-selected', 'aria-checked', 'aria-expanded', 'aria-valuenow', 'aria-current', 'open'].map((a) => el.getAttribute(a)).join());
    for (const s of document.querySelectorAll('main svg')) parts.push(hash(s.outerHTML));
    for (const c of document.querySelectorAll('main canvas')) {
      try {
        parts.push(hash((c as HTMLCanvasElement).toDataURL()));
      } catch {
        parts.push('canvas');
      }
    }
    parts.push(document.activeElement?.closest('dialog,[role=dialog]') ? 'dialog' : '');
    return hash(parts.join('\u0001'));
  });
}

/** The controls in the tool, each with a key that stays the same while the page changes around it. */
export function controls(page: Page): Promise<{ key: string; index: number; why: string | null }[]> {
  return page.evaluate((skip) => {
    const re = new RegExp(skip, 'i');
    const out: { key: string; index: number; why: string | null }[] = [];
    const seen = new Map<string, number>();
    const all = [...document.querySelectorAll<HTMLElement>('main button, main [role=tab], main [role=switch], main [role=slider], main input[type=range], main input[type=checkbox], main input[type=radio], main select, main summary')];
    all.forEach((el, index) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const hiddenInput = el.tagName === 'INPUT' && (el.classList.contains('sr-only') || style.opacity === '0');
      if ((!box.width || !box.height || style.visibility === 'hidden') && !hiddenInput) return;
      if (el.closest('[hidden], [inert]')) return;
      // Inside a closed <details> (not its summary): Chromium still gives it a box, but it isn't shown.
      const fold = el.closest('details');
      if (fold && !fold.open && !el.closest('summary')) return;
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? (el as HTMLInputElement).name ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
      const label = el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim() ?? '' : el.closest('label')?.textContent?.trim().slice(0, 50) ?? '';
      // A slider's or a readout's label shows its value, which changes as it is used: leave numbers out.
      const shown = el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.getAttribute('role') === 'slider' ? (name || label).replace(/[\d.,−\-+°]+/g, '').trim() : name || label;
      const base = `${el.tagName.toLowerCase()}[${el.getAttribute('role') ?? (el as HTMLInputElement).type ?? ''}] ${shown}`;
      if (re.test(name)) return;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      // Already the chosen one: pressing it again is meant to do nothing.
      let why: string | null = null;
      if (el.getAttribute('aria-pressed') === 'true' && el.closest('[role=group], .seg')) why = 'chosen';
      if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'true' || el.getAttribute('aria-current') === 'page') why = 'chosen';
      if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true' && !el.title && !el.getAttribute('aria-describedby')) why = why ?? 'disabled';
      out.push({ key: `${base} #${n}`, index, why });
    });
    return out;
  }, SKIP.source);
}

export async function use(page: Page, index: number, mode: Mode): Promise<void> {
  const el = page.locator('main button, main [role=tab], main [role=switch], main [role=slider], main input[type=range], main input[type=checkbox], main input[type=radio], main select, main summary').nth(index);
  const tag = await el.evaluate((e) => `${e.tagName}:${(e as HTMLInputElement).type ?? ''}:${e.getAttribute('role') ?? ''}`);
  if (tag.startsWith('SELECT')) {
    const options = await el.locator('option').evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, s: (o as HTMLOptionElement).selected, d: (o as HTMLOptionElement).disabled })));
    const next = options.find((o) => !o.s && !o.d);
    if (next) await el.selectOption(next.v);
    return;
  }
  if (tag.includes('range') || tag.endsWith(':slider')) {
    // Moved two steps up, or down when it is already at the top.
    const atTop = await el.evaluate((e) => {
      const now = Number(e.getAttribute('aria-valuenow') ?? (e as HTMLInputElement).value);
      const max = Number(e.getAttribute('aria-valuemax') ?? (e as HTMLInputElement).max);
      return Number.isFinite(max) && now >= max;
    });
    await el.focus();
    await page.keyboard.press(atTop ? 'ArrowLeft' : 'ArrowRight');
    await page.keyboard.press(atTop ? 'ArrowLeft' : 'ArrowRight');
    return;
  }
  if (mode === 'key') {
    await el.focus();
    await page.keyboard.press(tag.includes('checkbox') || tag.includes('radio') ? 'Space' : 'Enter');
    return;
  }
  const hiddenInput = await el.evaluate((e) => e.tagName === 'INPUT' && (e.classList.contains('sr-only') || getComputedStyle(e).opacity === '0'));
  if (hiddenInput) {
    await el.evaluate((e) => (e.closest('label') ?? e).dispatchEvent(new MouseEvent('click', { bubbles: true })));
    return;
  }
  await el.scrollIntoViewIfNeeded();
  if (mode === 'touch') await el.tap({ force: true, timeout: 5_000 });
  else await el.click({ force: true, timeout: 5_000 });
}

/** What a link or a reload must bring back: every value and choice in the tool, and its text. */
export function stateOf(page: Page): Promise<string> {
  return page.evaluate(() => {
    const main = document.querySelector('main')!;
    const parts: string[] = [];
    for (const el of main.querySelectorAll<HTMLInputElement>('input, select, textarea')) parts.push(`${(el.id && !/^[_:«]r/.test(el.id) ? el.id : '') || el.name || el.getAttribute('aria-label') || (el.labels?.[0]?.textContent ?? '').replace(/[\d.]+/g, '').trim() || el.type}=${el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value}`);
    for (const el of main.querySelectorAll('[aria-pressed=true], [aria-selected=true]')) parts.push(`on:${(el.textContent ?? '').trim().slice(0, 40)}`);
    const copy = main.cloneNode(true) as HTMLElement;
    // Announcements, the Copy link tick and one-time tips come and go; they aren't state.
    copy.querySelectorAll('[aria-live], [role=status], [role=alert], .toast, .sr-only, .tip').forEach((n) => n.remove());
    parts.push(copy.textContent!.replace(/\s+/g, ' '));
    return parts.join('\n');
  });
}
