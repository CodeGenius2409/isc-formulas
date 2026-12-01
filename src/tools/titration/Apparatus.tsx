// The bench, drawn as a scientific illustration in the handbook's ink: a retort stand with its clamp
// and a 50 ml burette (scale to 0.1 ml, a stopcock that turns, a tapered jet), a conical flask on a
// white tile, and, while a step uses them, the funnel, the pipette and its filler, a measuring
// cylinder, a dropper, and a tripod and burner with a thermometer. A close view of the meniscus reads
// the burette, with the eye's level to drag. Everything that changes every frame (the level, the
// colour, the drops, the swirl) is set straight on the SVG from a small store, not through React, and
// only transform and opacity move.
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { prefersReducedMotion, usingKeyboard } from '../../lib/motion';
import type { Tap } from './bench';
import { CLEAR_CSS, type Liquid } from './model';

/** Real colours, except colourless, which is drawn as the page's own faint tint in either theme. */
const paintOf = (c: string) => (c === CLEAR_CSS ? 'var(--tit-clear)' : c);

export interface LiveRun {
  /** The burette reading now, in ml (0 at the top), or null when it is empty. */
  level: number | null;
  /** The flask solution's colour. */
  fill: string;
  /** The colour where drops land and how strong it is, 0 to 1. */
  cloudFill: string;
  cloud: number;
  /** ml in the flask. */
  flaskMl: number;
  tap: Tap;
  swirling: boolean;
  /** Counts every drop that has fallen, so the drawing can show each one. */
  drops: number;
}

export interface LiveStore {
  get: () => LiveRun;
  set: (patch: Partial<LiveRun>) => void;
  subscribe: (fn: () => void) => () => void;
}

