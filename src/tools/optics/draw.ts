// Drawing the bench on a canvas: the centimetre scale, the element, F and 2F (or F and C), the
// object, the principal rays with their arrows, dashed extensions where an image is virtual, and the
// image itself, solid when real and dashed when virtual.
import { image, isLens, isMirror, trace, type BenchElement, type ElementKind } from './physics';

export interface BenchState {
  kind: ElementKind;
  /** Element position on the bench, cm. */
  el: number;
  /** Focal length's size, cm. */
  f: number;
  obj: number;
  /** Object height, cm. */
  h: number;
  second: 'none' | 'convex-lens' | 'concave-lens';
  el2: number;
  f2: number;
  rays: 'three' | 'two' | 'many';
}

export interface Ink {
  ink: string;
  ink2: string;
  ink3: string;
  rule: string;
  paper: string;
  paper3: string;
  accent: string;
  pencils: string[];
  font: string;
  mono: string;
}

export const BENCH: [number, number] = [0, 150];

export interface Frame {
  x: (cm: number) => number;
  y: (cm: number) => number;
  axisY: number;
  ky: number;
}

export function frame(width: number, height: number): Frame {
  const left = 14;
  const right = width - 14;
  const axisY = height * 0.5;
  const ky = (height * 0.42) / 10;
  return { x: (cm) => left + ((cm - BENCH[0]) / (BENCH[1] - BENCH[0])) * (right - left), y: (cm) => axisY - cm * ky, axisY, ky };
}

function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, size = 7) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - size * Math.cos(a - 0.45), y1 - size * Math.sin(a - 0.45));
  ctx.lineTo(x1 - size * Math.cos(a + 0.45), y1 - size * Math.sin(a + 0.45));
  ctx.closePath();
  ctx.fill();
}

/** An upright or inverted arrow standing on the axis: the object or the image. */
function standing(ctx: CanvasRenderingContext2D, fr: Frame, x: number, h: number) {
  const X = fr.x(x);
  const top = fr.y(h);
  ctx.beginPath();
  ctx.moveTo(X, fr.axisY);
  ctx.lineTo(X, top);
  ctx.stroke();
  arrow(ctx, X, fr.axisY, X, top, 8);
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, ink: Ink, align: CanvasTextAlign = 'center', bold = false) {
  ctx.font = `${bold ? 700 : 500} 12px ${ink.font}`;
  ctx.textAlign = align;
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink.paper;
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawElement(ctx: CanvasRenderingContext2D, fr: Frame, el: BenchElement, half: number, ink: Ink) {
  const X = fr.x(el.x);
  const top = fr.axisY - half;
  const bottom = fr.axisY + half;
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = ink.ink;
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  if (isLens(el.kind)) {
    // A thin lens, as textbooks draw it: a line with arrowheads, outward for convex, inward for concave.
    ctx.fillStyle = ink.paper3;
    ctx.beginPath();
    const bulge = el.kind === 'convex-lens' ? 7 : -5;
    ctx.moveTo(X, top);
    ctx.quadraticCurveTo(X + bulge, fr.axisY, X, bottom);
    ctx.quadraticCurveTo(X - bulge, fr.axisY, X, top);
    ctx.fill();
    ctx.fillStyle = ink.ink;
    ctx.beginPath();
    ctx.moveTo(X, top);
    ctx.lineTo(X, bottom);
    ctx.stroke();
    const out = el.kind === 'convex-lens';
    for (const [y, d] of [
      [top, -1],
      [bottom, 1],
    ] as const) {
      ctx.beginPath();
      if (out) {
        ctx.moveTo(X, y + d * 1);
        ctx.lineTo(X - 6, y - d * 8);
        ctx.lineTo(X + 6, y - d * 8);
      } else {
        ctx.moveTo(X, y - d * 8);
        ctx.lineTo(X - 6, y + d * 1);
        ctx.lineTo(X + 6, y + d * 1);
      }
      ctx.closePath();
      ctx.fill();
    }
    return;
  }
  // A mirror: its curve faces the light (concave) or bows towards it (convex), hatched behind.
  // Concave: the edges come towards the object and the middle recedes, like a bowl facing the light.
  const curve = el.kind === 'concave-mirror' ? -9 : el.kind === 'convex-mirror' ? 9 : 0;
  ctx.beginPath();
  ctx.moveTo(X + curve, top);
  ctx.quadraticCurveTo(X - curve, fr.axisY, X + curve, bottom);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let y = top + 4; y < bottom; y += 7) {
    const t = (y - top) / (bottom - top);
    // The quadratic curve drawn above, at this height: x = X + c − 4ct(1 − t).
    const xs = X + curve - 4 * curve * t * (1 - t);
    ctx.beginPath();
    ctx.moveTo(xs + 1, y);
    ctx.lineTo(xs + 7, y - 6);
    ctx.stroke();
  }
}

