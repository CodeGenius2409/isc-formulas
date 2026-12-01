// The 3D view: a camera on a sphere round the scene, a projection to the screen, and the drawing of
// axes, grid, planes, lines, vectors and points in thin ink, as a textbook draws them. Canvas, not a
// 3D library: everything here is a few hundred lines on a page, so a projected wireframe is enough.
import type { Mark } from './calc';

export type P3 = [number, number, number];

export interface Camera {
  /** Azimuth and elevation, in degrees. */
  az: number;
  el: number;
  /** Pixels per unit, before the screen's own size. */
  zoom: number;
  panX: number;
  panY: number;
}

export const VIEWS: Record<'iso' | 'front' | 'top' | 'side', { az: number; el: number; label: string }> = {
  iso: { az: -55, el: 28, label: 'Isometric' },
  front: { az: -90, el: 0, label: 'Front' },
  top: { az: -90, el: 89.9, label: 'Top' },
  side: { az: 0, el: 0, label: 'Side' },
};

const rad = (d: number) => (d * Math.PI) / 180;
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const addv = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mulv = (k: number, a: P3): P3 => [k * a[0], k * a[1], k * a[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: P3) => Math.hypot(...a);
const unit = (a: P3): P3 => mulv(1 / (len(a) || 1), a);

export interface Projector {
  /** Screen x, y, and depth (larger is nearer the viewer). */
  p: (v: P3) => [number, number, number];
  /** The direction towards the viewer. */
  toViewer: P3;
}

export function projector(cam: Camera, width: number, height: number, radius: number): Projector {
  const az = rad(cam.az);
  const el = rad(cam.el);
  const c: P3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
  const right: P3 = [-Math.sin(az), Math.cos(az), 0];
  const up = cross(c, right);
  const scale = (cam.zoom * Math.min(width, height)) / (2.6 * radius);
  const D = radius * 6;
  return {
    toViewer: c,
    p: (v) => {
      const depth = dot(v, c);
      const f = D / (D - depth * 0.9);
      return [width / 2 + cam.panX + scale * f * dot(v, right), height / 2 + cam.panY - scale * f * dot(v, up), depth];
    },
  };
}

export interface DrawLine {
  a: P3;
  b: P3;
  label: string;
  color: string;
  dash: number[];
  /** Its equation, for the label shown on hover or tap. */
  info?: string;
}

export interface DrawPlane {
  n: P3;
  d: number;
  label: string;
  color: string;
  dash: number[];
  info?: string;
}

export interface DrawPoint {
  at: P3;
  label: string;
  color: string;
  info?: string;
  /** A moving point: drawn hollow. */
  ring?: boolean;
}

export interface DrawVector {
  from: P3;
  v: P3;
  label: string;
  color: string;
  dash: number[];
  info?: string;
}

export interface Scene {
  lines: DrawLine[];
  planes: DrawPlane[];
  points: DrawPoint[];
  vectors: DrawVector[];
  marks: Mark[];
  /** Half the size of the region drawn. */
  radius: number;
  /** Draw the xy grid (default yes) and the objects' names (default yes). */
  grid?: boolean;
  labels?: boolean;
  /** The object to draw heavier: under the pointer, or picked for measuring. */
  focus?: string[];
}

/** A finite square patch of a plane round the point nearest the scene's centre. */
export function patch(pl: DrawPlane, radius: number): P3[] {
  const n = unit(pl.n);
  const centre = mulv(pl.d / len(pl.n), n);
  const helper: P3 = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = unit(cross(n, helper));
  const w = cross(n, u);
  const h = radius * 0.85;
  return [addv(centre, addv(mulv(h, u), mulv(h, w))), addv(centre, addv(mulv(-h, u), mulv(h, w))), addv(centre, addv(mulv(-h, u), mulv(-h, w))), addv(centre, addv(mulv(h, u), mulv(-h, w)))];
}

/** The part of a line inside a cube of half-side L, as a parameter range, or null if it misses. */
function clipLine(a: P3, b: P3, L: number): [number, number] | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(b[i]) < 1e-12) {
      if (Math.abs(a[i]) > L) return null;
      continue;
    }
    const ta = (-L - a[i]) / b[i];
    const tb = (L - a[i]) / b[i];
    t0 = Math.max(t0, Math.min(ta, tb));
    t1 = Math.min(t1, Math.max(ta, tb));
  }
  return t0 < t1 ? [t0, t1] : null;
}

