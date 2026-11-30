// K-map layout in the ISC style: Gray-code order on both axes, the first variables down the side and
// the rest across the top, labels as literals (A′B′, A′B, AB, AB′) and each cell's minterm number in
// its corner. Groups are drawn as rectangles on a map whose edges meet, so a group that wraps is drawn
// in pieces that run off the edges.
import { bitsOf, type BoolFn, zerosOf } from './expr';
import { implicantOf, minimise, type Form, type Implicant } from './minimise';

const GRAY: Record<number, number[]> = { 1: [0, 1], 2: [0, 1, 3, 2] };

export interface KmapLayout {
  n: number;
  rowVars: string[];
  colVars: string[];
  /** Codes down the side and across the top, in Gray order. */
  rowCodes: number[];
  colCodes: number[];
  /** The minterm in each cell, [row][col]. */
  cell: number[][];
}

export function layout(vars: string[]): KmapLayout {
  const n = vars.length;
  if (n < 2 || n > 4) throw new Error('A K-map needs 2 to 4 variables.');
  const rowCount = n === 4 ? 2 : 1;
  const rowVars = vars.slice(0, rowCount);
  const colVars = vars.slice(rowCount);
  const rowCodes = GRAY[rowVars.length];
  const colCodes = GRAY[colVars.length];
  const cell = rowCodes.map((r) => colCodes.map((c) => (r << colVars.length) | c));
  return { n, rowVars, colVars, rowCodes, colCodes, cell };
}

/** A label such as A′B for SOP, or A + B′ for POS, as the papers write them. */
export function codeLabel(code: number, names: string[], form: Form): string {
  const bits = bitsOf(code, names.length);
  if (form === 'sop') return bits.map((b, i) => (b ? names[i] : `${names[i]}′`)).join('');
  return bits.map((b, i) => (b ? `${names[i]}′` : names[i])).join(' + ');
}

export function codeTex(code: number, names: string[], form: Form): string {
  const bits = bitsOf(code, names.length);
  if (form === 'sop') return bits.map((b, i) => (b ? names[i] : `\\overline{${names[i]}}`)).join('');
  return bits.map((b, i) => (b ? `\\overline{${names[i]}}` : names[i])).join('+');
}

export const binary = (code: number, width: number) => code.toString(2).padStart(width, '0');

export function position(lay: KmapLayout, minterm: number): { r: number; c: number } {
  for (let r = 0; r < lay.cell.length; r++) {
    const c = lay.cell[r].indexOf(minterm);
    if (c >= 0) return { r, c };
  }
  throw new Error(`No cell for ${minterm}`);
}

export interface Piece {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
  /** Sides where the group carries on round the edge of the map. */
  open: { top: boolean; bottom: boolean; left: boolean; right: boolean };
}

/** Runs of neighbouring positions on an axis whose ends meet. */
function runs(positions: number[], length: number): { a: number; b: number; wrapsBefore: boolean; wrapsAfter: boolean }[] {
  const set = [...new Set(positions)].sort((x, y) => x - y);
  if (set.length === length) return [{ a: 0, b: length - 1, wrapsBefore: false, wrapsAfter: false }];
  const out: { a: number; b: number }[] = [];
  for (const p of set) {
    const last = out[out.length - 1];
    if (last && p === last.b + 1) last.b = p;
    else out.push({ a: p, b: p });
  }
  if (out.length > 1 && out[0].a === 0 && out[out.length - 1].b === length - 1) {
    // The run continues off the far edge and back on at the near one.
    return [
      { a: out[0].a, b: out[0].b, wrapsBefore: true, wrapsAfter: false },
      ...out.slice(1, -1).map((r) => ({ ...r, wrapsBefore: false, wrapsAfter: false })),
      { a: out[out.length - 1].a, b: out[out.length - 1].b, wrapsBefore: false, wrapsAfter: true },
    ];
  }
  return out.map((r) => ({ ...r, wrapsBefore: false, wrapsAfter: false }));
}

/** The pieces a group is drawn in: one rectangle, or two or four when it wraps round the edges. */
export function pieces(lay: KmapLayout, g: Implicant): Piece[] {
  const cells = g.cells.map((m) => position(lay, m));
  const rows = runs(
    cells.map((p) => p.r),
    lay.rowCodes.length,
  );
  const cols = runs(
    cells.map((p) => p.c),
    lay.colCodes.length,
  );
  const out: Piece[] = [];
  for (const r of rows) for (const c of cols) out.push({ r0: r.a, r1: r.b, c0: c.a, c1: c.b, open: { top: r.wrapsBefore, bottom: r.wrapsAfter, left: c.wrapsBefore, right: c.wrapsAfter } });
  return out;
}

/** Where the group sits, in words: "the four corners", "rows 2 and 3, the right two columns". */
export function wraps(lay: KmapLayout, g: Implicant): 'corners' | 'sides' | 'top-bottom' | null {
  const ps = pieces(lay, g);
  if (ps.length === 4) return 'corners';
  if (ps.length === 2) return ps.some((p) => p.open.left || p.open.right) ? 'sides' : 'top-bottom';
  return null;
}

