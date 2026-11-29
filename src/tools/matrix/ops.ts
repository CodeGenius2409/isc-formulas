// Every operation the calculator offers, each with its working set out as an ISC answer is: the
// formula, the values put in, then the result. All arithmetic is exact.
import type { Step } from '../shared/Working';
import { add, adjoint, cofactor, cofactors, cols, commonDenominator, det, eq, identity, inverse, isZero, isZeroMat, map, matTex, matText, minorMatrix, mul, ONE, q, rows, sameMat, scale, square, sub, tex, texB, text, transpose, ZERO, type Mat, type Q } from './rational';

export interface Outcome {
  ok: boolean;
  /** Why it can't be done, in plain words. */
  problem?: string;
  result?: Mat;
  value?: Q;
  steps: Step[];
}

const fail = (problem: string): Outcome => ({ ok: false, problem, steps: [] });
const size = (m: Mat) => `${rows(m)} × ${cols(m)}`;

export function addOp(a: Mat, b: Mat, minus = false, names = ['A', 'B']): Outcome {
  if (rows(a) !== rows(b) || cols(a) !== cols(b)) return fail(`${names[0]} is ${size(a)} and ${names[1]} is ${size(b)}. Matrices can be ${minus ? 'subtracted' : 'added'} only when they are the same order.`);
  const r = minus ? sub(a, b) : add(a, b);
  const op = minus ? '-' : '+';
  const each = map(a, () => ZERO);
  return {
    ok: true,
    result: r,
    steps: [
      { say: `${names[0]} ${minus ? '−' : '+'} ${names[1]}: ${minus ? 'subtract' : 'add'} the entries in the same places.`, tex: `${names[0]}${op}${names[1]}=${matTex(a)}${op}${matTex(b)}` },
      { tex: `=\\begin{bmatrix}${each.map((row, i) => row.map((_, j) => `${tex(a[i][j])}${op}${texB(b[i][j])}`).join('&')).join('\\\\')}\\end{bmatrix}` },
      { tex: `=${matTex(r)}`, text: `= ${matText(r)}`, result: true },
    ],
  };
}

export function scaleOp(k: Q, a: Mat, name = 'A'): Outcome {
  const r = scale(k, a);
  return {
    ok: true,
    result: r,
    steps: [
      { say: `Multiply every entry of ${name} by ${text(k)}.`, tex: `${tex(k)}${name}=${texB(k)}${matTex(a)}` },
      { tex: `=\\begin{bmatrix}${a.map((row) => row.map((x) => `${texB(k)}\\times ${texB(x)}`).join('&')).join('\\\\')}\\end{bmatrix}` },
      { tex: `=${matTex(r)}`, text: `= ${matText(r)}`, result: true },
    ],
  };
}

/** Each entry of AB as the dot product of a row of A and a column of B. */
export function mulOp(a: Mat, b: Mat, names = ['A', 'B']): Outcome {
  if (cols(a) !== rows(b)) return fail(`${names[0]}${names[1]} needs as many columns in ${names[0]} as rows in ${names[1]}. ${names[0]} is ${size(a)} and ${names[1]} is ${size(b)}, so ${cols(a)} ≠ ${rows(b)}${cols(b) === rows(a) ? `, though ${names[1]}${names[0]} is possible` : ''}.`);
  const r = mul(a, b);
  const dot = (i: number, j: number) => a[i].map((x, k) => `${texB(x)}\\cdot ${texB(b[k][j])}`).join('+');
  return {
    ok: true,
    result: r,
    steps: [
      { say: `${names[0]} is ${size(a)} and ${names[1]} is ${size(b)}, so ${names[0]}${names[1]} is ${rows(a)} × ${cols(b)}. Each entry is a row of ${names[0]} times a column of ${names[1]}.`, tex: `${names[0]}${names[1]}=${matTex(a)}${matTex(b)}` },
      { tex: `=\\begin{bmatrix}${r.map((row, i) => row.map((_, j) => dot(i, j)).join('&')).join('\\\\')}\\end{bmatrix}` },
      { tex: `=${matTex(r)}`, text: `= ${matText(r)}`, result: true },
    ],
  };
}

