// Binomial expansion (v10): Pascal's triangle with row n lit and each coefficient tied to its term in
// the expansion (point at either to light the other), the general term worked for any r, and finders
// for the middle term(s), the coefficient of xᵏ and the term independent of x, for (p·xᵃ + q·xᵇ)ⁿ.
// The 2028 syllabus has positive integral n only.
import { useState } from 'react';
import { binomialTerms, middleTerms, nCr, pascal, rForPower, type BinomialTerm } from '../calc/maths';
import { ShowWorking, SimFrame, type Preset, type Step, type WorkingBlock } from '../kit/Frame';
import { sig, superscript, tex } from '../kit/num';
import { useSimState } from '../kit/state';
import { Equation, Readouts, Slider } from '../lib/ui';

const SPEC = {
  defaults: { n: 6, p: 1, a: 1, q: 1, b: 0, r: 2, k: 0 },
  limits: { n: [0, 15] as const, p: [-1000, 1000] as const, a: [-10, 10] as const, q: [-1000, 1000] as const, b: [-10, 10] as const, r: [0, 15] as const, k: [-150, 150] as const },
};
type State = typeof SPEC.defaults;

const PRESETS: Preset<State>[] = [
  { id: 'simple', label: '(x + 1)⁶', note: 'The coefficients are row 6 of Pascal’s triangle: 1, 6, 15, 20, 15, 6, 1.', values: { n: 6, p: 1, a: 1, q: 1, b: 0, r: 3, k: 3 } },
  { id: 'indep', label: 'Term free of x in (x + 1/x)¹⁰', note: 'x¹⁰⁻ʳ · x⁻ʳ = x⁰ when r = 5: the 6th term, ¹⁰C₅ = 252.', values: { n: 10, p: 1, a: 1, q: 1, b: -1, r: 5, k: 0 } },
  { id: 'coef', label: 'Coefficient of x⁷ in (2x − 3)⁹', note: 'x⁹⁻ʳ = x⁷ needs r = 2: ⁹C₂ · 2⁷ · (−3)² = 36 · 128 · 9 = 41472.', values: { n: 9, p: 2, a: 1, q: -3, b: 0, r: 2, k: 7 } },
  { id: 'middle', label: 'Middle terms of (2x − 3/x²)⁷', note: 'n = 7 is odd, so two middle terms: T₄ and T₅.', values: { n: 7, p: 2, a: 1, q: -3, b: -2, r: 3, k: -2 } },
];

/** pxᵃ written as TeX. */
function part(c: number, pow: number): string {
  const x = pow === 0 ? '' : pow === 1 ? 'x' : `x^{${pow}}`;
  if (!x) return tex(c, 6);
  if (c === 1) return x;
  if (c === -1) return `-${x}`;
  return `${tex(c, 6)}${x}`;
}

function termText(t: BinomialTerm): string {
  const c = Number.isInteger(t.coefficient) && Math.abs(t.coefficient) < 1e15 ? String(t.coefficient).replace('-', '−') : sig(t.coefficient, 4);
  if (t.power === 0) return c;
  const x = t.power === 1 ? 'x' : `x${superscript(t.power)}`;
  return c === '1' ? x : c === '−1' ? `−${x}` : `${c}${x}`;
}

function termSteps(s: State, r: number): Step[] {
  const t = binomialTerms(s.n, s.p, s.a, s.q, s.b)[r];
  return [
    { tex: `T_{${r + 1}}=\\,^{${s.n}}C_{${r}}\\,(${part(s.p, s.a)})^{${s.n - r}}\\,(${part(s.q, s.b)})^{${r}}` },
    { tex: `=${nCr(s.n, r)}\\times(${tex(s.p, 6)})^{${s.n - r}}\\times(${tex(s.q, 6)})^{${r}}\\times x^{${s.a}(${s.n - r})${s.b < 0 ? '' : '+'}${s.b}(${r})}` },
    { tex: `=${part(t.coefficient, t.power)}`, result: true },
  ];
}

function working(s: State): WorkingBlock[] {
  const blocks: WorkingBlock[] = [{ heading: `General term, r = ${s.r}`, steps: [{ tex: `T_{r+1}=\\,^nC_r\\,a^{n-r}b^r` }, ...termSteps(s, s.r)] }];
  const mids = middleTerms(s.n);
  blocks.push({ heading: mids.length === 1 ? 'Middle term' : 'Middle terms', steps: [{ say: s.n % 2 === 0 ? `n = ${s.n} is even, so there is one middle term, T${subscript(s.n / 2 + 1)}.` : `n = ${s.n} is odd, so there are two, T${subscript((s.n + 1) / 2)} and T${subscript((s.n + 3) / 2)}.` }, ...mids.flatMap((r) => termSteps(s, r))] });
  const rk = rForPower(s.n, s.a, s.b, s.k);
  const powTex = `${s.a}(${s.n}-r)${s.b < 0 ? '' : '+'}${s.b}r`;
  blocks.push({
    heading: s.k === 0 ? 'Term independent of x' : `Coefficient of x${superscript(s.k)}`,
    steps: [{ say: 'The power of x in the general term:' }, { tex: `${powTex}=${s.k}` }, ...(rk == null ? [{ say: `No whole number r from 0 to ${s.n} works, so there is no such term: the coefficient is 0.` } as Step] : [{ tex: `r=${rk}` }, ...termSteps(s, rk)])],
  });
  return blocks;
}

