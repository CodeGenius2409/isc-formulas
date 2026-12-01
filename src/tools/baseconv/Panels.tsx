// The converter's other panels: the place-value chart, arithmetic with carries and borrows, the
// complements, character codes, the common mistakes and the quick reference.
import { AlertTriangle, Printer } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Math as MathTex } from '../../components/Math';
import { Choice, Toggle } from '../../sims/lib/ui';
import { BeyondSyllabus } from '../shared/ui';
import { add, multiply, negative, signedAdd, signedRange, subtract, subtractByComplement, type Aligned, type PlusOne, type Sum } from './arith';
import type { ArithOp, CompMode, State } from './link';
import { baseName, BaseName, DIGITS, makeNum, parseNumber, sameNum, subscript, valueOf, wholeToBase, written, type Num } from './numbers';

type Set = <K extends keyof State>(key: K, value: State[K]) => void;

const sup = (n: number) => [...String(n)].map((c) => ({ '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' })[c as '0']).join('');

// ---- Place-value chart

const FRACTION_LABELS = ['½', '¼', '⅛'];

/** A row of bit switches under their place values. Tapping one flips it; arrow keys move, Space flips. */
export function BitChart({ value, width, fraction, onWidth, onFraction, onChange }: { value: Num | null; width: number; fraction: boolean; onWidth: (w: number) => void; onFraction: (v: boolean) => void; onChange: (v: Num) => void }) {
  const whole = value ? value.whole : 0n;
  const wholeBits = whole.toString(2);
  const tooBig = wholeBits.length > width;
  const bits = [...wholeBits.padStart(width, '0').slice(-width)].map(Number);
  // The fraction in eighths, as far as three places reach.
  const eighths = value && value.num !== 0n ? Number((value.num * 8n) / value.den) : 0;
  const fracExact = !value || value.num === 0n || (value.num * 8n) % value.den === 0n;
  const fbits = fraction ? [...eighths.toString(2).padStart(3, '0')].map(Number) : [];
  const all = [...bits, ...fbits];
  const [focus, setFocus] = useState(0);
  const group = useRef<HTMLDivElement>(null);

  const flip = (i: number) => {
    const next = [...all];
    next[i] = next[i] ? 0 : 1;
    const w = BigInt(`0b${next.slice(0, width).join('') || '0'}`);
    const f = fraction ? Number(`0b${next.slice(width).join('')}`) : 0;
    onChange(makeNum(false, w, BigInt(f), 8n));
  };
  const move = (e: KeyboardEvent) => {
    let to = -1;
    if (e.key === 'ArrowRight') to = Math.min(all.length - 1, focus + 1);
    if (e.key === 'ArrowLeft') to = Math.max(0, focus - 1);
    if (e.key === 'Home') to = 0;
    if (e.key === 'End') to = all.length - 1;
    if (to < 0) return;
    e.preventDefault();
    setFocus(to);
    group.current?.querySelectorAll<HTMLButtonElement>('button')[to]?.focus();
  };

  const places = all.map((_, i) => (i < width ? width - 1 - i : -(i - width + 1)));
  const on = places.filter((_, i) => all[i]);
  const placeValue = (p: number) => (p >= 0 ? String(2 ** p) : FRACTION_LABELS[-p - 1]);
  const v = makeNum(false, BigInt(`0b${bits.join('') || '0'}`), BigInt(fraction ? eighths : 0), 8n);
  const decimal = written(v, 10, 6);

  return (
    <div className="bc-chart">
      <div className="bc-chart-opts">
        <Choice label="Bits" value={String(width) as '4' | '8' | '12' | '16'} onChange={(w) => onWidth(Number(w))} options={(['4', '8', '12', '16'] as const).map((w) => ({ id: w, label: `${w} bits` }))} />
        <Toggle label="Fraction places (½, ¼, ⅛)" checked={fraction} onChange={onFraction} />
      </div>
      <div className="bc-scroll bc-bits-wrap" tabIndex={-1}>
        <div className="bc-bits" role="group" aria-label={`Bits of the number, ${width} whole${fraction ? ' and 3 fraction' : ''} places. Arrow keys move, Space flips a bit.`} ref={group} onKeyDown={move}>
          {all.map((bit, i) => {
            const p = places[i];
            return (
              <span key={i} className="bc-bitcell" data-point={p === -1 || undefined} data-nibble={p >= 0 && p % 4 === 3 && i > 0 ? true : undefined}>
                <span className="bc-place" aria-hidden>
                  <span className="bc-place-v">{placeValue(p)}</span>
                  <span className="bc-place-p">2{sup(p)}</span>
                </span>
                <button
                  type="button"
                  className="bc-bitbtn"
                  aria-pressed={bit === 1}
                  aria-label={`Bit for ${placeValue(p)}`}
                  tabIndex={i === focus ? 0 : -1}
                  onFocus={() => setFocus(i)}
                  onClick={() => flip(i)}
                >
                  {bit}
                </button>
              </span>
            );
          })}
        </div>
      </div>
      <p className="bc-chart-sum math-host" aria-live="polite">
        <MathTex latex={on.length ? `${on.map((p) => (p >= 0 ? String(2 ** p) : `\\tfrac{1}{${2 ** -p}}`)).join('+')}=${decimal}` : '0'} />
      </p>
      <dl className="bc-readouts">
        {[2, 8, 10, 16].map((b) => (
          <div key={b}>
            <dt>{BaseName(b)}</dt>
            <dd className="num">{written(v, b, 6)}</dd>
          </div>
        ))}
      </dl>
      {!fraction && value && value.num !== 0n && <p className="bc-note">The chart shows the whole part. Turn on fraction places to see ½, ¼ and ⅛ too.</p>}
      {tooBig && <p className="bc-note">The number needs {wholeBits.length} bits, so only its lowest {width} are shown. Choose more bits to see it all.</p>}
      {fraction && !fracExact && <p className="bc-note">Its fraction needs more than three places; the chart shows the nearest eighths below it.</p>}
      {value?.neg && <p className="bc-note">The chart shows the size of the number; its minus sign isn’t a bit here. See Complements for negative numbers.</p>}
      <p className="tool-note">Each place is worth twice the one on its right. A number is the sum of the places switched on.</p>
    </div>
  );
}

