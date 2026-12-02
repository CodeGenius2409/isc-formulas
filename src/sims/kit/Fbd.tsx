// Drawing parts for the simulators' figures, in SVG so labels are real text and every colour is a
// token: arrows, labels with a paper halo, angle arcs, and the free-body diagram.
//
// A free-body diagram follows the syllabus: "representing the part as a point and representing all
// forces by line segments". Each force is drawn to scale (with a minimum length so a small force is
// still seen), in its own pencil colour AND with its own label and value, so colour is never the only
// sign. Components are dashed, in their force's colour.
import type { ReactNode } from 'react';
import { sig } from './num';

export type Pen = 1 | 2 | 3 | 4 | 'ink' | 'ink-2' | 'ink-3' | 'accent' | 'rule-2';

export const pen = (p: Pen): string => (typeof p === 'number' ? `var(--pencil-${p})` : `var(--${p})`);

const RAD = Math.PI / 180;

/** Degrees measured anticlockwise from the right, as on paper; SVG's y runs down. */
export function dir(angle: number): [number, number] {
  return [Math.cos(angle * RAD), -Math.sin(angle * RAD)];
}

export function Arrow({ x1, y1, x2, y2, color, width = 2, dashed = false, head = 8, className }: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number; dashed?: boolean; head?: number; className?: string }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 0.5) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const h = Math.min(head, len * 0.6);
  const bx = x2 - ux * h;
  const by = y2 - uy * h;
  const w = h * 0.5;
  return (
    <g className={className} style={{ color }}>
      <line x1={x1} y1={y1} x2={bx + ux * 0.5} y2={by + uy * 0.5} stroke="currentColor" strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} strokeLinecap="butt" />
      <path d={`M${x2},${y2} L${bx - uy * w},${by + ux * w} L${bx + uy * w},${by - ux * w} Z`} fill={dashed ? 'var(--paper)' : 'currentColor'} stroke="currentColor" strokeWidth={dashed ? 1.25 : 0} strokeLinejoin="round" />
    </g>
  );
}

/** Text with a halo of paper, so it reads over lines. */
export function Label({ x, y, children, color = 'var(--ink)', anchor = 'middle', size = 13, weight, baseline = 'middle', mono }: { x: number; y: number; children: ReactNode; color?: string; anchor?: 'start' | 'middle' | 'end'; size?: number; weight?: number; baseline?: 'middle' | 'auto' | 'hanging'; mono?: boolean }) {
  return (
    <text x={x} y={y} fill={color} fontSize={size} fontWeight={weight} textAnchor={anchor} dominantBaseline={baseline} className={`svg-label${mono ? ' svg-mono' : ''}`}>
      {children}
    </text>
  );
}

