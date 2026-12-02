// A small graph for the simulators: the plotter's axes and drawing, a live point for the current
// values, optional shading, and a probe: hover, tap or use the arrow keys to read values off it.
import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Canvas, drawPlot, token, type PlotModel, type Series, type Viewport } from '../lib/plot';
import { sig } from './num';

export interface GraphProps {
  model: PlotModel;
  height?: number;
  /** What the graph shows, in a sentence, for a screen reader. */
  label: string;
  /** The x quantity's symbol and unit, for the probe: "t", "s". */
  xName: string;
  xUnit?: string;
  /** Extra drawing on top, in the graph's coordinates. */
  draw?: (ctx: CanvasRenderingContext2D, v: Viewport) => void;
  /** Values read at x, when the series alone don't say it (a bar chart, a table). */
  probe?: (x: number) => string | null;
  /** Snaps the probe, such as to whole numbers for a bar chart. */
  snap?: (x: number) => number;
  /** Pressing or dragging on the graph (or the arrow keys) also moves this: a tangent's point, a limit's x. */
  onPick?: (x: number) => void;
}

/** A series' value at x: its function, or between its points. */
export function seriesAt(s: Series, x: number): number | null {
  if (s.fn) {
    const y = s.fn(x);
    return Number.isFinite(y) ? y : null;
  }
  const p = s.points;
  if (!p || p.length < 2) return null;
  for (let i = 1; i < p.length; i++) {
    const [xa, ya] = p[i - 1];
    const [xb, yb] = p[i];
    if ((x >= xa && x <= xb) || (x <= xa && x >= xb)) {
      if (xb === xa) return yb;
      return ya + ((yb - ya) * (x - xa)) / (xb - xa);
    }
  }
  return null;
}

export function Graph({ model, height = 240, label, xName, xUnit = '', draw, probe, snap, onPick }: GraphProps) {
  const [at, setAt] = useState<number | null>(null);
  const view = useRef<Viewport | null>(null);
  const [x0, x1] = model.x;
  const inRange = at != null && at >= x0 && at <= x1 ? at : null;

  const fromPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const v = view.current;
    if (!v) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (px < v.left || px > v.right) return;
    const x = v.fromPx(px);
    const at = snap ? snap(x) : x;
    setAt(at);
    if (onPick && (e.type === 'pointerdown' || e.buttons & 1)) onPick(at);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const span = x1 - x0;
    if (e.key === 'Escape') {
      setAt(null);
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const stepSize = snap ? 1 : span / 50;
    const start = inRange ?? (x0 + x1) / 2;
    const next = Math.min(x1, Math.max(x0, start + (e.key === 'ArrowRight' ? 1 : -1) * stepSize * (e.shiftKey ? 5 : 1)));
    setAt(snap ? snap(next) : next);
    onPick?.(snap ? snap(next) : next);
  };

  const named = (model.series ?? []).filter((s) => s.label);
  let text = '';
  if (inRange != null) {
    const custom = probe?.(inRange);
    const parts = custom != null ? [custom] : named.map((s) => {
      const y = seriesAt(s, inRange);
      return y == null ? null : `${s.label} = ${sig(y, 3)}${s.unit ? ` ${s.unit}` : ''}`;
    }).filter(Boolean);
    text = [`${xName} = ${sig(inRange, 3)}${xUnit ? ` ${xUnit}` : ''}`, ...parts].join(';  ');
  }

  return (
    <div className="graph">
      <Canvas
        height={height}
        label={label}
        focusable
        onKeyDown={onKey}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || (onPick && e.buttons & 1)) fromPointer(e);
        }}
        onPointerDown={fromPointer}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setAt(null);
        }}
        draw={(ctx, w, h) => {
          const v = drawPlot(ctx, w, h, model);
          view.current = v;
          draw?.(ctx, v);
          if (inRange == null) return;
          const px = v.toPx(inRange);
          ctx.save();
          ctx.strokeStyle = token('ink-3');
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(px, v.top);
          ctx.lineTo(px, v.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
          for (const s of model.series ?? []) {
            const y = seriesAt(s, inRange);
            if (y == null || y < model.y[0] || y > model.y[1]) continue;
            ctx.fillStyle = token('paper');
            ctx.strokeStyle = token(s.color);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, v.toPy(y), 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }}
      />
      <p className="graph-probe num" aria-live="polite">
        {text || <span className="graph-probe-hint">Point at the graph, or focus it and use the arrow keys, to read values.</span>}
      </p>
    </div>
  );
}