export function transposeOp(a: Mat, name = 'A'): Outcome {
  const t = transpose(a);
  return { ok: true, result: t, steps: [{ say: `Rows of ${name} become the columns of ${name}′.`, tex: `${name}'=${matTex(a)}'` }, { tex: `=${matTex(t)}`, text: `${name}′ = ${matText(t)}`, result: true }] };
}

/** A = P + Q, with P = ½(A + A′) symmetric and Q = ½(A − A′) skew-symmetric. */
export function symSkewOp(a: Mat, name = 'A'): Outcome {
  if (!square(a)) return fail(`Only a square matrix can be split into symmetric and skew-symmetric parts; ${name} is ${size(a)}.`);
  const t = transpose(a);
  const half = q('1/2');
  const p = scale(half, add(a, t));
  const qq = scale(half, sub(a, t));
  const kind = sameMat(a, t) ? 'symmetric' : sameMat(a, scale(q(-1), t)) ? 'skew-symmetric' : 'neither symmetric nor skew-symmetric';
  return {
    ok: true,
    result: p,
    steps: [
      { say: `${name} is ${kind}, since ${name}′ ${kind === 'symmetric' ? `= ${name}` : kind === 'skew-symmetric' ? `= −${name}` : `≠ ±${name}`}.`, tex: `${name}'=${matTex(t)}` },
      { say: 'Let P = ½(A + A′), which is symmetric:', tex: `P=\\frac{1}{2}\\left(${matTex(a)}+${matTex(t)}\\right)=${matTex(p)}` },
      { say: 'Since P′ = P, P is symmetric.' },
      { say: 'Let Q = ½(A − A′), which is skew-symmetric:', tex: `Q=\\frac{1}{2}\\left(${matTex(a)}-${matTex(t)}\\right)=${matTex(qq)}` },
      { say: 'Since Q′ = −Q, Q is skew-symmetric.' },
      { say: 'Then', tex: `P+Q=${matTex(p)}+${matTex(qq)}=${matTex(add(p, qq))}=${name}`, text: `P + Q = ${matText(add(p, qq))} = ${name}`, result: true },
    ],
  };
}

const ROW = ['R_1', 'R_2', 'R_3', 'R_4'];
const sub2 = (i: number) => `${i + 1}`;

/** The row or column with the most zeros, so the fewest minors need working out. */
export function bestLine(a: Mat): { kind: 'row' | 'col'; index: number; zeros: number } {
  let best = { kind: 'row' as 'row' | 'col', index: 0, zeros: -1 };
  for (let i = 0; i < rows(a); i++) {
    const z = a[i].filter(isZero).length;
    if (z > best.zeros) best = { kind: 'row', index: i, zeros: z };
  }
  for (let j = 0; j < cols(a); j++) {
    const z = a.filter((r) => isZero(r[j])).length;
    if (z > best.zeros) best = { kind: 'col', index: j, zeros: z };
  }
  return best;
}