// Checking a student's own grouping --------------------------------------------------------------

export interface GroupCheck {
  /** One line for each problem, specific to the group it's about. */
  problems: { group: number | null; text: string }[];
  /** True when the grouping gives a minimal answer. */
  minimal: boolean;
  /** True when every group is valid and every 1 (or 0) is covered, minimal or not. */
  valid: boolean;
}

const isPow2 = (k: number) => k > 0 && (k & (k - 1)) === 0;

/** The group a set of cells makes, if it is a proper group at all. */
export function asImplicant(cells: number[], n: number): Implicant | null {
  if (!cells.length || !isPow2(cells.length)) return null;
  const first = cells[0];
  let mask = 0;
  for (const c of cells) mask |= c ^ first;
  const g = implicantOf(first, mask, n);
  return g.cells.length === cells.length && cells.every((c) => g.cells.includes(c)) ? g : null;
}

export function checkGrouping(fn: BoolFn, form: Form, groups: number[][]): GroupCheck {
  const n = fn.vars.length;
  const targets = form === 'sop' ? fn.ones : zerosOf(fn);
  const wrongKind = form === 'sop' ? zerosOf(fn) : fn.ones;
  const word = form === 'sop' ? '1' : '0';
  const other = form === 'sop' ? '0' : '1';
  const problems: GroupCheck['problems'] = [];
  const result = minimise(fn, form);
  const valid: Implicant[] = [];

  groups.forEach((cells, i) => {
    const label = i + 1;
    if (!isPow2(cells.length)) {
      problems.push({ group: label, text: `Group ${label} has ${cells.length} cells. A group must hold 1, 2, 4, 8 or 16 cells, a power of two.` });
      return;
    }
    const g = asImplicant(cells, n);
    if (!g) {
      problems.push({ group: label, text: `Group ${label} isn't a rectangle on the map. Its cells must form a block, which may wrap round the edges, so that the same variables stay fixed across it.` });
      return;
    }
    const bad = cells.filter((c) => wrongKind.includes(c));
    if (bad.length) {
      problems.push({ group: label, text: `Group ${label} includes ${bad.length === 1 ? 'cell' : 'cells'} ${bad.join(', ')}, which ${bad.length === 1 ? 'holds' : 'hold'} a ${other}. ${form === 'sop' ? 'SOP' : 'POS'} groups take only ${word}s${fn.dcs.length ? ' and don’t cares' : ''}.` });
      return;
    }
    if (!cells.some((c) => targets.includes(c))) {
      problems.push({ group: label, text: `Group ${label} holds only don’t cares, so it adds nothing to the answer.` });
      return;
    }
    const bigger = result.primes.find((p) => p.cells.length > g.cells.length && g.cells.every((c) => p.cells.includes(c)));
    if (bigger) problems.push({ group: label, text: `Group ${label} could be larger: cells ${bigger.cells.join(', ')} make a ${bigger.cells.length === 2 ? 'pair' : bigger.cells.length === 4 ? 'quad' : 'octet'} that contains it, and a larger group eliminates more variables.` });
    valid.push(g);
  });

  const covered = new Set(valid.flatMap((g) => g.cells));
  const missed = targets.filter((t) => !covered.has(t));
  if (missed.length) problems.push({ group: null, text: `${missed.length === 1 ? 'Cell' : 'Cells'} ${missed.join(', ')} ${missed.length === 1 ? 'holds a' : 'hold'} ${word}${missed.length === 1 ? '' : 's'} that no group covers. Every ${word} must be in at least one group.` });

  // A group is redundant when every target it covers is in another group too.
  valid.forEach((g) => {
    const label = groups.findIndex((cells) => cells.length === g.cells.length && cells.every((c) => g.cells.includes(c))) + 1;
    const others = valid.filter((o) => o !== g);
    const own = g.cells.filter((c) => targets.includes(c));
    if (others.length && own.every((c) => others.some((o) => o.cells.includes(c)))) problems.push({ group: label, text: `Group ${label} is redundant: every ${word} in it is already in another group, so leave it out.` });
  });

  const allValid = valid.length === groups.length && !missed.length;
  const best = result.solutions[0] ?? [];
  const literals = (list: Implicant[]) => list.reduce((s, g) => s + (n - bitCount(g.mask)), 0);
  const minimal = allValid && !problems.length && valid.length === best.length && literals(valid) === literals(best);
  if (allValid && !problems.length && !minimal) problems.push({ group: null, text: `Every ${word} is covered, but the answer isn’t minimal: it takes ${valid.length} groups where ${best.length} will do.` });
  return { problems, minimal, valid: allValid };
}

function bitCount(x: number): number {
  let n = 0;
  for (let v = x; v; v &= v - 1) n++;
  return n;
}
