// The truth table, built the way a student builds one by hand, with each intermediate column; its
// output column can be edited, and every other tab follows. Canonical forms and the law checker
// live here too, since both are read off the table.
import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { Toggle } from '../../sims/lib/ui';
import { CopyWorking, type Step } from '../shared/Working';
import { BeyondSyllabus } from '../shared/ui';
import { bitsOf, cardinalText, columnsOf, evaluate, maxtermTex, maxtermText, mintermTex, mintermText, parseInput, rowEnv, toTex, toText, valueAt, variablesOf, zerosOf, type BoolFn, type Node } from './expr';

interface Props {
  fn: BoolFn;
  tree: Node | null;
  name: string;
  onToggleRow: (row: number) => void;
  /** Extra outputs, as a ready-made circuit has. */
  extra?: { name: string; fn: BoolFn }[];
}

export function TruthTab({ fn, tree, name, onToggleRow, extra = [] }: Props) {
  const [steps, setSteps] = useState(true);
  const n = fn.vars.length;
  const rows = 2 ** n;
  const columns = useMemo(() => (tree && steps ? columnsOf(tree).slice(0, -1) : []), [tree, steps]);
  const zeros = zerosOf(fn);
  return (
    <div>
      <div className="tool-actions">
        {tree && <Toggle label="Show the intermediate columns" checked={steps} onChange={setSteps} />}
      </div>
      {n > 4 && <p className="tool-note">ISC uses at most 4 variables; 5 are shown here for practice.</p>}
      <div className="table-wrap truth-wrap" tabIndex={0} role="region" aria-label="Truth table">
        <table className="isc-table truth-table">
          <caption className="sr-only">
            Truth table of {name}. The output column can be changed: press a value to cycle 0, 1 and X.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="num">
                Row
              </th>
              {fn.vars.map((v) => (
                <th key={v} scope="col" className="truth-in">
                  {v}
                </th>
              ))}
              {columns.map((c, i) => (
                <th key={i} scope="col" className="math-host truth-mid">
                  <MathTex latex={toTex(c)} />
                </th>
              ))}
              <th scope="col" className="truth-out">
                {name}
              </th>
              {extra.map((e) => (
                <th key={e.name} scope="col" className="truth-out">
                  {e.name}
                </th>
              ))}
              <th scope="col">Term</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => {
              const env = rowEnv(fn.vars, r);
              const v = valueAt(fn, r);
              return (
                <tr key={r} data-on={v === 1 || undefined}>
                  <td className="num">{r}</td>
                  {bitsOf(r, n).map((b, i) => (
                    <td key={i} className="num truth-in">
                      {b}
                    </td>
                  ))}
                  {columns.map((c, i) => (
                    <td key={i} className="num truth-mid">
                      {evaluate(c, env) ? 1 : 0}
                    </td>
                  ))}
                  <td className="truth-out">
                    <button type="button" className="truth-cell" data-value={v} aria-label={`Row ${r}: ${name} = ${v === 'X' ? "don't care" : v}. Press to change.`} onClick={() => onToggleRow(r)}>
                      {v}
                    </button>
                  </td>
                  {extra.map((e) => (
                    <td key={e.name} className="num truth-out">
                      {valueAt(e.fn, r)}
                    </td>
                  ))}
                  <td className="truth-term">
                    {v === 1 ? `m${r} (minterm)` : v === 0 ? `M${r} (maxterm)` : 'd (don’t care)'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {fn.dcs.length > 0 && (
        <p className="tool-note mt-1">
          <BeyondSyllabus>Don’t cares are beyond the syllabus.</BeyondSyllabus> The ISC papers never use them.
        </p>
      )}
      <Canonical fn={fn} name={name} />
      <LawCheck vars={fn.vars} />
      <p className="sr-only" aria-live="polite">
        {name} is 1 in {fn.ones.length} rows and 0 in {zeros.length}.
      </p>
    </div>
  );
}

function Canonical({ fn, name }: { fn: BoolFn; name: string }) {
  const zeros = zerosOf(fn);
  const sopTex = fn.ones.length ? fn.ones.map((r) => mintermTex(r, fn.vars)).join('+') : '0';
  const posTex = zeros.length ? zeros.map((r) => maxtermTex(r, fn.vars)).join('\\cdot ') : '1';
  const head = `${name}(${fn.vars.join(',')})`;
  const steps: Step[] = [
    { say: 'Canonical SOP:', tex: `${head}=${sopTex}`, text: `${head} = ${fn.ones.map((r) => mintermText(r, fn.vars)).join(' + ') || '0'}` },
    { say: 'Cardinal form:', text: cardinalText(fn, name, 'sop') },
    { say: 'Canonical POS:', tex: `${head}=${posTex}`, text: `${head} = ${zeros.map((r) => maxtermText(r, fn.vars)).join('.') || '1'}` },
    { say: 'Cardinal form:', text: cardinalText(fn, name, 'pos') },
  ];
  return (
    <section className="tool-section" aria-labelledby="canonical-h">
      <h3 id="canonical-h">Canonical forms</h3>
      <p className="tool-note">Every variable appears in every term. Each minterm comes from a row where {name} = 1, each maxterm from a row where {name} = 0.</p>
      <dl className="canonical">
        <dt>SOP</dt>
        <dd>
          <span className="math-host canonical-math">
            <MathTex latex={`${head}=${sopTex}`} />
          </span>
          <span className="canonical-index">
            = Σ({fn.ones.map((r) => `m${r}`).join(', ')})
          </span>
        </dd>
        <dt>POS</dt>
        <dd>
          <span className="math-host canonical-math">
            <MathTex latex={`${head}=${posTex}`} />
          </span>
          <span className="canonical-index">
            = π({zeros.map((r) => `M${r}`).join(', ')})
          </span>
        </dd>
      </dl>
      <CopyWorking title={`Canonical forms of ${name}`} steps={steps} label="Copy the canonical forms" />
    </section>
  );
}

const LAWS: { name: string; left: string; right: string }[] = [
  { name: "De Morgan's law (first)", left: "(A + B)'", right: "A'.B'" },
  { name: "De Morgan's law (second)", left: "(A.B)'", right: "A' + B'" },
  { name: 'Absorption', left: 'A + A.B', right: 'A' },
  { name: 'Absorption (dual)', left: 'A.(A + B)', right: 'A' },
  { name: 'Distributive law', left: 'A + B.C', right: '(A + B).(A + C)' },
  { name: 'A + A′B', left: "A + A'B", right: 'A + B' },
  { name: 'Consensus', left: "AB + A'C + BC", right: "AB + A'C" },
  { name: 'Involution', left: "(A')'", right: 'A' },
];

function LawCheck({ vars }: { vars: string[] }) {
  const [left, setLeft] = useState(LAWS[0].left);
  const [right, setRight] = useState(LAWS[0].right);
  const parsed = useMemo(() => {
    try {
      const a = parseInput(left);
      const b = parseInput(right);
      if (!a.tree || !b.tree) return { error: 'Type two expressions to compare, not lists.' };
      const all = [...new Set([...variablesOf(a.tree), ...variablesOf(b.tree)])].sort();
      if (all.length > 5) return { error: 'Use up to 5 variables.' };
      const rows = Array.from({ length: 2 ** all.length }, (_, r) => {
        const env = rowEnv(all, r);
        return { r, l: evaluate(a.tree!, env), rv: evaluate(b.tree!, env), bits: bitsOf(r, all.length) };
      });
      return { all, rows, a: a.tree, b: b.tree, differ: rows.find((x) => x.l !== x.rv) ?? null };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [left, right]);
  void vars;
  return (
    <section className="tool-section" aria-labelledby="law-h">
      <h3 id="law-h">Verify a law with a truth table</h3>
      <div className="law-pick">
        <label className="lbl" htmlFor="law-pick">
          A law to start from
        </label>
        <select
          id="law-pick"
          className="field"
          onChange={(e) => {
            const law = LAWS[Number(e.target.value)];
            setLeft(law.left);
            setRight(law.right);
          }}
        >
          {LAWS.map((l, i) => (
            <option key={l.name} value={i}>
              {l.name}
            </option>
          ))}
        </select>
      </div>
      <div className="law-inputs">
        <label>
          <span className="lbl">Left side</span>
          <input className="field num" value={left} onChange={(e) => setLeft(e.target.value)} spellCheck={false} autoComplete="off" />
        </label>
        <span className="law-eq" aria-hidden>
          =
        </span>
        <label>
          <span className="lbl">Right side</span>
          <input className="field num" value={right} onChange={(e) => setRight(e.target.value)} spellCheck={false} autoComplete="off" />
        </label>
      </div>
      {'error' in parsed ? (
        <p className="tool-error mt-1">{parsed.error}</p>
      ) : (
        <>
          <p className={parsed.differ ? 'tool-error mt-2' : 'tool-good mt-2'} role="status">
            {parsed.differ ? (
              <>
                <X size={16} aria-hidden /> Not equal. They first differ in row {parsed.differ.r} ({parsed.all.map((v, i) => `${v} = ${parsed.differ!.bits[i]}`).join(', ')}): the left side is {Number(parsed.differ.l)} and the right side {Number(parsed.differ.rv)}.
              </>
            ) : (
              <>
                <Check size={16} aria-hidden /> Equal: the two columns agree in every one of the {parsed.rows.length} rows, so the identity holds.
              </>
            )}
          </p>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Truth table">
            <table className="isc-table truth-table law-table">
              <caption className="sr-only">Both sides, row by row</caption>
              <thead>
                <tr>
                  {parsed.all.map((v) => (
                    <th key={v} scope="col">
                      {v}
                    </th>
                  ))}
                  <th scope="col" className="math-host">
                    <MathTex latex={toTex(parsed.a)} />
                  </th>
                  <th scope="col" className="math-host">
                    <MathTex latex={toTex(parsed.b)} />
                  </th>
                </tr>
              </thead>
              <tbody>
                {parsed.rows.map((row) => (
                  <tr key={row.r} data-differ={row.l !== row.rv || undefined}>
                    {row.bits.map((b, i) => (
                      <td key={i} className="num">
                        {b}
                      </td>
                    ))}
                    <td className="num">{Number(row.l)}</td>
                    <td className="num">
                      {Number(row.rv)}
                      {row.l !== row.rv && <span className="law-mark"> differs</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tool-note mt-1">
            {toText(parsed.a)} {parsed.differ ? '≠' : '='} {toText(parsed.b)}
          </p>
        </>
      )}
    </section>
  );
}
