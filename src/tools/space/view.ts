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
}

export interface DrawPlane {
  n: P3;
  d: number;
  label: string;
  color: string;
  dash: number[];
}

export interface DrawPoint {
  at: P3;
  label: string;
  color: string;
}

export interface DrawVector {
  from: P3;
  v: P3;
  label: string;
  color: string;
  dash: number[];
}

export interface Scene {
  lines: DrawLine[];
  planes: DrawPlane[];
  points: DrawPoint[];
  vectors: DrawVector[];
  marks: Mark[];
  /** Half the size of the region drawn. */
  radius: number;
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

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, ink: Ink, bold = true) {
  ctx.font = `${bold ? 700 : 400} 13px ${ink.font}`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink.paper;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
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
  for (let k = -G; k <= G + 1e-9; k += s) {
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
    label(ctx, name, pos[0] + 6, pos[1] - 6, ink.ink, ink, false);
    ctx.font = `11px ${ink.mono}`;
    for (let k = s; k <= G + 1e-9; k += s) {
      const t = p(mulv(k, dir));
      ctx.fillStyle = ink.ink3;
      ctx.fillRect(t[0] - 1.5, t[1] - 1.5, 3, 3);
      ctx.fillText(String(k), t[0] + 4, t[1] + 9);
    }
  }
  const o = p([0, 0, 0]);
  label(ctx, 'O', o[0] - 14, o[1] + 10, ink.ink3, ink, false);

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
    for (let k = 0; k < cuts.length - 1; k++) {
      const t0 = cuts[k];
      const t1 = cuts[k + 1];
      const mid = addv(ln.a, mulv((t0 + t1) / 2, ln.b));
      const hidden = behindPlane(mid, scene.planes, toViewer, R);
      const a = p(addv(ln.a, mulv(t0, ln.b)));
      const b = p(addv(ln.a, mulv(t1, ln.b)));
      // Behind a plane: faint and dotted, so it reads as hidden without relying on colour.
      ctx.globalAlpha = hidden ? 0.4 : 1;
      ctx.lineWidth = hidden ? 1.5 : 2.25;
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
    const end = p(addv(ln.a, mulv(range[1] - (range[1] - range[0]) * 0.06, ln.b)));
    label(ctx, ln.label, end[0] + 6, end[1] - 8, ln.color, ink);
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
    ctx.arc(a[0], a[1], 4.5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, pt.label, a[0] + 7, a[1] - 9, pt.color, ink);
  }

  // What a calculation found, in the red pen: the common perpendicular, a foot, an image.
  for (const m of scene.marks) {
    const a = p(m.at);
    ctx.strokeStyle = ink.accent;
    ctx.fillStyle = ink.accent;
    if (m.kind === 'arc' && m.to && m.to2) {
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
}

/** How big the scene must be to hold everything, at least 5 units. */
export function sceneRadius(points: P3[]): number {
  const m = Math.max(4, ...points.map((v) => Math.max(...v.map(Math.abs))));
  return Math.ceil(m * 1.15);
}