/** The determinant, 2 × 2 by the formula, larger by expanding along a chosen row or column. */
export function detOp(a: Mat, along: { kind: 'row' | 'col'; index: number } = { kind: 'row', index: 0 }, name = 'A'): Outcome {
  if (!square(a)) return fail(`Only a square matrix has a determinant; ${name} is ${size(a)}.`);
  const n = rows(a);
  const d = det(a);
  if (n === 1) return { ok: true, value: d, steps: [{ tex: `|${name}|=${tex(d)}`, result: true }] };
  if (n === 2) {
    return {
      ok: true,
      value: d,
      steps: [
        { say: 'For a 2 × 2 matrix, |A| = ad − bc.', tex: `|${name}|=${matTex(a, 'vmatrix')}=${texB(a[0][0])}\\times ${texB(a[1][1])}-${texB(a[0][1])}\\times ${texB(a[1][0])}` },
        { tex: `=${tex(a[0][0].mul(a[1][1]))}-${texB(a[0][1].mul(a[1][0]))}=${tex(d)}`, text: `|${name}| = ${text(d)}`, result: true },
      ],
    };
  }
  const line = along.kind === 'row' ? a[along.index] : a.map((r) => r[along.index]);
  const at = (k: number) => (along.kind === 'row' ? [along.index, k] : [k, along.index]);
  const label = `${along.kind === 'row' ? 'R' : 'C'}${'₁₂₃₄'[along.index]}`;
  const terms = line.map((x, k) => {
    const [i, j] = at(k);
    const s = (i + j) % 2 ? '-' : '+';
    return { x, i, j, s, minor: minorMatrix(a, i, j), m: det(minorMatrix(a, i, j)) };
  });
  const signs = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ((i + j) % 2 ? '-' : '+')));
  const steps: Step[] = [
    { say: `Signs of the cofactors follow the pattern:`, tex: `\\begin{bmatrix}${signs.map((r) => r.join('&')).join('\\\\')}\\end{bmatrix}` },
    {
      say: `Expanding along ${label}:`,
      tex: `|${name}|=${terms.map((t, k) => `${k === 0 && t.s === '+' ? '' : t.s}${texB(t.x)}${matTex(t.minor, 'vmatrix')}`).join('')}`,
    },
    { tex: `=${terms.map((t, k) => `${k === 0 && t.s === '+' ? '' : t.s}${texB(t.x)}(${tex(t.m)})`).join('')}` },
    { tex: `=${terms.map((t, k) => { const v = t.s === '-' ? t.x.mul(t.m).neg() : t.x.mul(t.m); return `${k === 0 ? tex(v) : sign(v) < 0 ? tex(v) : `+${tex(v)}`}`; }).join('')}` },
    { tex: `=${tex(d)}`, text: `|${name}| = ${text(d)}`, result: true },
  ];
  const zeros = line.filter(isZero).length;
  if (zeros) steps.splice(1, 0, { say: `${label} has ${zeros} zero${zeros > 1 ? 's' : ''}, so ${zeros > 1 ? 'those terms vanish' : 'that term vanishes'}.` });
  return { ok: true, value: d, steps };
}

const sign = (x: Q) => (x.n === 0n ? 0 : x.s < 0n ? -1 : 1);

/**
 * Properties first: row operations that leave the determinant unchanged clear a column down to one
 * entry, and then a single expansion is enough. ISC asks for this.
 */
export function detByPropertiesOp(a: Mat, name = 'A'): Outcome {
  if (!square(a) || rows(a) < 3) return fail('This needs a square matrix of order 3 or more.');
  const n = rows(a);
  // Pick a pivot that makes the arithmetic easiest: a ±1 if there is one, else any non-zero entry.
  let pivot: { i: number; j: number } | null = null;
  for (let j = 0; j < n && !pivot; j++) for (let i = 0; i < n && !pivot; i++) if (eq(a[i][j], ONE) || eq(a[i][j], q(-1))) pivot = { i, j };
  for (let j = 0; j < n && !pivot; j++) for (let i = 0; i < n && !pivot; i++) if (!isZero(a[i][j])) pivot = { i, j };
  if (!pivot) return { ok: true, value: ZERO, steps: [{ say: 'Every entry is 0, so', tex: `|${name}|=0`, result: true }] };
  const { i: pi, j: pj } = pivot;
  let m = a.map((r) => [...r]);
  const steps: Step[] = [{ say: `Use R${'₁₂₃₄'[pi]} to clear the other entries of C${'₁₂₃₄'[pj]}. Adding a multiple of one row to another doesn't change a determinant.`, tex: `|${name}|=${matTex(m, 'vmatrix')}` }];
  for (let i = 0; i < n; i++) {
    if (i === pi || isZero(m[i][pj])) continue;
    const f = m[i][pj].div(m[pi][pj]);
    m = m.map((r, k) => (k === i ? r.map((x, c) => x.sub(f.mul(m[pi][c]))) : r));
    const op = `${ROW[i]}\\to ${ROW[i]}${sign(f) < 0 ? '+' : '-'}${eq(f.abs(), ONE) ? '' : tex(f.abs())}${ROW[pi]}`;
    steps.push({ say: 'Applying', tex: `${op}:\\quad ${matTex(m, 'vmatrix')}` });
  }
  const expanded = detOp(m, { kind: 'col', index: pj }, name);
  steps.push({ say: `C${'₁₂₃₄'[pj]} now has a single non-zero entry, so expand along it.` });
  steps.push(...expanded.steps.slice(1));
  return { ok: true, value: det(a), steps };
}

