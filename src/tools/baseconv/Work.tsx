// The working, drawn as a student writes it: the division ladder with its arrow reading upwards, the
// multiplication table reading downwards, digits under their place values, bits in groups with the
// padding zeros pale. Each block is a step; "Step through" shows them one at a time.
import { ChevronLeft, ChevronRight, ListChecks } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Math as MathTex } from '../../components/Math';
import { stepsReveal } from '../../lib/motion-kit';
import { CopyWorking, type Step } from '../shared/Working';
import { decimalText, DIGITS, type FracRow } from './numbers';
import { blockText, digitName, expandCols, placeValueText, productValue, type Block, type Working } from './working';

export function workingSteps(w: Working): Step[] {
  return [...w.blocks, ...w.check].flatMap(blockText).map((text) => ({ text }));
}

/** The working's blocks in order, revealed one after another, or one per press in step-through. */
export function WorkView({ working, stepThrough, label = 'Working' }: { working: Working; stepThrough: boolean; label?: string }) {
  const blocks = useMemo(() => [...working.blocks, ...working.check], [working]);
  const key = useMemo(() => blocks.flatMap(blockText).join('|'), [blocks]);
  const [shown, setShown] = useState(1);
  const list = useRef<HTMLOListElement>(null);
  const revealFrom = useRef<number | null>(null);

  // A new working starts again from its first step.
  useEffect(() => setShown(1), [key, stepThrough]);

  // Written out line by line as it arrives; stepsReveal does nothing from the keyboard, and only fades under reduced motion.
  useEffect(() => {
    if (!list.current) return;
    if (!stepThrough) stepsReveal(Array.from(list.current.children));
  }, [key, stepThrough]);

  useEffect(() => {
    if (!stepThrough || revealFrom.current === null || !list.current) return;
    stepsReveal(Array.from(list.current.children).slice(revealFrom.current));
    revealFrom.current = null;
  }, [shown, stepThrough]);

  const count = stepThrough ? Math.min(shown, blocks.length) : blocks.length;
  const next = () => {
    revealFrom.current = count;
    setShown((s) => Math.min(blocks.length, s + 1));
  };
  const back = () => setShown((s) => Math.max(1, s - 1));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setShown((s) => Math.min(blocks.length, s + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      back();
    }
  };

  return (
    <div className="bc-work">
      <ol className="bc-steps" ref={list} aria-label={label}>
        {blocks.slice(0, count).map((b, i) => (
          <li key={`${key.length}-${i}`} className={`bc-step bc-step-${b.kind}`} data-result={(b.kind === 'math' && b.result) || undefined} data-check={i >= working.blocks.length || undefined}>
            <BlockView block={b} />
          </li>
        ))}
      </ol>
      {stepThrough && (
        <div className="bc-stepbar" onKeyDown={onKey}>
          <button type="button" className="btn btn-line" onClick={back} disabled={count <= 1}>
            <ChevronLeft size={16} aria-hidden /> Back
          </button>
          <button type="button" className="btn btn-solid" onClick={next} disabled={count >= blocks.length}>
            Next step <ChevronRight size={16} aria-hidden />
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setShown(blocks.length)} disabled={count >= blocks.length}>
            <ListChecks size={16} aria-hidden /> Show all
          </button>
          <span className="bc-stepcount" aria-live="polite">
            Step {count} of {blocks.length}
          </span>
        </div>
      )}
      <div className="tool-actions">
        <CopyWorking title={working.title} steps={workingSteps(working)} />
      </div>
    </div>
  );
}

export function BlockView({ block: b }: { block: Block }) {
  switch (b.kind) {
    case 'say':
      return <p className={b.tone === 'note' ? 'bc-note' : 'bc-say'}>{b.text}</p>;
    case 'stage':
      return <h3 className="bc-stage">{b.text}</h3>;
    case 'math':
      return (
        <p className="bc-math">
          {b.say && <span className="bc-say">{b.say} </span>}
          <span className="math-host bc-math-line">
            <MathTex latex={b.tex} />
          </span>
        </p>
      );
    case 'ladder':
      return <Ladder base={b.base} rows={b.rows} digits={b.digits} />;
    case 'mult':
      return <MultTable base={b.base} rows={b.f.rows} digits={b.f.digits} />;
    case 'expand':
      return <Expansion base={b.base} whole={b.whole} frac={b.frac} />;
    case 'groups':
      return <Groups block={b} />;
  }
}