export interface Drawn {
  /** Where the image is, if one forms: bench position and height, and whether it's on the bench. */
  imageX: number | null;
  imageH: number | null;
}

export function drawBench(ctx: CanvasRenderingContext2D, width: number, height: number, s: BenchState, ink: Ink): Drawn {
  const fr = frame(width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';

  // The bench's centimetre scale along the bottom, and the principal axis.
  const scaleY = height - 18;
  ctx.strokeStyle = ink.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fr.x(BENCH[0]), scaleY);
  ctx.lineTo(fr.x(BENCH[1]), scaleY);
  for (let cm = BENCH[0]; cm <= BENCH[1]; cm += 1) {
    const X = fr.x(cm);
    const len = cm % 10 === 0 ? 8 : cm % 5 === 0 ? 5 : width > 700 ? 2.5 : 0;
    if (!len) continue;
    ctx.moveTo(X, scaleY);
    ctx.lineTo(X, scaleY - len);
  }
  ctx.stroke();
  ctx.font = `10px ${ink.mono}`;
  ctx.fillStyle = ink.ink3;
  ctx.textAlign = 'center';
  for (let cm = BENCH[0]; cm <= BENCH[1]; cm += width > 520 ? 10 : 20) ctx.fillText(String(cm), fr.x(cm), scaleY + 9);

  ctx.strokeStyle = ink.ink3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(fr.x(BENCH[0]), fr.axisY);
  ctx.lineTo(fr.x(BENCH[1]), fr.axisY);
  ctx.stroke();
  ctx.setLineDash([]);

  const f1 = s.kind === 'plane-mirror' ? Infinity : s.kind === 'convex-lens' || s.kind === 'convex-mirror' ? s.f : -s.f;
  const els: BenchElement[] = [{ kind: s.kind, x: s.el, f: f1 }];
  if (s.second !== 'none' && isLens(s.kind)) els.push({ kind: s.second, x: s.el2, f: s.second === 'convex-lens' ? s.f2 : -s.f2 });

  // F and 2F on both sides of a lens; F and C in front of a concave mirror, behind a convex one.
  const marks = (el: BenchElement, k: number) => {
    if (!Number.isFinite(el.f)) return;
    const F = Math.abs(el.f);
    const list: [number, string][] = isLens(el.kind)
      ? [
          [el.x - F, k ? `F${k}′` : 'F₁'],
          [el.x + F, k ? `F${k}″` : 'F₂'],
          [el.x - 2 * F, '2F₁'],
          [el.x + 2 * F, '2F₂'],
        ]
      : [
          [el.x + el.f, 'F'],
          [el.x + 2 * el.f, 'C'],
        ];
    for (const [x, label] of list) {
      if (x < BENCH[0] || x > BENCH[1]) continue;
      const X = fr.x(x);
      ctx.fillStyle = ink.ink2;
      ctx.beginPath();
      ctx.arc(X, fr.axisY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (!k || isLens(el.kind)) text(ctx, label, X, fr.axisY + 14, ink.ink2, ink);
    }
  };
  els.forEach((el, k) => marks(el, k === 0 ? 0 : k + 1));

  // Rays from the tip of the object.
  const tipX = s.obj;
  const tipY = s.h;
  const first = els[0];
  const slopes: number[] = [];
  if (s.rays === 'many') {
    for (let k = -4; k <= 4; k++) {
      const target = (k / 4) * Math.max(Math.abs(tipY) * 2.2, 6);
      slopes.push((target - tipY) / (first.x - tipX));
    }
  } else if (s.kind === 'plane-mirror') {
    slopes.push(-tipY / (first.x - tipX), (-tipY * 0.4) / (first.x - tipX));
  } else {
    const F = first.f;
    slopes.push(0);
    // Through the optical centre (lens) or towards C (mirror).
    slopes.push(isLens(first.kind) ? -tipY / (first.x - tipX) : -tipY / (first.x + 2 * F - tipX));
    if (s.rays === 'three') {
      // Through (or towards) the first focus, so it leaves parallel.
      const fx = isLens(first.kind) ? first.x - F : first.x + F;
      if (Math.abs(fx - tipX) > 1e-6) slopes.push(-tipY / (fx - tipX));
    }
  }

  const img = image(s.kind, s.obj - s.el, f1);
  // Final image through every element, for a combination.
  let imgX: number | null = img.atInfinity ? null : s.el + img.v;
  let imgH: number | null = img.atInfinity ? null : s.h * img.m;
  let real = img.real;
  if (els.length === 2 && imgX !== null && imgH !== null) {
    const second = els[1];
    const u2 = imgX - second.x;
    const i2 = image(second.kind, u2, second.f);
    imgX = i2.atInfinity ? null : second.x + i2.v;
    imgH = i2.atInfinity ? null : imgH * i2.m;
    real = i2.real;
  }

  let maxAbsY = Math.abs(tipY) + 1;
  const rays = slopes.map((sl) => trace(tipX, tipY, sl, els, BENCH));
  for (const r of rays) for (const p of r.pts.slice(1, -1)) maxAbsY = Math.max(maxAbsY, Math.abs(p[1]) + 1);
  const halfAperture = Math.min(height * 0.46, Math.max(fr.ky * maxAbsY, fr.ky * 4));

  rays.forEach((r, i) => {
    const color = s.rays === 'many' ? ink.pencils[0] : ink.pencils[i % 3];
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = s.rays === 'many' ? 1.1 : 1.6;
    ctx.setLineDash([]);
    ctx.beginPath();
    r.pts.forEach(([x, y], k) => (k ? ctx.lineTo(fr.x(x), fr.y(y)) : ctx.moveTo(fr.x(x), fr.y(y))));
    ctx.stroke();
    // An arrow on each real segment, showing which way the light goes.
    for (let k = 0; k < r.pts.length - 1; k++) {
      const [x0, y0] = r.pts[k];
      const [x1, y1] = r.pts[k + 1];
      const t = k === r.pts.length - 2 ? 0.35 : 0.55;
      const mx = x0 + (x1 - x0) * t;
      const my = y0 + (y1 - y0) * t;
      const dx = x1 - x0;
      arrow(ctx, fr.x(mx - dx * 0.01), fr.y(my - (y1 - y0) * 0.01), fr.x(mx), fr.y(my), 6);
    }
    // A virtual image: the ray's backward extension, dashed, as far as the image.
    if (!real && imgX !== null) {
      const [p, q] = r.virtual[0];
      const yAt = (x: number) => p[1] + ((q[1] - p[1]) / (q[0] - p[0])) * (x - p[0]);
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(fr.x(p[0]), fr.y(p[1]));
      const endX = Math.max(BENCH[0], Math.min(BENCH[1], imgX + (imgX - p[0]) * 0.08));
      ctx.lineTo(fr.x(endX), fr.y(yAt(endX)));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
    }
    // Each ray's number, a third of the way to the element, just above the ray.
    if (s.rays !== 'many') {
      const t = 0.3 + i * 0.12;
      const [x0, y0] = r.pts[0];
      const [x1, y1] = r.pts[1];
      text(ctx, String(i + 1), fr.x(x0 + (x1 - x0) * t), fr.y(y0 + (y1 - y0) * t) - 9, color, ink, 'center', true);
    }
  });

  els.forEach((el) => drawElement(ctx, fr, el, halfAperture, ink));

  // The object.
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = ink.ink;
  ctx.lineWidth = 2.5;
  standing(ctx, fr, s.obj, s.h);
  text(ctx, 'O', fr.x(s.obj) - 10, fr.axisY + 14, ink.ink, ink, 'center', true);

  // The image.
  if (imgX === null) {
    text(ctx, 'Image at infinity: the rays leave parallel', fr.x(BENCH[1]) - 4, 14, ink.accent, ink, 'right', true);
  } else {
    const onBench = imgX >= BENCH[0] && imgX <= BENCH[1];
    const shownX = Math.max(BENCH[0] + 0.5, Math.min(BENCH[1] - 0.5, imgX));
    const shownH = Math.max(-9.5, Math.min(9.5, imgH!));
    ctx.strokeStyle = ink.accent;
    ctx.fillStyle = ink.accent;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(real ? [] : [5, 4]);
    ctx.globalAlpha = real ? 1 : 0.75;
    standing(ctx, fr, shownX, shownH);
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    text(ctx, onBench ? 'I' : `I, off the bench at ${imgX.toFixed(1)} cm`, fr.x(shownX) + (onBench ? 10 : 0), fr.axisY + (shownH > 0 ? 14 : -14), ink.accent, ink, onBench ? 'center' : imgX > BENCH[1] ? 'right' : 'left', true);
  }
  return { imageX: imgX, imageH: imgH };
}

export { isMirror };