/** An arc for an angle at (cx, cy) from `from` to `to` degrees (anticlockwise, on paper), with its label. */
export function AngleArc({ cx, cy, r, from, to, label, color = 'var(--ink-2)', labelR }: { cx: number; cy: number; r: number; from: number; to: number; label?: ReactNode; color?: string; labelR?: number }) {
  if (Math.abs(to - from) < 0.2) return null;
  const [ax, ay] = dir(from);
  const [bx, by] = dir(to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  const sweep = to > from ? 0 : 1;
  const mid = (from + to) / 2;
  const [mx, my] = dir(mid);
  const lr = labelR ?? r + 12;
  return (
    <g>
      <path d={`M${cx + ax * r},${cy + ay * r} A${r},${r} 0 ${large} ${sweep} ${cx + bx * r},${cy + by * r}`} fill="none" stroke={color} strokeWidth={1.25} />
      {label != null && (
        <Label x={cx + mx * lr} y={cy + my * lr} color={color} size={13}>
          {label}
        </Label>
      )}
    </g>
  );
}

export interface Force {
  id: string;
  /** The symbol, as ISC writes it: T, mg, N, f, F, mg sin θ. */
  label: string;
  /** Magnitude in newtons; the arrow's length is to scale. */
  value: number;
  /** Direction in degrees, anticlockwise from the right. */
  angle: number;
  pen: Pen;
  /** A component, drawn dashed. */
  dashed?: boolean;
  /** The value as shown, when not "12.3 N". */
  text?: string;
  /** Where the tail starts, relative to the body's centre, in px (a component starts at the body too). */
  from?: [number, number];
}

/** Pixels per newton, so the largest force is `maxLen` long. */
export function fbdScale(forces: Force[], maxLen = 64): number {
  const big = Math.max(...forces.map((f) => Math.abs(f.value)), 1e-9);
  return maxLen / big;
}

export function forceLength(f: Force, scale: number, minLen = 18): number {
  return f.value <= 0 ? 0 : Math.max(minLen, f.value * scale);
}

export function forceText(f: Force): string {
  return `${f.label} = ${f.text ?? `${sig(f.value, 3)} N`}`;
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Where each force's label goes: beyond its tip, pushed further out until it clears the others. */
export function placeLabels(forces: Force[], cx: number, cy: number, scale: number, minLen = 18, avoid: Box[] = []): { force: Force; tip: [number, number]; tail: [number, number]; lx: number; ly: number; anchor: 'start' | 'middle' | 'end'; box: Box }[] {
  const placed: Box[] = [...avoid];
  const out = [];
  for (const f of forces) {
    const len = forceLength(f, scale, minLen);
    if (len === 0) continue;
    const [ux, uy] = dir(f.angle);
    const tail: [number, number] = [cx + (f.from?.[0] ?? 0), cy + (f.from?.[1] ?? 0)];
    const tip: [number, number] = [tail[0] + ux * len, tail[1] + uy * len];
    const text = forceText(f);
    const w = text.length * 7 + 4;
    const h = 16;
    const anchor: 'start' | 'middle' | 'end' = ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle';
    let box: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    let lx = 0;
    let ly = 0;
    for (let k = 0; k < 8; k++) {
      const d = 10 + k * 9;
      lx = tip[0] + ux * d;
      ly = tip[1] + uy * d + (Math.abs(ux) > 0.35 ? 0 : uy > 0 ? 4 : -4);
      const x0 = anchor === 'start' ? lx : anchor === 'end' ? lx - w : lx - w / 2;
      box = { x0, y0: ly - h / 2, x1: x0 + w, y1: ly + h / 2 };
      if (!placed.some((p) => overlaps(p, box))) break;
      // Sideways a little too, for forces along the same line.
      if (k % 2 === 1) {
        lx += -uy * 14;
        ly += ux * 14;
      }
    }
    placed.push(box);
    out.push({ force: f, tip, tail, lx, ly, anchor, box });
  }
  return out;
}

/** The forces on one body, as a group to put inside any figure. */
export function ForceArrows({ cx, cy, forces, scale, minLen = 18, avoid }: { cx: number; cy: number; forces: Force[]; scale: number; minLen?: number; avoid?: Box[] }) {
  const laid = placeLabels(forces, cx, cy, scale, minLen, avoid);
  return (
    <g className="fbd-forces">
      {laid.map(({ force, tip, tail }) => (
        <Arrow key={force.id} x1={tail[0]} y1={tail[1]} x2={tip[0]} y2={tip[1]} color={pen(force.pen)} width={force.dashed ? 1.5 : 2.25} dashed={force.dashed} head={force.dashed ? 7 : 9} />
      ))}
      {laid.map(({ force, lx, ly, anchor }) => (
        <Label key={force.id} x={lx} y={ly} anchor={anchor} color={pen(force.pen)} size={13} weight={force.dashed ? 400 : 600}>
          {forceText(force)}
        </Label>
      ))}
    </g>
  );
}

export interface FreeBodyProps {
  forces: Force[];
  /** What the body is, for the accessible description and the caption: "m₁". */
  name: string;
  /** A point (as the syllabus draws it) or a small box. */
  body?: 'dot' | 'box';
  /** Axes through the body, tilted for a slope: the angle of the x axis, and their names. */
  axes?: { angle: number; x?: string; y?: string };
  /** The acceleration, drawn beside the body in the red pen. */
  accel?: { angle: number; text: string } | null;
  maxLen?: number;
  /** A sentence for the caption, under the drawing. */
  caption?: ReactNode;
  /** Pixels per newton, when several diagrams must share one scale. */
  scale?: number;
}

/** A free-body diagram on its own: the body as a point, each force to scale, labelled with its value. */
export function FreeBody({ forces, name, body = 'dot', axes, accel, maxLen = 90, caption, scale: given }: FreeBodyProps) {
  const scale = given ?? fbdScale(forces, maxLen);
  const laid = placeLabels(forces, 0, 0, scale);
  const pts: [number, number][] = [[0, 0]];
  for (const l of laid) {
    pts.push(l.tip, [l.box.x0, l.box.y0], [l.box.x1, l.box.y1]);
  }
  const axisLen = Math.max(40, ...laid.map((l) => Math.hypot(l.tip[0], l.tip[1]))) + 8;
  let accelParts: { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; anchor: 'end' | 'middle' } | null = null;
  if (accel) {
    const [ux, uy] = dir(accel.angle);
    // Beside the body, clear of the forces: off to the side, with its label beyond it on that side.
    const vertical = Math.abs(ux) < 0.5;
    const w = accel.text.length * 7;
    if (vertical) {
      // To the left of the body, its label to the left of it.
      const cxA = -46;
      accelParts = { x1: cxA - ux * 18, y1: -uy * 18, x2: cxA + ux * 18, y2: uy * 18, lx: cxA - 10, ly: 0, anchor: 'end' };
      pts.push([cxA - 12 - w, -10], [cxA + 4, 10], [cxA, -20], [cxA, 20]);
    } else {
      // In the lower quadrant on the side it points to, clear of the weight and any horizontal force.
      const cxA = ux > 0 ? 56 : -56;
      const cyA = 50;
      accelParts = { x1: cxA - ux * 18, y1: cyA - uy * 18, x2: cxA + ux * 18, y2: cyA + uy * 18, lx: cxA, ly: cyA + 18, anchor: 'middle' };
      pts.push([cxA - w / 2, cyA - 8], [cxA + w / 2, cyA + 28]);
    }
  }
  if (axes) {
    for (const a of [axes.angle, axes.angle + 90, axes.angle + 180, axes.angle + 270]) {
      const [ux, uy] = dir(a);
      pts.push([ux * axisLen, uy * axisLen]);
    }
  }
  const pad = 10;
  const x0 = Math.min(...pts.map((p) => p[0])) - pad;
  const x1 = Math.max(...pts.map((p) => p[0])) + pad;
  const y0 = Math.min(...pts.map((p) => p[1])) - pad;
  const y1 = Math.max(...pts.map((p) => p[1])) + pad;
  const said = forces
    .filter((f) => f.value > 0)
    .map((f) => `${forceText(f)}${f.dashed ? ' (component)' : ''}, ${wordsFor(f.angle)}`)
    .join('; ');
  const description = `Free-body diagram of ${name}: ${said || 'no forces'}${accel ? `. Acceleration ${accel.text}, ${wordsFor(accel.angle)}` : ''}.`;
  return (
    <figure className="fbd">
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} width={x1 - x0} height={y1 - y0} role="img" aria-label={description} className="fbd-svg">
        {axes && (
          <g className="fbd-axes" stroke="var(--rule-2)" strokeWidth={1} strokeDasharray="2 4">
            {[axes.angle, axes.angle + 90].map((a) => {
              const [ux, uy] = dir(a);
              return <line key={a} x1={-ux * axisLen} y1={-uy * axisLen} x2={ux * axisLen} y2={uy * axisLen} />;
            })}
          </g>
        )}
        {axes?.x && (
          <Label x={dir(axes.angle)[0] * (axisLen - 2)} y={dir(axes.angle)[1] * (axisLen - 2) + 10} color="var(--ink-3)" size={12}>
            {axes.x}
          </Label>
        )}
        {axes?.y && (
          <Label x={dir(axes.angle + 90)[0] * (axisLen - 2) + 10} y={dir(axes.angle + 90)[1] * (axisLen - 2)} color="var(--ink-3)" size={12}>
            {axes.y}
          </Label>
        )}
        <ForceArrows cx={0} cy={0} forces={forces} scale={scale} />
        {body === 'dot' ? <circle r={4.5} fill="var(--ink)" /> : <rect x={-9} y={-9} width={18} height={18} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.5} />}
        {accelParts && (
          <g>
            <Arrow x1={accelParts.x1} y1={accelParts.y1} x2={accelParts.x2} y2={accelParts.y2} color="var(--accent)" width={1.5} head={7} />
            <line x1={accelParts.x1} y1={accelParts.y1} x2={accelParts.x2} y2={accelParts.y2} stroke="var(--accent)" strokeWidth={1.5} transform={`translate(${dir(accel!.angle + 90)[0] * 3} ${dir(accel!.angle + 90)[1] * 3})`} />
            <Label x={accelParts.lx} y={accelParts.ly} anchor={accelParts.anchor} color="var(--accent)" size={13} weight={600}>
              {accel!.text}
            </Label>
          </g>
        )}
      </svg>
      {caption && <figcaption className="fbd-caption">{caption}</figcaption>}
    </figure>
  );
}

/** A direction in words, for the description: "upwards", "down the slope at 30°". */
export function wordsFor(angle: number): string {
  const a = ((Math.round(angle) % 360) + 360) % 360;
  if (a === 90) return 'upwards';
  if (a === 270) return 'downwards';
  if (a === 0) return 'to the right';
  if (a === 180) return 'to the left';
  return `at ${a}° from the right, anticlockwise`;
}

/** A subscript inside an SVG label: V<Sub>L</Sub>. */
export function Sub({ children }: { children: string }) {
  return (
    <tspan baselineShift="sub" fontSize="0.75em">
      {children}
    </tspan>
  );
}