/** Minors, cofactors with their signs, the cofactor matrix and its transpose, the adjoint. */
export function adjointOp(a: Mat, name = 'A'): Outcome {
  if (!square(a)) return fail(`Only a square matrix has an adjoint; ${name} is ${size(a)}.`);
  const n = rows(a);
  if (n === 1) return { ok: true, result: [[ONE]], steps: [{ say: 'The adjoint of a 1 × 1 matrix is [1].', tex: `\\operatorname{adj}${name}=[1]`, result: true }] };
  const c = cofactors(a);
  const adj = transpose(c);
  const steps: Step[] = [];
  if (n === 2) {
    steps.push({ say: 'For a 2 × 2 matrix, swap the leading diagonal and change the signs of the other two:', tex: `\\operatorname{adj}${name}=${matTex(adj)}`, text: `adj ${name} = ${matText(adj)}`, result: true });
    return { ok: true, result: adj, steps };
  }
  for (let i = 0; i < n; i++) {
    steps.push({
      tex: c[i]
        .map((v, j) => {
          const m = det(minorMatrix(a, i, j));
          return `A_{${sub2(i)}${sub2(j)}}=${(i + j) % 2 ? '-' : '+'}${matTex(minorMatrix(a, i, j), 'vmatrix')}=${(i + j) % 2 ? `-(${tex(m)})=${tex(v)}` : tex(v)}`;
        })
        .join(',\\quad '),
    });
  }
  steps.unshift({ say: `Cofactors, Aᵢⱼ = (−1)ⁱ⁺ʲ Mᵢⱼ, where Mᵢⱼ is the minor:` });
  steps.push({ say: 'Matrix of cofactors:', tex: `${matTex(c)}` });
  steps.push({ say: 'The adjoint is its transpose:', tex: `\\operatorname{adj}${name}=${matTex(c)}'=${matTex(adj)}`, text: `adj ${name} = ${matText(adj)}`, result: true });
  return { ok: true, result: adj, steps };
}

/** A matrix with any common fraction taken outside, as ISC writes −½[…]. */
export function factoredTex(k: Q, m: Mat): string {
  return `${eq(k, ONE) ? '' : eq(k, q(-1)) ? '-' : tex(k)}${matTex(m)}`;
}

/** The inverse by A⁻¹ = (1/|A|) adj A, then checked: A A⁻¹ = I. */
export function inverseOp(a: Mat, name = 'A'): Outcome {
  if (!square(a)) return fail(`Only a square matrix can have an inverse; ${name} is ${size(a)}.`);
  const d = det(a);
  const dSteps = detOp(a, bestLine(a), name).steps;
  if (isZero(d)) {
    return { ok: true, steps: [...dSteps, { say: `|${name}| = 0, so ${name} is singular and has no inverse.`, result: true }] };
  }
  const adjSteps = adjointOp(a, name);
  const inv = inverse(a)!;
  const check = mul(a, inv);
  const steps: Step[] = [
    ...dSteps,
    { say: `|${name}| = ${text(d)} ≠ 0, so ${name} is non-singular and ${name}⁻¹ exists.` },
    ...adjSteps.steps,
    { say: 'Then', tex: `${name}^{-1}=\\frac{1}{|${name}|}\\operatorname{adj}${name}=${factoredTex(ONE.div(d), adjoint(a))}` },
    { tex: `=${matTex(inv)}`, text: `${name}⁻¹ = ${matText(inv)}`, result: true },
    { say: 'Check:', tex: `${name}${name}^{-1}=${matTex(a)}${matTex(inv)}=${matTex(check)}=I`, text: `${name}${name}⁻¹ = ${matText(check)} = I` },
  ];
  return { ok: true, result: inv, steps };
}