/** Whether a point is hidden behind any plane patch, seen from the viewer. */
export function behindPlane(pt: P3, planes: DrawPlane[], toViewer: P3, radius: number): boolean {
  for (const pl of planes) {
    const n = pl.n;
    const denom = dot(n, toViewer);
    if (Math.abs(denom) < 1e-9) continue;
    const t = (pl.d - dot(n, pt)) / denom;
    if (t <= 1e-6) continue;
    const hit = addv(pt, mulv(t, toViewer));
    // Inside the patch: within h of its centre along both in-plane axes.
    const nu = unit(n);
    const centre = mulv(pl.d / len(n), nu);
    const helper: P3 = Math.abs(nu[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = unit(cross(nu, helper));
    const w = cross(nu, u);
    const rel = sub(hit, centre);
    const h = radius * 0.85;
    if (Math.abs(dot(rel, u)) <= h && Math.abs(dot(rel, w)) <= h) return true;
  }
  return false;
}

export interface Ink {
  ink: string;
  ink2: string;
  ink3: string;
  grid: string;
  paper: string;
  accent: string;
  font: string;
  mono: string;
}

function arrowHead(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, size = 8) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - size * Math.cos(ang - 0.4), y1 - size * Math.sin(ang - 0.4));
  ctx.lineTo(x1 - size * Math.cos(ang + 0.4), y1 - size * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

type Box = [number, number, number, number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Every label drawn in one frame, so none lands on another or leaves the canvas. A label tries a few
 * places round its anchor; one that must show is pulled inside the edge, and one that is only a help
 * (a tick's number) is left out when there is no room.
 */
class Labeller {
  private boxes: Box[] = [];
  private queue: { text: string; x: number; y: number; color: string; bold: boolean; size: number; optional: boolean; mono: boolean }[] = [];
  constructor(
    private ctx: CanvasRenderingContext2D,
    private w: number,
    private h: number,
    private ink: Ink,
  ) {}
  /** Asks for a label; nothing is drawn until `flush`, so the labels that must show are placed first. */
  put(text: string, x: number, y: number, color: string, opts: { bold?: boolean; size?: number; optional?: boolean; mono?: boolean } = {}): boolean {
    this.queue.push({ text, x, y, color, bold: opts.bold !== false, size: opts.size ?? 13, optional: Boolean(opts.optional), mono: Boolean(opts.mono) });
    return true;
  }
  /** Places every label: the ones that must show first, nearest their anchor, then the optional ones where there is room. */
  flush() {
    const { ctx, ink } = this;
    const order = [...this.queue.filter((l) => !l.optional), ...this.queue.filter((l) => l.optional)];
    const margin = 4;
    // Offsets round the anchor, nearest first: right, below, left, above, then rings further out.
    const tries: [number, number][] = [];
    for (const r of [0, 1, 2, 3, 4, 6, 8])
      for (const [dx, dy] of [
        [0, 0],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [0, -1],
        [-0.5, 1.4],
        [-0.5, -1.4],
        [1, 0],
        [1, 1],
        [1, -1],
        [-1, -1],
      ] as [number, number][])
        tries.push([dx * (1 + r * 0.5), dy * (1 + r * 0.5)]);
    for (const l of order) {
      ctx.font = `${l.bold ? 700 : 400} ${l.size}px ${l.mono ? ink.mono : ink.font}`;
      const tw = ctx.measureText(l.text).width;
      const th = l.size + 2;
      let chosen: Box | null = null;
      // A tick's number belongs right by its tick: it only tries the nearest places.
      for (const [fx, fy] of l.optional ? tries.slice(0, 5) : tries) {
        const bx = l.x + (fx < 0 ? fx * (tw + 12) : fx * 14);
        const by = l.y + fy * th;
        const b: Box = [bx, by - th / 2, bx + tw, by + th / 2];
        if (b[0] < margin || b[2] > this.w - margin || b[1] < margin || b[3] > this.h - margin) continue;
        if (this.boxes.some((o) => overlaps(o, b))) continue;
        chosen = b;
        break;
      }
      if (!chosen) continue;
      this.boxes.push(chosen);
      const cy = (chosen[1] + chosen[3]) / 2;
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink.paper;
      ctx.strokeText(l.text, chosen[0], cy);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, chosen[0], cy);
    }
    this.queue = [];
  }
}

/** The last point of a line's drawn range that is on screen, for its label. */
function visibleEnd(p: (v: P3) => [number, number, number], a: P3, b: P3, range: [number, number], w: number, h: number): [number, number] | null {
  for (let k = 0; k <= 40; k++) {
    const t = range[1] - ((range[1] - range[0]) * (0.06 + (k / 40) * 0.9));
    const s = p(addv(a, mulv(t, b)));
    if (s[0] > 12 && s[0] < w - 40 && s[1] > 14 && s[1] < h - 14) return [s[0], s[1]];
  }
  return null;
}

/** A tick spacing that gives about five numbers per half-axis. */
function step(radius: number): number {
  for (const s of [1, 2, 5, 10, 20, 50]) if (radius / s <= 6) return s;
  return 100;
}

export function drawScene(ctx: CanvasRenderingContext2D, width: number, height: number, cam: Camera, scene: Scene, ink: Ink) {
  const R = scene.radius;
  const { p, toViewer } = projector(cam, width, height, R);
  ctx.clearRect(0, 0, width, height);
  const labels = new Labeller(ctx, width, height, ink);
  const showNames = scene.labels !== false;
  const focus = new Set(scene.focus ?? []);
  const label = (_ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, _ink: Ink, bold = true) => {
    if (showNames) labels.put(text, x, y, color, { bold });
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // The xy-plane's grid, faint.
  const s = step(R);
  const G = Math.ceil(R / s) * s;
  ctx.strokeStyle = ink.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let k = -G; k <= G + 1e-9 && scene.grid !== false; k += s) {
    const a = p([k, -G, 0]);
    const b = p([k, G, 0]);
    const c = p([-G, k, 0]);
    const d = p([G, k, 0]);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
  }
  ctx.stroke();

  // Axes, with ticks and numbers on the positive halves.
  const axes: [P3, string][] = [
    [[1, 0, 0], 'x'],
    [[0, 1, 0], 'y'],
    [[0, 0, 1], 'z'],
  ];
  for (const [dir, name] of axes) {
    const neg = p(mulv(-G, dir));
    const o = p([0, 0, 0]);
    const pos = p(mulv(G * 1.12, dir));
    ctx.strokeStyle = ink.ink3;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(neg[0], neg[1]);
    ctx.lineTo(o[0], o[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = ink.ink2;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(pos[0], pos[1]);
    ctx.stroke();
    ctx.fillStyle = ink.ink2;
    arrowHead(ctx, o[0], o[1], pos[0], pos[1], 7);
    labels.put(name, pos[0] + 6, pos[1] - 6, ink.ink, { bold: false });
  }
  const o = p([0, 0, 0]);
  labels.put('O', o[0] - 14, o[1] + 10, ink.ink3, { bold: false });
  // Tick numbers: a number is left out when it would crowd the one before it on the axis, or any
  // other label, as on an axis seen end-on in the isometric view.
  for (const [dir] of axes) {
    let last: [number, number] | null = null;
    for (let k = s; k <= G + 1e-9; k += s) {
      const t = p(mulv(k, dir));
      ctx.fillStyle = ink.ink3;
      ctx.fillRect(t[0] - 1.5, t[1] - 1.5, 3, 3);
      if (last && Math.hypot(t[0] - last[0], t[1] - last[1]) < 18) continue;
      labels.put(String(k), t[0] + 4, t[1] + 9, ink.ink3, { bold: false, size: 11, optional: true, mono: true });
      last = [t[0], t[1]];
    }
  }

  // Planes: a faint fill, an outline in the plane's pencil, and its normal as an arrow.
  for (const pl of scene.planes) {
    const corners = patch(pl, R).map(p);
    ctx.fillStyle = pl.color;
    ctx.globalAlpha = 0.1;
    ctx.beginPath();
    corners.forEach((c, i) => (i ? ctx.lineTo(c[0], c[1]) : ctx.moveTo(c[0], c[1])));
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = pl.color;
    ctx.lineWidth = 1.25;
    ctx.setLineDash(pl.dash);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const n = unit(pl.n);
    const centre = mulv(pl.d / len(pl.n), n);
    const c0 = p(centre);
    const c1 = p(addv(centre, mulv(R * 0.35, n)));
    ctx.strokeStyle = pl.color;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.lineTo(c1[0], c1[1]);
    ctx.stroke();
    ctx.fillStyle = pl.color;
    arrowHead(ctx, c0[0], c0[1], c1[0], c1[1], 7);
    const corner = corners.reduce((best, c) => (c[1] < best[1] ? c : best), corners[0]);
    label(ctx, pl.label, corner[0] + 6, corner[1] + 12, pl.color, ink);
    label(ctx, 'n', c1[0] + 5, c1[1] - 4, pl.color, ink, false);
  }

  // Lines: clipped to the scene, cut where they cross a plane, and drawn faint where a plane hides them.
  for (const ln of scene.lines) {
    const range = clipLine(ln.a, ln.b, R * 1.25);
    if (!range) continue;
    const cuts = [range[0], range[1]];
    for (const pl of scene.planes) {
      const den = dot(pl.n, ln.b);
      if (Math.abs(den) < 1e-12) continue;
      const t = (pl.d - dot(pl.n, ln.a)) / den;
      if (t > range[0] && t < range[1]) cuts.push(t);
    }
    // Also cut finely, so a line passing behind a patch's edge changes style near the edge.
    for (let k = 1; k < 24; k++) cuts.push(range[0] + ((range[1] - range[0]) * k) / 24);
    cuts.sort((a, b) => a - b);
    ctx.strokeStyle = ln.color;
    ctx.setLineDash(ln.dash);
    const heavy = focus.has(ln.label);
    for (let k = 0; k < cuts.length - 1; k++) {
      const t0 = cuts[k];
      const t1 = cuts[k + 1];
      const mid = addv(ln.a, mulv((t0 + t1) / 2, ln.b));
      const hidden = behindPlane(mid, scene.planes, toViewer, R);
      const a = p(addv(ln.a, mulv(t0, ln.b)));
      const b = p(addv(ln.a, mulv(t1, ln.b)));
      // Behind a plane: faint and dotted, so it reads as hidden without relying on colour.
      ctx.globalAlpha = hidden ? 0.4 : 1;
      ctx.lineWidth = hidden ? 1.5 : heavy ? 3.5 : 2.25;
      ctx.setLineDash(hidden ? [1.5, 4] : ln.dash);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    // Its direction, as an arrow part-way along.
    const tm = range[0] + (range[1] - range[0]) * 0.72;
    const h0 = p(addv(ln.a, mulv(tm - (range[1] - range[0]) * 0.02, ln.b)));
    const h1 = p(addv(ln.a, mulv(tm, ln.b)));
    ctx.fillStyle = ln.color;
    arrowHead(ctx, h0[0], h0[1], h1[0], h1[1], 9);
    const end = visibleEnd(p, ln.a, ln.b, range, width, height);
    if (end) label(ctx, ln.label, end[0] + 6, end[1] - 8, ln.color, ink);
  }

  for (const v of scene.vectors) {
    const a = p(v.from);
    const b = p(addv(v.from, v.v));
    ctx.strokeStyle = v.color;
    ctx.fillStyle = v.color;
    ctx.lineWidth = 2.25;
    ctx.setLineDash(v.dash);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    arrowHead(ctx, a[0], a[1], b[0], b[1], 10);
    label(ctx, v.label, b[0] + 6, b[1] - 8, v.color, ink);
  }

  for (const pt of scene.points) {
    const a = p(pt.at);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(a[0], a[1], focus.has(pt.label) ? 6 : 4.5, 0, Math.PI * 2);
    if (pt.ring) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pt.color;
      ctx.fillStyle = ink.paper;
      ctx.fill();
      ctx.stroke();
    } else ctx.fill();
    label(ctx, pt.label, a[0] + 7, a[1] - 9, pt.color, ink);
  }

  // What a calculation found, in the red pen: the common perpendicular, a foot, an image.
  for (const m of scene.marks) {
    const a = p(m.at);
    ctx.strokeStyle = ink.accent;
    ctx.fillStyle = ink.accent;
    if (m.kind === 'line' && m.to) {
      const range = clipLine(m.at, m.to, R * 1.25);
      if (!range) continue;
      const a0 = p(addv(m.at, mulv(range[0], m.to)));
      const a1 = p(addv(m.at, mulv(range[1], m.to)));
      ctx.lineWidth = 2.25;
      ctx.setLineDash([9, 4, 2, 4]);
      ctx.beginPath();
      ctx.moveTo(a0[0], a0[1]);
      ctx.lineTo(a1[0], a1[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      const end = visibleEnd(p, m.at, m.to, range, width, height);
      if (m.label && end) label(ctx, m.label, end[0] + 6, end[1] + 10, ink.accent, ink);
    } else if (m.kind === 'plane' && m.value !== undefined) {
      const corners = patch({ n: m.at, d: m.value, label: '', color: '', dash: [] }, R).map(p);
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      corners.forEach((c, i) => (i ? ctx.lineTo(c[0], c[1]) : ctx.moveTo(c[0], c[1])));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([9, 4, 2, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      const corner = corners.reduce((best, c) => (c[1] > best[1] ? c : best), corners[0]);
      if (m.label) label(ctx, m.label, corner[0] + 6, corner[1] - 12, ink.accent, ink);
    } else if (m.kind === 'arc' && m.to && m.to2) {
      const r = Math.hypot(...m.to);
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const d = unit(addv(mulv(1 - t, m.to), mulv(t, m.to2)));
        const q2 = p(addv(m.at, mulv(r, d)));
        if (k) ctx.lineTo(q2[0], q2[1]);
        else ctx.moveTo(q2[0], q2[1]);
      }
      ctx.stroke();
      const mid = p(addv(m.at, mulv(r * 1.25, unit(addv(m.to, m.to2)))));
      if (m.label) label(ctx, m.label, mid[0] + 4, mid[1], ink.accent, ink);
    } else if ((m.kind === 'segment' || m.kind === 'arrow') && m.to) {
      const b = p(m.to);
      ctx.lineWidth = 2.5;
      ctx.setLineDash(m.kind === 'segment' ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (m.kind === 'arrow') arrowHead(ctx, a[0], a[1], b[0], b[1], 10);
      if (m.label) label(ctx, m.label, (a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2, ink.accent, ink);
    } else {
      ctx.beginPath();
      ctx.arc(a[0], a[1], 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ink.paper;
      ctx.stroke();
      if (m.label) label(ctx, m.label, a[0] + 8, a[1] + 12, ink.accent, ink);
    }
  }
  labels.flush();
}

/** What is under a point of the canvas: a point first, then a line, a vector, a plane. */
export function pickAt(cam: Camera, width: number, height: number, scene: Scene, x: number, y: number): { label: string; info: string; at: [number, number] } | null {
  const R = scene.radius;
  const { p } = projector(cam, width, height, R);
  let best: { label: string; info: string; at: [number, number]; d: number } | null = null;
  const consider = (label: string, info: string | undefined, at: [number, number], d: number, within: number) => {
    if (d <= within && (!best || d < best.d)) best = { label, info: info ?? label, at, d };
  };
  for (const pt of scene.points) {
    const a = p(pt.at);
    consider(pt.label, pt.info, [a[0], a[1]], Math.hypot(a[0] - x, a[1] - y), 14);
  }
  for (const m of scene.marks)
    if (m.kind === 'point') {
      const a = p(m.at);
      consider(m.label ?? 'Point', m.label ? `${m.label}` : undefined, [a[0], a[1]], Math.hypot(a[0] - x, a[1] - y) + 0.5, 14);
    }
  if (best) return best;
  const segDist = (a: number[], b: number[]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(a[0] + t * dx - x, a[1] + t * dy - y);
  };
  for (const ln of scene.lines) {
    const range = clipLine(ln.a, ln.b, R * 1.25);
    if (!range) continue;
    const a = p(addv(ln.a, mulv(range[0], ln.b)));
    const b = p(addv(ln.a, mulv(range[1], ln.b)));
    consider(ln.label, ln.info, [x, y], segDist(a, b), 10);
  }
  for (const v of scene.vectors) {
    const a = p(v.from);
    const b = p(addv(v.from, v.v));
    consider(v.label, v.info, [x, y], segDist(a, b), 10);
  }
  if (best) return best;
  for (const pl of scene.planes) {
    const c = patch(pl, R).map(p);
    let inside = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > y !== c[j][1] > y && x < ((c[j][0] - c[i][0]) * (y - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) inside = !inside;
    if (inside) return { label: pl.label, info: pl.info ?? pl.label, at: [x, y] };
  }
  return null;
}

/** A zoom and pan that fit every point of the scene on the canvas, from the current direction. */
export function fitCamera(cam: Camera, width: number, height: number, scene: Scene, points: P3[]): Camera {
  if (!points.length) return { ...cam, zoom: 1, panX: 0, panY: 0 };
  const base = { ...cam, zoom: 1, panX: 0, panY: 0 };
  const { p } = projector(base, width, height, scene.radius);
  const s = points.map(p);
  const xs = s.map((v) => v[0]);
  const ys = s.map((v) => v[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const zoom = Math.max(0.35, Math.min(6, Math.min((width * 0.8) / Math.max(1, x1 - x0), (height * 0.8) / Math.max(1, y1 - y0))));
  return { ...cam, zoom, panX: (width / 2 - (x0 + x1) / 2) * zoom, panY: (height / 2 - (y0 + y1) / 2) * zoom };
}

/** How big the scene must be to hold everything, at least 5 units. */
export function sceneRadius(points: P3[]): number {
  const m = Math.max(4, ...points.map((v) => Math.max(...v.map(Math.abs))));
  return Math.ceil(m * 1.15);
}
