// The Boolean algebra toolkit: Expression, Truth table, K-map and Circuit, all one function. Editing
// any of them rewrites the input, and the rest follow, so the function is the same wherever it is
// changed. The input is in the URL, so a link reproduces the exact question.
import { useMemo, useRef, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { useToolState } from '../shared/state';
import { BeyondSyllabus, TabPanel, Tabs, ToolBar } from '../shared/ui';
import { circuitOf, circuitOfTree, gnodeOf, gText, nodeOf, READY_MADE, treesOf, universal, type Circuit, type GateKind, type GNode } from './circuit';
import { CircuitTab } from './CircuitTab';
import { cardinalText, fnOfTree, LETTER_SETS, MAX_VARS, maxtermTex, mintermTex, parseExpression, parseInput, ParseError, toTex, toText, valueAt, zerosOf, type BoolFn, type Node, type Parsed } from './expr';
import { KmapTab } from './KmapTab';
import { answerTex, answerText, answerTree, minimise, type Form } from './minimise';
import { TruthTab } from './TruthTab';
import './boolean.css';

type Tab = 'expression' | 'truth' | 'kmap' | 'circuit';
type Letters = keyof typeof LETTER_SETS;

interface State {
  input: string;
  letters: Letters;
  /** How many variables a bare Σ or π list has; 0 works it out from the list. */
  count: number;
  tab: Tab;
  form: Form;
  answer: number;
  readyMade: string | null;
  /** A circuit drawn or changed by hand. Otherwise the circuit is drawn from the input. */
  circuit: Circuit | null;
  universal: 'nand' | 'nor' | null;
  universalFrom?: { name: string; expr: string }[] | null;
}

const DEFAULT: State = { input: 'F(A,B,C,D) = Σ(0,2,5,7,8,10,13,15)', letters: 'ABCD', count: 0, tab: 'kmap', form: 'sop', answer: 0, readyMade: null, circuit: null, universal: null };

const KIND_CODE: Record<GateKind, string> = { input: 'i', const0: '0', const1: '1', output: 'o', not: 'n', and: 'a', or: 'r', nand: 'N', nor: 'R', xor: 'x', xnor: 'X' };
const CODE_KIND = Object.fromEntries(Object.entries(KIND_CODE).map(([k, v]) => [v, k])) as Record<string, GateKind>;

/** A circuit in a few hundred characters: gates as kind.x.y.inputs.name, wires as from-to-pin. */
export function encodeCircuit(c: Circuit): string {
  const index = new Map(c.gates.map((g, i) => [g.id, i]));
  const gates = c.gates.map((g) => [KIND_CODE[g.kind], g.x, g.y, g.ins, g.name ?? ''].join('.')).join('_');
  const wires = c.wires.filter((w) => index.has(w.from) && index.has(w.to)).map((w) => `${index.get(w.from)}-${index.get(w.to)}-${w.pin}`).join('_');
  return `${gates}~${wires}`;
}

export function decodeCircuit(s: string): Circuit | null {
  const [g, w = ''] = s.split('~');
  if (!g) return null;
  const gates = g.split('_').map((part, i) => {
    const [k, x, y, ins, name] = part.split('.');
    const kind = CODE_KIND[k];
    if (!kind) throw new Error('bad gate');
    return { id: `g${i}`, kind, x: Number(x) || 0, y: Number(y) || 0, ins: Math.min(4, Math.max(0, Number(ins) || 0)), name: name || undefined };
  });
  const wires = w
    ? w.split('_').map((part, i) => {
        const [a, b, p] = part.split('-').map(Number);
        if (!gates[a] || !gates[b]) throw new Error('bad wire');
        return { id: `w${i}`, from: gates[a].id, to: gates[b].id, pin: p || 0 };
      })
    : [];
  return { gates, wires };
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'expression', label: 'Expression' },
  { id: 'truth', label: 'Truth table' },
  { id: 'kmap', label: 'K-map' },
  { id: 'circuit', label: 'Circuit' },
];

