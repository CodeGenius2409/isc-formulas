// Simultaneous equations typed as a student writes them, "2x + 3y − z = 5", turned into AX = B and
// solved by the matrix method X = A⁻¹B, by Cramer's rule, and checked by substituting back.
import type { Step } from '../shared/Working';
import { detOp, bestLine, inverseOp } from './ops';
import { adjoint, det, inverse, isZero, isZeroMat, matTex, matText, mul, ONE, q, rank, tex, texB, text, ZERO, type Mat, type Q } from './rational';

export interface System {
  vars: string[];
  A: Mat;
  B: Mat;
}

export class EquationError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(message);
  }
}

const NUM = String.raw`(?:\d+(?:\.\d+)?(?:\/\d+)?|\.\d+)`;

/** One side of an equation as {variable: coefficient}, constants under ''. */
function side(src: string, line: number): Map<string, Q> {
  const s = src.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/·|\*/g, '');
  const out = new Map<string, Q>();
  if (!s) throw new EquationError('One side of the equation is empty.', line);
  const re = new RegExp(String.raw`([+-]?)(${NUM})?([a-z])?`, 'gy');
  let i = 0;
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || m[0] === '' || (m[2] === undefined && m[3] === undefined)) throw new EquationError(`Couldn't read "${s.slice(i, i + 6)}". Write terms such as 2x, −y or 3/2z.`, line);
    if (i > 0 && !m[1]) throw new EquationError(`Put a + or − between terms, near "${s.slice(i, i + 6)}".`, line);
    const k = m[2] !== undefined ? q(m[2]) : ONE;
    const c = m[1] === '-' ? k.neg() : k;
    const key = m[3] ?? '';
    out.set(key, (out.get(key) ?? ZERO).add(c));
    i = re.lastIndex;
  }
  return out;
}

/** Reads one equation per line. Variables are single letters; x, y, z come first if used. */
export function parseSystem(src: string): System {
  const lines = src
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > 3) throw new EquationError('Type 2 or 3 equations, one on each line.', 0);
  const parsed = lines.map((l, n) => {
    const parts = l.split('=');
    if (parts.length !== 2) throw new EquationError(`Equation ${n + 1} needs exactly one "=".`, n);
    const left = side(parts[0], n);
    const right = side(parts[1], n);
    // Everything with a variable to the left, constants to the right.
    const row = new Map<string, Q>();
    for (const [k, v] of left) row.set(k, (row.get(k) ?? ZERO).add(k ? v : v.neg()));
    for (const [k, v] of right) row.set(k, (row.get(k) ?? ZERO).add(k ? v.neg() : v));
    return row;
  });
  const letters = [...new Set(parsed.flatMap((r) => [...r.keys()].filter(Boolean)))];
  const order = ['x', 'y', 'z'].filter((v) => letters.includes(v));
  const vars = [...order, ...letters.filter((v) => !order.includes(v)).sort()];
  if (vars.length !== lines.length) throw new EquationError(`There are ${lines.length} equations in ${vars.length} unknown${vars.length === 1 ? '' : 's'} (${vars.join(', ') || 'none'}). The matrix method needs as many equations as unknowns.`, 0);
  const A = parsed.map((r) => vars.map((v) => r.get(v) ?? ZERO));
  const B = parsed.map((r) => [r.get('') ?? ZERO]);
  return { vars, A, B };
}

export function equationTex(sys: System, i: number): string {
  let out = '';
  sys.vars.forEach((v, j) => {
    const c = sys.A[i][j];
    if (isZero(c)) return;
    const mag = c.abs();
    const coef = mag.equals(ONE) ? '' : tex(mag);
    out += `${c.s < 0n ? '-' : out ? '+' : ''}${coef}${v}`;
  });
  return `${out || '0'}=${tex(sys.B[i][0])}`;
}

export type Consistency = 'unique' | 'none' | 'infinite';

export interface Solution {
  kind: Consistency;
  x?: Q[];
  steps: Step[];
}

const xVec = (sys: System) => `\\begin{bmatrix}${sys.vars.join('\\\\')}\\end{bmatrix}`;

function setup(sys: System): Step[] {
  return [
    { say: 'The equations are', tex: `\\begin{aligned}${sys.A.map((_, i) => equationTex(sys, i)).join('\\\\')}\\end{aligned}` },
    { say: 'In matrix form, AX = B, where', tex: `A=${matTex(sys.A)},\\quad X=${xVec(sys)},\\quad B=${matTex(sys.B)}`, text: `A = ${matText(sys.A)}, X = [${sys.vars.join('; ')}], B = ${matText(sys.B)}` },
  ];
}

