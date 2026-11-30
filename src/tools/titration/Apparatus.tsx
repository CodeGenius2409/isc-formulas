// The bench: a 50 ml burette, a close view of its meniscus to read, and the conical flask. While the
// tap runs, the level and the colour change every frame straight in the SVG, without React.
import { useEffect, useRef } from 'react';
import type { Tap } from './bench';
import type { Liquid } from './model';

export interface LiveRun {
  /** The burette reading now, in ml (0 at the top), or null when it is empty. */
  level: number | null;
  /** The flask solution's colour. */
  fill: string;
  /** The colour where drops land and how strong it is, 0 to 1. */
  cloudFill: string;
  cloud: number;
  /** Whether the flask has anything in it. */
  flaskIn: boolean;
  tap: Tap;
  swirling: boolean;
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
      state = { ...state, ...patch };
      subs.forEach((f) => f());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

const TOP = 40; // y of the 0 ml mark
const PX = 7; // px per ml on the burette
const LIQUID: Record<Liquid, string> = { kmno4: '#4b1260', colourless: 'color-mix(in srgb, var(--pencil-1) 14%, var(--paper))' };

/** The whole burette above the flask. */
export function Burette({ store, liquid, label }: { store: LiveStore; liquid: Liquid; label: string }) {
  const liquidRef = useRef<SVGRectElement>(null);
  const flaskRef = useRef<SVGPathElement>(null);
  const dropRef = useRef<SVGCircleElement>(null);
  const flaskGroup = useRef<SVGGElement>(null);

  useEffect(() => {
    const draw = () => {
      const s = store.get();
      const y = TOP + (s.level ?? 60) * PX;
      liquidRef.current?.setAttribute('y', String(y));
      liquidRef.current?.setAttribute('height', String(Math.max(0, TOP + 50 * PX + 30 - y)));
      if (flaskRef.current) {
        flaskRef.current.style.fill = s.flaskIn ? `color-mix(in srgb, ${s.cloudFill} ${Math.round(s.cloud * 70)}%, ${s.fill})` : 'transparent';
      }
      if (dropRef.current) dropRef.current.style.visibility = s.tap !== 'closed' ? 'visible' : 'hidden';
      flaskGroup.current?.classList.toggle('swirling', s.swirling);
    };
    draw();
    return store.subscribe(draw);
  }, [store]);

  const ticks = [];
  for (let ml = 0; ml <= 50; ml++) {
    const y = TOP + ml * PX;
    const major = ml % 5 === 0;
    ticks.push(<line key={ml} x1={70} x2={major ? 82 : 76} y1={y} y2={y} className="tit-tick" />);
    if (major)
      ticks.push(
        <text key={`t${ml}`} x={94} y={y + 4} className="tit-num">
          {ml}
        </text>,
      );
  }
  return (
    <svg className="tit-bench" viewBox="0 0 200 640" role="img" aria-label={label}>
      <defs>
        <clipPath id="tit-tube">
          <rect x={70} y={18} width={20} height={TOP + 50 * PX + 30 - 18} rx={3} />
        </clipPath>
      </defs>
      {/* Stand */}
      <line x1={30} x2={30} y1={10} y2={630} className="tit-stand" />
      <line x1={30} x2={70} y1={200} y2={200} className="tit-stand" />
      <rect x={10} y={628} width={120} height={8} className="tit-stand-foot" />
      {/* Burette */}
      <g clipPath="url(#tit-tube)">
        <rect ref={liquidRef} x={70} y={TOP} width={20} height={50 * PX + 30} style={{ fill: LIQUID[liquid] }} />
      </g>
      <rect x={70} y={18} width={20} height={TOP + 50 * PX + 30 - 18} rx={3} className="tit-glass" />
      {ticks}
      {/* Tap and jet */}
      <path d={`M70 ${TOP + 50 * PX + 30} L90 ${TOP + 50 * PX + 30} L84 ${TOP + 50 * PX + 46} L76 ${TOP + 50 * PX + 46} Z`} className="tit-glass" />
      <rect x={60} y={TOP + 50 * PX + 46} width={40} height={10} rx={3} className="tit-tap" />
      <path d={`M77 ${TOP + 50 * PX + 56} L83 ${TOP + 50 * PX + 56} L81 ${TOP + 50 * PX + 86} L79 ${TOP + 50 * PX + 86} Z`} className="tit-glass" />
      <circle ref={dropRef} cx={80} cy={TOP + 50 * PX + 92} r={3} className="tit-drop" style={{ fill: LIQUID[liquid], visibility: 'hidden' }} />
      {/* Conical flask */}
      <g ref={flaskGroup} className="tit-flask">
        <path ref={flaskRef} d="M66 540 L94 540 L94 556 L134 616 Q136 622 128 622 L32 622 Q24 622 26 616 L66 556 Z" className="tit-flask-liquid" clipPath="url(#tit-flask-in)" />
        <clipPath id="tit-flask-in">
          <rect x={0} y={584} width={200} height={60} />
        </clipPath>
        <path d="M68 506 L92 506 L92 556 L134 616 Q136 622 128 622 L32 622 Q24 622 26 616 L68 556 Z" className="tit-glass" />
      </g>
    </svg>
  );
}

/** A close view of the meniscus, about 3 ml of the tube, divided to 0.1 ml. Read it as on the bench. */
export function Meniscus({ store, liquid, label }: { store: LiveStore; liquid: Liquid; label: string }) {
  const scale = useRef<SVGGElement>(null);
  const fluid = useRef<SVGGElement>(null);
  const W = 180;
  const H = 230;
  const C = H / 2;
  const PXZ = 60;
  useEffect(() => {
    const draw = () => {
      const v = store.get().level ?? 60;
      scale.current?.setAttribute('transform', `translate(0 ${-(v * PXZ)})`);
      // Below the scale means empty: no liquid to see.
      fluid.current?.setAttribute('visibility', v > 50 ? 'hidden' : 'visible');
    };
    draw();
    return store.subscribe(draw);
  }, [store]);
  const marks = [];
  const halo = [];
  for (let t = 0; t <= 500; t++) {
    const ml = t / 10;
    const y = C + ml * PXZ;
    const major = t % 10 === 0;
    const half = t % 5 === 0;
    const x2 = major ? 96 : half ? 80 : 68;
    // A paper-coloured line under each mark keeps it readable against the dark KMnO₄.
    halo.push(<line key={t} x1={46} x2={x2 + 1} y1={y} y2={y} className="tit-halo" />);
    marks.push(<line key={t} x1={46} x2={x2} y1={y} y2={y} className={major ? 'tit-tick tit-tick-major' : 'tit-tick'} />);
    if (major)
      marks.push(
        <text key={`n${t}`} x={102} y={y + 6} className="tit-znum">
          {ml}
        </text>,
      );
  }
  // The liquid's surface: the meniscus curves up at the walls. Its lowest point, for a clear liquid,
  // or its rim at the glass, for KMnO₄, sits on the reading line.
  const dark = liquid === 'kmno4';
  const dip = 10;
  const rimY = dark ? C : C - dip;
  const surface = `M46 ${rimY} Q86 ${rimY + 2 * dip} 126 ${rimY}`;
  return (
    <svg className="tit-zoom" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <clipPath id="tit-zoom-tube">
          <rect x={46} y={0} width={80} height={H} />
        </clipPath>
      </defs>
      <g clipPath="url(#tit-zoom-tube)" ref={fluid}>
        <path d={`${surface} L126 ${H} L46 ${H} Z`} style={{ fill: LIQUID[liquid] }} />
        <path d={surface} className={dark ? 'tit-meniscus-dark' : 'tit-meniscus'} />
      </g>
      <g ref={scale}>
        {halo}
        {marks}
      </g>
      <line x1={46} x2={46} y1={0} y2={H} className="tit-glass-line" />
      <line x1={126} x2={126} y1={0} y2={H} className="tit-glass-line" />
      {/* The eye, level with the reading. */}
      <path d={`M150 ${C - 7} Q164 ${C} 150 ${C + 7} Q136 ${C} 150 ${C - 7} Z`} className="tit-eye" />
      <circle cx={150} cy={C} r={2.5} className="tit-eye-pupil" />
    </svg>
  );
}