// ---- Columns of digits, as an addition or subtraction is written by hand

interface Cell {
  d: string;
  /** Added to line the numbers up. */
  pale?: boolean;
  /** Crossed out after a borrow, with its new value above. */
  struck?: boolean;
  /** The red pen: a carry out of the leftmost column, which the method then uses or drops. */
  mark?: boolean;
}

interface Line {
  op?: string;
  cells: (Cell | null)[];
  /** Small marks above the line's columns: carries, or a top digit after borrowing. */
  above?: (string | null)[];
  aboveKind?: 'carry' | 'borrow';
  rule?: boolean;
  result?: boolean;
}

/** Rows of digits right-aligned in columns, with the point lined up. */
function Columns({ lines, point, label }: { lines: Line[]; point: number | null; label: string }) {
  const n = Math.max(...lines.map((l) => l.cells.length));
  const pad = <T,>(xs: (T | null)[]) => [...Array(n - xs.length).fill(null), ...xs];
  // The point sits after the column `point` counts from the right.
  const pointAt = point === null ? -1 : n - point;
  return (
    <div className="bc-scroll" tabIndex={0} role="group" aria-label={label}>
      <div className="bc-cols" style={{ gridTemplateColumns: `1.5rem repeat(${n}, minmax(1.15em, auto))` }} aria-hidden>
        {lines.map((l, r) => (
          <div key={r} className="bc-cols-line" data-rule={l.rule || undefined} data-result={l.result || undefined} data-above={l.above ? true : undefined}>
            {l.above && (
              <>
                <span className="bc-c-op" />
                {pad(l.above).map((a, i) => (
                  <span key={`a${i}`} className={`bc-c-above bc-c-${l.aboveKind ?? 'carry'}`} data-point={i === pointAt || undefined}>
                    {a ?? ''}
                  </span>
                ))}
              </>
            )}
            <span className="bc-c-op">{l.op ?? ''}</span>
            {pad(l.cells).map((c, i) => (
              <span key={i} className="bc-c" data-pale={c?.pale || undefined} data-struck={c?.struck || undefined} data-mark={c?.mark || undefined} data-point={i === pointAt || undefined}>
                {c?.d ?? ''}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const cells = (a: Aligned): Cell[] => a.digits.map((d, i) => ({ d, pale: a.padded[i] }));

function sumLines(s: Sum, ops: string[], carryBase = s.base, markCarry = false): Line[] {
  const carries = s.cols.map((c) => (c.carryIn ? wholeToBase(BigInt(c.carryIn), carryBase) : null));
  const resultCells: Cell[] = [...[...s.extra].map((d) => ({ d, mark: markCarry })), ...s.cols.map((c) => ({ d: c.digit }))];
  return [
    { cells: cells(s.rows[0]), above: [...(s.extra ? [null] : []), ...carries].slice(-Math.max(resultCells.length, carries.length)), aboveKind: 'carry' },
    ...s.rows.slice(1).map((r, i) => ({ op: ops[i] ?? '', cells: cells(r) })),
    { cells: resultCells, rule: true, result: true },
  ];
}

/** The columns from right to left, each with what happened in it. */
function ColumnNotes({ says, start = 1 }: { says: string[]; start?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="bc-colnotes" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Each column, from the right</summary>
      <ol start={start}>
        {says.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </details>
  );
}

function OperandField({ label, value, base, onChange, id }: { label: string; value: string; base: number; onChange: (v: string) => void; id: string }) {
  const parsed = parseNumber(value, base);
  const bad = parsed && !parsed.ok ? parsed : null;
  return (
    <div className="bc-operand">
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="field num" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={value} aria-invalid={bad ? true : undefined} aria-describedby={bad ? `${id}-e` : undefined} onChange={(e) => onChange(e.target.value)} />
      {bad && (
        <p className="bc-error" id={`${id}-e`} role="alert">
          {bad.message}
        </p>
      )}
    </div>
  );
}

const OPS: { id: ArithOp; label: string; sign: string }[] = [
  { id: 'add', label: 'Add', sign: '+' },
  { id: 'sub', label: 'Subtract', sign: '−' },
  { id: 'mul', label: 'Multiply', sign: '×' },
];

export function ArithPanel({ state, set }: { state: State; set: Set }) {
  const id = useId();
  const b = state.ab;
  const A = parseNumber(state.a, b);
  const B = parseNumber(state.b, b);
  const op = OPS.find((o) => o.id === state.op)!;
  let body: ReactNode = <p className="tool-note">Type two {baseName(b)} numbers.</p>;
  if (A?.ok && B?.ok) {
    const a = { whole: A.whole, frac: A.frac };
    const bb = { whole: B.whole, frac: B.frac };
    const dec = (v: Num) => written(v, 10, 6);
    const t = (x: { whole: string; frac: string | null }) => `(\\mathrm{${x.whole}${x.frac ? `.${x.frac}` : ''}})_{${b}}`;
    if (A.value.neg || B.value.neg) body = <p className="tool-error">Type the numbers without a minus sign; for negative numbers, see Complements.</p>;
    else if (state.op === 'add') {
      const s = add(a, bb, b);
      const total = combine(A.value, B.value, 1n);
      const got = valueOf(s.result.whole, s.result.frac, b);
      body = (
        <>
          <p className="bc-answer math-host" aria-live="polite">
            <MathTex latex={`${t(a)}+${t(bb)}=${t(s.result)}`} />
          </p>
          <Columns label={`${a.whole} plus ${bb.whole} in ${baseName(b)}, with the carries above: ${s.cols.map((c) => c.say).reverse().join('; ')}.`} lines={sumLines(s, ['+'])} point={s.fracLen ? s.fracLen : null} />
          <p className="tool-note">Carries are written small above the column they go into. Pale zeros line the numbers up.</p>
          <ColumnNotes says={[...s.cols].reverse().map((c) => c.say)} />
          <Check text={`${dec(A.value)} + ${dec(B.value)} = ${dec(total)}`} ok={sameNum(got, total)} result={`(${s.result.whole}${s.result.frac ? `.${s.result.frac}` : ''})${subscript(b)} = ${dec(got)}`} />
        </>
      );
    } else if (state.op === 'sub') {
      const s = subtract(a, bb, b);
      const above = s.cols.map((c) => (c.changed ? (b === 2 ? wholeToBase(BigInt(Math.max(0, c.top)), 2) : String(c.top)) : null));
      const top: Cell[] = s.top.digits.map((d, i) => ({ d, pale: s.top.padded[i], struck: s.cols[i].changed }));
      const diffV = (s.neg ? '−' : '') + `${s.result.whole}${s.result.frac ? `.${s.result.frac}` : ''}`;
      const want = combine(A.value, B.value, -1n);
      const got = valueOf(s.result.whole, s.result.frac, b, s.neg);
      body = (
        <>
          <p className="bc-answer math-host" aria-live="polite">
            <MathTex latex={`${t(a)}-${t(bb)}=${s.neg ? '-' : ''}${t(s.result)}`} />
          </p>
          {s.swapped && <p className="bc-note">The second number is larger, so take the first from it and make the answer negative.</p>}
          <Columns
            label={`${s.swapped ? `${bb.whole} minus ${a.whole}` : `${a.whole} minus ${bb.whole}`} in ${baseName(b)}, with the borrows: ${[...s.cols].reverse().map((c) => c.say).join('; ')}.`}
            lines={[
              { cells: top, above, aboveKind: 'borrow' },
              { op: '−', cells: cells(s.bottom) },
              { cells: s.cols.map((c) => ({ d: c.digit })), rule: true, result: true },
            ]}
            point={s.fracLen ? s.fracLen : null}
          />
          <p className="tool-note">A crossed-out digit has lent or borrowed; its new value is written small above it.</p>
          <ColumnNotes says={[...s.cols].reverse().map((c) => c.say)} />
          <Check text={`${dec(A.value)} − ${dec(B.value)} = ${dec(want)}`} ok={sameNum(got, want)} result={`(${diffV})${subscript(b)} = ${dec(got)}`} />
        </>
      );
    } else {
      if (A.frac || B.frac) body = <p className="tool-error">Multiplication here is for whole numbers, as the syllabus says.</p>;
      else {
        const m = multiply(A.whole, B.whole, b);
        const lines: Line[] = [
          { cells: [...m.a].map((d) => ({ d })) },
          { op: '×', cells: [...m.b].map((d) => ({ d })) },
        ];
        if (m.sum) {
          const s = m.sum;
          const carries = s.cols.map((c) => (c.carryIn ? wholeToBase(BigInt(c.carryIn), b) : null));
          s.rows.forEach((r, i) => {
            const lead = r.padded.findIndex((p) => !p);
            lines.push({ op: i ? '+' : '', cells: r.digits.map((d, k) => (k < lead ? null : { d, pale: r.padded[k] })), rule: i === 0, above: i === 0 ? [...(s.extra ? [null] : []), ...carries] : undefined, aboveKind: 'carry' });
          });
          lines.push({ cells: [...m.result].map((d) => ({ d })), rule: true, result: true });
        } else lines.push({ cells: [...m.result].map((d) => ({ d })), rule: true, result: true });
        const value = (x: string) => parseInt(x, b);
        body = (
          <>
            <p className="bc-answer math-host" aria-live="polite">
              <MathTex latex={`${t(a)}\\times${t(bb)}=(\\mathrm{${m.result}})_{${b}}`} />
            </p>
            <Columns label={`${m.a} times ${m.b} in ${baseName(b)}: partial products ${m.partials.map((p) => `${p.value}${p.shift ? ` shifted ${p.shift}` : ''}`).join(', ')}; their sum is ${m.result}.`} lines={lines} point={null} />
            <p className="tool-note">One partial product for each digit of the multiplier, each shifted one place left; then add them, carrying as usual. Pale zeros mark the shift.</p>
            <ColumnNotes says={[...m.partials.map((p) => `${m.a} × ${p.by} = ${p.value}${p.shift ? `, shifted ${p.shift} place${p.shift > 1 ? 's' : ''} left` : ''}`), ...(m.sum ? [...m.sum.cols].reverse().map((c) => `Adding: ${c.say}`) : [])]} />
            {String(value(m.a) * value(m.b)).length < 16 && <Check text={`${value(m.a)} × ${value(m.b)} = ${value(m.a) * value(m.b)}`} ok={value(m.result) === value(m.a) * value(m.b)} result={`(${m.result})${subscript(b)} = ${value(m.result)}`} />}
          </>
        );
      }
    }
  }
  return (
    <div className="bc-panel">
      <div className="bc-panel-opts">
        <Choice label="Base" value={String(b) as '2' | '8' | '16'} onChange={(v) => set('ab', Number(v))} options={(['2', '8', '16'] as const).map((x) => ({ id: x, label: BaseName(Number(x)) }))} />
        <Choice label="Operation" value={state.op} onChange={(v) => set('op', v)} options={OPS.map((o) => ({ id: o.id, label: o.label }))} />
      </div>
      <div className="bc-operands">
        <OperandField id={`${id}-a`} label={state.op === 'sub' ? 'First number' : 'First number'} value={state.a} base={b} onChange={(v) => set('a', v)} />
        <span className="bc-opsign" aria-hidden>
          {op.sign}
        </span>
        <OperandField id={`${id}-b`} label="Second number" value={state.b} base={b} onChange={(v) => set('b', v)} />
      </div>
      {body}
    </div>
  );
}

/** a + sign·b, exactly, for two values without signs. */
function combine(a: Num, b: Num, sign: 1n | -1n): Num {
  const den = a.den * b.den;
  let n = a.whole * den + a.num * b.den + sign * (b.whole * den + b.num * a.den);
  const neg = n < 0n;
  if (neg) n = -n;
  return makeNum(neg, n / den, n % den, den);
}

function Check({ text, result, ok }: { text: string; result: string; ok: boolean }) {
  return (
    <p className="bc-check">
      <span className="bc-say">Check in decimal: </span>
      {text}. {result}
      {ok ? ' ✓' : ''}
    </p>
  );
}

// ---- Complements

const COMP_MODES: { id: CompMode; label: string }[] = [
  { id: 'sub', label: 'Subtract by complement' },
  { id: 'neg', label: 'Negative numbers' },
  { id: 'add', label: 'Add signed numbers' },
];

/** A row of bits with some marked: the ones flipped, or the carries of adding 1. */
function BitsRow({ bits, flipped }: { bits: string; flipped?: boolean }) {
  return (
    <span className="bc-bitrow num">
      {[...bits].map((b, i) => (
        <span key={i} data-flipped={flipped || undefined}>
          {b}
        </span>
      ))}
    </span>
  );
}

function plusOneLines(from: string, p: PlusOne): Line[] {
  return [
    { cells: [...from].map((d) => ({ d })), above: p.carries.map((c, i) => (c && i < p.carries.length - 1 ? '1' : null)).map((c, i, all) => (i === all.length - 1 ? null : c)), aboveKind: 'carry' },
    { op: '+', cells: [...from].map((_, i) => (i === from.length - 1 ? { d: '1' } : null)) },
    { cells: [...(p.out ? [{ d: '1', pale: true }] : []), ...[...p.result].map((d) => ({ d }))], rule: true, result: true },
  ];
}

function Ranges({ width }: { width: number }) {
  const one = signedRange(width, 'ones');
  const two = signedRange(width, 'twos');
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="What these bits can hold">
      <table className="isc-table bc-ranges">
        <caption className="tool-note">What {width} bits can hold</caption>
        <thead>
          <tr>
            <th scope="col">Form</th>
            <th scope="col">Smallest</th>
            <th scope="col">Largest</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Unsigned</th>
            <td className="num">0</td>
            <td className="num">{String(2n ** BigInt(width) - 1n)}</td>
          </tr>
          <tr>
            <th scope="row">1’s complement</th>
            <td className="num">{String(one.lo).replace('-', '−')}</td>
            <td className="num">{String(one.hi)}</td>
          </tr>
          <tr>
            <th scope="row">2’s complement</th>
            <td className="num">{String(two.lo).replace('-', '−')}</td>
            <td className="num">{String(two.hi)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Warn({ children }: { children: ReactNode }) {
  return (
    <p className="bc-warn" role="alert">
      <AlertTriangle size={16} aria-hidden /> {children}
    </p>
  );
}

const minus = (x: bigint) => String(x).replace('-', '−');

const bigOf = (text: string): bigint | null => {
  const t = text.trim().replace('−', '-');
  return /^-?\d{1,30}$/.test(t) ? BigInt(t) : null;
};

export function CompPanel({ state, set }: { state: State; set: Set }) {
  const id = useId();
  const width = state.cw || (state.cm === 'sub' ? 0 : 8);
  return (
    <div className="bc-panel">
      <div className="bc-panel-opts">
        <Choice label="Show" value={state.cm} onChange={(v) => set('cm', v)} options={COMP_MODES} />
        <Choice
          label="Width"
          value={String(state.cm === 'sub' ? state.cw : width) as '0' | '4' | '8' | '16'}
          onChange={(v) => set('cw', Number(v))}
          options={[...(state.cm === 'sub' ? [{ id: '0' as const, label: 'As written' }] : []), ...(['4', '8', '16'] as const).map((w) => ({ id: w, label: `${w} bits` }))]}
        />
        {state.cm === 'sub' && (
          <Choice
            label="Method"
            value={state.ck}
            onChange={(v) => set('ck', v)}
            options={[
              { id: 'ones', label: '1’s complement' },
              { id: 'twos', label: '2’s complement' },
            ]}
          />
        )}
      </div>
      {state.cm === 'neg' && <NegativeView id={id} text={state.nx} width={width} onText={(v) => set('nx', v)} />}
      {state.cm === 'sub' && <SubView id={id} a={state.sa} b={state.sb} width={state.cw} kind={state.ck} onA={(v) => set('sa', v)} onB={(v) => set('sb', v)} />}
      {state.cm === 'add' && <SignedAddView id={id} a={state.xa} b={state.xb} width={width} onA={(v) => set('xa', v)} onB={(v) => set('xb', v)} />}
    </div>
  );
}

function NegativeView({ id, text, width, onText }: { id: string; text: string; width: number; onText: (v: string) => void }) {
  const x = bigOf(text);
  return (
    <>
      <div className="bc-operands">
        <div className="bc-operand">
          <label className="lbl" htmlFor={`${id}-nx`}>
            A whole number, in decimal
          </label>
          <input id={`${id}-nx`} className="field num" inputMode="text" autoComplete="off" value={text} onChange={(e) => onText(e.target.value)} aria-invalid={x === null && text.trim() !== '' ? true : undefined} />
        </div>
      </div>
      {x === null ? (
        <p className="tool-note">Type a whole number such as −45.</p>
      ) : (
        (() => {
          const n = negative(x < 0n ? x : -x, width);
          const size = x < 0n ? -x : x;
          return (
            <>
              {n.overflow && x < 0n && <Warn>Overflow: {n.overflow}</Warn>}
              {x >= 0n && size > signedRange(width, 'twos').hi && <Warn>Overflow: {String(size)} is larger than {String(signedRange(width, 'twos').hi)}, the largest positive number in {width} bits.</Warn>}
              <ol className="bc-steps bc-plain-steps">
                <li>
                  <span className="bc-say">Write {String(size)} in {width} bits: </span>
                  <BitsRow bits={n.magnitude} />
                </li>
                <li>
                  <span className="bc-say">1’s complement: flip every bit. </span>
                  <BitsRow bits={n.ones} flipped />
                </li>
                <li>
                  <span className="bc-say">2’s complement: add 1 to the 1’s complement, carrying as usual.</span>
                  <Columns label={`${n.ones} plus 1 is ${n.twos.result}`} lines={plusOneLines(n.ones, n.twos)} point={null} />
                </li>
                <li data-result>
                  <span className="bc-say">So, in {width} bits: </span>
                  {String(size)} is <b className="num">{n.magnitude}</b>, and −{String(size)} is <b className="num">{n.twos.result}</b> in 2’s complement (<span className="num">{n.ones}</span> in 1’s complement).
                </li>
              </ol>
              <p className="tool-note">The leftmost bit is the sign: 0 for positive, 1 for negative. Taking the 2’s complement again gives back {String(size)}.</p>
              <Ranges width={width} />
            </>
          );
        })()
      )}
    </>
  );
}

function SubView({ id, a, b, width, kind, onA, onB }: { id: string; a: string; b: string; width: number; kind: 'ones' | 'twos'; onA: (v: string) => void; onB: (v: string) => void }) {
  const A = parseNumber(a, 2);
  const B = parseNumber(b, 2);
  const ok = A?.ok && B?.ok && !A.frac && !B.frac && !A.value.neg && !B.value.neg;
  const n = width || Math.max(a.replace(/\s/g, '').length, b.replace(/\s/g, '').length, 1);
  const s = ok ? subtractByComplement(A.whole, B.whole, kind, n) : null;
  const name = kind === 'ones' ? '1’s' : '2’s';
  return (
    <>
      <div className="bc-operands">
        <OperandField id={`${id}-sa`} label="Minuend (binary)" value={a} base={2} onChange={onA} />
        <span className="bc-opsign" aria-hidden>
          −
        </span>
        <OperandField id={`${id}-sb`} label="Subtrahend (binary)" value={b} base={2} onChange={onB} />
      </div>
      {!s ? (
        <p className="tool-note">Type two whole binary numbers.</p>
      ) : (
        <>
          {s.overflow && <Warn>{s.overflow}</Warn>}
          <p className="bc-answer math-host" aria-live="polite">
            <MathTex latex={`(\\mathrm{${s.a}})_2-(\\mathrm{${s.b}})_2=${s.negative ? `-(\\mathrm{${s.magnitude}})_2` : `(\\mathrm{${s.bits}})_2`}`} />
          </p>
          <ol className="bc-steps bc-plain-steps">
            <li>
              <span className="bc-say">Step 1: write both in {n} bits and find the 1’s complement of the subtrahend, flipping every bit: </span>
              <span className="num">{s.b}</span> → <BitsRow bits={s.ones} flipped />
            </li>
            {s.twos && (
              <li>
                <span className="bc-say">Add 1 for the 2’s complement:</span>
                <Columns label={`${s.ones} plus 1 is ${s.twos.result}`} lines={plusOneLines(s.ones, s.twos)} point={null} />
              </li>
            )}
            <li>
              <span className="bc-say">Step 2: add it to the minuend.</span>
              <Columns label={`${s.a} plus ${s.twos ? s.twos.result : s.ones}: ${[...s.sum.cols].reverse().map((c) => c.say).join('; ')}`} lines={sumLines(s.sum, ['+'], 2, true)} point={null} />
            </li>
            <li>
              <span className="bc-say">Step 3: </span>
              {s.carryOut && kind === 'ones' && s.endAround ? (
                <>
                  There is a carry out of the leftmost column: the <b>end-around carry</b>. Drop it from the left and add it to the right.
                  <Columns label={`${s.sum.cols.map((c) => c.digit).join('')} plus 1 is ${s.bits}`} lines={plusOneLines(s.sum.cols.map((c) => c.digit).join(''), s.endAround)} point={null} />
                  The answer is positive.
                </>
              ) : s.carryOut ? (
                <>There is a carry out of the leftmost column. With 2’s complement it is <b>discarded</b>. The answer is positive: {s.bits}.</>
              ) : s.negativeZero ? (
                <>No carry, and the sum is all 1s: that is 1’s complement’s “negative zero”. The answer is 0.</>
              ) : (
                <>
                  No carry out: the answer is <b>negative</b>, and its size is the {name} complement of the sum: <span className="num">{s.sum.cols.map((c) => c.digit).join('')}</span> → <b className="num">{s.magnitude}</b>.
                </>
              )}
            </li>
            <li data-result>
              Therefore, ({s.a})₂ − ({s.b})₂ = {s.negative ? `−(${s.magnitude})₂` : `(${s.bits})₂`}.
            </li>
          </ol>
          <Check text={`${parseInt(s.a, 2)} − ${parseInt(s.b, 2)} = ${parseInt(s.a, 2) - parseInt(s.b, 2)}`} ok={(s.negative ? -parseInt(s.magnitude!, 2) : parseInt(s.bits, 2)) === parseInt(s.a, 2) - parseInt(s.b, 2)} result={`The answer, ${s.negative ? `−(${s.magnitude})₂` : `(${s.bits})₂`}, is ${String(s.negative ? -parseInt(s.magnitude!, 2) : parseInt(s.bits, 2)).replace('-', '−')}`} />
        </>
      )}
    </>
  );
}

function SignedAddView({ id, a, b, width, onA, onB }: { id: string; a: string; b: string; width: number; onA: (v: string) => void; onB: (v: string) => void }) {
  const A = bigOf(a);
  const B = bigOf(b);
  const s = A !== null && B !== null ? signedAdd(A, B, width) : null;
  const r = signedRange(width, 'twos');
  const signOf = (x: string) => (x[0] === '1' ? 'negative' : 'positive');
  return (
    <>
      <div className="bc-operands">
        <div className="bc-operand">
          <label className="lbl" htmlFor={`${id}-xa`}>
            First number, in decimal
          </label>
          <input id={`${id}-xa`} className="field num" inputMode="text" autoComplete="off" value={a} onChange={(e) => onA(e.target.value)} aria-invalid={A === null ? true : undefined} />
        </div>
        <span className="bc-opsign" aria-hidden>
          +
        </span>
        <div className="bc-operand">
          <label className="lbl" htmlFor={`${id}-xb`}>
            Second number, in decimal
          </label>
          <input id={`${id}-xb`} className="field num" inputMode="text" autoComplete="off" value={b} onChange={(e) => onB(e.target.value)} aria-invalid={B === null ? true : undefined} />
        </div>
      </div>
      {!s ? (
        <p className="tool-note">Type two whole numbers, such as 100 and −50.</p>
      ) : (
        <>
          {s.outOfRange && <Warn>Overflow: {s.outOfRange}</Warn>}
          <ol className="bc-steps bc-plain-steps">
            <li>
              <span className="bc-say">Each number in {width}-bit 2’s complement: </span>
              {minus(s.a)} is <BitsRow bits={s.aBits} />, {minus(s.b)} is <BitsRow bits={s.bBits} />
            </li>
            <li>
              <span className="bc-say">Add them.</span>
              <Columns label={`${s.aBits} plus ${s.bBits}: ${[...s.sum.cols].reverse().map((c) => c.say).join('; ')}`} lines={sumLines(s.sum, ['+'], 2, true)} point={null} />
              {s.carryOut && <span className="bc-note">The carry out of the leftmost column is discarded.</span>}
            </li>
            <li data-result>
              The {width} bits <b className="num">{s.bits}</b> read as <b>{String(s.reads).replace('-', '−')}</b>.
            </li>
          </ol>
          {s.overflow ? (
            <Warn>
              Overflow: {minus(s.a)} + {minus(s.b)} = {minus(s.a + s.b)}, which is outside {minus(r.lo)} to {minus(r.hi)}. Two {signOf(s.aBits)} numbers gave a {signOf(s.bits)} result, so the answer is wrong: it needs more bits.
            </Warn>
          ) : (
            <p className="tool-good">No overflow: {minus(s.a)} + {minus(s.b)} = {minus(s.a + s.b)} ✓</p>
          )}
          <p className="tool-note">Overflow happens only when two numbers of the same sign give a result of the other sign. Adding a positive and a negative number never overflows.</p>
          <Ranges width={width} />
        </>
      )}
    </>
  );
}

// ---- Character codes

const CONTROL: Record<number, string> = { 0: 'null', 7: 'bell', 8: 'backspace', 9: 'tab', 10: 'line feed (new line)', 13: 'carriage return', 27: 'escape', 32: 'space', 127: 'delete' };

function charName(cp: number): string {
  if (CONTROL[cp]) return CONTROL[cp];
  if (cp < 32) return 'a control character';
  return String.fromCodePoint(cp);
}

export function CodesPanel({ state, set }: { state: State; set: Set }) {
  const id = useId();
  const chars = Array.from(state.ch).slice(0, 16);
  const code = parseNumber(state.code, state.cb);
  const cp = code?.ok && !code.frac && !code.value.neg ? code.value.whole : null;
  const digits = state.bcd.replace(/\s/g, '');
  const bcdOk = /^\d{1,12}$/.test(digits);
  return (
    <div className="bc-panel">
      <section className="bc-sub">
        <h3 className="tool-subhead">Character to code</h3>
        <label className="lbl" htmlFor={`${id}-ch`}>
          Characters
        </label>
        <input id={`${id}-ch`} className="field bc-chars" autoComplete="off" spellCheck={false} value={state.ch} maxLength={32} onChange={(e) => set('ch', e.target.value)} />
        {chars.length > 0 && (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Character codes">
            <table className="isc-table bc-codes">
              <thead>
                <tr>
                  <th scope="col">Character</th>
                  <th scope="col" className="num">
                    Decimal
                  </th>
                  <th scope="col" className="num">
                    Binary
                  </th>
                  <th scope="col" className="num">
                    Hexadecimal
                  </th>
                  <th scope="col">Code</th>
                </tr>
              </thead>
              <tbody>
                {chars.map((c, i) => {
                  const p = c.codePointAt(0)!;
                  const ascii = p < 128;
                  return (
                    <tr key={i}>
                      <th scope="row">{p === 32 ? 'space' : c}</th>
                      <td className="num">{p}</td>
                      <td className="num">{p.toString(2).padStart(ascii ? 7 : 16, '0')}</td>
                      <td className="num">{ascii ? p.toString(16).toUpperCase().padStart(2, '0') : `U+${p.toString(16).toUpperCase().padStart(4, '0')}`}</td>
                      <td>{ascii ? 'ASCII (7 bits) and Unicode' : p > 0xffff ? 'Unicode, beyond 16 bits' : 'Unicode only (16 bits)'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="tool-note">Try a letter from your own language, such as अ or ক: ASCII has no code for it, but Unicode does, and so does Java’s char.</p>
      </section>

      <section className="bc-sub">
        <h3 className="tool-subhead">Code to character</h3>
        <div className="bc-operands">
          <div className="bc-operand">
            <label className="lbl" htmlFor={`${id}-code`}>
              Code
            </label>
            <input id={`${id}-code`} className="field num" autoComplete="off" spellCheck={false} value={state.code} onChange={(e) => set('code', e.target.value)} aria-invalid={code && !code.ok ? true : undefined} />
            {code && !code.ok && <p className="bc-error">{code.message}</p>}
          </div>
          <Choice label="Written in" value={String(state.cb) as '2' | '10' | '16'} onChange={(v) => set('cb', Number(v))} options={(['10', '2', '16'] as const).map((x) => ({ id: x, label: BaseName(Number(x)) }))} />
        </div>
        {cp !== null && (
          <p className="bc-answer" aria-live="polite">
            {cp > 0x10ffffn ? (
              'That is beyond the last Unicode code, 10FFFF in hexadecimal.'
            ) : (
              <>
                Code {String(cp)} is <b className="bc-glyph">{charName(Number(cp))}</b>
                {cp < 128n ? ' in ASCII and in Unicode.' : ' in Unicode; ASCII stops at 127.'}
              </>
            )}
          </p>
        )}
        <pre className="bc-java-mini" tabIndex={0} aria-label="Java: a char and its code">
          <code>{`char c = 'A';\nint code = c;           // 65: a char is its Unicode code\nchar back = (char) 66;  // 'B'`}</code>
        </pre>
      </section>

      <section className="bc-sub">
        <h3 className="tool-subhead">ASCII, ISCII and Unicode</h3>
        <ul className="bc-list">
          <li>ASCII uses 7 bits, so it has 2⁷ = 128 codes, 0 to 127: English letters, digits, punctuation and control codes such as line feed (10).</li>
          <li>ISCII is India’s 8-bit code: the first 128 codes are ASCII, and the upper 128 hold the letters of Indian scripts. One script at a time.</li>
          <li>Unicode gives every character in every script its own code, so Hindi, English and Chinese can share one file. Its first 128 codes are ASCII’s.</li>
          <li>Java’s char is a 16-bit Unicode code, which is why Java strings can hold text in any language.</li>
        </ul>
      </section>

      <section className="bc-sub">
        <h3 className="tool-subhead">
          BCD <BeyondSyllabus>(beyond the syllabus)</BeyondSyllabus>
        </h3>
        <label className="lbl" htmlFor={`${id}-bcd`}>
          A decimal number
        </label>
        <input id={`${id}-bcd`} className="field num" inputMode="numeric" autoComplete="off" value={state.bcd} onChange={(e) => set('bcd', e.target.value)} aria-invalid={!bcdOk && digits !== '' ? true : undefined} />
        {bcdOk ? (
          <>
            <div className="bc-scroll" tabIndex={0} role="group" aria-label={`In BCD, each decimal digit is 4 bits: ${[...digits].map((x) => `${x} is ${Number(x).toString(2).padStart(4, '0')}`).join(', ')}.`}>
              <div className="bc-groups-row" aria-hidden>
                {[...digits].map((x, i) => (
                  <span key={i} className="bc-group" data-dir="split">
                    <span className="bc-g-digit">{x}</span>
                    <span className="bc-g-bits">{Number(x).toString(2).padStart(4, '0')}</span>
                  </span>
                ))}
              </div>
            </div>
            <p className="tool-note">
              Binary-coded decimal writes each decimal digit as its own 4 bits. The same number in pure binary is {BigInt(digits).toString(2)}, which is {BigInt(digits).toString(2).length} bits against BCD’s {digits.length * 4}.
            </p>
          </>
        ) : (
          digits !== '' && <p className="bc-error">BCD is for decimal digits 0 to 9; type up to 12 of them.</p>
        )}
      </section>
    </div>
  );
}

// ---- Common mistakes and the quick reference

export function Mistakes() {
  return (
    <details className="bc-details bc-mistakes">
      <summary>Common mistakes</summary>
      <ul className="bc-list">
        <li>
          <b>Reading the remainders the wrong way.</b> The first remainder is the last digit. Read the ladder from the bottom up: 13 is (1101)₂, not (1011)₂.
        </li>
        <li>
          <b>Forgetting to pad groups.</b> Group from the point, adding zeros at the left of the whole part and the right of the fraction. (1011.1)₂ is 001 011 . 100, which is (13.4)₈, not (13.1)₈.
        </li>
        <li>
          <b>Treating hex letters wrongly.</b> Each of A to F is one digit, worth 10 to 15. (1F)₁₆ is 1 × 16 + 15 = 31, and 31 is (1F)₁₆, not (115)₁₆.
        </li>
        <li>
          <b>Stopping fraction multiplication too early.</b> Keep multiplying until the fraction part is 0, or until the places the question asks for; then say the answer is cut off. 0.1 never ends in binary.
        </li>
      </ul>
    </details>
  );
}

export function RefTable({ open, onToggle }: { open: boolean; onToggle: (v: boolean) => void }) {
  const print = () => {
    onToggle(true);
    const root = document.documentElement;
    root.dataset.print = 'bc-ref';
    const done = () => {
      delete root.dataset.print;
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    // Opened first, so the table is drawn before the print dialog takes its picture.
    window.setTimeout(() => window.print(), 60);
  };
  return (
    <details className="bc-details bc-ref" open={open} onToggle={(e) => e.currentTarget.open !== open && onToggle(e.currentTarget.open)}>
      <summary>Quick reference: 0 to 15, and powers of 2</summary>
      {open && (
        <div className="bc-ref-body">
          <div className="table-wrap" tabIndex={0} role="region" aria-label="0 to 15 in four bases">
            <table className="isc-table bc-ref-table">
              <caption className="sr-only">0 to 15 in decimal, binary, octal and hexadecimal</caption>
              <thead>
                <tr>
                  <th scope="col" className="num">
                    Decimal
                  </th>
                  <th scope="col" className="num">
                    Binary
                  </th>
                  <th scope="col" className="num">
                    Octal
                  </th>
                  <th scope="col" className="num">
                    Hexadecimal
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 16 }, (_, n) => (
                  <tr key={n}>
                    <td className="num">{n}</td>
                    <td className="num">{n.toString(2).padStart(4, '0')}</td>
                    <td className="num">{n.toString(8)}</td>
                    <td className="num">{DIGITS[n]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Powers of 2">
            <table className="isc-table bc-ref-table">
              <caption className="sr-only">Powers of 2 from 2⁰ to 2¹⁶</caption>
              <thead>
                <tr>
                  <th scope="col">Power</th>
                  <th scope="col" className="num">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 17 }, (_, k) => (
                  <tr key={k}>
                    <td>2{sup(k)}</td>
                    <td className="num">{(2 ** k).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tool-actions no-print">
            <button type="button" className="btn btn-line" onClick={print}>
              <Printer size={16} aria-hidden /> Print the table
            </button>
          </div>
        </div>
      )}
    </details>
  );
}