const EXAMPLES = ["F(A,B,C) = A.B' + C", "F(A,B,C,D) = Σ(0,2,5,7,8,10,13,15)", 'F(P,Q,R,S) = π(0,1,2,4,5,6,8,10)', "F(A,B,C) = (A + B)'.C + A.B.C'", 'F(A,B,C) = A ⊕ B ⊕ C', "F(A,B,C,D) = Σ(1,3,7,11,15) + d(0,2,5)"];

/** The circuit's inputs, in the order they're drawn, as the function's variables. */
function circuitVars(c: Circuit): string[] {
  return c.gates
    .filter((g) => g.kind === 'input' && g.name)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((g) => g.name!)
    .filter((v, i, all) => all.indexOf(v) === i);
}

export function BooleanTool() {
  const [state, setState, reset] = useToolState<State>('boolean', () => DEFAULT, {
    read: (q) => {
      const input = q.get('e');
      if (input == null && !q.get('r') && !q.get('t') && !q.get('c')) return null;
      const letters = (q.get('v') as Letters) in LETTER_SETS ? (q.get('v') as Letters) : 'ABCD';
      const tab = (['expression', 'truth', 'kmap', 'circuit'] as Tab[]).find((t) => t === q.get('t')) ?? 'kmap';
      let circuit: Circuit | null = null;
      try {
        circuit = q.get('c') ? decodeCircuit(q.get('c')!) : null;
      } catch {
        circuit = null;
      }
      const readyMade = READY_MADE.some((r) => r.id === q.get('r')) ? q.get('r') : null;
      const u = q.get('u');
      return { input: input ?? DEFAULT.input, letters, count: Number(q.get('n')) || 0, tab, form: q.get('f') === 'pos' ? 'pos' : 'sop', answer: Number(q.get('a')) || 0, readyMade, circuit, universal: u === 'nand' || u === 'nor' ? u : null };
    },
    write: (s) => ({
      e: s.input,
      v: s.letters === 'ABCD' ? null : s.letters,
      n: s.count ? String(s.count) : null,
      t: s.tab,
      f: s.form === 'pos' ? 'pos' : null,
      a: s.answer ? String(s.answer) : null,
      r: s.readyMade,
      c: s.circuit ? encodeCircuit(s.circuit) : null,
      u: s.universal,
    }),
    valid: (v): v is State => typeof v === 'object' && v !== null && typeof (v as State).input === 'string' && typeof (v as State).tab === 'string',
  });

  const letters = LETTER_SETS[state.letters] ?? LETTER_SETS.ABCD;
  const lastGood = useRef<Parsed | null>(null);
  const parsed = useMemo((): { ok: Parsed } | { error: ParseError | Error } => {
    try {
      return { ok: parseInput(state.input, letters, state.count || undefined) };
    } catch (e) {
      return { error: e as Error };
    }
  }, [state.input, letters, state.count]);
  if ('ok' in parsed) lastGood.current = parsed.ok;
  const current = 'ok' in parsed ? parsed.ok : lastGood.current ?? parseInput(DEFAULT.input);
  const { fn, tree, name } = current;

  // The circuit: by hand, ready-made, or drawn from the function's minimal SOP or its expression.
  const circuit = useMemo((): Circuit => {
    if (state.circuit) return state.circuit;
    if (state.readyMade) {
      const rm = READY_MADE.find((r) => r.id === state.readyMade)!;
      return circuitOf(
        rm.outputs.map((o) => ({ name: o.name, tree: gnodeOf(parseExpression(o.expr)) })),
        rm.vars,
      );
    }
    if (tree) return circuitOfTree(tree, fn.vars, name);
    if (fn.vars.length <= 4) {
      const m = minimise(fn, 'sop');
      return circuitOfTree(answerTree(m, m.solutions[0], fn.vars), fn.vars, name);
    }
    return circuitOf([{ name, tree: gnodeOf(answerTreeOf(fn)) }], fn.vars);
  }, [state.circuit, state.readyMade, tree, fn, name]);

  /** A new function from the table or the map: written as its Σ list, the circuit redrawn. */
  const setFn = (next: BoolFn) => setState((s) => ({ ...s, input: cardinalText(next, name).replace(/^(\w)\(([^)]*)\)/, (_, n: string, v: string) => `${n}(${v.replace(/\s/g, '')})`), circuit: null, readyMade: null, universal: null, answer: 0 }));

  const cycle = (row: number) => {
    const v = valueAt(fn, row);
    const ones = fn.ones.filter((r) => r !== row);
    const dcs = fn.dcs.filter((r) => r !== row);
    if (v === 0) ones.push(row);
    else if (v === 1) dcs.push(row);
    setFn({ vars: fn.vars, ones: ones.sort((a, b) => a - b), dcs: dcs.sort((a, b) => a - b) });
  };

  // A circuit changed by hand rewrites the input from its first output.
  const onCircuit = (c: Circuit, extra: Partial<State> = {}) => {
    const outs = treesOf(c);
    const vars = circuitVars(c);
    setState((s) => {
      let input = s.input;
      if (outs.length && vars.length && vars.length <= MAX_VARS) {
        const t = nodeOf(outs[0].tree);
        input = `${outs[0].output.name ?? 'F'}(${vars.join(',')}) = ${toText(t)}`;
      }
      return { ...s, circuit: c, input, ...extra };
    });
  };

  const extra = useMemo(() => {
    const outs = treesOf(circuit);
    if (outs.length < 2 || fn.vars.length > MAX_VARS) return [];
    return outs.slice(1).flatMap((o) => {
      const vars = fn.vars;
      try {
        return [{ name: o.output.name ?? '?', fn: fnOfTree(nodeOf(o.tree), vars) }];
      } catch {
        return [];
      }
    });
  }, [circuit, fn.vars]);

  const inputVars = circuitVars(circuit);
  const tooWide = inputVars.length > MAX_VARS;

  const random = (n: 3 | 4, as: 'list' | 'expression') => {
    const vars = letters.slice(0, n);
    const size = 2 ** n;
    if (as === 'list') {
      const target = n === 4 ? 5 + Math.floor(Math.random() * 6) : 3 + Math.floor(Math.random() * 3);
      const ones = new Set<number>();
      while (ones.size < target) ones.add(Math.floor(Math.random() * size));
      const list = [...ones].sort((a, b) => a - b);
      const pos = Math.random() < 0.35;
      const rows = pos ? Array.from({ length: size }, (_, i) => i).filter((r) => !ones.has(r)) : list;
      setState((s) => ({ ...s, input: `F(${vars.join(',')}) = ${pos ? 'π' : 'Σ'}(${rows.join(',')})`, form: pos ? 'pos' : 'sop', circuit: null, readyMade: null, universal: null, answer: 0, tab: s.tab === 'expression' ? 'kmap' : s.tab }));
    } else {
      const terms = 2 + Math.floor(Math.random() * 2);
      const out: string[] = [];
      for (let t = 0; t < terms; t++) {
        const lits = vars.filter(() => Math.random() < 0.7).map((v) => (Math.random() < 0.5 ? `${v}'` : v));
        out.push(lits.length ? lits.join('.') : vars[0]);
      }
      setState((s) => ({ ...s, input: `F(${vars.join(',')}) = ${out.join(' + ')}`, circuit: null, readyMade: null, universal: null, answer: 0 }));
    }
  };

  // The letters and the count apply to a list. A bare list takes them as they are; a list that names
  // its variables is rewritten with the new letters or the new number of them; an expression names
  // its own, so both say so instead of doing nothing.
  const [listWarn, setListWarn] = useState<string | null>(null);
  const lhs = /^\s*([A-Za-z])\s*\(([^)]*)\)\s*=\s*/.exec(state.input);
  const isList = current.kind !== 'expression';
  const named = isList && Boolean(lhs);
  const varsNow = fn.vars;
  const rewriteVars = (vars: string[]) => setState((s) => ({ ...s, input: s.input.replace(/^\s*([A-Za-z])\s*\(([^)]*)\)/, (_m, n: string) => `${n}(${vars.join(',')})`), circuit: null, readyMade: null, universal: null, answer: 0 }));
  const chooseLetters = (v: Letters) => {
    setListWarn(null);
    if (named) rewriteVars(LETTER_SETS[v].slice(0, varsNow.length));
    setState((s) => ({ ...s, letters: v }));
  };
  const chooseCount = (n: number) => {
    setListWarn(null);
    const rows = [...(current.kind === 'maxterms' ? zerosOf(fn) : fn.ones), ...fn.dcs];
    if (n && rows.some((r) => r >= 2 ** n)) {
      const big = Math.max(...rows);
      setListWarn(`Row ${big} is too big for ${n} variables, which have rows 0 to ${2 ** n - 1}. Remove it from the list first, or choose more variables.`);
      return;
    }
    if (named) {
      const base = Object.values(LETTER_SETS).find((set) => varsNow.every((v, i) => set[i] === v)) ?? letters;
      const target = n || Math.max(2, Math.ceil(Math.log2(Math.max(1, ...rows) + 1)));
      rewriteVars(base.slice(0, target));
      setState((s) => ({ ...s, count: 0 }));
      return;
    }
    setState((s) => ({ ...s, count: n }));
  };
  const lettersWhy = !isList ? `An expression uses its own letters (${varsNow.join(', ')}); these apply to a list such as Σ(0, 2, 5).` : null;
  const countWhy = !isList ? `An expression has as many variables as it uses (${varsNow.length}: ${varsNow.join(', ')}); this applies to a list.` : null;
  const countValue = named ? String(varsNow.length) : String(state.count);

  const error = 'error' in parsed ? parsed.error : null;
  const errorAt = error instanceof ParseError ? error.at : -1;
  const sop = fn.vars.length >= 2 && fn.vars.length <= 4 ? minimise(fn, 'sop') : null;
  const pos = fn.vars.length >= 2 && fn.vars.length <= 4 ? minimise(fn, 'pos') : null;

  return (
    <div className="boolean-tool">
      <ToolBar onReset={reset}>
        <span className="tool-note">
          {name}({fn.vars.join(', ')}): {fn.ones.length} of {2 ** fn.vars.length} rows are 1.
        </span>
      </ToolBar>
      <Tabs idBase="bool" label="Views of the function" tabs={TABS} value={state.tab} onChange={(tab) => setState((s) => ({ ...s, tab }))} />
      <TabPanel idBase="bool" tab={state.tab}>
        {state.tab === 'expression' && (
          <div className="bool-expression">
            <label className="lbl" htmlFor="bool-input">
              Expression, or a minterm or maxterm list
            </label>
            <input
              id="bool-input"
              className="field num bool-input"
              value={state.input}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="characters"
              aria-invalid={error ? true : undefined}
              aria-describedby="bool-help bool-error"
              onChange={(e) => setState((s) => ({ ...s, input: e.target.value, circuit: null, readyMade: null, universal: null, answer: 0 }))}
            />
            <p id="bool-help" className="tool-note">
              Write AND as A.B or AB, OR as A + B, and NOT as A′ (or ~A). Brackets are fine. XOR is ⊕ or ^, and XNOR ⊙. Or a list: F(A,B,C,D) = Σ(0,2,5) or π(1,3).
            </p>
            {error && (
              <div id="bool-error" className="bool-error" role="alert">
                {errorAt >= 0 && (
                  <p className="bool-error-text" aria-hidden>
                    {state.input.slice(0, errorAt)}
                    <mark>{state.input[errorAt] ?? ' '}</mark>
                    {state.input.slice(errorAt + 1)}
                  </p>
                )}
                <p className="tool-error">
                  {errorAt >= 0 ? `At character ${errorAt + 1}: ` : ''}
                  {error.message}
                </p>
                <p className="tool-note">The other tabs show the last expression that could be read.</p>
              </div>
            )}
            <div className="bool-options">
              <OptionGroup
                label="Letters for a list"
                hint={named ? `Renames the list’s variables (${varsNow.join(', ')}).` : 'Names the variables of a bare list such as Σ(0, 2, 5).'}
                why={lettersWhy}
                value={named ? (Object.keys(LETTER_SETS) as Letters[]).find((k) => varsNow.every((v, i) => LETTER_SETS[k][i] === v)) ?? '' : state.letters}
                options={(Object.keys(LETTER_SETS) as Letters[]).map((k) => ({ id: k, label: k }))}
                onChange={(v) => chooseLetters(v as Letters)}
              />
              <OptionGroup
                label="Variables in a list"
                hint={named ? `The list names ${varsNow.length}; choosing another number rewrites it.` : 'How many variables a bare list has; From the list takes the fewest its rows need.'}
                why={countWhy}
                value={countValue}
                options={[
                  { id: '0', label: 'From the list' },
                  { id: '2', label: '2' },
                  { id: '3', label: '3' },
                  { id: '4', label: '4' },
                  { id: '5', label: '5' },
                ]}
                onChange={(v) => chooseCount(Number(v))}
              />
            </div>
            {listWarn && (
              <p className="tool-error" role="alert">
                {listWarn}
              </p>
            )}
            <div className="bool-rendered">
              <p className="lbl">As printed</p>
              <p className="math-host bool-big">
                <MathTex latex={tree ? `${name}(${fn.vars.join(',')})=${toTex(tree)}` : `${name}(${fn.vars.join(',')})=${current.kind === 'maxterms' ? `\\pi(${zerosList(fn)})` : `\\Sigma(${fn.ones.join(',')})`}${fn.dcs.length ? `+d(${fn.dcs.join(',')})` : ''}`} />
              </p>
              {fn.dcs.length > 0 && <BeyondSyllabus>Don’t cares are beyond the syllabus; the ISC papers don’t use them.</BeyondSyllabus>}
              {fn.vars.length > 4 && <p className="tool-note">ISC uses at most 4 variables. With 5, the truth table and circuit work; the K-map doesn’t.</p>}
            </div>
            {sop && pos && (
              <dl className="readouts bool-results" aria-live="polite">
                <dt>Minimal SOP</dt>
                <dd className="math-host">
                  <MathTex latex={answerTex(sop, sop.solutions[0], fn.vars)} />
                  {sop.solutions.length > 1 && <small> (one of {sop.solutions.length})</small>}
                </dd>
                <dt>Minimal POS</dt>
                <dd className="math-host">
                  <MathTex latex={answerTex(pos, pos.solutions[0], fn.vars)} />
                  {pos.solutions.length > 1 && <small> (one of {pos.solutions.length})</small>}
                </dd>
                <dt>Cardinal form</dt>
                <dd className="math-host bool-scroll">
                  <MathTex latex={`${name}(${fn.vars.join(',')})=\\Sigma(${fn.ones.join(',')})${fn.dcs.length ? `+d(${fn.dcs.join(',')})` : ''}=\\pi(${zerosOf(fn).join(',')})`} />
                </dd>
                <dt>Canonical SOP</dt>
                <dd className="math-host bool-scroll">
                  <MathTex latex={fn.ones.length ? `${name}=${fn.ones.map((r) => mintermTex(r, fn.vars)).join('+')}` : `${name}=0`} />
                </dd>
                <dt>Canonical POS</dt>
                <dd className="math-host bool-scroll">
                  <MathTex latex={zerosOf(fn).length ? `${name}=${zerosOf(fn).map((r) => maxtermTex(r, fn.vars)).join('\\cdot')}` : `${name}=1`} />
                </dd>
              </dl>
            )}
            <div className="mt-3">
              <p className="lbl">Try one</p>
              <div className="flex flex-wrap gap-1">
                {EXAMPLES.map((ex) => (
                  <button key={ex} type="button" className="btn btn-line bool-example" onClick={() => setState((s) => ({ ...s, input: ex, circuit: null, readyMade: null, universal: null, answer: 0, count: 0 }))}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {state.tab === 'truth' && (tooWide ? <p className="tool-note">This circuit has {inputVars.length} inputs. The truth table handles up to {MAX_VARS}; the circuit still simulates.</p> : <TruthTab fn={fn} tree={tree} name={name} onToggleRow={cycle} extra={extra} />)}
        {state.tab === 'kmap' && (tooWide ? <p className="tool-note">This circuit has {inputVars.length} inputs; a K-map takes 2 to 4.</p> : <KmapTab fn={fn} name={name} form={state.form} onForm={(form) => setState((s) => ({ ...s, form, answer: 0 }))} answer={state.answer} onAnswer={(answer) => setState((s) => ({ ...s, answer }))} onToggleCell={cycle} onRandom={random} />)}
        {state.tab === 'circuit' && (
          <CircuitTab
            circuit={circuit}
            onChange={(c) => onCircuit(c)}
            tree={tree}
            name={name}
            readyMade={state.readyMade}
            onReadyMade={(id) => {
              if (!id) {
                setState((s) => ({ ...s, readyMade: null, circuit: null, universal: null }));
                return;
              }
              const rm = READY_MADE.find((r) => r.id === id)!;
              const first = rm.outputs[0];
              setState((s) => ({ ...s, readyMade: id, circuit: null, universal: null, input: rm.vars.length <= MAX_VARS ? `${first.name}(${rm.vars.join(',')}) = ${first.expr}` : s.input }));
            }}
            onTidy={() => {
              const outs = treesOf(circuit);
              if (!outs.length) return;
              onCircuit(circuitOf(outs.map((o) => ({ name: o.output.name ?? 'F', tree: o.tree })), inputVars));
            }}
            onUniversal={(gate, trees: { name: string; tree: GNode }[]) => {
              if (!trees.length) return;
              if (state.universal === gate) {
                setState((s) => ({ ...s, universal: null }));
                return;
              }
              // Convert what was there before any earlier conversion, so NAND after NOR starts afresh.
              const from = state.universal && state.universalFrom ? state.universalFrom.map((u) => ({ name: u.name, tree: gnodeOf(parseExpression(u.expr)) })) : trees;
              onCircuit(circuitOf(from.map((t) => ({ name: t.name, tree: universal(t.tree, gate) })), inputVars), { universal: gate, universalFrom: from.map((t) => ({ name: t.name, expr: gText(t.tree) })) });
            }}
            universalShown={state.universal}
            universalFrom={state.universal ? state.universalFrom ?? null : null}
          />
        )}
      </TabPanel>
      <p className="sr-only" aria-live="polite">
        {sop ? `${name} = ${answerText(sop, sop.solutions[0], fn.vars)}` : ''}
      </p>
    </div>
  );
}

function zerosList(fn: BoolFn): string {
  const out: number[] = [];
  for (let r = 0; r < 2 ** fn.vars.length; r++) if (!fn.ones.includes(r) && !fn.dcs.includes(r)) out.push(r);
  return out.join(',');
}

/** For five variables, where no K-map applies, the circuit comes from the canonical SOP. */
function answerTreeOf(fn: BoolFn): Node {
  if (!fn.ones.length) return { k: 'const', v: 0 };
  const lits = (row: number): Node =>
    fn.vars
      .map((v, i): Node => ((row >> (fn.vars.length - 1 - i)) & 1 ? { k: 'var', name: v } : { k: 'not', a: { k: 'var', name: v } }))
      .reduce((a, b) => ({ k: 'and', a, b }));
  return fn.ones.map(lits).reduce((a, b) => ({ k: 'or', a, b }));
}

export default BooleanTool;

/** A row of choices that says what it affects, or, when it doesn't apply, is disabled with the reason. */
function OptionGroup({ label, hint, why, value, options, onChange }: { label: string; hint: string; why: string | null; value: string; options: { id: string; label: string }[]; onChange: (id: string) => void }) {
  const id = label.replace(/\W+/g, '-').toLowerCase();
  return (
    <div className="bool-option">
      <span className="lbl" id={`${id}-l`}>
        {label}
      </span>
      <div className="seg flex-wrap" role="group" aria-labelledby={`${id}-l`} aria-describedby={`${id}-h`}>
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} disabled={Boolean(why)} onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="tool-note bool-option-hint" id={`${id}-h`}>
        {why ?? hint}
      </p>
    </div>
  );
}