/** When |A| = 0: (adj A)B ≠ O means no solution; (adj A)B = O needs a closer look, by elimination. */
function singular(sys: System): Solution {
  const adjB = mul(adjoint(sys.A), sys.B);
  const steps: Step[] = [{ say: '|A| = 0, so A is singular. Find (adj A)B:', tex: `(\\operatorname{adj}A)B=${matTex(adjoint(sys.A))}${matTex(sys.B)}=${matTex(adjB)}` }];
  if (!isZeroMat(adjB)) {
    steps.push({ say: 'Since |A| = 0 and (adj A)B ≠ O, the system is inconsistent and has no solution.', result: true });
    return { kind: 'none', steps };
  }
  const aug = sys.A.map((r, i) => [...r, sys.B[i][0]]);
  const consistent = rank(sys.A) === rank(aug);
  steps.push({ say: 'Since |A| = 0 and (adj A)B = O, the system may be consistent with infinitely many solutions, or inconsistent. Eliminating to decide:' });
  steps.push({
    say: consistent ? 'The equations reduce to fewer independent ones that agree, so the system is consistent and has infinitely many solutions.' : 'Eliminating leads to 0 = a non-zero number, so the system is inconsistent and has no solution.',
    result: true,
  });
  return { kind: consistent ? 'infinite' : 'none', steps };
}

function verify(sys: System, x: Q[]): Step[] {
  const n = sys.vars.length;
  return [
    { say: 'Check, by substituting into each equation:' },
    ...sys.A.map((row, i) => {
      const lhs = row.reduce((s, c, j) => s.add(c.mul(x[j])), ZERO);
      const parts = row
        .map((c, j) => (isZero(c) ? '' : `${c.s < 0n ? '-' : '+'}${c.abs().equals(ONE) ? '' : tex(c.abs())}${texB(x[j])}`))
        .filter(Boolean)
        .join('')
        .replace(/^\+/, '');
      return { tex: `${parts}=${tex(lhs)}${lhs.equals(sys.B[i][0]) ? '' : '\\ne '}${lhs.equals(sys.B[i][0]) ? '' : tex(sys.B[i][0])}\\ ${lhs.equals(sys.B[i][0]) ? '\\checkmark' : '\\times'}`, text: `Equation ${i + 1}: ${text(lhs)} ${lhs.equals(sys.B[i][0]) ? '✓' : '✗'}` } as Step;
    }),
    ...(n ? [] : []),
  ];
}

/** X = A⁻¹B, with the inverse found by the adjoint, as ISC expects. */
export function matrixMethod(sys: System): Solution {
  const d = det(sys.A);
  const steps = setup(sys);
  if (isZero(d)) {
    steps.push(...detOp(sys.A, bestLine(sys.A)).steps);
    const s = singular(sys);
    return { kind: s.kind, steps: [...steps, ...s.steps] };
  }
  const inv = inverse(sys.A)!;
  const x = mul(inv, sys.B).map((r) => r[0]);
  steps.push(...inverseOp(sys.A).steps.filter((s) => !s.say?.startsWith('Check')));
  steps.push({ say: 'Then', tex: `X=A^{-1}B=${matTex(inv)}${matTex(sys.B)}=${matTex(x.map((v) => [v]))}` });
  steps.push({ say: 'Hence', tex: sys.vars.map((v, i) => `${v}=${tex(x[i])}`).join(',\\quad '), text: sys.vars.map((v, i) => `${v} = ${text(x[i])}`).join(', '), result: true });
  steps.push(...verify(sys, x));
  return { kind: 'unique', x, steps };
}

/** Cramer's rule: D, then Dx, Dy, Dz, each a determinant. Beyond the 2028 syllabus. */
export function cramer(sys: System): Solution {
  const d = det(sys.A);
  const steps: Step[] = [...setup(sys).slice(0, 1), { say: 'D is the determinant of the coefficients:', tex: `D=${matTex(sys.A, 'vmatrix')}=${tex(d)}` }];
  const ds = sys.vars.map((_, j) => sys.A.map((r, i) => r.map((c, k) => (k === j ? sys.B[i][0] : c))));
  const values = ds.map(det);
  sys.vars.forEach((v, j) => steps.push({ say: `D${v}: replace column ${j + 1} by the constants.`, tex: `D_{${v}}=${matTex(ds[j], 'vmatrix')}=${tex(values[j])}` }));
  if (isZero(d)) {
    const allZero = values.every(isZero);
    steps.push({ say: allZero ? 'D = 0 and every Dᵢ = 0: Cramer’s rule can’t decide. Elimination does:' : 'D = 0 but some Dᵢ ≠ 0, so the system is inconsistent and has no solution.', result: !allZero });
    if (!allZero) return { kind: 'none', steps };
    const aug = sys.A.map((r, i) => [...r, sys.B[i][0]]);
    const consistent = rank(sys.A) === rank(aug);
    steps.push({ say: consistent ? 'The system is consistent and has infinitely many solutions.' : 'The system is inconsistent and has no solution.', result: true });
    return { kind: consistent ? 'infinite' : 'none', steps };
  }
  const x = values.map((v) => v.div(d));
  sys.vars.forEach((v, j) => steps.push({ tex: `${v}=\\frac{D_{${v}}}{D}=\\frac{${tex(values[j])}}{${tex(d)}}=${tex(x[j])}`, text: `${v} = ${text(x[j])}`, result: true }));
  steps.push(...verify(sys, x));
  return { kind: 'unique', x, steps };
}

export function classify(sys: System): Consistency {
  if (!isZero(det(sys.A))) return 'unique';
  const aug = sys.A.map((r, i) => [...r, sys.B[i][0]]);
  return rank(sys.A) === rank(aug) ? 'infinite' : 'none';
}
