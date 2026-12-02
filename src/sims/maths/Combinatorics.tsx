// Permutations and combinations (v10): ⁿPᵣ and ⁿCᵣ with the factorials cancelled step by step, every
// arrangement or selection listed when there are few enough to see, and the ISC types: circular
// arrangements, letters of a word with repeats, and "at least" selections.
import { factorial, nCr, nPr } from '../calc/maths';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig } from '../kit/num';
import { useSimState } from '../kit/state';
import { Choice, Readouts, Slider, Toggle } from '../lib/ui';

const SPEC = {
  defaults: { mode: 'comb', n: 5, r: 3, flip: false, word: 'BANANA', m: 6, w: 4, k: 2 },
  choices: { mode: ['perm', 'comb', 'circular', 'word', 'atleast'] as const },
  limits: { n: [0, 30] as const, r: [0, 30] as const, m: [0, 30] as const, w: [0, 30] as const, k: [0, 30] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'comb', label: '⁵C₃: choose 3 of 5', note: 'Order doesn’t matter: ABC and CBA are the same choice, so ⁵C₃ = ⁵P₃ / 3! = 60/6 = 10.', values: { mode: 'comb', n: 5, r: 3 } },
  { id: 'perm', label: '⁵P₃: arrange 3 of 5', note: 'Order matters: 5 choices for the first place, 4 for the second, 3 for the third: 60.', values: { mode: 'perm', n: 5, r: 3 } },
  { id: 'circle', label: '6 people round a table', note: 'Fix one person’s seat to remove the rotations: (6 − 1)! = 120.', values: { mode: 'circular', n: 6, flip: false } },
  { id: 'word', label: 'Letters of BANANA', note: '6 letters with A three times and N twice: 6!/(3! 2!) = 60.', values: { mode: 'word', word: 'BANANA' } },
  { id: 'atleast', label: 'At least 2 women', note: 'A committee of 4 from 6 men and 4 women with at least 2 women: add the cases with 2, 3 and 4 women.', values: { mode: 'atleast', m: 6, w: 4, r: 4, k: 2 } },
];

const LETTERS = 'ABCDEFGH';

function product(from: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => from - i);
}

function listPerms(items: string[], r: number, cap = 120): string[] | null {
  const out: string[] = [];
  const go = (pre: string, rest: string[]) => {
    if (out.length > cap) return;
    if (pre.length === r) {
      out.push(pre);
      return;
    }
    rest.forEach((c, i) => go(pre + c, [...rest.slice(0, i), ...rest.slice(i + 1)]));
  };
  go('', items);
  return out.length > cap ? null : out;
}

function listCombs(items: string[], r: number, cap = 120): string[] | null {
  const out: string[] = [];
  const go = (start: number, pre: string) => {
    if (out.length > cap) return;
    if (pre.length === r) {
      out.push(pre);
      return;
    }
    for (let i = start; i < items.length; i++) go(i + 1, pre + items[i]);
  };
  go(0, '');
  return out.length > cap ? null : out;
}

function counts(word: string): [string, number][] {
  const m = new Map<string, number>();
  for (const c of word.toUpperCase().replace(/[^A-Z]/g, '')) m.set(c, (m.get(c) ?? 0) + 1);
  return [...m.entries()];
}