/** Short division as it is drawn by hand: the base on the left, each quotient under a line, remainders on the right. */
function Ladder({ base, rows, digits }: { base: number; rows: { n: bigint; r: number }[]; digits: string }) {
  const said = `${rows.map((r) => `${r.n} divided by ${base} is ${r.n / BigInt(base)}, remainder ${r.r}${r.r > 9 ? `, written ${DIGITS[r.r]}` : ''}`).join('; ')}. Reading the remainders from the bottom up gives ${[...digits].join(' ')}.`;
  return (
    <figure className="bc-ladder">
      <div className="bc-scroll" tabIndex={0} role="group" aria-label={`Division ladder: ${said}`}>
        <div className="bc-ladder-grid" style={{ gridTemplateRows: `repeat(${rows.length + 1}, auto)` }} aria-hidden>
          {rows.map((r, i) => (
            <span key={i} className="bc-ladder-row">
              <span className="bc-l-base" style={{ gridRow: i + 1 }}>
                {base}
              </span>
              <span className="bc-l-n" style={{ gridRow: i + 1 }}>
                {String(r.n)}
              </span>
              <span className="bc-l-r" style={{ gridRow: i + 1 }}>
                {r.r > 9 ? (
                  <>
                    {r.r} <span className="bc-l-arrow">→</span> <b>{DIGITS[r.r]}</b>
                  </>
                ) : (
                  <b>{r.r}</b>
                )}
              </span>
            </span>
          ))}
          <span className="bc-l-n bc-l-last" style={{ gridRow: rows.length + 1 }}>
            0
          </span>
          <span className="bc-read-arrow" style={{ gridRow: `1 / span ${rows.length}` }}>
            <svg viewBox="0 0 16 100" preserveAspectRatio="none">
              <line x1="8" y1="98" x2="8" y2="4" vectorEffect="non-scaling-stroke" />
              <path d="M3 12 L8 2 L13 12" vectorEffect="non-scaling-stroke" />
            </svg>
          </span>
          <span className="bc-read-label" style={{ gridRow: `1 / span ${rows.length}` }}>
            read the remainders upwards
          </span>
        </div>
      </div>
    </figure>
  );
}

function fracShown(n: bigint, d: bigint): string {
  const t = decimalText({ neg: false, whole: 0n, num: n, den: d }, 6);
  return t.exact ? t.text : `${n}/${d}`;
}