/** Gauss–Jordan on [A | I]. Not in the 2028 syllabus, so it is offered as a second method only. */
export function gaussJordanOp(a: Mat, name = 'A'): Outcome {
  if (!square(a)) return fail('Only a square matrix can have an inverse.');
  const n = rows(a);
  let m = a.map((r, i) => [...r, ...identity(n)[i]]);
  const aug = (x: Mat) => `\\left[\\begin{array}{${'c'.repeat(n)}|${'c'.repeat(n)}}${x.map((r) => r.map(tex).join('&')).join('\\\\')}\\end{array}\\right]`;
  const steps: Step[] = [{ say: `Write ${name} beside I, and use row operations to turn ${name} into I.`, tex: aug(m) }];
  for (let c = 0; c < n; c++) {
    let p = -1;
    for (let r = c; r < n; r++) if (!isZero(m[r][c])) {
      p = r;
      break;
    }
    if (p < 0) return { ok: true, steps: [...steps, { say: `No non-zero entry is left in column ${c + 1}, so ${name} is singular and has no inverse.`, result: true }] };
    if (p !== c) {
      [m[p], m[c]] = [m[c], m[p]];
      m = [...m];
      steps.push({ tex: `${ROW[c]}\\leftrightarrow ${ROW[p]}:\\quad ${aug(m)}` });
    }
    const piv = m[c][c];
    if (!eq(piv, ONE)) {
      m = m.map((r, i) => (i === c ? r.map((x) => x.div(piv)) : r));
      steps.push({ tex: `${ROW[c]}\\to \\frac{1}{${tex(piv)}}${ROW[c]}:\\quad ${aug(m)}` });
    }
    for (let r = 0; r < n; r++) {
      if (r === c || isZero(m[r][c])) continue;
      const f = m[r][c];
      m = m.map((row, i) => (i === r ? row.map((x, k) => x.sub(f.mul(m[c][k]))) : row));
      steps.push({ tex: `${ROW[r]}\\to ${ROW[r]}${sign(f) < 0 ? '+' : '-'}${eq(f.abs(), ONE) ? '' : tex(f.abs())}${ROW[c]}:\\quad ${aug(m)}` });
    }
  }
  const inv = m.map((r) => r.slice(n));
  steps.push({ tex: `${name}^{-1}=${matTex(inv)}`, text: `${name}⁻¹ = ${matText(inv)}`, result: true });
  return { ok: true, result: inv, steps };
}

// Powers and identities --------------------------------------------------------------------------

/** Aⁿ by repeated multiplication, each product shown. */
export function powerOp(a: Mat, n: number, name = 'A'): Outcome {
  if (!square(a)) return fail('Only a square matrix has powers.');
  let p = a;
  const steps: Step[] = [];
  for (let k = 2; k <= n; k++) {
    const next = mul(p, a);
    steps.push({ tex: `${name}^{${k}}=${name}^{${k - 1}}\\cdot ${name}=${matTex(p)}${matTex(a)}=${matTex(next)}`, text: `${name}${['', '', '²', '³', '⁴', '⁵'][k]} = ${matText(next)}`, result: k === n });
    p = next;
  }
  return { ok: true, result: p, steps };
}

/** A polynomial in A, such as A² − 5A + 7I, as coefficients from the highest power down to I. */
export interface Poly {
  /** coef[k] is the coefficient of Aᵏ; coef[0] multiplies I. */
  coef: Q[];
}

export function parsePoly(src: string): Poly | null {
  const s = src.replace(/\s+/g, '').replace(/−/g, '-').replace(/[²]/g, '^2').replace(/[³]/g, '^3').replace(/=0$|=O$/i, '');
  if (!s) return null;
  const coef: Q[] = [ZERO, ZERO, ZERO, ZERO];
  const re = /([+-]?)(\d+(?:\/\d+)?)?(A(?:\^([1-3]))?|I)?/gy;
  let i = 0;
  let any = false;
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || m[0] === '' || (m[2] === undefined && m[3] === undefined)) return null;
    const k = m[2] !== undefined ? q(m[2]) : ONE;
    const c = m[1] === '-' ? k.neg() : k;
    const power = m[3] === undefined ? 0 : m[3] === 'I' ? 0 : m[4] ? Number(m[4]) : 1;
    if (m[3] === undefined && m[2] !== undefined) return null; // a bare number isn't a matrix
    coef[power] = coef[power].add(c);
    any = true;
    i = re.lastIndex;
  }
  return any ? { coef } : null;
}