function working(s: State): { blocks: WorkingBlock[]; total: number } {
  const n = Math.round(s.n);
  const r = Math.min(Math.round(s.r), n);
  if (s.mode === 'perm') {
    const total = nPr(n, r);
    return {
      total,
      blocks: [{ heading: `${sup(n)}P${sub(r)}`, steps: [{ tex: `^{${n}}P_{${r}}=\\frac{${n}!}{(${n}-${r})!}=\\frac{${n}!}{${n - r}!}` }, ...(r > 0 ? [{ tex: `=\\frac{${product(n, r).join('\\times')}${n - r > 0 ? `\\times${n - r}!` : ''}}{${n - r}!}=${product(n, r).join('\\times')}` } as Step] : []), { tex: `=${total}`, result: true }] }],
    };
  }
  if (s.mode === 'comb') {
    const total = nCr(n, r);
    const k = Math.min(r, n - r);
    return {
      total,
      blocks: [
        {
          heading: `${sup(n)}C${sub(r)}`,
          steps: [
            { tex: `^{${n}}C_{${r}}=\\frac{${n}!}{${r}!\\,(${n}-${r})!}` },
            ...(k > 0 ? [{ say: `Cancel the larger factorial, ${Math.max(r, n - r)}!, from the top:` } as Step, { tex: `=\\frac{${product(n, k).join('\\times')}}{${product(k, k).join('\\times')}}=\\frac{${nPr(n, k)}}{${factorial(k)}}` } as Step] : []),
            { tex: `=${total}`, result: true },
            { say: `Choosing ${r} is the same as leaving out ${n - r}: ⁿCᵣ = ⁿCₙ₋ᵣ.` },
          ],
        },
      ],
    };
  }
  if (s.mode === 'circular') {
    const base = factorial(Math.max(n - 1, 0));
    const total = s.flip ? (n > 2 ? base / 2 : 1) : base;
    return {
      total,
      blocks: [{ heading: 'Circular arrangement', steps: [{ say: `Seating ${n} round a circle: turning everyone one seat round gives the same arrangement, so fix one and arrange the other ${n - 1}.` }, { tex: `(${n}-1)!=${n - 1}!=${base}` }, ...(s.flip ? [{ say: 'A necklace or garland can also be turned over, so clockwise and anticlockwise are the same: halve it.' } as Step, { tex: `\\frac{(${n}-1)!}{2}=${total}` } as Step] : []), { tex: `=${total}`, result: true }] }],
    };
  }
  if (s.mode === 'word') {
    const c = counts(s.word);
    const len = c.reduce((a, [, v]) => a + v, 0);
    const reps = c.filter(([, v]) => v > 1);
    const total = factorial(len) / reps.reduce((a, [, v]) => a * factorial(v), 1);
    return {
      total,
      blocks: [{ heading: 'Letters with repeats', steps: [{ say: `${len} letters: ${c.map(([l, v]) => `${l}${v > 1 ? ` ×${v}` : ''}`).join(', ')}. Swapping identical letters gives nothing new, so divide by their arrangements:` }, { tex: `\\frac{${len}!}{${reps.map(([, v]) => `${v}!`).join('\\,') || '1'}}=\\frac{${factorial(len)}}{${reps.reduce((a, [, v]) => a * factorial(v), 1)}}=${total}`, result: true }] }],
    };
  }
  // At least k women in a committee of r from m men and w women.
  const steps: Step[] = [{ say: `Add the cases with ${s.k}, ${s.k + 1}, … women (the rest men):` }];
  let total = 0;
  const parts: string[] = [];
  for (let i = s.k; i <= Math.min(s.w, s.r); i++) {
    if (s.r - i > s.m) continue;
    const v = nCr(s.w, i) * nCr(s.m, s.r - i);
    total += v;
    parts.push(String(v));
    steps.push({ tex: `${i}\\ \\text{women}:\\ ^{${s.w}}C_{${i}}\\times\\,^{${s.m}}C_{${s.r - i}}=${nCr(s.w, i)}\\times${nCr(s.m, s.r - i)}=${v}` });
  }
  steps.push({ tex: `\\text{Total}=${parts.join('+') || '0'}=${total}`, result: true });
  return { total, blocks: [{ heading: 'At least', steps }] };
}

const sup = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
const sub = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);

