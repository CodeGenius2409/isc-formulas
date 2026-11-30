// The K-map, drawn as the papers draw it. Cells are a grid of buttons, so the map works from the
// keyboard: arrows move, Enter or Space changes a cell, or picks it for a group in practice.
import { useEffect, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Math as MathTex } from '../../components/Math';
import { play, prefersReducedMotion, staggerDelay, usingKeyboard } from '../../lib/motion';
import { valueAt, type BoolFn } from './expr';
import { binary, codeTex, layout, pieces, type KmapLayout } from './kmap';
import type { Form, Implicant } from './minimise';

export const PENCILS = ['var(--pencil-1)', 'var(--pencil-2)', 'var(--pencil-3)', 'var(--pencil-4)'];
export const DASHES = ['', '7 4', '2 3.5', '10 3 2 3'];
export const DASH_NAMES = ['solid', 'dashed', 'dotted', 'dash-dot'];
export const styleOf = (i: number) => ({ color: PENCILS[i % 4], dash: DASHES[(i + Math.floor(i / 4)) % 4], dashName: DASH_NAMES[(i + Math.floor(i / 4)) % 4] });

const CELL = 52;
const HEAD_W = 64;
const HEAD_H = 46;

interface Props {
  fn: BoolFn;
  form: Form;
  groups: { group: Implicant; label: string; optional?: boolean }[];
  /** Changing this redraws the groups one after another. */
  drawKey: string;
  /** Cells picked for a group being drawn by the student. */
  picked?: Set<number>;
  /** The student's own groups, outlined as they draw them. */
  ownGroups?: number[][];
  mode: 'edit' | 'pick' | 'view';
  onCell?: (minterm: number) => void;
  /** Dragging across cells picks them all. */
  onPickMany?: (minterms: number[]) => void;
  caption: string;
}

