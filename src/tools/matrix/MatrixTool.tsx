// The matrix calculator: up to three matrices, every Class XII operation, and each answer worked as
// an ISC answer is written, in exact fractions.
import { Dices } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { Plot } from '../../sims/lib/plot';
import { Choice, Toggle } from '../../sims/lib/ui';
import { useToolState } from '../shared/state';
import { BeyondSyllabus, Describe, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { cramer, equationTex, EquationError, matrixMethod, parseSystem } from './equations';
import { evaluate } from './expression';
import { gridToParam, MatrixInput, paramToGrid, readGrid, resize, type Grid } from './MatrixInput';
import { addOp, adjointOp, bestLine, detByPropertiesOp, detOp, gaussJordanOp, identityOp, inverseOp, mulOp, parsePoly, polyTex, powerOp, scaleOp, symSkewOp, transposeOp, type Outcome } from './ops';
import { decimal, det, matTex, mul, parseEntry, q, tex, type Mat } from './rational';
import './matrix.css';

type Op = 'add' | 'sub' | 'scale' | 'mul' | 'transpose' | 'symskew' | 'det' | 'adj' | 'inv' | 'eqs' | 'power' | 'expr';

const OPS: { id: Op; label: string; needs: ('A' | 'B')[] }[] = [
  { id: 'inv', label: 'Inverse', needs: ['A'] },
  { id: 'det', label: 'Determinant', needs: ['A'] },
  { id: 'adj', label: 'Minors, cofactors, adjoint', needs: ['A'] },
  { id: 'eqs', label: 'Simultaneous equations', needs: [] },
  { id: 'mul', label: 'A × B', needs: ['A', 'B'] },
  { id: 'add', label: 'A + B', needs: ['A', 'B'] },
  { id: 'sub', label: 'A − B', needs: ['A', 'B'] },
  { id: 'scale', label: 'kA', needs: ['A'] },
  { id: 'transpose', label: 'Transpose', needs: ['A'] },
  { id: 'symskew', label: 'Symmetric + skew', needs: ['A'] },
  { id: 'power', label: 'Powers and identities', needs: ['A'] },
  { id: 'expr', label: 'With A, B and C', needs: ['A'] },
];

interface State {
  /** The random button makes matrices whose inverse has small whole-number entries. */
  nice?: boolean;
  A: Grid;
  B: Grid;
  C: Grid;
  showC: boolean;
  op: Op;
  k: string;
  along: string;
  props: boolean;
  method: 'adjoint' | 'rows';
  solve: 'matrix' | 'cramer';
  eqs: string;
  power: number;
  identity: string;
  expr: string;
  big: boolean;
}

const g = (cells: (number | string)[][]): Grid => ({ r: cells.length, c: cells[0].length, cells: cells.map((r) => r.map(String)) });

const DEFAULT: State = {
  A: g([
    [3, 2, 1],
    [2, 1, 2],
    [1, 1, 1],
  ]),
  B: g([
    [1, 0, 2],
    [0, 1, -1],
    [2, 1, 0],
  ]),
  C: g([
    [1, 1, 0],
    [0, 2, 1],
    [1, 0, 1],
  ]),
  showC: false,
  op: 'inv',
  k: '2',
  along: 'best',
  props: false,
  method: 'adjoint',
  solve: 'matrix',
  eqs: '3x + 2y + z = 41\n2x + y + 2z = 29\nx + y + z = 22',
  power: 2,
  identity: 'A^2 - 5A + 7I',
  expr: 'A(B + C)',
  big: false,
};

function randomInt(lo: number, hi: number): number {
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

/** A random matrix. "Nice" ones are built as L·U with a small determinant, so the inverse has small entries. */
function randomGrid(n: number, nice: boolean): Grid {
  if (!nice || n === 1) return g(Array.from({ length: n }, () => Array.from({ length: n }, () => randomInt(-5, 6))));
  for (;;) {
    const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : j < i ? randomInt(-2, 2) : 0)));
    const d = [1, -1, 2, -2][randomInt(0, 3)];
    const U = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, j) => (r === j ? (r === n - 1 ? d : [1, -1][randomInt(0, 1)]) : j > r ? randomInt(-2, 2) : 0)));
    const m = L.map((row) => U[0].map((_, j) => row.reduce((s, x, k) => s + x * U[k][j], 0)));
    // Shuffle the rows, so the pattern isn't always a triangle in disguise.
    const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
    const out = order.map((i) => m[i]);
    if (out.flat().every((x) => Math.abs(x) <= 9) && out.flat().filter((x) => x === 0).length <= n) return g(out);
  }
}