export function Combinatorics() {
  const [s, set, reset] = useSimState('combinatorics', SPEC);
  const n = Math.round(s.n);
  const r = Math.min(Math.round(s.r), n);
  const { blocks, total } = working(s);
  let list: string[] | null = null;
  if (s.mode === 'perm' && n <= 6) list = listPerms(LETTERS.slice(0, n).split(''), r);
  if (s.mode === 'comb' && n <= 8) list = listCombs(LETTERS.slice(0, n).split(''), r);
  if (s.mode === 'word') {
    const letters = s.word.toUpperCase().replace(/[^A-Z]/g, '').split('');
    if (letters.length <= 6) list = [...new Set(listPerms(letters, letters.length, 800) ?? [])];
    if (list && list.length > 120) list = null;
  }
  return (
    <SimFrame
      id="combinatorics"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Choice label="Count" value={s.mode} onChange={(mode) => set({ mode })} options={[{ id: 'perm', label: 'Arrangements ⁿPᵣ' }, { id: 'comb', label: 'Selections ⁿCᵣ' }, { id: 'circular', label: 'Round a circle' }, { id: 'word', label: 'Letters of a word' }, { id: 'atleast', label: 'At least' }]} />
          {(s.mode === 'perm' || s.mode === 'comb' || s.mode === 'circular') && <Slider label="n" value={n} min={0} max={12} step={1} typedMax={30} onChange={(v) => set({ n: Math.round(v) })} />}
          {(s.mode === 'perm' || s.mode === 'comb') && <Slider label="r" value={r} min={0} max={n} step={1} onChange={(v) => set({ r: Math.round(v) })} />}
          {s.mode === 'circular' && <Toggle label="Can be turned over (a necklace or garland)" checked={s.flip} onChange={(flip) => set({ flip })} />}
          {s.mode === 'word' && (
            <div>
              <label className="lbl" htmlFor="comb-word">
                Word
              </label>
              <input id="comb-word" className="field" value={s.word} maxLength={12} autoComplete="off" spellCheck={false} onChange={(e) => set({ word: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 12) || 'A' })} />
            </div>
          )}
          {s.mode === 'atleast' && (
            <>
              <Slider label="Men, m" value={s.m} min={0} max={12} step={1} typedMax={30} onChange={(m) => set({ m: Math.round(m) })} />
              <Slider label="Women, w" value={s.w} min={0} max={12} step={1} typedMax={30} onChange={(w) => set({ w: Math.round(w) })} />
              <Slider label="Committee size, r" value={s.r} min={0} max={s.m + s.w} step={1} onChange={(v) => set({ r: Math.round(v) })} />
              <Slider label="At least this many women, k" value={s.k} min={0} max={Math.min(s.w, s.r)} step={1} onChange={(k) => set({ k: Math.round(k) })} />
            </>
          )}
          <Readouts items={[['Number of ways', total.toLocaleString('en-IN')]]} />
        </>
      }
      below={<ShowWorking title="Counting" blocks={blocks} />}
    >
      {list ? (
        <div>
          <h2 className="tool-subhead">{s.mode === 'comb' ? `All ${list.length} selections` : `All ${list.length} arrangements`}</h2>
          <ul className="count-list" aria-label={`All ${list.length}`}>
            {list.map((x) => (
              <li key={x}>{x || '∅'}</li>
            ))}
          </ul>
          {s.mode === 'perm' && r > 1 && <p className="slider-note">Each selection appears {factorial(r)} times in some order: that is why ⁿCᵣ = ⁿPᵣ / r!.</p>}
        </div>
      ) : (
        <p className="slider-note">{s.mode === 'circular' ? `With ${n} round a circle there are ${sig(total, 6)} arrangements.` : 'Too many to list; the working counts them.'}</p>
      )}
      {s.mode === 'circular' && n >= 2 && n <= 8 && (
        <svg className="sim-figure" viewBox="0 0 240 240" role="img" aria-label={`${n} seats round a table; seat A is fixed.`} style={{ maxWidth: '16rem' }}>
          <circle cx={120} cy={120} r={70} fill="none" stroke="var(--ink-2)" strokeWidth={1.5} />
          {Array.from({ length: n }, (_, i) => {
            const a = (i / n) * 2 * Math.PI - Math.PI / 2;
            return (
              <g key={i}>
                <circle cx={120 + 90 * Math.cos(a)} cy={120 + 90 * Math.sin(a)} r={14} fill="var(--paper)" stroke={i === 0 ? 'var(--accent)' : 'var(--ink-3)'} strokeWidth={i === 0 ? 2 : 1.25} />
                <text x={120 + 90 * Math.cos(a)} y={124 + 90 * Math.sin(a)} textAnchor="middle" fontSize={12} fill="var(--ink)">
                  {LETTERS[i]}
                </text>
              </g>
            );
          })}
          <text x={120} y={124} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
            A fixed
          </text>
        </svg>
      )}
    </SimFrame>
  );
}

export default Combinatorics;
