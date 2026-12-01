// The number base converter: five boxes that update together, a From and To choice whose working is
// set out as an ISC answer, and below it a place-value chart, arithmetic with carries and borrows,
// complements, character codes, practice, and the same conversion in Java. Everything on screen is
// in the URL, so a link reproduces it.
import { ArrowLeftRight } from 'lucide-react';
import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { retryImport } from '../../lib/retry-import';
import { Choice, Toggle } from '../../sims/lib/ui';
import { useToolState } from '../shared/state';
import { BeyondSyllabus, NumberBox, TabPanel, Tabs, ToolBar } from '../shared/ui';
import { baseName, BaseName, endsIn, NAMED, parseNumber, repeatingText, spaced, toBase, written, type Num, type ParseError } from './numbers';
import { ArithPanel, BitChart, CodesPanel, CompPanel, Mistakes, RefTable } from './Panels';
import { PracticePanel, type Score } from './PracticePanel';
import { WorkView } from './Work';
import { buildWorking, inSyllabus, methodFor, type Via } from './working';
import './baseconv.css';

const JavaPanel = lazy(() => retryImport(() => import('./JavaPanel')).then((m) => ({ default: m.JavaPanel })));

export type Tab = 'chart' | 'arith' | 'comp' | 'codes' | 'practice' | 'java';
export type ArithOp = 'add' | 'sub' | 'mul';
export type CompMode = 'neg' | 'sub' | 'add';

export interface State {
  /** The base of the number typed, and the text as typed. */
  from: number;
  text: string;
  to: number;
  /** The "Any base" box's base. */
  any: number;
  /** Which box is being typed in, when two boxes show the same base. Not in the link. */
  box?: string;
  places: number;
  group: boolean;
  via: Via;
  show: boolean;
  step: boolean;
  tab: Tab;
  bits: number;
  fbits: boolean;
  ab: number;
  op: ArithOp;
  a: string;
  b: string;
  cm: CompMode;
  /** Width for complements; 0 is "as written". */
  cw: number;
  ck: 'ones' | 'twos';
  nx: string;
  sa: string;
  sb: string;
  xa: string;
  xb: string;
  ch: string;
  code: string;
  cb: number;
  bcd: string;
  ref: boolean;
}

export const DEFAULT: State = {
  from: 10,
  text: '10.625',
  to: 2,
  any: 5,
  places: 6,
  group: true,
  via: 'binary',
  show: true,
  step: false,
  tab: 'chart',
  bits: 8,
  fbits: false,
  ab: 2,
  op: 'add',
  a: '11011110',
  b: '101001',
  cm: 'sub',
  cw: 0,
  ck: 'ones',
  nx: '-45',
  sa: '1011010',
  sb: '0110111',
  xa: '100',
  xb: '50',
  ch: 'Java',
  code: '65',
  cb: 10,
  bcd: '2028',
  ref: false,
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'chart', label: 'Place values' },
  { id: 'arith', label: 'Arithmetic' },
  { id: 'comp', label: 'Complements' },
  { id: 'codes', label: 'Character codes' },
  { id: 'practice', label: 'Practice' },
  { id: 'java', label: 'In Java' },
];

const BOXES = [
  { id: 'dec', base: 10, label: 'Decimal' },
  { id: 'bin', base: 2, label: 'Binary' },
  { id: 'oct', base: 8, label: 'Octal' },
  { id: 'hex', base: 16, label: 'Hexadecimal' },
];

const EXAMPLES: { text: string; from: number; to: number }[] = [
  { text: '255', from: 10, to: 2 },
  { text: '10.625', from: 10, to: 2 },
  { text: '0.1', from: 10, to: 2 },
  { text: '34975', from: 10, to: 16 },
  { text: '10110.101', from: 2, to: 8 },
  { text: '111011.11', from: 2, to: 16 },
  { text: '473', from: 8, to: 16 },
  { text: '1AF', from: 16, to: 10 },
];

const KEYS = ['f', 'n', 'to', 'y', 'p', 'g', 'v', 'h', 's', 'tab', 'w', 'fb', 'ab', 'op', 'a', 'b', 'cm', 'cw', 'ck', 'nx', 'sa', 'sb', 'xa', 'xb', 'ch', 'code', 'cb', 'bcd', 'ref'];

