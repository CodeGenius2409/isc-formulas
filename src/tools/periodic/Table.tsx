// The long-form table, drawn as a ruled grid: group numbers across the top, periods down the side,
// La and Ac in group 3 with the lanthanoids and actinoids below, and the legend in the gap above the
// d-block. The arrow keys move between elements, Enter opens one, and each cell says its name and
// value.
import { useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ANOMALIES, CHARACTER_SHORT, ELEMENTS, formatValue, PROPS, spokenValue, stepOf, type Element, type ViewKey } from './data';

const ROWS = [1, 2, 3, 4, 5, 6, 7, 9, 10];

const at = new Map(ELEMENTS.map((e) => [`${e.row}:${e.col}`, e]));

function move(e: Element, key: string): Element | null {
  const inRow = ELEMENTS.filter((x) => x.row === e.row).sort((a, b) => a.col - b.col);
  if (key === 'ArrowRight') return inRow.find((x) => x.col > e.col) ?? null;
  if (key === 'ArrowLeft') return [...inRow].reverse().find((x) => x.col < e.col) ?? null;
  if (key === 'Home') return inRow[0];
  if (key === 'End') return inRow[inRow.length - 1];
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const i = ROWS.indexOf(e.row);
    const order = key === 'ArrowDown' ? ROWS.slice(i + 1) : ROWS.slice(0, i).reverse();
    for (const r of order) {
      const x = at.get(`${r}:${e.col}`);
      if (x) return x;
    }
  }
  return null;
}

export interface TableProps {
  view: ViewKey;
  edges: number[];
  values: boolean;
  anomalies: boolean;
  /** The element whose detail is open. */
  selected: number | null;
  /** Elements picked for comparing, in order. */
  picked?: number[];
  onPick: (z: number) => void;
  legend: ReactNode;
  label: string;
  focusZ: number;
  onFocusZ: (z: number) => void;
}

export function PeriodicTable({ view, edges, values, anomalies, selected, picked, onPick, legend, label, focusZ, onFocusZ }: TableProps) {
  const ref = useRef<HTMLTableElement>(null);
  const marked = useMemo(() => {
    const m = new Map<string, string>();
    if (!anomalies) return m;
    for (const a of ANOMALIES) if (view === 'block' || a.prop === view) for (const s of a.symbols) if (!m.has(s)) m.set(s, a.title);
    return m;
  }, [anomalies, view]);

  const onKeyDown = (ev: KeyboardEvent<HTMLTableElement>) => {
    const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-z]');
    if (!target) return;
    const e = ELEMENTS[Number(target.dataset.z) - 1];
    let next: Element | null = null;
    if (ev.key === 'Home' && ev.ctrlKey) next = ELEMENTS[0];
    else if (ev.key === 'End' && ev.ctrlKey) next = ELEMENTS[ELEMENTS.length - 1];
    else next = move(e, ev.key);
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(ev.key)) return;
    ev.preventDefault();
    if (!next) return;
    onFocusZ(next.z);
    ref.current?.querySelector<HTMLElement>(`[data-z="${next.z}"]`)?.focus();
  };

  const cell = (e: Element) => {
    const step = view === 'block' ? null : stepOf(view, e, edges);
    const shown = view === 'block' ? e.block : view === 'character' ? CHARACTER_SHORT[e.character] : formatValue(view, e);
    const anomaly = marked.get(e.symbol);
    const order = picked?.indexOf(e.z) ?? -1;
    const spoken = `${e.name}, ${e.symbol}, atomic number ${e.z}, ${view === 'block' ? `${e.block}-block` : spokenValue(view, e)}${anomaly ? `. Anomaly: ${anomaly}` : ''}${order >= 0 ? `. Comparing, number ${order + 1}` : ''}`;
    return (
      <td key={e.z} className="pt-td">
        <button
          type="button"
          className="pt-cell"
          data-z={e.z}
          data-step={step ?? undefined}
          data-none={view !== 'block' && step === null ? '' : undefined}
          data-block={view === 'block' ? e.block : undefined}
          data-anomaly={anomaly ? '' : undefined}
          aria-pressed={picked ? order >= 0 : selected === e.z}
          tabIndex={e.z === focusZ ? 0 : -1}
          onFocus={() => onFocusZ(e.z)}
          onClick={() => onPick(e.z)}
        >
          <span className="pt-z" aria-hidden>
            {e.z}
          </span>
          <span className="pt-sym" aria-hidden>
            {e.symbol}
          </span>
          {values && (
            <span className="pt-val" aria-hidden>
              {shown ?? '—'}
            </span>
          )}
          {order >= 0 && (
            <span className="pt-order" aria-hidden>
              {order + 1}
            </span>
          )}
          {anomaly && (
            <span className="pt-flag" aria-hidden>
              !
            </span>
          )}
          <span className="sr-only">{spoken}</span>
        </button>
      </td>
    );
  };

  const empty = (k: string) => <td key={k} className="pt-td pt-empty" />;

  const row = (r: number) => {
    const out: ReactNode[] = [];
    for (let c = 1; c <= 18; c++) {
      if (r === 1 && c === 3) {
        out.push(
          <td key="legend" className="pt-legend-cell" colSpan={10} rowSpan={3}>
            {legend}
          </td>,
        );
        continue;
      }
      if (r <= 3 && c >= 3 && c <= 12) continue;
      if (r >= 9 && c <= 3) {
        if (c === 1)
          out.push(
            <th key="label" scope="row" colSpan={3} className="pt-frow">
              {r === 9 ? 'Lanthanoids 58–71' : 'Actinoids 90–103'}
            </th>,
          );
        continue;
      }
      const e = at.get(`${r}:${c}`);
      out.push(e ? cell(e) : empty(`${r}:${c}`));
    }
    return out;
  };

  return (
    <table className="pt-table" role="grid" aria-label={label} ref={ref} onKeyDown={onKeyDown} data-values={values || undefined}>
      <thead>
        <tr>
          <td className="pt-corner" />
          {Array.from({ length: 18 }, (_, i) => (
            <th key={i} scope="col" className="pt-group">
              {i + 1}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r) => (
          <tr key={r} className={r >= 9 ? 'pt-row-f' : undefined}>
            {r < 9 && (
              <th scope="row" className="pt-period">
                {r}
              </th>
            )}
            {row(r)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The key in the table's gap: the property, its unit, every step with its range, and "no value". */
export function ScaleLegend({ view, ranges, source }: { view: ViewKey; ranges: { step: number; text: string }[]; source?: string }) {
  if (view === 'block') {
    return (
      <div className="pt-legend">
        <p className="pt-legend-title">Blocks: where the last electron goes</p>
        <ul className="pt-swatches" aria-label="Key">
          {(['s', 'p', 'd', 'f'] as const).map((b) => (
            <li key={b}>
              <span className="pt-swatch" data-block={b} aria-hidden>
                {b}
              </span>
              {b}-block
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const def = PROPS[view];
  return (
    <div className="pt-legend">
      <p className="pt-legend-title">
        {def.label}
        {def.unit && <span className="pt-legend-unit">, {def.unit}</span>}
      </p>
      <ul className="pt-swatches pt-scale" aria-label="Key, lightest to darkest">
        {ranges.map((r) => (
          <li key={r.step}>
            <span className="pt-swatch" data-step={r.step} aria-hidden />
            {r.text}
          </li>
        ))}
        <li>
          <span className="pt-swatch" data-none="" aria-hidden />
          no reliable value
        </li>
      </ul>
      {source && <p className="pt-legend-source">{source}</p>}
    </div>
  );
}
