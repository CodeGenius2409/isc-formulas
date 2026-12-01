// Moving arrows along a wire: conventional current in the circuits, electrons in a cell. CSS moves them
// (transform only); they stand still under reduced motion, or inside a [data-still] container.
import { useId, type CSSProperties } from 'react';

/**
 * Chevrons along a wire, moving with the conventional current at a speed in proportion to it (the
 * largest current in the circuit moves at 48 px/s). They stand still under reduced motion or when
 * paused, still showing the direction.
 */
export function Flow({ x1, y1, x2, y2, I, Imax, color = 'var(--accent)' }: { x1: number; y1: number; x2: number; y2: number; I: number; Imax: number; color?: string }) {
  const id = `flow${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (!(Math.abs(I) > Imax * 1e-6) || !(Imax > 0)) return null;
  const [ax, ay, bx, by] = I > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 8) return null;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const gap = 20;
  const speed = (48 * Math.abs(I)) / Imax;
  const n = Math.floor(len / gap) + 2;
  const d: string[] = [];
  for (let k = -1; k < n; k++) {
    const px = ax + ux * (k * gap + gap / 2);
    const py = ay + uy * (k * gap + gap / 2);
    d.push(`M${px - ux * 4 - uy * 4},${py - uy * 4 + ux * 4} L${px + ux * 2},${py + uy * 2} L${px - ux * 4 + uy * 4},${py - uy * 4 - ux * 4}`);
  }
  const pad = 7;
  const style = { '--dx': `${ux * gap}px`, '--dy': `${uy * gap}px`, animationDuration: `${gap / Math.max(speed, 0.05)}s` } as CSSProperties;
  return (
    <g clipPath={`url(#${id})`} aria-hidden="true">
      <clipPath id={id}>
        <rect x={Math.min(x1, x2) - pad} y={Math.min(y1, y2) - pad} width={Math.abs(x2 - x1) + pad * 2} height={Math.abs(y2 - y1) + pad * 2} />
      </clipPath>
      <path className="flow-dots" d={d.join(' ')} fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" style={style} />
    </g>
  );
}

