// The canvas and how it is handled: drag to turn, two fingers or the right button (or Shift) to
// move, a wheel or a pinch to zoom; from the keyboard, arrows turn, Shift with an arrow moves, and
// + and − zoom. The camera lives in a ref, so a drag redraws the canvas without React.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import { prefersReducedMotion, usingKeyboard } from '../../lib/motion';
import { useThemeVersion, token } from '../../sims/lib/plot';
import { drawScene, fitCamera, pickAt, VIEWS, type Camera, type Ink, type P3, type Scene } from './view';

export interface ViewportHandle {
  go: (view: keyof typeof VIEWS) => void;
  camera: () => Camera;
  /** Zooms and moves so every one of these points is in view. */
  fit: (points: P3[]) => void;
  /** The view as a PNG, on the page's own colour, for notes. */
  png: () => string | null;
}

interface Props {
  scene: Scene;
  label: string;
  initial: Camera;
  onSettle: (c: Camera) => void;
  /** A tap or click on an object (or on nothing). */
  onTap?: (name: string | null) => void;
}

const clampEl = (el: number) => Math.max(-89.9, Math.min(89.9, el));

/** The ease-in-out of the design system, for a view moving across the screen. */
function easeInOut(t: number): number {
  // cubic-bezier(0.77, 0, 0.175, 1), sampled closely enough for a camera.
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const Viewport = forwardRef<ViewportHandle, Props>(function Viewport({ scene, label, initial, onSettle, onTap }, ref) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Camera>({ ...initial });
  const frame = useRef(0);
  const anim = useRef(0);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const theme = useThemeVersion();
  const settleTimer = useRef(0);

  const draw = useCallback(() => {
    frame.current = 0;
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
    const ink: Ink = { ink: token('ink'), ink2: token('ink-2'), ink3: token('ink-3'), grid: token('plot-grid'), paper: token('paper'), accent: token('accent'), font: getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif', mono: getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || 'monospace' };
    // Colours are token names until now, so a change of theme recolours everything.
    const cache = new Map<string, string>();
    const col = (c: string) => (c.startsWith('#') ? c : cache.get(c) ?? (cache.set(c, token(c)), cache.get(c)!));
    const s = sceneRef.current;
    const scene = { ...s, lines: s.lines.map((x) => ({ ...x, color: col(x.color) })), planes: s.planes.map((x) => ({ ...x, color: col(x.color) })), points: s.points.map((x) => ({ ...x, color: col(x.color) })), vectors: s.vectors.map((x) => ({ ...x, color: col(x.color) })) };
    drawScene(ctx, w, h, cam.current, scene, ink);
  }, []);

  const pick = useCallback((clientX: number, clientY: number) => {
    const c = canvas.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return pickAt(cam.current, c.clientWidth, c.clientHeight, sceneRef.current, clientX - r.left, clientY - r.top);
  }, []);

  const request = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const settle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => onSettle({ ...cam.current }), 250);
  }, [onSettle]);

  useEffect(() => {
    request();
  }, [scene, theme, request]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return undefined;
    const ro = new ResizeObserver(() => request());
    ro.observe(c);
    // Zoom with the wheel; passive: false, so the page doesn't scroll as well.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      cam.current.zoom = Math.max(0.35, Math.min(6, cam.current.zoom * Math.exp(-e.deltaY * 0.0015)));
      request();
      settle();
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      c.removeEventListener('wheel', onWheel);
    };
  }, [request, settle]);

  // Eases into a preset view; a key, or reduced motion, goes there at once.
  const go = useCallback(
    (view: keyof typeof VIEWS) => {
      cancelAnimationFrame(anim.current);
      const from = { ...cam.current };
      const target = VIEWS[view];
      let dAz = ((target.az - from.az + 540) % 360) - 180;
      if (view === 'top') dAz = 0;
      const to = { az: from.az + dAz, el: target.el, zoom: 1, panX: 0, panY: 0 };
      if (prefersReducedMotion() || usingKeyboard()) {
        cam.current = to;
        request();
        settle();
        return;
      }
      const start = performance.now();
      const dur = 650;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / dur);
        const e = easeInOut(t);
        cam.current = { az: from.az + (to.az - from.az) * e, el: from.el + (to.el - from.el) * e, zoom: from.zoom + (to.zoom - from.zoom) * e, panX: from.panX * (1 - e), panY: from.panY * (1 - e) };
        draw();
        if (t < 1) anim.current = requestAnimationFrame(tick);
        else settle();
      };
      anim.current = requestAnimationFrame(tick);
    },
    [draw, request, settle],
  );

  useImperativeHandle(
    ref,
    () => ({
      go,
      camera: () => ({ ...cam.current }),
      fit: (points: P3[]) => {
        const c = canvas.current;
        if (!c) return;
        cancelAnimationFrame(anim.current);
        cam.current = fitCamera(cam.current, c.clientWidth, c.clientHeight, sceneRef.current, points);
        request();
        settle();
      },
      png: () => {
        const c = canvas.current;
        if (!c) return null;
        const out = document.createElement('canvas');
        out.width = c.width;
        out.height = c.height;
        const ctx = out.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = token('paper');
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(c, 0, 0);
        return out.toDataURL('image/png');
      },
    }),
    [go, request, settle],
  );

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const mode = useRef<'turn' | 'move'>('turn');

  return (
    <div className="space-canvas-wrap">
    <canvas
      ref={canvas}
      className="space-canvas"
      tabIndex={0}
      role="img"
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={() => go('iso')}
      onPointerLeave={() => setTip(null)}
      onPointerDown={(e) => {
        downAt.current = { x: e.clientX, y: e.clientY };
        cancelAnimationFrame(anim.current);
        (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        mode.current = e.button === 2 || e.shiftKey ? 'move' : 'turn';
      }}
      onPointerMove={(e) => {
        const prev = pointers.current.get(e.pointerId);
        if (!prev) {
          // Hovering with a mouse: name what is under it.
          if (e.pointerType === 'mouse') {
            const hit = pick(e.clientX, e.clientY);
            setTip(hit ? { text: hit.info, x: hit.at[0], y: hit.at[1] } : null);
          }
          return;
        }
        setTip(null);
        if (pointers.current.size === 2) {
          // Two fingers: the gap between them zooms, and their midpoint moves the view.
          const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)![1];
          const before = Math.hypot(prev.x - other.x, prev.y - other.y);
          const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
          if (before > 0) cam.current.zoom = Math.max(0.35, Math.min(6, cam.current.zoom * (after / before)));
          cam.current.panX += (e.clientX - prev.x) / 2;
          cam.current.panY += (e.clientY - prev.y) / 2;
        } else if (mode.current === 'move') {
          cam.current.panX += e.clientX - prev.x;
          cam.current.panY += e.clientY - prev.y;
        } else {
          cam.current.az -= (e.clientX - prev.x) * 0.45;
          cam.current.el = clampEl(cam.current.el + (e.clientY - prev.y) * 0.45);
        }
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        request();
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        settle();
        // A tap or click that didn't move the view: what is there.
        const d = downAt.current;
        downAt.current = null;
        if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) {
          const hit = pick(e.clientX, e.clientY);
          setTip(hit ? { text: hit.info, x: hit.at[0], y: hit.at[1] } : null);
          onTap?.(hit ? hit.label : null);
        }
      }}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onKeyDown={(e: KeyboardEvent<HTMLCanvasElement>) => {
        const c = cam.current;
        const k = e.key;
        let handled = true;
        if (e.shiftKey && k.startsWith('Arrow')) {
          if (k === 'ArrowLeft') c.panX -= 20;
          if (k === 'ArrowRight') c.panX += 20;
          if (k === 'ArrowUp') c.panY -= 20;
          if (k === 'ArrowDown') c.panY += 20;
        } else if (k === 'ArrowLeft') c.az += 7.5;
        else if (k === 'ArrowRight') c.az -= 7.5;
        else if (k === 'ArrowUp') c.el = clampEl(c.el + 7.5);
        else if (k === 'ArrowDown') c.el = clampEl(c.el - 7.5);
        else if (k === '+' || k === '=') c.zoom = Math.min(6, c.zoom * 1.2);
        else if (k === '-' || k === '_') c.zoom = Math.max(0.35, c.zoom / 1.2);
        else handled = false;
        if (handled) {
          e.preventDefault();
          cancelAnimationFrame(anim.current);
          request();
          settle();
        }
      }}
    />
      {tip && (
        <span className="space-tip" role="status" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </span>
      )}
    </div>
  );
});