export function MatrixTool() {
  const [state, setState, reset] = useToolState<State>('matrices', () => DEFAULT, {
    read: (p) => {
      const A = paramToGrid(p.get('a'));
      const op = OPS.find((o) => o.id === p.get('op'))?.id;
      if (!A && !op && !p.get('eqs')) return null;
      return {
        ...DEFAULT,
        A: A ?? DEFAULT.A,
        B: paramToGrid(p.get('b')) ?? DEFAULT.B,
        C: paramToGrid(p.get('c')) ?? DEFAULT.C,
        showC: Boolean(p.get('c')),
        op: op ?? DEFAULT.op,
        k: p.get('k') ?? DEFAULT.k,
        along: p.get('along') ?? 'best',
        props: p.get('props') === '1',
        method: p.get('method') === 'rows' ? 'rows' : 'adjoint',
        solve: p.get('solve') === 'cramer' ? 'cramer' : 'matrix',
        eqs: p.get('eqs') ?? DEFAULT.eqs,
        power: Number(p.get('n')) || 2,
        identity: p.get('id') ?? DEFAULT.identity,
        expr: p.get('x') ?? DEFAULT.expr,
        nice: p.get('nice') !== '0',
        big: p.get('big') === '1' || [A, paramToGrid(p.get('b'))].some((m) => m && (m.r > 3 || m.c > 3)),
      };
    },
    write: (s) => {
      const op = OPS.find((o) => o.id === s.op)!;
      const usesB = op.needs.includes('B') || (s.op === 'expr' && /B/.test(s.expr));
      const usesC = s.op === 'expr' && /C/.test(s.expr);
      return {
        op: s.op,
        a: s.op === 'eqs' ? null : gridToParam(s.A),
        b: usesB ? gridToParam(s.B) : null,
        c: usesC && s.showC ? gridToParam(s.C) : null,
        k: s.op === 'scale' ? s.k : null,
        along: s.op === 'det' && s.along !== 'best' ? s.along : null,
        props: s.op === 'det' && s.props ? '1' : null,
        method: s.op === 'inv' && s.method === 'rows' ? 'rows' : null,
        solve: s.op === 'eqs' && s.solve === 'cramer' ? 'cramer' : null,
        eqs: s.op === 'eqs' ? s.eqs : null,
        n: s.op === 'power' ? String(s.power) : null,
        id: s.op === 'power' ? s.identity : null,
        x: s.op === 'expr' ? s.expr : null,
        big: s.big ? '1' : null,
        nice: s.nice === false ? '0' : null,
      };
    },
    valid: (v): v is State => typeof v === 'object' && v !== null && 'A' in v && 'op' in v,
  });
  const [mark, setMark] = useState<{ i: number; j: number } | null>(null);
  const nice = state.nice !== false;
  const set = <K extends keyof State>(key: K, value: State[K]) => setState((s) => ({ ...s, [key]: value }));
  const max = state.big ? 4 : 3;
  const op = OPS.find((o) => o.id === state.op)!;

  const A = readGrid(state.A);
  const B = readGrid(state.B);
  const C = readGrid(state.C);

  const outcome = useMemo((): (Outcome & { title: string }) | null => {
    const title = OPS.find((o) => o.id === state.op)!.label;
    if (state.op === 'eqs') return null;
    if ('error' in A) return { ok: false, problem: `In A: ${A.error}`, steps: [], title };
    const a = A.m as Mat;
    const b = 'm' in B ? (B.m as Mat) : null;
    if (op.needs.includes('B') && !b) return { ok: false, problem: `In B: ${(B as { error: string }).error}`, steps: [], title };
    switch (state.op) {
      case 'add':
        return { ...addOp(a, b!), title: 'A + B' };
      case 'sub':
        return { ...addOp(a, b!, true), title: 'A − B' };
      case 'scale': {
        const k = parseEntry(state.k);
        if (!k) return { ok: false, problem: `"${state.k}" isn't a number for k.`, steps: [], title };
        return { ...scaleOp(k, a), title: `${state.k}A` };
      }
      case 'mul':
        return { ...mulOp(a, b!), title: 'AB' };
      case 'transpose':
        return { ...transposeOp(a), title: 'The transpose of A' };
      case 'symskew':
        return { ...symSkewOp(a), title: 'A as a symmetric plus a skew-symmetric matrix' };
      case 'det': {
        if (state.props) return { ...detByPropertiesOp(a), title: '|A|, using the properties of determinants' };
        const best = bestLine(a);
        const along = state.along === 'best' ? best : { kind: state.along[0] === 'r' ? ('row' as const) : ('col' as const), index: Number(state.along.slice(1)) };
        if (along.index >= a.length) return { ...detOp(a, best), title: '|A|' };
        return { ...detOp(a, along), title: '|A|' };
      }
      case 'adj':
        return { ...adjointOp(a), title: 'The minors, cofactors and adjoint of A' };
      case 'inv':
        return state.method === 'rows' ? { ...gaussJordanOp(a), title: 'A⁻¹ by elementary row operations' } : { ...inverseOp(a), title: 'A⁻¹ = (1/|A|) adj A' };
      case 'power': {
        const poly = parsePoly(state.identity);
        const pw = powerOp(a, state.power);
        if (!pw.ok) return { ...pw, title };
        if (state.identity.trim() && poly) {
          const id = identityOp(a, poly);
          return { ...id, steps: [...pw.steps.map((s) => ({ ...s, result: false })), ...id.steps], title: `A${['', '', '²', '³', '⁴', '⁵'][state.power]}, and ${state.identity}` };
        }
        return { ...pw, title: `A${['', '', '²', '³', '⁴', '⁵'][state.power]}` };
      }
      case 'expr': {
        try {
          const r = evaluate(state.expr, { A: a, B: b ?? undefined, C: state.showC && 'm' in C ? (C.m as Mat) : undefined });
          return { ok: true, result: r.result, steps: r.steps, title: state.expr };
        } catch (e) {
          return { ok: false, problem: (e as Error).message, steps: [], title };
        }
      }
    }
    return null;
  }, [state, A, B, C, op]);

  const showB = op.needs.includes('B') || (state.op === 'expr' && /B/.test(state.expr));
  const showCIn = state.op === 'expr' && state.showC;

  const randomise = () => {
    const n = Math.min(max, state.A.r === state.A.c ? state.A.r : 3);
    setState((s) => ({ ...s, A: randomGrid(n, nice), B: showB ? randomGrid(n, nice) : s.B }));
  };

  return (
    <div className="matrix-tool">
      <ToolBar onReset={reset}>
        <button type="button" className="btn btn-line" onClick={randomise}>
          <Dices size={16} aria-hidden /> Random matrix
        </button>
        <Toggle label="Nice inverse" checked={nice} onChange={(v) => setState((s) => ({ ...s, nice: v }))} />
        <Toggle
          label={
            <>
              Larger matrices <BeyondSyllabus>(4 × 4, beyond the syllabus)</BeyondSyllabus>
            </>
          }
          checked={state.big}
          onChange={(v) => setState((s) => ({ ...s, big: v, A: v ? s.A : resize(s.A, Math.min(3, s.A.r), Math.min(3, s.A.c)), B: v ? s.B : resize(s.B, Math.min(3, s.B.r), Math.min(3, s.B.c)) }))}
        />
      </ToolBar>

      <div className="seg mat-ops flex-wrap" role="group" aria-label="Operation">
        {OPS.map((o) => (
          <button key={o.id} type="button" aria-pressed={state.op === o.id} onClick={() => set('op', o.id)}>
            {o.label}
          </button>
        ))}
      </div>

      <div className="mat-layout">
        <div className="mat-inputs">
          {state.op === 'eqs' ? (
            <Equations value={state.eqs} onChange={(v) => set('eqs', v)} solve={state.solve} onSolve={(v) => set('solve', v)} />
          ) : (
            <>
              <MatrixInput name="A" grid={state.A} max={max} onChange={(v) => set('A', v)} mark={state.op === 'mul' && mark ? { row: mark.i } : undefined} />
              {showB && <MatrixInput name="B" grid={state.B} max={max} onChange={(v) => set('B', v)} mark={state.op === 'mul' && mark ? { col: mark.j } : undefined} />}
              {showCIn && <MatrixInput name="C" grid={state.C} max={max} onChange={(v) => set('C', v)} />}
              <OpOptions state={state} set={set} a={'m' in A ? (A.m as Mat) : null} />
            </>
          )}
        </div>

        <div className="mat-result" aria-live="polite">
          {state.op === 'eqs' ? (
            <EquationsResult src={state.eqs} solve={state.solve} />
          ) : outcome && !outcome.ok ? (
            <p className="tool-error" role="alert">
              {outcome.problem}
            </p>
          ) : outcome ? (
            <>
              {outcome.result && (
                <ResultMatrix m={outcome.result} pressable={state.op === 'mul'} mark={mark} onPress={(i, j) => setMark(mark && mark.i === i && mark.j === j ? null : { i, j })} title={outcome.title} />
              )}
              {state.op === 'mul' && mark && 'm' in A && 'm' in B && outcome.result && <DotProduct a={A.m as Mat} b={B.m as Mat} i={mark.i} j={mark.j} />}
              {outcome.value !== undefined && state.op === 'det' && (
                <p className="mat-answer">
                  <MathTex latex={`|A|=${tex(outcome.value)}`} />
                </p>
              )}
              <section className="tool-section" aria-label="Working">
                <h2 className="tool-subhead">Working</h2>
                <WorkingLines steps={outcome.steps} />
                <div className="tool-actions">
                  <CopyWorking title={outcome.title} steps={outcome.steps} />
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function OpOptions({ state, set, a }: { state: State; set: <K extends keyof State>(k: K, v: State[K]) => void; a: Mat | null }) {
  if (state.op === 'scale') {
    return (
      <label className="mat-option">
        <span className="lbl">k</span>
        <input className="field num" style={{ maxWidth: '7rem' }} value={state.k} onChange={(e) => set('k', e.target.value)} />
      </label>
    );
  }
  if (state.op === 'det' && a && a.length >= 3 && a.length === a[0].length) {
    const best = bestLine(a);
    const name = (kind: 'row' | 'col', i: number) => `${kind === 'row' ? 'Row' : 'Column'} ${i + 1}`;
    return (
      <div className="mat-option">
        <label>
          <span className="lbl">Expand along</span>
          <select className="field" value={state.along} onChange={(e) => set('along', e.target.value)} disabled={state.props}>
            <option value="best">The best line: {name(best.kind, best.index)}</option>
            {a.map((_, i) => (
              <option key={`r${i}`} value={`r${i}`}>
                {name('row', i)}
              </option>
            ))}
            {a.map((_, i) => (
              <option key={`c${i}`} value={`c${i}`}>
                {name('col', i)}
              </option>
            ))}
          </select>
        </label>
        <p className="tool-note">
          Hint: {name(best.kind, best.index)} has {best.zeros} zero{best.zeros === 1 ? '' : 's'}, the most of any line, so it needs the fewest minors.
        </p>
        <Toggle label="Simplify with row operations first" checked={state.props} onChange={(v) => set('props', v)} />
      </div>
    );
  }
  if (state.op === 'inv') {
    return (
      <Choice
        label="Method"
        value={state.method}
        onChange={(v) => set('method', v)}
        options={[
          { id: 'adjoint', label: 'Adjoint (ISC)' },
          {
            id: 'rows',
            label: (
              <>
                Row operations <span className="sr-only">(beyond the syllabus)</span>
              </>
            ),
          },
        ]}
      />
    );
  }
  if (state.op === 'power') {
    const poly = parsePoly(state.identity);
    return (
      <div className="mat-option">
        <Choice label="Power" value={String(state.power) as '2' | '3' | '4' | '5'} onChange={(v) => set('power', Number(v))} options={['2', '3', '4', '5'].map((p) => ({ id: p as '2' | '3' | '4' | '5', label: `A${['', '', '²', '³', '⁴', '⁵'][Number(p)]}` }))} />
        <label>
          <span className="lbl">Check an identity, = O</span>
          <input className="field num" value={state.identity} onChange={(e) => set('identity', e.target.value)} placeholder="A^2 - 5A + 7I" />
        </label>
        {state.identity.trim() && !poly && <p className="tool-error">Write it in A and I, such as A^2 − 5A + 7I, up to A^3.</p>}
        {poly && (
          <p className="tool-note">
            <MathTex latex={`${polyTex(poly)}=O`} />
          </p>
        )}
      </div>
    );
  }
  if (state.op === 'expr') {
    return (
      <div className="mat-option">
        <label>
          <span className="lbl">Expression</span>
          <input className="field num" value={state.expr} onChange={(e) => set('expr', e.target.value)} placeholder="A(B + C)" />
        </label>
        <p className="tool-note">A, B and C with +, −, numbers and brackets; A′ for the transpose, A^−1 for the inverse, A^2 for a square.</p>
        <Toggle label="Use matrix C" checked={state.showC} onChange={(v) => set('showC', v)} />
      </div>
    );
  }
  return null;
}

function ResultMatrix({ m, pressable, mark, onPress, title }: { m: Mat; pressable: boolean; mark: { i: number; j: number } | null; onPress: (i: number, j: number) => void; title: string }) {
  if (!pressable) {
    return (
      <div className="mat-answer">
        <p className="lbl">{title}</p>
        <div className="math-host">
          <MathTex latex={matTex(m)} />
        </div>
      </div>
    );
  }
  return (
    <div className="mat-answer">
      <p className="lbl">{title}. Press an entry to see where it came from.</p>
      <div className="mat-press" role="grid" aria-label="The product, entry by entry" style={{ gridTemplateColumns: `repeat(${m[0].length}, minmax(3rem, auto))` }}>
        {m.map((row, i) => (
          <div key={i} role="row" style={{ display: 'contents' }}>
            {row.map((x, j) => (
              <button key={j} type="button" role="gridcell" className="mat-press-cell math-host" aria-pressed={mark?.i === i && mark?.j === j} aria-label={`Row ${i + 1}, column ${j + 1}: ${x.toFraction()}`} onClick={() => onPress(i, j)}>
                <MathTex latex={tex(x)} />
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DotProduct({ a, b, i, j }: { a: Mat; b: Mat; i: number; j: number }) {
  const sum = mul([a[i]], b.map((r) => [r[j]]))[0][0];
  return (
    <Describe>
      Entry ({i + 1}, {j + 1}) is row {i + 1} of A times column {j + 1} of B:{' '}
      <span className="math-host">
        <MathTex latex={`${a[i].map((x, k) => `(${tex(x)})(${tex(b[k][j])})`).join('+')}=${tex(sum)}`} />
      </span>
    </Describe>
  );
}

function Equations({ value, onChange, solve, onSolve }: { value: string; onChange: (v: string) => void; solve: 'matrix' | 'cramer'; onSolve: (v: 'matrix' | 'cramer') => void }) {
  return (
    <div className="mat-eqs">
      <label className="lbl" htmlFor="mat-eqs">
        Equations, one on each line
      </label>
      <textarea id="mat-eqs" className="field num mat-eqs-input" rows={4} value={value} spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      <p className="tool-note">Such as 2x + 3y − z = 5. Two or three unknowns; fractions and decimals are fine.</p>
      <Choice
        label="Method"
        value={solve}
        onChange={onSolve}
        options={[
          { id: 'matrix', label: 'Matrix method' },
          { id: 'cramer', label: 'Cramer’s rule' },
        ]}
      />
      {solve === 'cramer' && (
        <p className="tool-note">
          <BeyondSyllabus>Cramer’s rule is beyond the 2028 syllabus.</BeyondSyllabus> ISC asks for the matrix method.
        </p>
      )}
    </div>
  );
}

function EquationsResult({ src, solve }: { src: string; solve: 'matrix' | 'cramer' }) {
  const result = useMemo(() => {
    try {
      const sys = parseSystem(src);
      return { sys, sol: solve === 'cramer' ? cramer(sys) : matrixMethod(sys) };
    } catch (e) {
      return { error: e instanceof EquationError ? `${e.line ? `Equation ${e.line + 1}: ` : ''}${e.message}` : (e as Error).message };
    }
  }, [src, solve]);
  if ('error' in result) return <p className="tool-error" role="alert">{result.error}</p>;
  const { sys, sol } = result;
  const steps: Step[] = sol.steps;
  return (
    <>
      <div className="mat-answer">
        <p className="lbl">{sol.kind === 'unique' ? 'Solution' : 'Result'}</p>
        {sol.kind === 'unique' ? (
          <p className="math-host mat-solution">
            <MathTex latex={sys.vars.map((v, i) => `${v}=${tex(sol.x![i])}`).join(',\\quad ')} />
          </p>
        ) : (
          <p className="mat-solution">{sol.kind === 'none' ? 'Inconsistent: no solution.' : 'Consistent: infinitely many solutions.'}</p>
        )}
        {sol.kind === 'unique' && sol.x!.some((x) => x.d !== 1n) && <p className="tool-note">As decimals: {sys.vars.map((v, i) => `${v} ≈ ${decimal(sol.x![i])}`).join(', ')}</p>}
      </div>
      {sys.vars.length === 2 && <LinesGraph A={sys.A} B={sys.B} vars={sys.vars} x={sol.x} />}
      <section className="tool-section" aria-label="Working">
        <h2 className="tool-subhead">Working</h2>
        <WorkingLines steps={steps} />
        <div className="tool-actions">
          <CopyWorking title={`Solving ${sys.A.map((_, i) => equationTex(sys, i)).join(', ').replace(/\\/g, '')} by ${solve === 'cramer' ? 'Cramer’s rule' : 'the matrix method'}`} steps={steps} />
        </div>
      </section>
    </>
  );
}

/** Two equations in two unknowns as two lines, meeting at the solution. Uses the plotter's own drawing. */
function LinesGraph({ A, B, vars, x }: { A: Mat; B: Mat; vars: string[]; x?: ReturnType<typeof q>[] }) {
  const num = (v: ReturnType<typeof q>) => v.valueOf();
  const sx = x ? num(x[0]) : 0;
  const sy = x ? num(x[1]) : 0;
  const span = Math.max(6, Math.abs(sx) * 1.6 + 2, Math.abs(sy) * 1.6 + 2);
  const series = A.map((row, i) => {
    const a = num(row[0]);
    const b = num(row[1]);
    const c = num(B[i][0]);
    return { a, b, c, color: i === 0 ? 'pencil-1' : 'pencil-2', dash: i === 1 };
  });
  return (
    <figure className="mat-graph">
      <Plot
        height={240}
        label={`The two equations as lines${x ? `, meeting at (${decimal(x[0])}, ${decimal(x[1])})` : det(A).n === 0n ? ', which are parallel or the same line' : ''}.`}
        model={{
          x: [sx - span, sx + span],
          y: [sy - span, sy + span],
          series: series.filter((s) => s.b !== 0).map((s) => ({ fn: (t: number) => (s.c - s.a * t) / s.b, color: s.color, dash: s.dash, width: 2 })),
          vlines: series.filter((s) => s.b === 0 && s.a !== 0).map((s) => ({ x: s.c / s.a, color: s.color })),
          markers: x ? [{ x: sx, y: sy, color: 'accent', label: `(${decimal(x[0])}, ${decimal(x[1])})` }] : [],
          xLabel: vars[0],
          yLabel: vars[1],
        }}
      />
      <figcaption className="tool-note">Solid: equation 1. Dashed: equation 2.</figcaption>
    </figure>
  );
}

export default MatrixTool;