const base = (raw: string | null, fallback: number) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 2 && n <= 16 ? n : fallback;
};
const oneOf = <T extends string>(raw: string | null, options: readonly T[], fallback: T): T => (options.includes(raw as T) ? (raw as T) : fallback);

export function readState(p: URLSearchParams): State | null {
  if (!KEYS.some((k) => p.has(k))) return null;
  const from = base(p.get('f'), DEFAULT.from);
  return {
    ...DEFAULT,
    from,
    text: p.get('n') ?? DEFAULT.text,
    to: base(p.get('to'), from === 10 ? 2 : 10),
    any: base(p.get('y'), DEFAULT.any),
    places: Math.min(20, Math.max(1, Number(p.get('p')) || DEFAULT.places)),
    group: p.get('g') !== '0',
    via: p.get('v') === 'decimal' ? 'decimal' : 'binary',
    show: p.get('h') !== '1',
    step: p.get('s') === '1',
    tab: oneOf(p.get('tab'), ['chart', 'arith', 'comp', 'codes', 'practice', 'java'] as const, DEFAULT.tab),
    bits: [4, 8, 12, 16].includes(Number(p.get('w'))) ? Number(p.get('w')) : DEFAULT.bits,
    fbits: p.get('fb') === '1',
    ab: [2, 8, 16].includes(Number(p.get('ab'))) ? Number(p.get('ab')) : DEFAULT.ab,
    op: oneOf(p.get('op'), ['add', 'sub', 'mul'] as const, DEFAULT.op),
    a: p.get('a') ?? DEFAULT.a,
    b: p.get('b') ?? DEFAULT.b,
    cm: oneOf(p.get('cm'), ['neg', 'sub', 'add'] as const, DEFAULT.cm),
    cw: [0, 4, 8, 16].includes(Number(p.get('cw'))) ? Number(p.get('cw')) : DEFAULT.cw,
    ck: p.get('ck') === 'twos' ? 'twos' : 'ones',
    nx: p.get('nx') ?? DEFAULT.nx,
    sa: p.get('sa') ?? DEFAULT.sa,
    sb: p.get('sb') ?? DEFAULT.sb,
    xa: p.get('xa') ?? DEFAULT.xa,
    xb: p.get('xb') ?? DEFAULT.xb,
    ch: p.get('ch') ?? DEFAULT.ch,
    code: p.get('code') ?? DEFAULT.code,
    cb: [2, 10, 16].includes(Number(p.get('cb'))) ? Number(p.get('cb')) : DEFAULT.cb,
    bcd: p.get('bcd') ?? DEFAULT.bcd,
    ref: p.get('ref') === '1',
  };
}

export function writeState(s: State): Record<string, string | null> {
  const tab = s.tab;
  const not = <T,>(v: T, d: T) => (v === d ? null : String(v));
  return {
    f: String(s.from),
    n: s.text,
    to: String(s.to),
    y: not(s.any, DEFAULT.any),
    p: not(s.places, DEFAULT.places),
    g: s.group ? null : '0',
    v: s.via === 'decimal' ? 'decimal' : null,
    h: s.show ? null : '1',
    s: s.step ? '1' : null,
    tab: not(tab, DEFAULT.tab),
    w: tab === 'chart' ? not(s.bits, DEFAULT.bits) : null,
    fb: tab === 'chart' && s.fbits ? '1' : null,
    ab: tab === 'arith' ? String(s.ab) : null,
    op: tab === 'arith' ? s.op : null,
    a: tab === 'arith' ? s.a : null,
    b: tab === 'arith' ? s.b : null,
    cm: tab === 'comp' ? s.cm : null,
    cw: tab === 'comp' ? String(s.cw) : null,
    ck: tab === 'comp' && s.cm === 'sub' ? s.ck : null,
    nx: tab === 'comp' && s.cm === 'neg' ? s.nx : null,
    sa: tab === 'comp' && s.cm === 'sub' ? s.sa : null,
    sb: tab === 'comp' && s.cm === 'sub' ? s.sb : null,
    xa: tab === 'comp' && s.cm === 'add' ? s.xa : null,
    xb: tab === 'comp' && s.cm === 'add' ? s.xb : null,
    ch: tab === 'codes' ? s.ch : null,
    code: tab === 'codes' ? s.code : null,
    cb: tab === 'codes' ? not(s.cb, DEFAULT.cb) : null,
    bcd: tab === 'codes' ? s.bcd : null,
    ref: s.ref ? '1' : null,
  };
}