/** Repeated multiplication: each product's whole-number part, marked, is the next digit, read downwards. */
function MultTable({ base, rows, digits }: { base: number; rows: FracRow[]; digits: string }) {
  const said = `${rows.map((r) => `${fracShown(r.num, r.den)} times ${base} is ${productLine(r, base).text}, giving ${r.digit}${r.digit > 9 ? `, written ${DIGITS[r.digit]}` : ''}`).join('; ')}. Reading the digits from the top down gives point ${[...digits].join(' ')}.`;
  return (
    <figure className="bc-mult">
      <div className="bc-scroll" tabIndex={0} role="group" aria-label={`Multiplication table: ${said}`}>
        <table className="bc-mult-table" aria-hidden>
          <tbody>
            {rows.map((r, i) => {
              const p = productLine(r, base);
              return (
                <tr key={i}>
                  <td className="bc-m-f">{fracShown(r.num, r.den)}</td>
                  <td className="bc-m-op">× {base} =</td>
                  <td className="bc-m-p">
                    <mark className="bc-carry">{p.whole}</mark>
                    {p.rest}
                  </td>
                  <td className="bc-m-d">
                    → <b>{digitName(r.digit)}</b>
                  </td>
                  {i === 0 && (
                    <td className="bc-m-arrow" rowSpan={rows.length}>
                      <svg viewBox="0 0 16 100" preserveAspectRatio="none">
                        <line x1="8" y1="2" x2="8" y2="96" vectorEffect="non-scaling-stroke" />
                        <path d="M3 88 L8 98 L13 88" vectorEffect="non-scaling-stroke" />
                      </svg>
                      <span>read the digits downwards</span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function productLine(r: FracRow, base: number): { whole: string; rest: string; text: string } {
  const p = r.num * BigInt(base);
  const whole = String(p / r.den);
  const rest = p % r.den;
  if (rest === 0n) return { whole, rest: '', text: whole };
  const t = decimalText({ neg: false, whole: 0n, num: rest, den: r.den }, 6);
  if (t.exact) return { whole, rest: t.text.slice(1), text: `${whole}${t.text.slice(1)}` };
  return { whole, rest: ` + ${rest}/${r.den}`, text: `${whole} and ${rest}/${r.den}` };
}

/** Each digit under its position and its place value, then digit × place value. */
function Expansion({ base, whole, frac }: { base: number; whole: string; frac: string | null }) {
  const cols = expandCols(whole, frac);
  const said = cols.map((c) => `digit ${c.digit}${c.value > 9 ? ` (${c.value})` : ''} at position ${c.place}, times ${base} to the power ${c.place}, is ${placeOrProduct(c, base)}`).join('; ');
  return (
    <figure className="bc-expand">
      <div className="bc-scroll" tabIndex={0} role="group" aria-label={`Place values: ${said}.`}>
        <table className="bc-expand-table" aria-hidden>
          <tbody>
            <tr className="bc-x-pos">
              <th scope="row">Position</th>
              {cols.map((c, i) => (
                <td key={i} data-point={c.place === -1 || undefined}>
                  {c.place < 0 ? `−${-c.place}` : c.place}
                </td>
              ))}
            </tr>
            <tr className="bc-x-digit">
              <th scope="row">Digit</th>
              {cols.map((c, i) => (
                <td key={i} data-point={c.place === -1 || undefined}>
                  <b>{c.digit}</b>
                  {c.value > 9 && <small> = {c.value}</small>}
                </td>
              ))}
            </tr>
            <tr className="bc-x-power">
              <th scope="row">Place value</th>
              {cols.map((c, i) => (
                <td key={i} data-point={c.place === -1 || undefined}>
                  <span className="math-host">
                    <MathTex latex={`${base}^{${c.place}}`} />
                  </span>
                  <small className="bc-x-pv">{placeValueText(base, c.place)}</small>
                </td>
              ))}
            </tr>
            <tr className="bc-x-prod">
              <th scope="row">Digit × place value</th>
              {cols.map((c, i) => (
                <td key={i} data-point={c.place === -1 || undefined} data-zero={c.value === 0 || undefined}>
                  {placeOrProduct(c, base)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function placeOrProduct(c: { digit: string; value: number; place: number }, base: number): string {
  const v = productValue(c, base);
  const t = decimalText(v, 6);
  return t.exact ? t.text : `${v.whole ? `${v.whole} ` : ''}${v.num}/${v.den}`;
}

/** Bits in groups of 3 or 4, padding zeros pale, each group's digit under it; or each digit over its bits. */
function Groups({ block: b }: { block: Extract<Block, { kind: 'groups' }> }) {
  const name = b.other === 8 ? 'octal' : 'hexadecimal';
  const all = [...b.whole.map((g) => ({ g, part: 'w' as const })), ...b.frac.map((g) => ({ g, part: 'f' as const }))];
  const said =
    b.dir === 'collect'
      ? `Bits in groups of ${b.size}: ${all.map(({ g }) => `${[...g.bits].join(' ')}${g.pad ? ` (with ${g.pad} zero${g.pad > 1 ? 's' : ''} added)` : ''} is ${name} ${g.digit}`).join('; ')}.`
      : `Each ${name} digit as ${b.size} bits: ${all.map(({ g }) => `${g.digit} is ${[...g.bits].join(' ')}`).join('; ')}.`;
  const groupView = ({ g, part }: { g: (typeof all)[number]['g']; part: 'w' | 'f' }, i: number) => {
    const bits = [...g.bits].map((bit, k) => {
      const padded = part === 'w' ? k < g.pad : k >= b.size - g.pad;
      return (
        <span key={k} className="bc-bit" data-pad={padded || undefined}>
          {bit}
        </span>
      );
    });
    const digit = (
      <span className="bc-g-digit">
        {g.digit}
        {g.digit > '9' && <small> ({DIGITS.indexOf(g.digit)})</small>}
      </span>
    );
    return (
      <span key={`${part}${i}`} className="bc-group" data-dir={b.dir}>
        {b.dir === 'collect' ? (
          <>
            <span className="bc-g-bits">{bits}</span>
            {digit}
          </>
        ) : (
          <>
            {digit}
            <span className="bc-g-bits">{bits}</span>
          </>
        )}
      </span>
    );
  };
  return (
    <figure className="bc-groups">
      <div className="bc-scroll" tabIndex={0} role="group" aria-label={said}>
        <div className="bc-groups-row" aria-hidden>
          {b.whole.map((g, i) => groupView({ g, part: 'w' }, i))}
          {b.frac.length > 0 && <span className="bc-g-point">.</span>}
          {b.frac.map((g, i) => groupView({ g, part: 'f' }, i))}
        </div>
      </div>
    </figure>
  );
}
