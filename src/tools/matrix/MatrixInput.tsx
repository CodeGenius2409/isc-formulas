// A matrix typed in a grid. Tab and the arrow keys move between cells; changing the order keeps
// what is already typed. Entries can be integers, fractions such as 3/4, or decimals.
import { useRef, type KeyboardEvent } from 'react';
import { parseEntry } from './rational';

export interface Grid {
  r: number;
  c: number;
  cells: string[][];
}

export function resize(g: Grid, r: number, c: number): Grid {
  const cells = Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => g.cells[i]?.[j] ?? '0'));
  return { r, c, cells };
}

interface Props {
  name: string;
  grid: Grid;
  onChange: (g: Grid) => void;
  max: number;
  /** Cells to pick out, as when an entry of a product is pressed. */
  mark?: { row?: number; col?: number };
}

export function MatrixInput({ name, grid, onChange, max, mark }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const focusCell = (i: number, j: number) => ref.current?.querySelector<HTMLInputElement>(`[data-cell="${i}-${j}"]`)?.focus();
  const onKey = (e: KeyboardEvent<HTMLInputElement>, i: number, j: number) => {
    const input = e.currentTarget;
    const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
    const atEnd = input.selectionStart === input.value.length;
    if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault();
      focusCell(i - 1, j);
    } else if (e.key === 'ArrowDown' && i < grid.r - 1) {
      e.preventDefault();
      focusCell(i + 1, j);
    } else if (e.key === 'ArrowLeft' && atStart && j > 0) {
      e.preventDefault();
      focusCell(i, j - 1);
    } else if (e.key === 'ArrowRight' && atEnd && j < grid.c - 1) {
      e.preventDefault();
      focusCell(i, j + 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (j < grid.c - 1) focusCell(i, j + 1);
      else if (i < grid.r - 1) focusCell(i + 1, 0);
    }
  };
  const sizes = Array.from({ length: max }, (_, k) => k + 1);
  return (
    <fieldset className="mat-input">
      <legend>
        <span className="mat-name">{name}</span>
        <span className="mat-order">
          <label>
            <span className="sr-only">Rows of {name}</span>
            <select className="field" value={grid.r} onChange={(e) => onChange(resize(grid, Number(e.target.value), grid.c))}>
              {sizes.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <span aria-hidden>×</span>
          <label>
            <span className="sr-only">Columns of {name}</span>
            <select className="field" value={grid.c} onChange={(e) => onChange(resize(grid, grid.r, Number(e.target.value)))}>
              {sizes.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
        </span>
      </legend>
      <div className="mat-grid" ref={ref} style={{ gridTemplateColumns: `repeat(${grid.c}, minmax(3.25rem, 4.5rem))` }} role="group" aria-label={`Matrix ${name}, ${grid.r} by ${grid.c}`}>
        {grid.cells.map((row, i) =>
          row.map((v, j) => {
            const bad = v.trim() !== '' && !parseEntry(v);
            return (
              <input
                key={`${i}-${j}`}
                data-cell={`${i}-${j}`}
                className="field num mat-cell"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                value={v}
                aria-label={`${name}, row ${i + 1}, column ${j + 1}`}
                aria-invalid={bad || undefined}
                data-mark={(mark?.row === i || mark?.col === j) || undefined}
                onKeyDown={(e) => onKey(e, i, j)}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => onChange({ ...grid, cells: grid.cells.map((r, a) => (a === i ? r.map((x, b) => (b === j ? e.target.value : x)) : r)) })}
              />
            );
          }),
        )}
      </div>
    </fieldset>
  );
}

/** The grid as exact numbers, or which cell can't be read. */
export function readGrid(g: Grid) {
  const out = [];
  for (let i = 0; i < g.r; i++) {
    const row = [];
    for (let j = 0; j < g.c; j++) {
      const v = parseEntry(g.cells[i][j]);
      if (!v) return { error: `Row ${i + 1}, column ${j + 1} reads "${g.cells[i][j]}", which isn't a number. Use integers, fractions such as 3/4, or decimals.` };
      row.push(v);
    }
    out.push(row);
  }
  return { m: out };
}

export function gridToParam(g: Grid): string {
  return g.cells.map((r) => r.map((x) => x.trim().replace(/[;,]/g, '')).join(',')).join(';');
}

export function paramToGrid(s: string | null): Grid | null {
  if (!s) return null;
  const rows = s.split(';').map((r) => r.split(','));
  const c = rows[0].length;
  if (!rows.length || rows.length > 4 || c > 4 || rows.some((r) => r.length !== c)) return null;
  return { r: rows.length, c, cells: rows };
}
