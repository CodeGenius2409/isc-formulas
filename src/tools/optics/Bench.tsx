// The bench itself: the canvas, and a slider handle over each thing that can be dragged. A drag
// changes a small store and redraws the canvas on the next frame; only the readouts listen to it,
// and the tool's own state (and the URL) changes once, on release.
import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { token, useThemeVersion } from '../../sims/lib/plot';
import { BENCH, drawBench, frame, type BenchState, type Ink } from './draw';

export interface LiveStore {
  get: () => BenchState;
  set: (s: BenchState) => void;
  subscribe: (l: () => void) => () => void;
}

export function makeLive(initial: BenchState): LiveStore {
  let value = initial;
  const ls = new Set<() => void>();
  return {
    get: () => value,
    set: (s) => {
      value = s;
      ls.forEach((l) => l());
    },
    subscribe: (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
  };
}

export const useLive = (store: LiveStore) => useSyncExternalStore(store.subscribe, store.get);

type HandleKey = 'obj' | 'tip' | 'el' | 'el2';

const clampX = (x: number) => Math.max(BENCH[0], Math.min(BENCH[1], Math.round(x * 10) / 10));

export function BenchView({ live, onCommit, label, extraDraw }: { live: LiveStore; onCommit: (s: BenchState) => void; label: string; extraDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const handles = useRef(new Map<HandleKey, HTMLButtonElement>());
  const frameReq = useRef(0);
  const theme = useThemeVersion();

  const place = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const s = live.get();
    const fr = frame(c.clientWidth, c.clientHeight);
    const at: Record<HandleKey, [number, number] | null> = {
      obj: [fr.x(s.obj), fr.axisY],
      tip: [fr.x(s.obj), fr.y(s.h)],
      el: [fr.x(s.el), fr.axisY + fr.ky * 4.5],
      el2: s.second !== 'none' && s.kind.endsWith('lens') ? [fr.x(s.el2), fr.axisY + fr.ky * 4.5] : null,
    };
    for (const [k, b] of handles.current) {
      const p = at[k];
      b.hidden = !p;
      if (p) b.style.transform = `translate(${p[0] - 22}px, ${p[1] - 22}px)`;
    }
  }, [live]);

  const draw = useCallback(() => {
    frameReq.current = 0;
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif';
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || 'monospace';
    const ink: Ink = { ink: token('ink'), ink2: token('ink-2'), ink3: token('ink-3'), rule: token('rule-2'), paper: token('paper'), paper3: token('paper-3'), accent: token('accent'), pencils: [token('pencil-1'), token('pencil-2'), token('pencil-3')], font, mono };
    drawBench(ctx, w, h, live.get(), ink);
    extraDraw?.(ctx, w, h);
    place();
  }, [live, place, extraDraw]);

  const request = useCallback(() => {
    if (!frameReq.current) frameReq.current = requestAnimationFrame(draw);
  }, [draw]);

  useEffect(() => live.subscribe(request), [live, request]);
  useEffect(() => request(), [theme, request]);
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return undefined;
    const ro = new ResizeObserver(() => request());
    ro.observe(c);
    return () => ro.disconnect();
  }, [request]);

  const drag = useRef<{ key: HandleKey; id: number } | null>(null);
  const toCm = (clientX: number, clientY: number) => {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const fr = frame(c.clientWidth, c.clientHeight);
    const left = fr.x(BENCH[0]);
    const right = fr.x(BENCH[1]);
    const x = BENCH[0] + ((clientX - r.left - left) / (right - left)) * (BENCH[1] - BENCH[0]);
    const h = (fr.axisY - (clientY - r.top)) / fr.ky;
    return { x, h };
  };

  const move = (key: HandleKey, x: number, h?: number) => {
    const s = live.get();
    if (key === 'obj') live.set({ ...s, obj: Math.min(clampX(x), s.el - 0.5) });
    else if (key === 'tip') live.set({ ...s, h: Math.max(-9, Math.min(9, Math.round((h ?? s.h) * 10) / 10)) || 0.5 });
    else if (key === 'el') live.set({ ...s, el: Math.max(clampX(x), s.obj + 0.5), el2: s.second !== 'none' ? Math.max(s.el2, clampX(x)) : s.el2 });
    else live.set({ ...s, el2: Math.max(clampX(x), s.el) });
  };

  const onDown = (key: HandleKey) => (e: RPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    drag.current = { key, id: e.pointerId };
  };
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const { x, h } = toCm(e.clientX, e.clientY);
    move(d.key, x, h);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    onCommit(live.get());
  };
  const onKey = (key: HandleKey) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 5 : 1;
    const s = live.get();
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    if (key === 'tip') move('tip', 0, s.h + dir * (e.shiftKey ? 1 : 0.5));
    else move(key, (key === 'obj' ? s.obj : key === 'el' ? s.el : s.el2) + dir * step);
    onCommit(live.get());
  };

  const s = useLive(live);
  const HANDLES: { key: HandleKey; name: string; value: number; min: number; max: number; text: string }[] = [
    { key: 'obj', name: 'Object', value: s.obj, min: BENCH[0], max: s.el, text: `Object at ${s.obj} cm on the bench, ${(s.el - s.obj).toFixed(1)} cm from the ${s.kind.endsWith('lens') ? 'lens' : 'mirror'}` },
    { key: 'tip', name: 'Object height', value: s.h, min: -9, max: 9, text: `Object ${s.h} cm tall` },
    { key: 'el', name: s.kind.endsWith('lens') ? 'Lens' : 'Mirror', value: s.el, min: s.obj, max: BENCH[1], text: `${s.kind.endsWith('lens') ? 'Lens' : 'Mirror'} at ${s.el} cm on the bench` },
    { key: 'el2', name: 'Second lens', value: s.el2, min: s.el, max: BENCH[1], text: `Second lens at ${s.el2} cm on the bench` },
  ];

  return (
    <div className="bench" ref={wrap}>
      <canvas ref={canvas} className="bench-canvas" role="img" aria-label={label} />
      {HANDLES.map((hd) => (
        <button
          key={hd.key}
          ref={(el) => {
            if (el) handles.current.set(hd.key, el);
            else handles.current.delete(hd.key);
          }}
          type="button"
          role="slider"
          className="bench-handle"
          data-kind={hd.key}
          aria-label={hd.name}
          aria-valuemin={hd.min}
          aria-valuemax={hd.max}
          aria-valuenow={hd.value}
          aria-valuetext={hd.text}
          onPointerDown={onDown(hd.key)}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey(hd.key)}
        />
      ))}
    </div>
  );
}