export function polyTex(p: Poly, name = 'A'): string {
  const parts: string[] = [];
  for (let k = 3; k >= 0; k--) {
    const c = p.coef[k];
    if (isZero(c)) continue;
    const mag = c.abs();
    const coefT = eq(mag, ONE) && k > 0 ? '' : tex(mag);
    const body = k === 0 ? `${coefT}I` : `${coefT}${name}${k > 1 ? `^{${k}}` : ''}`;
    parts.push(`${sign(c) < 0 ? '-' : parts.length ? '+' : ''}${body}`);
  }
  return parts.join('') || '0';
}

/** Checks that a polynomial in A is the zero matrix, and if it is, finds A⁻¹ from it. */
export function identityOp(a: Mat, p: Poly, name = 'A'): Outcome {
  if (!square(a)) return fail('Only a square matrix can satisfy a matrix identity.');
  const n = rows(a);
  const powers: Mat[] = [identity(n), a];
  const steps: Step[] = [];
  const top = Math.max(...p.coef.map((c, k) => (isZero(c) ? 0 : k)));
  for (let k = 2; k <= top; k++) {
    powers[k] = mul(powers[k - 1], a);
    steps.push({ tex: `${name}^{${k}}=${matTex(powers[k - 1])}${matTex(a)}=${matTex(powers[k])}` });
  }
  let total = map(a, () => ZERO);
  const pieces: string[] = [];
  for (let k = top; k >= 0; k--) {
    const c = p.coef[k];
    if (isZero(c)) continue;
    total = add(total, scale(c, powers[k]));
    pieces.push(`${sign(c) < 0 ? '-' : pieces.length ? '+' : ''}${eq(c.abs(), ONE) ? '' : tex(c.abs())}${matTex(powers[k])}`);
  }
  steps.push({ say: 'Substituting:', tex: `${polyTex(p, name)}=${pieces.join('')}` });
  steps.push({ tex: `=${matTex(total)}`, text: `${polyTex(p, name).replace(/\\/g, '')} = ${matText(total)}`, result: true });
  const holds = isZeroMat(total);
  steps.push({ say: holds ? `So ${polyTexText(p, name)} = O, as required.` : `This is not the zero matrix, so ${polyTexText(p, name)} ≠ O.` });
  if (holds && !isZero(p.coef[0]) && top >= 1) {
    // a3A³ + a2A² + a1A + a0I = O  ⇒  A(a3A² + a2A + a1I) = −a0I  ⇒  A⁻¹ = −(1/a0)(a3A² + a2A + a1I)
    const a0 = p.coef[0];
    const inner: Poly = { coef: [p.coef[1], p.coef[2], p.coef[3], ZERO] };
    let innerMat = map(a, () => ZERO);
    for (let k = 0; k <= 2; k++) if (!isZero(inner.coef[k])) innerMat = add(innerMat, scale(inner.coef[k], powers[k]));
    const inv = scale(ONE.div(a0).neg(), innerMat);
    steps.push({ say: `Hence ${name}⁻¹ from the identity: multiply both sides by ${name}⁻¹.` });
    steps.push({ tex: `${polyTex({ coef: [ZERO, p.coef[1], p.coef[2], p.coef[3]] }, name)}=${tex(a0.neg())}I` });
    steps.push({ tex: `${polyTex(inner, name)}=${tex(a0.neg())}${name}^{-1}` });
    steps.push({ tex: `${name}^{-1}=${tex(ONE.div(a0).neg())}\\left(${polyTex(inner, name)}\\right)=${tex(ONE.div(a0).neg())}${matTex(innerMat)}=${matTex(inv)}`, text: `${name}⁻¹ = ${matText(inv)}`, result: true });
    return { ok: true, result: inv, value: ZERO, steps };
  }
  return { ok: true, result: total, steps };
}

function polyTexText(p: Poly, name: string): string {
  const parts: string[] = [];
  for (let k = 3; k >= 0; k--) {
    const c = p.coef[k];
    if (isZero(c)) continue;
    const mag = c.abs();
    const coefT = eq(mag, ONE) && k > 0 ? '' : text(mag);
    parts.push(`${sign(c) < 0 ? '− ' : parts.length ? '+ ' : ''}${k === 0 ? `${coefT}I` : `${coefT}${name}${['', '', '²', '³'][k]}`}`);
  }
  return parts.join(' ');
}

export { cofactor, commonDenominator, det, inverse };