const boxBase = (id: string, any: number) => BOXES.find((b) => b.id === id)?.base ?? any;
const NAMED_LIST: readonly number[] = NAMED;

/** The base's name for a choice: "Binary (2)", or "Base 5" for the others. */
const optionName = (b: number) => (NAMED_LIST.includes(b) ? `${BaseName(b)} (${b})` : `Base ${b}`);

export function BaseTool() {
  const [state, setState, reset] = useToolState<State>('baseconv', () => DEFAULT, { read: readState, write: writeState, valid: (v): v is State => typeof v === 'object' && v !== null && 'from' in v && 'text' in v && 'tab' in v });
  const [score, setScore] = useState<Score>({ right: 0, tried: 0 });
  const set = <K extends keyof State>(key: K, value: State[K]) => setState((s) => ({ ...s, [key]: value }));
  const ids = useId();

  // The box the student types in holds their text; the rest follow it.
  const source = state.box && boxBase(state.box, state.any) === state.from ? state.box : NAMED_LIST.includes(state.from) ? BOXES.find((b) => b.base === state.from)!.id : 'any';
  const parsed = useMemo(() => parseNumber(state.text, state.from), [state.text, state.from]);
  const value: Num | null = parsed && parsed.ok ? parsed.value : null;
  const error: ParseError | null = parsed && !parsed.ok ? parsed : null;
  const binGroup = state.from === 8 || state.to === 8 ? 3 : 4;

  const shown = (b: number) => {
    if (!value) return '';
    const x = toBase(value, b, state.places);
    const digits = written(value, b, state.places);
    if (state.group && b === 2) return `${x.neg ? '−' : ''}${spaced(x.whole, x.frac ? x.frac.digits : null, binGroup)}`;
    return digits;
  };
  const hint = (b: number): string | null => {
    if (!value || b === state.from || value.num === 0n) return null;
    const x = toBase(value, b, state.places);
    if (!x.frac || x.frac.ended === 'exact') return null;
    const rep = repeatingText(x);
    return rep ? `Cut off at ${state.places} places. It repeats: ${rep}` : `Cut off at ${state.places} places: the fraction doesn’t end there.`;
  };

  const type = (id: string, text: string) => setState((s) => ({ ...s, box: id, from: boxBase(id, s.any), text, to: boxBase(id, s.any) === s.to ? (s.to === 10 ? 2 : 10) : s.to }));

  /** A new starting base: the number is rewritten in it, so nothing is lost. */
  const chooseFrom = (b: number) =>
    setState((s) => {
      const text = value && endsIn(value, b) ? written(value, b, 20) : value ? written(value, b, s.places) : s.text;
      return { ...s, from: b, text, box: undefined, any: NAMED_LIST.includes(b) ? s.any : b, to: b === s.to ? (b === 10 ? 2 : 10) : s.to };
    });
  const chooseTo = (b: number) => setState((s) => ({ ...s, to: b, any: NAMED_LIST.includes(b) ? s.any : b }));
  const swap = () =>
    setState((s) => {
      if (!value) return { ...s, from: s.to, to: s.from, box: undefined };
      return { ...s, from: s.to, to: s.from, box: undefined, text: written(value, s.to, s.places) };
    });

  const working = useMemo(() => (value && parsed && parsed.ok ? buildWorking({ whole: parsed.whole, frac: parsed.frac, value }, state.from, state.to, state.places, state.via, state.group ? binGroup : 0) : null), [value, parsed, state.from, state.to, state.places, state.via, state.group, binGroup]);
  const method = methodFor(state.from, state.to, state.via);
  const both8and16 = [state.from, state.to].sort((a, b) => a - b).join() === '8,16';

  const setFromChart = (v: Num) =>
    setState((s) => {
      if (endsIn(v, s.from)) return { ...s, text: written(v, s.from, 20), box: undefined };
      return { ...s, from: 2, text: written(v, 2, 20), box: undefined, to: s.to === 2 ? 10 : s.to };
    });

  const options = (
    <>
      {NAMED.map((b) => (
        <option key={b} value={b}>
          {optionName(b)}
        </option>
      ))}
      <optgroup label="Other bases, beyond the syllabus">
        {Array.from({ length: 15 }, (_, i) => i + 2)
          .filter((b) => !NAMED_LIST.includes(b))
          .map((b) => (
            <option key={b} value={b}>
              {optionName(b)}
            </option>
          ))}
      </optgroup>
    </>
  );

  return (
    <div className="bc-tool">
      <ToolBar onReset={reset}>
        <Toggle label="Group binary digits" checked={state.group} onChange={(v) => set('group', v)} />
        <Toggle label="Step through" checked={state.step} onChange={(v) => setState((s) => ({ ...s, step: v, show: v ? true : s.show }))} />
      </ToolBar>

      <div className="bc-top">
        <section className="bc-inputs" aria-labelledby={`${ids}-in`}>
          <h2 className="tool-subhead" id={`${ids}-in`}>
            The number
          </h2>
          <div className="bc-boxes">
            {BOXES.map((b) => (
              <NumberInput
                key={b.id}
                id={`${ids}-${b.id}`}
                label={b.label}
                base={b.base}
                value={source === b.id ? state.text : shown(b.base)}
                error={source === b.id ? error : null}
                hint={hint(b.base)}
                active={source === b.id}
                onChange={(t) => type(b.id, t)}
              />
            ))}
            <div className="bc-any">
              <NumberInput
                id={`${ids}-any`}
                label={
                  <>
                    Any base <BeyondSyllabus>(beyond the syllabus)</BeyondSyllabus>
                  </>
                }
                base={state.any}
                value={source === 'any' ? state.text : shown(state.any)}
                error={source === 'any' ? error : null}
                hint={hint(state.any)}
                active={source === 'any'}
                onChange={(t) => type('any', t)}
                extra={
                  <select
                    className="field bc-any-base"
                    aria-label="Base of the Any base box"
                    value={state.any}
                    onChange={(e) => {
                      const b = Number(e.target.value);
                      setState((s) => (source === 'any' && value ? { ...s, any: b, from: b, text: written(value, b, s.places), box: 'any' } : { ...s, any: b }));
                    }}
                  >
                    {Array.from({ length: 15 }, (_, i) => i + 2).map((b) => (
                      <option key={b} value={b}>
                        Base {b}
                      </option>
                    ))}
                  </select>
                }
              />
            </div>
          </div>

          <div className="bc-fromto">
            <label>
              <span className="lbl">From</span>
              <select className="field" value={state.from} onChange={(e) => chooseFrom(Number(e.target.value))}>
                {options}
              </select>
            </label>
            <button type="button" className="btn btn-line bc-swap" onClick={swap} aria-label={`Swap: convert from ${baseName(state.to)} to ${baseName(state.from)}`}>
              <ArrowLeftRight size={16} aria-hidden /> Swap
            </button>
            <label>
              <span className="lbl">To</span>
              <select className="field" value={state.to} onChange={(e) => chooseTo(Number(e.target.value))}>
                {options}
              </select>
            </label>
          </div>
          {!inSyllabus(state.from, state.to) && (
            <p className="tool-note">
              <BeyondSyllabus>Beyond the syllabus:</BeyondSyllabus> ISC uses bases 2, 8, 10 and 16. Other bases go through decimal.
            </p>
          )}
          {both8and16 && (
            <Choice
              label="Method"
              value={state.via}
              onChange={(v) => set('via', v)}
              options={[
                { id: 'binary', label: 'Through binary (as taught)' },
                { id: 'decimal', label: 'Through decimal' },
              ]}
            />
          )}
          <NumberBox label="Places after the point" hint="for a fraction that doesn’t end" value={state.places} min={1} max={20} step={1} places={0} onChange={(v) => set('places', Math.round(v))} />

          <div className="bc-examples">
            <span className="lbl">Try</span>
            <div className="bc-example-list">
              {EXAMPLES.map((ex) => {
                const on = state.from === ex.from && state.to === ex.to && state.text === ex.text;
                return (
                  <button key={`${ex.text}-${ex.to}`} type="button" className="btn btn-line bc-example" aria-pressed={on} onClick={() => setState((s) => ({ ...s, from: ex.from, to: ex.to, text: ex.text, box: undefined, any: NAMED_LIST.includes(ex.from) ? s.any : ex.from }))}>
                    ({ex.text})<sub>{ex.from}</sub> to {baseName(ex.to)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bc-result" aria-labelledby={`${ids}-out`}>
          <h2 className="tool-subhead" id={`${ids}-out`}>
            {BaseName(state.from)} to {baseName(state.to)}
          </h2>
          <p className="bc-method">By {METHOD_NAMES[method]}</p>
          {working ? (
            <>
              <p className="bc-answer math-host" aria-live="polite">
                <MathTex latex={working.answerTex} />
              </p>
              <details className="working bc-show" open={state.show} onToggle={(e) => e.currentTarget.open !== state.show && set('show', e.currentTarget.open)}>
                <summary>Show working</summary>
                {state.show && <WorkView working={working} stepThrough={state.step} />}
              </details>
            </>
          ) : (
            <p className="tool-note">{error ? 'Fix the number to see the working.' : 'Type a number in any box.'}</p>
          )}
        </section>
      </div>

      <div className="bc-extras">
        <Mistakes />
        <RefTable open={state.ref} onToggle={(v) => set('ref', v)} />
      </div>

      <Tabs idBase={`${ids}-tabs`} label="More about number systems" tabs={TABS} value={state.tab} onChange={(t) => set('tab', t)} />
      <TabPanel idBase={`${ids}-tabs`} tab={state.tab}>
        {state.tab === 'chart' && <BitChart value={value} width={state.bits} fraction={state.fbits} onWidth={(w) => set('bits', w)} onFraction={(v) => set('fbits', v)} onChange={setFromChart} />}
        {state.tab === 'arith' && <ArithPanel state={state} set={set} />}
        {state.tab === 'comp' && <CompPanel state={state} set={set} />}
        {state.tab === 'codes' && <CodesPanel state={state} set={set} />}
        {state.tab === 'practice' && <PracticePanel score={score} setScore={setScore} places={state.places} />}
        {state.tab === 'java' && (
          <Suspense fallback={<p className="tool-note">Opening</p>}>
            <JavaPanel parsed={parsed && parsed.ok ? parsed : null} from={state.from} to={state.to} places={state.places} />
          </Suspense>
        )}
      </TabPanel>
    </div>
  );
}

const METHOD_NAMES: Record<ReturnType<typeof methodFor>, string> = {
  same: 'nothing to do',
  division: 'repeated division and multiplication',
  expansion: 'place values',
  grouping: 'grouping bits',
  'via-binary': 'through binary',
  'via-decimal': 'through decimal',
};

/** A box for one base: the student's text in it, or the number converted; a wrong digit is pointed at. */
function NumberInput({ id, label, base, value, error, hint, active, onChange, extra }: { id: string; label: React.ReactNode; base: number; value: string; error: ParseError | null; hint: string | null; active: boolean; onChange: (t: string) => void; extra?: React.ReactNode }) {
  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className="bc-box" data-active={active || undefined}>
      <label className="lbl" htmlFor={id}>
        {label}
        <span className="bc-box-base"> base {base}</span>
      </label>
      <span className="bc-box-row">
        <input
          id={id}
          className="field num bc-field"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errId : '', hint ? hintId : ''].filter(Boolean).join(' ') || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {extra}
      </span>
      {error && (
        <p className="bc-error" id={errId} role="alert">
          <span className="bc-error-text" aria-hidden>
            {value.slice(0, error.at)}
            <mark>{value.slice(error.at, error.at + error.length) || ' '}</mark>
            {value.slice(error.at + error.length)}
          </span>
          {error.message}
        </p>
      )}
      {hint && (
        <p className="bc-hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}

export default BaseTool;