export function makeRunStore(initial: LiveRun): LiveStore {
  let state = initial;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (patch) => {
      let changed = false;
      for (const k in patch) if (patch[k as keyof LiveRun] !== state[k as keyof LiveRun]) changed = true;
      if (!changed) return;
      state = { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

// The burette: its centre line, and where 0 ml and 50 ml are. Real proportions: a 50 ml burette's
// scale is about three times the height of a 250 ml conical flask.
const BX = 170;
const ML0 = 64;
const PX = 8.9;
const yOf = (ml: number) => ML0 + ml * PX;
const TUBE_IN = 8; // half-width inside the glass
const TUBE_OUT = 10;
const TAP_Y = 543;
const JET_TIP = 592;
const EMPTY_Y = 640;

/** Where the flask stands. */
export type FlaskPlace = 'prep' | 'under' | 'warm';
const FLASK_AT: Record<FlaskPlace, [number, number]> = { under: [BX, 716], prep: [330, 742], warm: [330, 650] };

// The flask's inside, from its base (y = 0) up: half-width at each height, in drawing units.
const FLASK_NECK_TOP = -136;
const FLASK_NECK_BASE = -104;
function halfWidthAt(y: number): number {
  if (y <= FLASK_NECK_BASE) return 11;
  if (y >= -10) return 50;
  const t = (y - FLASK_NECK_BASE) / (-10 - FLASK_NECK_BASE);
  return 11 + (50 - 11) * Math.pow(t, 1.15);
}
// Volume up to each height, scaled so that 250 ml reaches the neck.
const LEVELS: { y: number; ml: number }[] = (() => {
  const out: { y: number; ml: number }[] = [];
  let v = 0;
  for (let y = -2; y >= FLASK_NECK_TOP; y -= 0.5) {
    const w = halfWidthAt(y);
    v += w * w * 0.5;
    out.push({ y, ml: v });
  }
  const scale = 250 / out.find((p) => p.y <= FLASK_NECK_BASE)!.ml;
  return out.map((p) => ({ y: p.y, ml: p.ml * scale }));
})();
function surfaceY(ml: number): number {
  if (ml <= 0) return 4;
  const p = LEVELS.find((l) => l.ml >= ml);
  return p ? p.y : FLASK_NECK_TOP;
}

const LIQUID: Record<Liquid, { fill: string; opacity: number }> = {
  kmno4: { fill: '#4a1060', opacity: 0.94 },
  colourless: { fill: 'var(--tit-clear)', opacity: 1 },
};

const TAP_ANGLE: Record<Tap, number> = { closed: 0, drop: 35, fast: 90 };
const TAP_ORDER: Tap[] = ['closed', 'drop', 'fast'];
const TAP_WORDS: Record<Tap, string> = { closed: 'closed', drop: 'slightly open, drop by drop', fast: 'fully open' };

/** Movement is drawn only for a pointer, never after a key, and never under reduced motion. */
const moving = () => !prefersReducedMotion() && !usingKeyboard();

export interface BenchProps {
  store: LiveStore;
  liquid: Liquid;
  /** The whole picture in words, for a screen reader. */
  label: string;
  filled: boolean;
  funnel: boolean;
  flaskIn: boolean;
  flaskAt: FlaskPlace | null;
  /** What was last added to the flask, to draw it going in. */
  reagent: 'acid' | 'indicator';
  reagentIn: boolean;
  warmed: boolean;
  /** The tap can be turned now. */
  tapLive: boolean;
  onTap: (t: Tap) => void;
  onDrop: () => void;
  /** Whether the bench is on screen, so the frame loop can rest. */
  onVisible?: (v: boolean) => void;
}

export function Bench(p: BenchProps) {
  const { store } = p;
  const uid = useId().replace(/:/g, '');
  const svg = useRef<SVGSVGElement>(null);
  const level = useRef<SVGGElement>(null);
  const rise = useRef<SVGGElement>(null);
  const liquidBody = useRef<SVGRectElement>(null);
  const surface = useRef<SVGEllipseElement>(null);
  const cloud = useRef<SVGGElement>(null);
  const drop = useRef<SVGCircleElement>(null);
  const ripple = useRef<SVGEllipseElement>(null);
  const stream = useRef<SVGGElement>(null);
  const funnel = useRef<SVGGElement>(null);
  const pipette = useRef<SVGGElement>(null);
  const pipetteLiquid = useRef<SVGRectElement>(null);
  const cylinder = useRef<SVGGElement>(null);
  const pourStream = useRef<SVGLineElement>(null);
  const dropper = useRef<SVGGElement>(null);
  const thermo = useRef<SVGRectElement>(null);
  const thermoText = useRef<SVGTextElement>(null);
  const [tapNow, setTapNow] = useState<Tap>(store.get().tap);
  const [dragAngle, setDragAngle] = useState<number | null>(null);

  // Every frame's worth of change, straight onto the drawing.
  useEffect(() => {
    let lastDrops = store.get().drops;
    const fall = (sy: number) => {
      const d = drop.current;
      const r = ripple.current;
      if (!d || !r) return;
      const to = FLASK_AT.under[1] + sy - JET_TIP;
      d.getAnimations().forEach((a) => a.cancel());
      d.animate(
        [
          { transform: 'translateY(0) scale(0.35)', opacity: 1, offset: 0 },
          { transform: 'translateY(1px) scale(1)', opacity: 1, offset: 0.45 },
          { transform: `translateY(${to}px) scale(0.9, 1.15)`, opacity: 1, offset: 0.95 },
          { transform: `translateY(${to}px) scale(0.6)`, opacity: 0, offset: 1 },
        ],
        { duration: 300, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      );
      r.setAttribute('cy', String(FLASK_AT.under[1] + sy));
      r.getAnimations().forEach((a) => a.cancel());
      r.animate(
        [
          { transform: 'scale(0.2)', opacity: 0.8 },
          { transform: 'scale(1)', opacity: 0 },
        ],
        { duration: 380, delay: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' },
      );
    };
    const draw = () => {
      const s = store.get();
      setTapNow(s.tap);
      const y = s.level === null ? EMPTY_Y : yOf(s.level);
      level.current?.setAttribute('transform', `translate(0 ${y})`);
      const sy = surfaceY(s.flaskMl);
      const w = halfWidthAt(sy);
      const has = s.flaskMl > 0 ? 'visible' : 'hidden';
      if (liquidBody.current) {
        liquidBody.current.setAttribute('transform', `translate(0 ${sy})`);
        liquidBody.current.setAttribute('visibility', has);
        liquidBody.current.style.fill = paintOf(s.fill);
      }
      if (surface.current) {
        surface.current.setAttribute('transform', `translate(0 ${sy}) scale(${w} ${w})`);
        surface.current.setAttribute('visibility', has);
        surface.current.style.fill = paintOf(s.fill);
      }
      if (cloud.current) {
        cloud.current.style.opacity = String(Math.min(0.9, s.cloud * 0.95));
        cloud.current.setAttribute('transform', `translate(0 ${sy}) scale(${1 + (1 - s.cloud) * 0.7})`);
        cloud.current.style.fill = paintOf(s.cloudFill);
      }
      if (stream.current) {
        stream.current.style.opacity = s.tap === 'fast' && s.level !== null ? '1' : '0';
        stream.current.setAttribute('transform', `translate(0 ${JET_TIP}) scale(1 ${Math.max(0.1, FLASK_AT.under[1] + sy - JET_TIP)}) translate(0 ${-JET_TIP})`);
      }
      svg.current?.toggleAttribute('data-swirl', s.swirling);
      if (s.drops !== lastDrops) {
        const more = s.drops > lastDrops;
        lastDrops = s.drops;
        if (more && moving() && s.tap !== 'fast') fall(sy);
      }
    };
    draw();
    return store.subscribe(draw);
  }, [store]);

  // Rest the animations when the bench is off screen or the tab is hidden.
  const { onVisible } = p;
  useEffect(() => {
    const el = svg.current;
    if (!el) return undefined;
    let seen = true;
    const tell = () => {
      const v = seen && !document.hidden;
      el.toggleAttribute('data-paused', !v);
      onVisible?.(v);
    };
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((e) => ((seen = e[0]?.isIntersecting ?? true), tell())) : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', tell);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', tell);
    };
  }, [onVisible]);

  /** The flask's liquid rising from `from` ml to the store's volume, during part of an animation. */
  const riseFlask = (from: number, duration: number, start: number, end: number) => {
    const body = liquidBody.current;
    const surf = surface.current;
    if (!body || !surf) return;
    const to = store.get().flaskMl;
    const y0 = surfaceY(from);
    const y1 = surfaceY(to);
    const w0 = halfWidthAt(y0);
    const w1 = halfWidthAt(y1);
    const kb = (y: number) => ({ transform: `translate(0px, ${y}px)` });
    const ks = (y: number, w: number) => ({ transform: `translate(0px, ${y}px) scale(${w}, ${w})` });
    body.animate([kb(y0), { ...kb(y0), offset: start }, { ...kb(y1), offset: end }, kb(y1)], { duration });
    surf.animate([ks(y0, w0), { ...ks(y0, w0), offset: start }, { ...ks(y1, w1), offset: end }, ks(y1, w1)], { duration });
  };

  // The steps, each shown happening once, when it happens.
  const prev = useRef(p);
  useEffect(() => {
    const was = prev.current;
    prev.current = p;
    if (!moving()) return;
    const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const flow = 'cubic-bezier(0.77, 0, 0.175, 1)';
    if (!was.filled && p.filled && rise.current) {
      const from = EMPTY_Y - yOf(store.get().level ?? 0);
      rise.current.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: 1100, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' });
    }
    if (was.funnel && !p.funnel && funnel.current) {
      funnel.current.style.display = '';
      const a = funnel.current.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-26px)', opacity: 0 }], { duration: 300, easing: ease });
      a.onfinish = () => funnel.current && (funnel.current.style.display = 'none');
    }
    if (!was.flaskIn && p.flaskIn && pipette.current && pipetteLiquid.current) {
      const pip = pipette.current;
      pip.style.display = '';
      pip.animate([{ opacity: 0, transform: 'translateY(-30px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.18 }, { opacity: 1, transform: 'translateY(0)', offset: 0.86 }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: 2100, easing: 'ease-in-out' }).onfinish = () => (pip.style.display = 'none');
      pipetteLiquid.current.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(0)', offset: 0.2 }, { transform: 'translateY(150px)', offset: 0.8 }, { transform: 'translateY(150px)' }], { duration: 2100 });
      riseFlask(0, 2100, 0.2, 0.8);
    }
    if (!was.reagentIn && p.reagentIn) {
      if (p.reagent === 'acid' && cylinder.current) {
        const cyl = cylinder.current;
        cyl.style.display = '';
        cyl.animate(
          [
            { opacity: 0, transform: 'translate(0, 0) rotate(0deg)' },
            { opacity: 1, transform: 'translate(0, 0) rotate(0deg)', offset: 0.15 },
            { opacity: 1, transform: 'translate(-20px, 73px) rotate(-104deg)', offset: 0.4 },
            { opacity: 1, transform: 'translate(-20px, 73px) rotate(-114deg)', offset: 0.75 },
            { opacity: 0, transform: 'translate(0, 0) rotate(0deg)' },
          ],
          { duration: 2200, easing: flow },
        ).onfinish = () => (cyl.style.display = 'none');
        pourStream.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 0.9, offset: 0.46 }, { opacity: 0.9, offset: 0.72 }, { opacity: 0, offset: 0.76 }, { opacity: 0 }], { duration: 2200 });
        riseFlask(store.get().flaskMl - 20, 2200, 0.42, 0.75);
      }
      if (p.reagent === 'indicator' && dropper.current) {
        const dr = dropper.current;
        dr.style.display = '';
        dr.animate([{ opacity: 0, transform: 'translateY(-20px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.2 }, { opacity: 1, transform: 'translateY(0)', offset: 0.8 }, { opacity: 0, transform: 'translateY(-20px)' }], { duration: 1600, easing: 'ease-in-out' }).onfinish = () =>
          (dr.style.display = 'none');
        dr.querySelectorAll<SVGCircleElement>('.tit-ind-drop').forEach((d, i) =>
          d.animate([{ transform: 'translateY(0)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.2 }, { transform: 'translateY(36px)', opacity: 1, offset: 0.9 }, { transform: 'translateY(36px)', opacity: 0 }], { duration: 520, delay: 400 + i * 420, fill: 'both', easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }),
        );
      }
    }
    if (!was.warmed && p.warmed && thermo.current && thermoText.current) {
      const text = thermoText.current;
      thermo.current.animate([{ transform: 'scaleY(0.3)' }, { transform: 'scaleY(1)' }], { duration: 2200, easing: 'ease-out' });
      const t0 = performance.now();
      const count = (t: number) => {
        const k = Math.min(1, (t - t0) / 2200);
        text.textContent = `${Math.round(25 + 40 * (1 - Math.pow(1 - k, 2)))} °C`;
        if (k < 1) requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.filled, p.funnel, p.flaskIn, p.reagentIn, p.warmed]);

  // The tap: dragged on the drawing, or turned with the arrow keys. A drag follows the hand exactly
  // and settles on the nearest of the three positions when let go.
  const angleToTap = (deg: number): Tap => (deg < 18 ? 'closed' : deg < 62 ? 'drop' : 'fast');
  const pointerAngle = useCallback((e: ReactPointerEvent) => {
    const el = svg.current;
    if (!el) return 0;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = el.getScreenCTM();
    const q = m ? pt.matrixTransform(m.inverse()) : pt;
    // A horizontal key is closed; turned upright it is fully open.
    const a = (Math.abs(Math.atan2(q.y - TAP_Y, q.x - BX)) * 180) / Math.PI;
    return Math.max(0, Math.min(90, a > 90 ? 180 - a : a));
  }, []);
  const onHandleDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (!p.tapLive) {
      p.onTap(tapNow);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragAngle(pointerAngle(e));
  };
  const onHandleMove = (e: ReactPointerEvent<SVGGElement>) => {
    if (dragAngle === null) return;
    const a = pointerAngle(e);
    setDragAngle(a);
    const t = angleToTap(a);
    if (t !== store.get().tap) p.onTap(t);
  };
  const onHandleUp = () => setDragAngle(null);
  const onHandleKey = (e: ReactKeyboardEvent) => {
    const i = TAP_ORDER.indexOf(tapNow);
    let next: Tap | null = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') next = TAP_ORDER[Math.min(2, i + 1)];
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') next = TAP_ORDER[Math.max(0, i - 1)];
    if (e.key === 'Home') next = 'closed';
    if (e.key === 'End') next = 'fast';
    if (e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      p.onDrop();
      return;
    }
    if (next) {
      e.preventDefault();
      p.onTap(next);
    }
  };
  const angle = dragAngle ?? TAP_ANGLE[tapNow];

  const at = p.flaskAt ?? 'prep';
  const [fx, fy] = FLASK_AT[at];
  const warming = at === 'warm';
  const clipId = `tit-flask-in-${uid}`;
  const tubeId = `tit-tube-${uid}`;
  const pipId = `tit-pip-${uid}`;

  return (
    <svg ref={svg} className="tit-bench" viewBox="0 0 420 760" role="group" aria-label={p.label}>
      <defs>
        <clipPath id={tubeId}>
          <path d={`M${BX - TUBE_IN} 20 L${BX + TUBE_IN} 20 L${BX + TUBE_IN} 520 L${BX + 4} 534 L${BX + 4} 552 L${BX + 1.5} ${JET_TIP} L${BX - 1.5} ${JET_TIP} L${BX - 4} 552 L${BX - 4} 534 L${BX - TUBE_IN} 520 Z`} />
        </clipPath>
        <clipPath id={clipId}>
          <path d="M-11 -136 L-11 -104 C-11 -96 -47 -22 -51 -10 Q-53 -2 -44 -2 L44 -2 Q53 -2 51 -10 C47 -22 11 -96 11 -104 L11 -136 Z" />
        </clipPath>
        <clipPath id={pipId}>
          <path d="M328.6 612 L328.6 540 Q323 532 323 520 L323 491 Q323 480 328.6 476 L328.6 440 L331.4 440 L331.4 476 Q337 480 337 491 L337 520 Q337 532 331.4 540 L331.4 612 Z" />
        </clipPath>
      </defs>

      {/* The bench and the retort stand: a heavy base, the rod, and the white tile on the base */}
      <line x1={0} x2={420} y1={742.5} y2={742.5} className="tit-benchtop" />
      <rect x={14} y={724} width={238} height={18} rx={3} className="tit-metal" />
      <line x1={22} x2={244} y1={728.5} y2={728.5} className="tit-shine" />
      <rect x={34} y={22} width={7} height={702} rx={2} className="tit-metal" />
      <line x1={36.5} x2={36.5} y1={28} y2={718} className="tit-shine" />
      <rect x={112} y={716} width={116} height={8} rx={1} className="tit-tile" />
      {/* The clamp: boss head on the rod, its screw, the arm, and two lined jaws on the burette */}
      <rect x={28} y={30} width={20} height={24} rx={2} className="tit-metal" />
      <circle cx={22} cy={42} r={5} className="tit-metal" />
      <rect x={48} y={38} width={104} height={7} rx={2} className="tit-metal" />
      <rect x={BX - TUBE_OUT - 9} y={27} width={9} height={30} rx={3} className="tit-jaw" />
      <rect x={BX + TUBE_OUT} y={27} width={9} height={30} rx={3} className="tit-jaw" />
      <line x1={BX + TUBE_OUT + 9} x2={BX + TUBE_OUT + 19} y1={42} y2={42} className="tit-metal-line" />
      <circle cx={BX + TUBE_OUT + 23} cy={42} r={4} className="tit-metal" />

      {/* The liquid in the burette, under the glass and the scale */}
      <g clipPath={`url(#${tubeId})`}>
        <g ref={rise}>
          <g ref={level}>
            <rect x={BX - TUBE_IN} y={0} width={TUBE_IN * 2} height={600} style={{ fill: LIQUID[p.liquid].fill, opacity: LIQUID[p.liquid].opacity }} />
            {/* The meniscus: concave, its edges drawn up the glass. */}
            <path d={`M${BX - TUBE_IN} -3 Q${BX} 5 ${BX + TUBE_IN} -3 L${BX + TUBE_IN} 1 L${BX - TUBE_IN} 1 Z`} style={{ fill: LIQUID[p.liquid].fill, opacity: LIQUID[p.liquid].opacity }} />
            <path d={`M${BX - TUBE_IN} -3 Q${BX} 5 ${BX + TUBE_IN} -3`} className={p.liquid === 'kmno4' ? 'tit-men-dark' : 'tit-men'} />
          </g>
        </g>
      </g>
      <path
        d={`M${BX - TUBE_OUT - 3} 14 L${BX - TUBE_OUT} 20 L${BX - TUBE_OUT} 520 L${BX - 6} 534 L${BX - 6} 537 M${BX + TUBE_OUT + 3} 14 L${BX + TUBE_OUT} 20 L${BX + TUBE_OUT} 520 L${BX + 6} 534 L${BX + 6} 537`}
        className="tit-glass"
      />
      <path d={`M${BX - TUBE_IN} 21 L${BX - TUBE_IN} 520 M${BX + TUBE_IN} 21 L${BX + TUBE_IN} 520`} className="tit-glass-in" />
      <line x1={BX - TUBE_IN + 2.2} x2={BX - TUBE_IN + 2.2} y1={24} y2={514} className="tit-highlight" />
      <line x1={BX + TUBE_IN - 1.6} x2={BX + TUBE_IN - 1.6} y1={30} y2={500} className="tit-highlight tit-highlight-thin" />
      <BuretteScale />

      {/* The jet, the stopcock barrel, and its key, which turns */}
      <path d={`M${BX - 4} 550 L${BX - 1.6} ${JET_TIP} L${BX + 1.6} ${JET_TIP} L${BX + 4} 550 Z`} className="tit-glass-fill" />
      <rect x={BX - 14} y={TAP_Y - 7} width={28} height={14} rx={7} className="tit-glass-fill" />
      <g
        className="tit-tap"
        role="slider"
        tabIndex={0}
        aria-label="Burette tap. Arrow keys turn it; Space adds one drop."
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={TAP_ORDER.indexOf(tapNow)}
        aria-valuetext={TAP_WORDS[tapNow]}
        aria-disabled={p.tapLive ? undefined : true}
        data-dragging={dragAngle !== null || undefined}
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={onHandleUp}
        onPointerCancel={onHandleUp}
        onKeyDown={onHandleKey}
      >
        <rect x={BX - 40} y={TAP_Y - 28} width={80} height={56} className="tit-hit" />
        <g className="tit-key" style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${BX}px ${TAP_Y}px` }}>
          <rect x={BX - 24} y={TAP_Y - 3.5} width={48} height={7} rx={3.5} />
          <circle cx={BX} cy={TAP_Y} r={6} />
          <line x1={BX - 19} x2={BX + 19} y1={TAP_Y} y2={TAP_Y} className="tit-key-line" />
        </g>
      </g>
      <circle ref={drop} cx={BX} cy={JET_TIP + 2} r={2.6} className="tit-drop" style={{ fill: LIQUID[p.liquid].fill, opacity: 0, transformBox: 'fill-box', transformOrigin: '50% 0%' }} />
      <g ref={stream} className="tit-stream" style={{ opacity: 0 }}>
        <rect x={BX - 0.9} y={JET_TIP} width={1.8} height={1} style={{ fill: LIQUID[p.liquid].fill, opacity: p.liquid === 'kmno4' ? 0.95 : 0.6 }} />
      </g>

      {/* The funnel, in the top of the burette while it is filled */}
      <g ref={funnel} style={{ display: p.funnel ? undefined : 'none' }}>
        <path d={`M${BX - 22} 0 L${BX + 22} 0 L${BX + 4} 18 L${BX + 4} 34 L${BX - 4} 34 L${BX - 4} 18 Z`} className="tit-glass-fill" />
      </g>

      {/* Warming: tripod, wire gauze and burner, at the side of the bench */}
      <g className="tit-warm" data-on={warming || undefined}>
        <line x1={284} x2={272} y1={653} y2={742} className="tit-metal-line" />
        <line x1={376} x2={388} y1={653} y2={742} className="tit-metal-line" />
        <rect x={278} y={650} width={104} height={3.5} className="tit-gauze" />
        <rect x={306} y={734} width={48} height={8} rx={2} className="tit-metal" />
        <rect x={325} y={690} width={10} height={44} className="tit-metal" />
        <g className="tit-flame">
          <path d="M330 664 C322 676 322 686 330 690 C338 686 338 676 330 664 Z" className="tit-flame-out" />
          <path d="M330 674 C326 681 326 686 330 689 C334 686 334 681 330 674 Z" className="tit-flame-in" />
        </g>
      </g>

      {/* The conical flask, wherever it stands. It swirls about its neck, held as a hand holds it. */}
      <g className="tit-flask-pos" style={{ transform: `translate(${fx}px, ${fy}px)`, display: p.flaskAt ? undefined : 'none' }}>
        <g transform="translate(0 -122)">
          <g className="tit-swirl">
            <g transform="translate(0 122)">
              <g clipPath={`url(#${clipId})`}>
                <rect ref={liquidBody} x={-60} y={0} width={120} height={160} className="tit-flask-liquid" />
                <g ref={cloud} className="tit-cloud" style={{ opacity: 0 }}>
                  <ellipse cx={-4} cy={6} rx={9} ry={4} />
                  <ellipse cx={5} cy={11} rx={12} ry={5} />
                  <ellipse cx={-1} cy={18} rx={8} ry={4} />
                </g>
              </g>
              <g className="tit-tilt">
                <ellipse ref={surface} cx={0} cy={0} rx={1} ry={0.16} className="tit-surface" vectorEffect="non-scaling-stroke" />
              </g>
              <path d="M-15 -140 L-15 -137 L-13 -135 L-13 -104 C-13 -96 -49 -22 -53 -10 Q-55 0 -45 0 L45 0 Q55 0 53 -10 C49 -22 13 -96 13 -104 L13 -135 L15 -137 L15 -140 Z" className="tit-glass" />
              <path d="M-9 -132 L-9 -106 C-9 -98 -36 -40 -44 -18" className="tit-highlight" />
              <path d="M8 -130 L8 -110" className="tit-highlight tit-highlight-thin" />
              <g className="tit-thermo" data-on={warming || undefined}>
                <rect x={4} y={-178} width={4} height={160} rx={2} className="tit-glass-fill" />
                <rect ref={thermo} x={5.2} y={-90} width={1.6} height={72} className="tit-thermo-red" style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }} />
                <circle cx={6} cy={-16} r={3.4} className="tit-thermo-red" />
                <text ref={thermoText} x={14} y={-150} className="tit-label">
                  {p.warmed ? '65 °C' : '25 °C'}
                </text>
              </g>
              <g className="tit-steam" data-on={(warming && p.warmed) || undefined}>
                <path d="M-6 -146 c-4 -6 4 -10 0 -16" />
                <path d="M2 -148 c-4 -6 4 -10 0 -16" />
                <path d="M9 -145 c-4 -6 4 -10 0 -16" />
              </g>
            </g>
          </g>
        </g>
      </g>
      <ellipse ref={ripple} cx={BX} cy={680} rx={9} ry={2.2} className="tit-ripple" style={{ opacity: 0, transformBox: 'fill-box', transformOrigin: 'center' }} />

      {/* The pipette, with its rubber filler, over the flask at the side */}
      <g ref={pipette} style={{ display: 'none' }}>
        <g clipPath={`url(#${pipId})`}>
          <rect ref={pipetteLiquid} x={320} y={462} width={20} height={160} style={{ fill: 'var(--tit-clear)' }} />
        </g>
        <path d="M328.6 612 L328.6 540 Q323 532 323 520 L323 491 Q323 480 328.6 476 L328.6 440 M331.4 612 L331.4 540 Q337 532 337 520 L337 491 Q337 480 331.4 476 L331.4 440" className="tit-glass" />
        <line x1={326} x2={334} y1={462} y2={462} className="tit-ink" />
        <path d="M324 440 Q318 426 322 410 Q330 392 338 410 Q342 426 336 440 Z" className="tit-rubber" />
      </g>

      {/* A measuring cylinder of the dilute acid */}
      <g ref={cylinder} style={{ display: 'none', transformBox: 'fill-box', transformOrigin: '0% 0%' }}>
        <rect x={371} y={548} width={16} height={51} style={{ fill: 'var(--tit-clear)' }} />
        <path d="M370 522 L370 600 L388 600 L388 522 M365 602 L393 602" className="tit-glass" />
      </g>

      <line ref={pourStream} x1={343} x2={341} y1={589} y2={640} className="tit-pour" style={{ opacity: 0 }} />

      {/* The indicator's dropper */}
      <g ref={dropper} style={{ display: 'none' }}>
        <path d="M328.5 586 L328.5 556 L331.5 556 L331.5 586 Z" className="tit-glass-fill" />
        <path d="M326 556 Q324 540 330 532 Q336 540 334 556 Z" className="tit-rubber" />
        <circle cx={330} cy={590} r={2} className="tit-ind-drop" style={{ opacity: 0, transformBox: 'fill-box' }} />
        <circle cx={330} cy={590} r={2} className="tit-ind-drop" style={{ opacity: 0, transformBox: 'fill-box' }} />
      </g>
    </svg>
  );
}

/** Rings at every millilitre, half-millilitre and tenth, numbered every 5 ml with 0 at the top. */
function BuretteScale() {
  const [g] = useState(() => {
    let minor = '';
    let half = '';
    let major = '';
    const nums = [];
    for (let t = 0; t <= 500; t++) {
      const y = yOf(t / 10).toFixed(2);
      if (t % 10 === 0) major += `M${BX - TUBE_OUT} ${y}h${TUBE_OUT * 2}`;
      else if (t % 5 === 0) half += `M${BX - TUBE_OUT} ${y}h11`;
      else minor += `M${BX - TUBE_OUT} ${y}h5`;
      if (t % 50 === 0)
        nums.push(
          <text key={t} x={BX + TUBE_OUT + 5} y={yOf(t / 10) + 3.5} className="tit-num">
            {t / 10}
          </text>,
        );
    }
    return (
      <g aria-hidden>
        <path d={minor} className="tit-scale-minor" />
        <path d={half} className="tit-scale-half" />
        <path d={major} className="tit-scale-major" />
        {nums}
        <text x={BX + TUBE_OUT + 5} y={yOf(50) + 16} className="tit-num">
          ml
        </text>
      </g>
    );
  });
  return g;
}

/**
 * A close view of the burette at the level, as it looks up close: the same scale, the glass, the curve
 * of the meniscus and the eye's level. Moving the eye above or below the meniscus shows the parallax
 * error it would make; the reading is right only with the eye level.
 */
export function ReadingLens({ store, liquid }: { store: LiveStore; liquid: Liquid }) {
  const W = 200;
  const H = 260;
  const C = H / 2;
  const PXZ = 60;
  const PARALLAX = 0.25; // ml misread for each ml of eye height
  const scale = useRef<SVGGElement>(null);
  const fluid = useRef<SVGGElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [eye, setEye] = useState(0); // px below the meniscus; negative is above
  const [lvl, setLvl] = useState<number | null>(store.get().level);
  const dragging = useRef(false);
  useEffect(() => {
    const draw = () => {
      const v = store.get().level;
      scale.current?.setAttribute('transform', `translate(0 ${-((v ?? 60) * PXZ)})`);
      fluid.current?.setAttribute('visibility', v === null ? 'hidden' : 'visible');
      setLvl((old) => (old !== null && v !== null && Math.abs(old - v) < 0.005 ? old : v));
    };
    draw();
    return store.subscribe(draw);
  }, [store]);

  const dark = liquid === 'kmno4';
  const dip = 9;
  // The reading line is the bottom of the curve for a clear liquid, and its rim for KMnO₄.
  const rimY = dark ? C : C - dip;
  const surfacePath = `M60 ${rimY} Q100 ${rimY + 2 * dip} 140 ${rimY}`;
  const [marks] = useState(() => lensMarks(C, PXZ));
  const apparent = lvl === null ? null : lvl + (eye / PXZ) * PARALLAX;
  const isLevel = Math.abs(eye) < 4;
  const yAt = (e: ReactPointerEvent) => {
    const el = svg.current;
    if (!el) return 0;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = el.getScreenCTM();
    const q = m ? pt.matrixTransform(m.inverse()) : pt;
    return Math.max(-90, Math.min(90, q.y - C));
  };
  const snap = (v: number) => (Math.abs(v) < 6 ? 0 : v);
  const onKey = (e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 30 : 10;
    if (e.key === 'ArrowUp') setEye((v) => snap(Math.max(-90, v - step)));
    else if (e.key === 'ArrowDown') setEye((v) => snap(Math.min(90, v + step)));
    else if (e.key === 'Home' || e.key === 'Enter') setEye(0);
    else return;
    e.preventDefault();
  };
  const sentence =
    apparent === null
      ? 'The burette is empty.'
      : isLevel
        ? `Eye level with the ${dark ? 'upper' : 'lower'} meniscus: read here.`
        : `Eye ${eye < 0 ? 'above' : 'below'} the meniscus: it would read ${apparent.toFixed(2)} ml, ${eye < 0 ? 'too small' : 'too large'}. Keep your eye level with it.`;
  const misY = C + (eye / PXZ) * PARALLAX * PXZ;
  return (
    <figure className="tit-lens-fig">
      <svg ref={svg} className="tit-lens" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`A close view of the burette at the liquid level, marked every 0.1 ml. ${dark ? 'Read the upper meniscus.' : 'Read the bottom of the meniscus.'}`}>
        <defs>
          <clipPath id="tit-lens-tube">
            <rect x={60} y={0} width={80} height={H} />
          </clipPath>
        </defs>
        <rect x={56} y={0} width={88} height={H} className="tit-lens-glass" />
        <g clipPath="url(#tit-lens-tube)" ref={fluid}>
          <path d={`${surfacePath} L140 ${H} L60 ${H} Z`} style={{ fill: LIQUID[liquid].fill, opacity: LIQUID[liquid].opacity }} />
          <path d={surfacePath} className={dark ? 'tit-men-dark' : 'tit-men'} />
        </g>
        <g ref={scale}>{marks}</g>
        <line x1={56} x2={56} y1={0} y2={H} className="tit-glass" />
        <line x1={60} x2={60} y1={0} y2={H} className="tit-glass-in" />
        <line x1={144} x2={144} y1={0} y2={H} className="tit-glass" />
        <line x1={140} x2={140} y1={0} y2={H} className="tit-glass-in" />
        <line x1={64} x2={64} y1={0} y2={H} className="tit-highlight" />
        {!isLevel && apparent !== null && <line x1={52} x2={108} y1={misY} y2={misY} className="tit-misread" />}
        <line x1={52} x2={W - 30} y1={C + eye} y2={C + eye} className={isLevel ? 'tit-eyeline tit-eyeline-ok' : 'tit-eyeline'} />
        <g
          className="tit-eye-handle"
          role="slider"
          tabIndex={0}
          aria-label="Eye height. Up and down arrows move it; Home brings it level."
          aria-valuemin={-90}
          aria-valuemax={90}
          aria-valuenow={Math.round(eye)}
          aria-valuetext={isLevel ? 'level with the meniscus' : eye < 0 ? 'above the meniscus' : 'below the meniscus'}
          onKeyDown={onKey}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragging.current = true;
            setEye(snap(yAt(e)));
          }}
          onPointerMove={(e) => {
            if (dragging.current) setEye(snap(yAt(e)));
          }}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* Large enough to take a finger: 44 px or more where the lens is drawn smallest, on a phone. */}
          <rect x={W - 60} y={C + eye - 30} width={60} height={60} className="tit-hit" />
          <path d={`M${W - 20} ${C + eye - 8} Q${W - 4} ${C + eye} ${W - 20} ${C + eye + 8} Q${W - 36} ${C + eye} ${W - 20} ${C + eye - 8} Z`} className="tit-eye" />
          <circle cx={W - 22} cy={C + eye} r={3} className="tit-eye-pupil" />
        </g>
      </svg>
      <figcaption>
        <span className="tit-lens-read" aria-live="polite">
          {sentence}
        </span>
        <span className="seg tit-lens-buttons" role="group" aria-label="Eye height">
          <button type="button" aria-pressed={eye < -3} onClick={() => setEye((v) => snap(Math.max(-90, v - 20)))}>
            Higher
          </button>
          <button type="button" aria-pressed={isLevel} onClick={() => setEye(0)}>
            Level
          </button>
          <button type="button" aria-pressed={eye > 3} onClick={() => setEye((v) => snap(Math.min(90, v + 20)))}>
            Lower
          </button>
        </span>
      </figcaption>
    </figure>
  );
}

function lensMarks(C: number, PXZ: number) {
  let minor = '';
  let half = '';
  let major = '';
  let halo = '';
  const nums = [];
  for (let t = 0; t <= 500; t++) {
    const y = (C + (t / 10) * PXZ).toFixed(1);
    if (t % 10 === 0) {
      major += `M60 ${y}h44`;
      halo += `M60 ${y}h45`;
      nums.push(
        <text key={t} x={109} y={C + (t / 10) * PXZ + 5} className="tit-znum">
          {t / 10}
        </text>,
      );
    } else if (t % 5 === 0) {
      half += `M60 ${y}h28`;
      halo += `M60 ${y}h29`;
    } else {
      minor += `M60 ${y}h17`;
      halo += `M60 ${y}h18`;
    }
  }
  return (
    <>
      <path d={halo} className="tit-halo" />
      <path d={minor} className="tit-tick" />
      <path d={half} className="tit-tick" />
      <path d={major} className="tit-tick tit-tick-major" />
      {nums}
    </>
  );
}

/** Which edge of the meniscus to read, drawn: the bottom for a clear liquid, the rim for KMnO₄. */
export function MeniscusGuide() {
  return (
    <figure className="tit-guide-fig">
      <svg viewBox="0 0 230 100" role="img" aria-label="Two burettes close up. A clear liquid is read at the bottom of its curved surface; dark KMnO₄ is read at its upper edge, where it meets the glass.">
        {[
          { x: 25, dark: false, label: 'Clear: the bottom' },
          { x: 145, dark: true, label: 'KMnO₄: the top' },
        ].map(({ x, dark, label }) => (
          <g key={x}>
            <path d={`M${x} 38 Q${x + 30} 58 ${x + 60} 38 L${x + 60} 80 L${x} 80 Z`} style={{ fill: dark ? LIQUID.kmno4.fill : 'var(--tit-clear)', opacity: dark ? 0.94 : 1 }} />
            <path d={`M${x} 38 Q${x + 30} 58 ${x + 60} 38`} className={dark ? 'tit-men-dark' : 'tit-men'} />
            <line x1={x} x2={x} y1={10} y2={82} className="tit-glass" />
            <line x1={x + 60} x2={x + 60} y1={10} y2={82} className="tit-glass" />
            <line x1={x - 10} x2={x + 70} y1={dark ? 38 : 48} y2={dark ? 38 : 48} className="tit-misread" />
            <text x={x + 30} y={96} className="tit-label" textAnchor="middle">
              {label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>Read the bottom of the meniscus for a clear solution; for KMnO₄, too dark to see through, read its upper edge.</figcaption>
    </figure>
  );
}