function ordinal(n: number): string {
  const v = n % 100;
  return n + (v > 10 && v < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}

function subscript(n: number): string {
  return String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
}

export function Binomial() {
  const [s, set, reset] = useSimState('binomial', SPEC);
  const [hot, setHot] = useState<number | null>(null);
  const n = Math.round(s.n);
  const r = Math.min(Math.round(s.r), n);
  const rows = pascal(Math.max(n, 6));
  const terms = binomialTerms(n, s.p, s.a, s.q, s.b);
  const lit = hot ?? r;
  const rk = rForPower(n, s.a, s.b, s.k);
  const expr = `(${part(s.p, s.a)}${s.q < 0 ? '' : '+'}${part(s.q, s.b)})^{${n}}`;
  return (
    <SimFrame
      id="binomial"
      state={s}
      set={set}
      reset={reset}
      presets={PRESETS}
      controls={
        <>
          <Equation latex={expr} />
          <Slider label="Power, n" value={n} min={0} max={12} step={1} typedMax={15} onChange={(v) => set({ n: Math.round(v), r: Math.min(s.r, Math.round(v)) })} />
          <Slider label="First term: coefficient p" value={s.p} min={-5} max={5} step={1} typedMin={-1000} typedMax={1000} onChange={(p) => set({ p })} />
          <Slider label="First term: power of x, a" value={s.a} min={-3} max={3} step={1} typedMin={-10} typedMax={10} onChange={(a) => set({ a: Math.round(a) })} />
          <Slider label="Second term: coefficient q" value={s.q} min={-5} max={5} step={1} typedMin={-1000} typedMax={1000} onChange={(q) => set({ q })} />
          <Slider label="Second term: power of x, b" value={s.b} min={-3} max={3} step={1} typedMin={-10} typedMax={10} onChange={(b) => set({ b: Math.round(b) })} />
          <Slider label="Term to work out: r" value={r} min={0} max={n} step={1} onChange={(v) => set({ r: Math.round(v) })} note={`T${subscript(r + 1)}, the ${ordinal(r + 1)} term`} />
          <Slider label="Find the coefficient of xᵏ: k" value={s.k} min={-12} max={12} step={1} typedMin={-150} typedMax={150} onChange={(k) => set({ k: Math.round(k) })} note="k = 0 is the term independent of x." />
          <Readouts
            items={[
              ['Number of terms', String(n + 1)],
              ['Middle term(s)', middleTerms(n).map((m) => `T${subscript(m + 1)}`).join(' and ')],
              [s.k === 0 ? 'Term free of x' : `Coefficient of x${superscript(s.k)}`, rk == null ? 'none (0)' : sig(terms[rk].coefficient, 6)],
            ]}
          />
        </>
      }
      below={<ShowWorking title="Binomial expansion" blocks={working({ ...s, n, r })} />}
    >
      <div className="pascal" role="group" aria-label="Pascal's triangle">
        {rows.map((row, i) => (
          <div key={i} className="pascal-row" data-on={i === n || undefined}>
            {row.map((c, j) =>
              i === n ? (
                <button key={j} type="button" className="pascal-cell" aria-pressed={j === r} data-hot={j === lit || undefined} onPointerEnter={() => setHot(j)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(j)} onBlur={() => setHot(null)} onClick={() => set({ r: j })} aria-label={`${n}C${j} = ${c}, the coefficient in term ${j + 1}`}>
                  {c}
                </button>
              ) : (
                <span key={j} className="pascal-cell">
                  {c}
                </span>
              ),
            )}
          </div>
        ))}
      </div>
      <h2 className="tool-subhead mt-2">The expansion</h2>
      <p className="binomial-terms" role="group" aria-label="The expansion, term by term">
        {terms.map((t, i) => (
          <span key={i}>
            {i > 0 && (t.coefficient < 0 ? ' ' : ' + ')}
            <button type="button" className="binomial-term" aria-pressed={i === r} data-hot={i === lit || undefined} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(i)} onBlur={() => setHot(null)} onClick={() => set({ r: i })} aria-label={`Term ${i + 1}: ${termText(t)}`}>
              {termText(t)}
            </button>
          </span>
        ))}
      </p>
      <p className="slider-note">Point at a coefficient in row {n} or a term to see the other; choose one to work it out.</p>
    </SimFrame>
  );
}

export default Binomial;