export function KmapView({ fn, form, groups, drawKey, picked, ownGroups, mode, onCell, onPickMany, caption }: Props) {
  const lay = useMemo(() => layout(fn.vars), [fn.vars]);
  const rows = lay.rowCodes.length;
  const cols = lay.colCodes.length;
  const width = HEAD_W + cols * CELL + 12;
  const height = HEAD_H + rows * CELL + 12;
  const svgRef = useRef<SVGSVGElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const focus = useRef({ r: 0, c: 0 });

  // Groups draw on one after another: each outline revealed from its left edge, then its label.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg || usingKeyboard() || prefersReducedMotion()) return;
    const els = svg.querySelectorAll<SVGGElement>('[data-group]');
    els.forEach((el, i) => {
      play(el, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 420, delay: 80 + i * 260 + staggerDelay(i, 0), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    });
  }, [drawKey]);

  const dragging = useRef<number[] | null>(null);
  const cellFromPoint = (e: PointerEvent): number | null => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cell]');
    return el ? Number(el.dataset.cell) : null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const mv = moves[e.key];
    if (!mv) return;
    e.preventDefault();
    // The map's edges meet, so the arrows wrap round, as groups do.
    const r = (focus.current.r + mv[0] + rows) % rows;
    const c = (focus.current.c + mv[1] + cols) % cols;
    focus.current = { r, c };
    gridRef.current?.querySelector<HTMLElement>(`[data-rc="${r}-${c}"]`)?.focus();
  };

  useEffect(() => {
    focus.current = { r: 0, c: 0 };
  }, [lay]);

  const ownSet = useMemo(() => new Set((ownGroups ?? []).flat()), [ownGroups]);

  return (
    <figure className="kmap" style={{ maxWidth: width }}>
      <div className="kmap-stage" style={{ width, height }}>
        <svg ref={svgRef} className="kmap-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
          <defs>
            <clipPath id="kmap-clip">
              <rect x={HEAD_W - 2} y={HEAD_H - 2} width={cols * CELL + 4} height={rows * CELL + 4} />
            </clipPath>
          </defs>
          {/* The corner: row variables below the diagonal, column variables above. */}
          <line x1={HEAD_W - 40} y1={HEAD_H - 40} x2={HEAD_W} y2={HEAD_H} className="kmap-rule" />
          {Array.from({ length: rows + 1 }, (_, r) => (
            <line key={`h${r}`} x1={HEAD_W} x2={HEAD_W + cols * CELL} y1={HEAD_H + r * CELL} y2={HEAD_H + r * CELL} className={r === 0 || r === rows ? 'kmap-rule kmap-edge' : 'kmap-rule'} />
          ))}
          {Array.from({ length: cols + 1 }, (_, c) => (
            <line key={`v${c}`} y1={HEAD_H} y2={HEAD_H + rows * CELL} x1={HEAD_W + c * CELL} x2={HEAD_W + c * CELL} className={c === 0 || c === cols ? 'kmap-rule kmap-edge' : 'kmap-rule'} />
          ))}
          <g clipPath="url(#kmap-clip)">
            {groups.map((g, i) => (
              <GroupShape key={`${drawKey}-${i}`} lay={lay} group={g.group} index={i} label={g.label} optional={g.optional} />
            ))}
            {(ownGroups ?? []).map((cells, i) => (
              <OwnShape key={`own-${i}-${cells.join('.')}`} lay={lay} cells={cells} index={i} />
            ))}
          </g>
        </svg>
        <div className="kmap-corner" style={{ width: HEAD_W, height: HEAD_H }} aria-hidden>
          <span className="kmap-corner-cols">{lay.colVars.join('')}</span>
          <span className="kmap-corner-rows">{lay.rowVars.join('')}</span>
        </div>
        {lay.colCodes.map((code, c) => (
          <div key={`ch${c}`} className="kmap-head kmap-head-col" style={{ left: HEAD_W + c * CELL, top: 0, width: CELL, height: HEAD_H }} aria-hidden>
            <span className="math-host">
              <MathTex latex={codeTex(code, lay.colVars, form)} />
            </span>
            <small>{binary(code, lay.colVars.length)}</small>
          </div>
        ))}
        {lay.rowCodes.map((code, r) => (
          <div key={`rh${r}`} className="kmap-head kmap-head-row" style={{ left: 0, top: HEAD_H + r * CELL, width: HEAD_W - 6, height: CELL }} aria-hidden>
            <span className="math-host">
              <MathTex latex={codeTex(code, lay.rowVars, form)} />
            </span>
            <small>{binary(code, lay.rowVars.length)}</small>
          </div>
        ))}
        <div
          ref={gridRef}
          className="kmap-grid"
          role="grid"
          aria-label={caption}
          style={{ left: HEAD_W, top: HEAD_H, width: cols * CELL, height: rows * CELL, gridTemplateColumns: `repeat(${cols}, ${CELL}px)` }}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            if (mode !== 'pick' || e.button !== 0) return;
            const cell = cellFromPoint(e);
            if (cell === null) return;
            dragging.current = [cell];
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragging.current) return;
            const cell = cellFromPoint(e);
            if (cell !== null && !dragging.current.includes(cell)) dragging.current.push(cell);
          }}
          onPointerUp={() => {
            const cells = dragging.current;
            dragging.current = null;
            if (cells && cells.length > 1) onPickMany?.(cells);
            else if (cells && cells.length === 1) onCell?.(cells[0]);
          }}
        >
          {lay.cell.map((row, r) => (
            <div key={r} role="row" style={{ display: 'contents' }}>
              {row.map((m, c) => {
                const v = valueAt(fn, m);
                const isPicked = picked?.has(m);
                return (
                  <button
                    key={m}
                    type="button"
                    role="gridcell"
                    data-cell={m}
                    data-rc={`${r}-${c}`}
                    data-value={v}
                    data-picked={isPicked || undefined}
                    data-own={ownSet.has(m) || undefined}
                    className="kmap-cell"
                    tabIndex={r === 0 && c === 0 ? 0 : -1}
                    aria-selected={mode === 'pick' ? Boolean(isPicked) : undefined}
                    onFocus={() => (focus.current = { r, c })}
                    onClick={(e) => {
                      // A pointer press is handled on release, so a drag can pick many.
                      if (mode === 'pick' && e.detail > 0) return;
                      if (mode !== 'view') onCell?.(m);
                    }}
                  >
                    <small className="kmap-index" aria-hidden>
                      {m}
                    </small>
                    <span className="kmap-value" aria-hidden>
                      {v}
                    </span>
                    {/* Named by words a screen reader says in full, rather than an aria-label the visible digits don't match. */}
                    <span className="sr-only">{`Cell ${m}, ${lay.rowVars.join('')} = ${binary(lay.rowCodes[r], lay.rowVars.length)}, ${lay.colVars.join('')} = ${binary(lay.colCodes[c], lay.colVars.length)}: ${v === 'X' ? "don't care" : v}${isPicked ? ', picked' : ''}`}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}

function rectsFor(lay: KmapLayout, cells: Implicant, inset: number) {
  const out = 14;
  return pieces(lay, cells).map((p) => {
    let x0 = HEAD_W + p.c0 * CELL + inset;
    let x1 = HEAD_W + (p.c1 + 1) * CELL - inset;
    let y0 = HEAD_H + p.r0 * CELL + inset;
    let y1 = HEAD_H + (p.r1 + 1) * CELL - inset;
    // A side that carries on round the map is drawn running off the edge, where the clip cuts it.
    if (p.open.left) x0 = HEAD_W - out;
    if (p.open.right) x1 = HEAD_W + lay.colCodes.length * CELL + out;
    if (p.open.top) y0 = HEAD_H - out;
    if (p.open.bottom) y1 = HEAD_H + lay.rowCodes.length * CELL + out;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, open: p.open };
  });
}

function GroupShape({ lay, group, index, label, optional }: { lay: KmapLayout; group: Implicant; index: number; label: string; optional?: boolean }) {
  const { color, dash } = styleOf(index);
  const inset = 4 + (index % 3) * 3;
  const rects = rectsFor(lay, group, inset);
  const tag = rects.reduce((best, r) => (r.w * r.h > best.w * best.h ? r : best), rects[0]);
  return (
    <g data-group={index} style={{ color }} opacity={optional ? 0.7 : 1}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={14} className="kmap-group" strokeDasharray={optional ? '3 4' : dash || undefined} />
      ))}
      <g transform={`translate(${Math.max(HEAD_W + 9, tag.x + tag.w - 9)}, ${Math.max(HEAD_H + 9, tag.y + 9)})`}>
        <circle r={8.5} className="kmap-tag" />
        <text className="kmap-tag-text" textAnchor="middle" dy="0.35em">
          {label}
        </text>
      </g>
    </g>
  );
}

function OwnShape({ lay, cells, index }: { lay: KmapLayout; cells: number[]; index: number }) {
  const { color, dash } = styleOf(index);
  // A student's group may not be a proper one; outline each of its cells so they can see what they picked.
  const value = cells[0];
  let mask = 0;
  for (const c of cells) mask |= c ^ value;
  const proper = cells.length && (cells.length & (cells.length - 1)) === 0 && cells.length === 2 ** popcount(mask);
  if (proper) {
    const g = { value: value & ~mask, mask, cells };
    const rects = rectsFor(lay, g, 5 + (index % 3) * 3);
    return (
      <g style={{ color }}>
        {rects.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={14} className="kmap-group" strokeDasharray={dash || undefined} />
        ))}
      </g>
    );
  }
  return (
    <g style={{ color }}>
      {cells.map((m) => {
        const [r, c] = (() => {
          for (let rr = 0; rr < lay.cell.length; rr++) {
            const cc = lay.cell[rr].indexOf(m);
            if (cc >= 0) return [rr, cc];
          }
          return [0, 0];
        })();
        return <rect key={m} x={HEAD_W + c * CELL + 6} y={HEAD_H + r * CELL + 6} width={CELL - 12} height={CELL - 12} rx={10} className="kmap-group" strokeDasharray="2 3" />;
      })}
    </g>
  );
}

function popcount(x: number): number {
  let n = 0;
  for (let v = x; v; v &= v - 1) n++;
  return n;
}
