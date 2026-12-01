// v9 fixes, part 5: the 3D view's labels never overlap and never leave the canvas, in every preset view
// and while turning, at a phone's width and a desktop's. The drawing is made on a canvas that records
// where each label's text goes.
import { describe, expect, it } from 'vitest';
import { drawScene, VIEWS, type Camera, type Ink, type Scene } from '../../src/tools/space/view';

type Rect = { text: string; x0: number; y0: number; x1: number; y1: number };

function recorder(width: number, height: number) {
  const rects: Rect[] = [];
  let font = '13px sans';
  const size = () => Number(/(\d+)px/.exec(font)?.[1] ?? 13);
  const noop = () => {};
  const ctx = {
    canvas: { width, height },
    set font(f: string) {
      font = f;
    },
    get font() {
      return font;
    },
    measureText: (t: string) => ({ width: t.length * size() * 0.6 }),
    fillText: (t: string, x: number, y: number) => {
      const w = t.length * size() * 0.6;
      rects.push({ text: t, x0: x, y0: y - size() / 2, x1: x + w, y1: y + size() / 2 });
    },
    strokeText: noop,
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    stroke: noop,
    fill: noop,
    arc: noop,
    fillRect: noop,
    setLineDash: noop,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, rects };
}

const ink: Ink = { ink: '#000', ink2: '#111', ink3: '#222', grid: '#ccc', paper: '#fff', accent: '#f00', font: 'sans', mono: 'mono' };

const scene: Scene = {
  lines: [
    { a: [1, 2, 1], b: [1, -1, 1], label: 'L₁', color: '#00f', dash: [] },
    { a: [2, -1, -1], b: [2, 1, 2], label: 'L₂', color: '#f80', dash: [8, 5] },
  ],
  planes: [{ n: [1, 2, 4], d: 38, label: 'π', color: '#080', dash: [] }],
  points: [{ at: [1, 2, 3], label: 'P(1, 2, 3)', color: '#909' }],
  vectors: [],
  marks: [
    { kind: 'segment', at: [1.2, 1.8, 1.2], to: [2.6, -0.2, 0.2], label: 'SD' },
    { kind: 'point', at: [3, 6, 11], label: 'P′' },
  ],
  radius: 12,
};

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.y0 < b.y1 - 0.5 && b.y0 < a.y1 - 0.5;

describe('3D labels', () => {
  const cams: [string, Camera][] = [
    ...(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => [k, { az: VIEWS[k].az, el: VIEWS[k].el, zoom: 1, panX: 0, panY: 0 }] as [string, Camera]),
    ...[0, 40, 80, 120, 160, 200, 240, 280, 320].map((az) => [`turned ${az}°`, { az, el: 22, zoom: 1.6, panX: 40, panY: -30 }] as [string, Camera]),
  ];
  for (const [w, h] of [
    [360, 360],
    [820, 615],
  ])
    for (const [name, cam] of cams)
      it(`stay on the canvas and apart: ${name}, ${w} px`, () => {
        const { ctx, rects } = recorder(w, h);
        drawScene(ctx, w, h, cam, scene, ink);
        expect(rects.length).toBeGreaterThan(5);
        for (const r of rects) {
          expect(r.x0, r.text).toBeGreaterThanOrEqual(0);
          expect(r.y0, r.text).toBeGreaterThanOrEqual(0);
          expect(r.x1, r.text).toBeLessThanOrEqual(w);
          expect(r.y1, r.text).toBeLessThanOrEqual(h);
        }
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlap(rects[i], rects[j]), `${rects[i].text} on ${rects[j].text}`).toBe(false);
      });
});
