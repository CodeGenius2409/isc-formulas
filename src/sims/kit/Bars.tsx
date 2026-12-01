// Horizontal bars for quantities compared before and after: momentum, kinetic energy, KE and PE. Each
// bar has its value in numbers beside it, and a signed bar grows left or right of a zero line, so
// neither colour nor length is the only sign.
import type { CSSProperties } from 'react';
import { pen, type Pen } from './Fbd';
import { sig } from './num';

export interface BarRow {
  label: string;
  value: number;
  unit: string;
  pen: Pen;
  /** Hatched rather than solid: a total, or "after". */
  hatch?: boolean;
}

export function Bars({ title, rows, max, signed = false }: { title?: string; rows: BarRow[]; max?: number; signed?: boolean }) {
  const top = max ?? Math.max(...rows.map((r) => Math.abs(r.value)), 1e-12);
  return (
    <div className="bars" role="group" aria-label={title}>
      {title && <span className="bars-head">{title}</span>}
      {rows.map((r) => {
        const f = Math.min(1, Math.abs(r.value) / top);
        // A signed bar starts at the middle and grows left (negative) or right.
        const style = signed
          ? { '--c': pen(r.pen), width: '50%', left: r.value < 0 ? '0' : '50%', transformOrigin: r.value < 0 ? 'right center' : 'left center', transform: `scaleX(${f})` }
          : { '--c': pen(r.pen), transform: `scaleX(${f})` };
        return (
          <div key={r.label} style={{ display: 'contents' }}>
            <span>{r.label}</span>
            <span className="bar-track" data-signed={signed || undefined} aria-hidden="true">
              <span className="bar-fill" data-hatch={r.hatch || undefined} style={style as CSSProperties} />
            </span>
            <span className="bar-value">
              {sig(r.value, 3)} {r.unit}
            </span>
          </div>
        );
      })}
    </div>
  );
}
