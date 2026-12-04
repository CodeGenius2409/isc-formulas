// The drawings for the vernier caliper and screw gauge (v11): side views in the handbook style, a magnifier
// on the vernier, and the small zero-error diagrams. Every position is worked out in whole micrometres from
// src/sims/calc/measure.ts, so a line drawn on a mark is a line the reading says is on a mark.
import { useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Label } from '../kit/Fbd';
import { screwRead, type ScrewPitch, type ScrewN, type VernierN, type VernierObject } from '../calc/measure';

/* ---------- Dragging in an SVG ---------- */

/** Pointer drags in SVG units: the change since the press, as the finger moves. */
function useSvgDrag(onMove: (dx: number, dy: number) => void, onEnd?: () => void) {
  const start = useRef<{ x: number; y: number; m: DOMMatrix } | null>(null);
  return {
    onPointerDown: (e: ReactPointerEvent<SVGElement>) => {
      const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
      const m = svg.getScreenCTM()?.inverse();
      if (!m) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { x: e.clientX, y: e.clientY, m };
      e.preventDefault();
    },
    onPointerMove: (e: ReactPointerEvent<SVGElement>) => {
      const s = start.current;
      if (!s) return;
      // Only the scale matters for a difference: a and d of the inverse screen matrix.
      onMove((e.clientX - s.x) * s.m.a, (e.clientY - s.y) * s.m.d);
    },
    onPointerUp: () => {
      start.current = null;
      onEnd?.();
    },
    onPointerCancel: () => {
      start.current = null;
      onEnd?.();
    },
  };
}

/* ---------- The vernier caliper ---------- */

const VK = 3; // px per mm in the overview
const VX0 = 50; // the main scale's zero
const BEAM_MM = 130;
const VEND = VX0 + BEAM_MM * VK; // the beam's end, where the depth rod comes out
const BEAM_TOP = 100;
const EDGE = 124; // where the main scale meets the vernier

export interface VernierView {
  n: VernierN;
  /** Where the vernier zero stands on the main scale, µm: the reading. */
  R: number;
  /** The gap between the jaws (and the depth rod's length), µm. */
  gap: number;
  object: VernierObject;
  size: number;
  inJaws: boolean;
  /** The coinciding division, shown only as a hint. */
  hint: number | null;
}

const lineX = (um: number, k = VK, x0 = VX0) => x0 + (um / 1000) * k;

function MainTicks({ fromMm, toMm, x, edge, k, numbers }: { fromMm: number; toMm: number; x: (mm: number) => number; edge: number; k: number; numbers: 'cm' | 'none' }) {
  const out = [];
  for (let m = Math.max(0, Math.ceil(fromMm)); m <= toMm; m++) {
    const len = m % 10 === 0 ? 3.6 * k : m % 5 === 0 ? 2.6 * k : 1.7 * k;
    out.push(<line key={m} x1={x(m)} x2={x(m)} y1={edge} y2={edge - Math.min(len, 30)} stroke="var(--ink)" strokeWidth={k > 10 ? 1.4 : 0.8} />);
    if (numbers === 'cm' && m % 10 === 0) out.push(<Label key={`n${m}`} x={x(m)} y={edge - Math.min(3.6 * k, 30) - 7} size={k > 10 ? 13 : 9} weight={600}>{String(m / 10)}</Label>);
  }
  return <g aria-hidden="true">{out}</g>;
}

/** The vernier's lines: N + 1 of them, line i at R + i(N − 1)/N mm, numbered every fifth division (every one on a 10-division vernier). */
function VernierTicks({ n, R, x, edge, k, hint, from = 0, to = n }: { n: VernierN; R: number; x: (um: number) => number; edge: number; k: number; hint: number | null; from?: number; to?: number }) {
  const lc = 1000 / n;
  const every = n === 10 ? 1 : 5;
  const out = [];
  for (let i = Math.max(0, from); i <= Math.min(n, to); i++) {
    const at = x(R + i * (n - 1) * lc);
    const big = i % every === 0;
    const lit = hint === i;
    out.push(<line key={i} x1={at} x2={at} y1={edge} y2={edge + (big ? 2.4 : 1.6) * Math.min(k, 9)} stroke={lit ? 'var(--accent)' : 'var(--ink)'} strokeWidth={lit ? 2.4 : k > 10 ? 1.4 : 0.8} />);
    if (big && (k > 10 || i % (n === 10 ? 5 : n === 20 ? 10 : 25) === 0)) out.push(<Label key={`n${i}`} x={at} y={edge + 2.4 * Math.min(k, 9) + 9} size={k > 10 ? 12 : 8} color={lit ? 'var(--accent)' : 'var(--ink-2)'}>{String(i)}</Label>);
  }
  return <g aria-hidden="true">{out}</g>;
}

export function VernierFigure({ view, onGap, label, valueText, max }: { view: VernierView; onGap: (gapUm: number) => void; label: string; valueText: string; max: number }) {
  const { n, R, gap, object, size, inJaws, hint } = view;
  const lc = 1000 / n;
  const xR = lineX(R);
  const xg = lineX(gap);
  const plateEnd = xR + (n - 1) * VK + 14;
  const startGap = useRef(gap);
  const drag = useSvgDrag(
    (dx) => onGap(startGap.current + (dx / VK) * 1000),
    () => undefined,
  );
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 1000 : lc;
    const by: Record<string, number> = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: 10_000, PageDown: -10_000 };
    if (e.key in by) onGap(gap + by[e.key]);
    else if (e.key === 'Home') onGap(0);
    else if (e.key === 'End') onGap(max);
    else return;
    e.preventDefault();
  };
  const sizePx = (size / 1000) * VK;
  return (
    <svg className="sim-figure sim-figure-wide measure-figure" viewBox="0 0 700 250" role="group" aria-label={label}>
      {/* The object, behind the instrument. */}
      {inJaws && object === 'sphere' && <circle cx={VX0 + sizePx / 2} cy={192} r={sizePx / 2} fill="var(--pencil-1)" fillOpacity={0.18} stroke="var(--pencil-1)" strokeWidth={1.5} />}
      {inJaws && object === 'cylinder' && (
        <g stroke="var(--pencil-1)" strokeWidth={1.5} fill="var(--pencil-1)" fillOpacity={0.15}>
          <rect x={VX0} y={164} width={sizePx} height={64} />
          <ellipse cx={VX0 + sizePx / 2} cy={164} rx={sizePx / 2} ry={5} />
        </g>
      )}
      {inJaws && object === 'ring' && (
        <g stroke="var(--pencil-1)" strokeWidth={1.5} fill="var(--pencil-1)" fillOpacity={0.25}>
          <rect x={VX0 - 12} y={44} width={12} height={40} />
          <rect x={VX0 + sizePx} y={44} width={12} height={40} />
          <line x1={VX0 - 12} y1={44} x2={VX0 + sizePx + 12} y2={44} strokeDasharray="3 3" strokeOpacity={0.6} fill="none" />
        </g>
      )}
      {inJaws && object === 'beaker' && (
        <g stroke="var(--pencil-1)" strokeWidth={1.5} fill="var(--pencil-1)" fillOpacity={0.2}>
          <rect x={VEND} y={74} width={sizePx + 6} height={6} />
          <rect x={VEND} y={148} width={sizePx + 6} height={6} />
          <rect x={VEND + sizePx} y={80} width={6} height={68} />
        </g>
      )}

      {/* The beam, with the main scale along its lower edge. */}
      <rect x={VX0 - 22} y={BEAM_TOP} width={VEND - VX0 + 22} height={EDGE - BEAM_TOP} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth={1.2} />
      <MainTicks fromMm={0} toMm={BEAM_MM - 2} x={(mm) => VX0 + mm * VK} edge={EDGE} k={VK} numbers="cm" />
      {/* The fixed jaws: the lower one for outside diameters, the upper one for inside. */}
      <path d={`M${VX0 - 22},${EDGE} L${VX0},${EDGE} L${VX0},${236} L${VX0 - 8},${236} L${VX0 - 22},${180} Z`} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
      <path d={`M${VX0},${BEAM_TOP} L${VX0},${40} L${VX0 + 5},${48} L${VX0 + 5},${BEAM_TOP} Z`} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
      {/* The depth rod, out of the beam's end by the gap. */}
      {gap > 0 && <rect x={VEND} y={110} width={(gap / 1000) * VK} height={4} fill="var(--ink-2)" />}

      {/* The sliding jaw with the vernier: drag it, or use the arrow keys. */}
      <g
        className="measure-drag"
        role="slider"
        tabIndex={0}
        aria-label="Sliding jaw"
        aria-valuemin={0}
        aria-valuemax={max / 1000}
        aria-valuenow={gap / 1000}
        aria-valuetext={valueText}
        onKeyDown={onKey}
        {...drag}
        onPointerDown={(e) => {
          startGap.current = gap;
          drag.onPointerDown(e);
        }}
      >
        <rect x={xg - 6} y={92} width={plateEnd - xg + 6} height={8} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
        <rect x={xg - 6} y={EDGE} width={plateEnd - xg + 6} height={26} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.2} />
        <rect x={plateEnd - 4} y={92} width={8} height={58} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
        <path d={`M${xg},${EDGE + 26} L${xg},${236} L${xg + 8},${236} L${xg + 22},${180} L${xg + 22},${EDGE + 26} Z`} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
        <path d={`M${xg},${92} L${xg},${40} L${xg - 5},${48} L${xg - 5},${92} Z`} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
        <VernierTicks n={n} R={R} x={(um) => lineX(um)} edge={EDGE} k={VK} hint={hint} />
        {/* A wide, invisible handle, so a finger finds it. */}
        <rect x={xg - 10} y={84} width={plateEnd - xg + 20} height={160} fill="transparent" />
      </g>
      <Label x={VEND} y={162} size={11} color="var(--ink-2)" anchor="end">
        Main scale (mm, numbered in cm)
      </Label>
      <Label x={VX0 - 10} y={246} size={11} color="var(--ink-2)">
        Fixed jaw
      </Label>
      <Label x={Math.min(xg + 40, 640)} y={246} size={11} color="var(--ink-2)" anchor="start">
        Sliding jaw and vernier
      </Label>
      <Label x={VX0 + 12} y={34} size={11} color="var(--ink-2)" anchor="start">
        Upper jaws (inside)
      </Label>
      {gap > 0 && (
        <Label x={Math.min(VEND + (gap / 1000) * VK, 690)} y={102} size={10} color="var(--ink-2)" anchor="end">
          depth rod
        </Label>
      )}
      {inJaws && object === 'beaker' && (
        <Label x={VEND + sizePx / 2} y={168} size={10} color="var(--ink-2)">
          beaker, on its side
        </Label>
      )}
      {inJaws && object === 'ring' && (
        <Label x={VX0 + sizePx / 2 + 6} y={64} size={10} color="var(--ink-2)">
          ring, cut through
        </Label>
      )}
      {!inJaws && (
        <Label x={420} y={200} size={12} color="var(--ink-3)">
          Nothing between the jaws
        </Label>
      )}
      <line x1={xR} x2={xR} y1={EDGE - 2} y2={EDGE + 26} stroke="transparent" />
    </svg>
  );
}

/**
 * A magnified look at the scales: the main scale above, the vernier below, centred on a place on the main
 * scale. The lines are drawn from whole micrometres, so a line that meets a mark meets it exactly.
 */
export function VernierLens({ n, R, centre, zoom, hint, title, firstLine = 0, lastLine = n }: { n: VernierN; R: number; centre: number; zoom: number; hint: number | null; title: string; firstLine?: number; lastLine?: number }) {
  const W = 300;
  const edge = 62;
  const x = (um: number) => W / 2 + ((um - centre) / 1000) * zoom;
  const fromMm = (centre - (W / 2 / zoom) * 1000) / 1000 - 1;
  const toMm = (centre + (W / 2 / zoom) * 1000) / 1000 + 1;
  const mainHint = hint != null ? (R + hint * (n - 1) * (1000 / n)) / 1000 : null;
  return (
    <figure className="measure-lens">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} 112`} aria-hidden="true">
        <defs>
          <clipPath id={`lens-${title.replace(/\W/g, '')}`}>
            <rect x={0} y={0} width={W} height={112} rx={10} />
          </clipPath>
        </defs>
        <g clipPath={`url(#lens-${title.replace(/\W/g, '')})`}>
          <rect x={0} y={0} width={W} height={edge} fill="var(--paper-2)" />
          <rect x={0} y={edge} width={W} height={112 - edge} fill="var(--paper)" />
          <MainTicks fromMm={fromMm} toMm={toMm} x={(mm) => x(mm * 1000)} edge={edge} k={zoom} numbers="cm" />
          {mainHint != null && <line x1={x(mainHint * 1000)} x2={x(mainHint * 1000)} y1={edge} y2={edge - 30} stroke="var(--accent)" strokeWidth={2.4} />}
          <VernierTicks n={n} R={R} x={x} edge={edge} k={zoom} hint={hint} from={firstLine} to={lastLine} />
          <line x1={0} x2={W} y1={edge} y2={edge} stroke="var(--ink)" strokeWidth={1} />
        </g>
        <rect x={0.5} y={0.5} width={W - 1} height={111} rx={10} fill="none" stroke="var(--rule-2)" />
      </svg>
    </figure>
  );
}

/* ---------- The screw gauge ---------- */

const SK = 40; // px per mm
const ANVIL = 110; // the anvil's face
const SLEEVE0 = 330; // the sleeve's zero mark
const SCALE_MM = 4;
const LINE_Y = 118; // the reference line
const DIV_PX = 6.5; // the spacing of the circular scale's lines on the drawing

export interface ScrewView {
  pitch: ScrewPitch;
  n: ScrewN;
  /** The scale reading, µm. */
  t: number;
  /** The spindle's gap from the anvil, µm (less than t − zero when there is play to take up). */
  gap: number;
  object: 'wire' | 'sheet';
  size: number;
  inJaws: boolean;
  hint: boolean;
}

/** The sleeve's pitch scale: whole millimetres above the reference line (numbered), half millimetres below on a 0.5 mm pitch. */
function SleeveMarks({ pitch, x, y, len, cover, big }: { pitch: ScrewPitch; x: (mm: number) => number; y: number; len: number; cover: number; big: boolean }) {
  const out = [];
  for (let m = 0; m <= SCALE_MM + 1; m++) {
    const at = x(m);
    if (at > cover - 0.5) break;
    out.push(<line key={m} x1={at} x2={at} y1={y} y2={y - len} stroke="var(--ink)" strokeWidth={big ? 1.6 : 1.1} />);
    out.push(<Label key={`n${m}`} x={at} y={y - len - (big ? 9 : 6)} size={big ? 12 : 9} weight={600}>{String(m)}</Label>);
    const half = x(m + 0.5);
    if (pitch === 500 && half < cover - 0.5) out.push(<line key={`h${m}`} x1={half} x2={half} y1={y} y2={y + len * 0.75} stroke="var(--ink)" strokeWidth={big ? 1.6 : 1.1} />);
  }
  return <g aria-hidden="true">{out}</g>;
}

/** The circular scale's lines near the reference line: the division on the line, and five either side, numbers going up. */
function CircularScale({ n, csr, x, y, spacing, hint, big }: { n: ScrewN; csr: number; x: number; y: number; spacing: number; hint: boolean; big: boolean }) {
  const out = [];
  for (let k = -5; k <= 5; k++) {
    const d = (((csr + k) % n) + n) % n;
    const at = y - k * spacing;
    const labelled = d % 5 === 0;
    const lit = hint && k === 0;
    out.push(<line key={k} x1={x} x2={x + (labelled ? (big ? 22 : 14) : big ? 14 : 8)} y1={at} y2={at} stroke={lit ? 'var(--accent)' : 'var(--ink)'} strokeWidth={lit ? 2.4 : big ? 1.4 : 1} />);
    if (labelled) out.push(<Label key={`n${k}`} x={x + (big ? 26 : 17)} y={at} size={big ? 12 : 9} anchor="start" color={lit ? 'var(--accent)' : 'var(--ink-2)'}>{String(d)}</Label>);
  }
  return <g aria-hidden="true">{out}</g>;
}

export function ScrewFigure({ view, onTurn, label, valueText }: { view: ScrewView; onTurn: (tUm: number) => void; label: string; valueText: string }) {
  const { pitch, n, t, gap, object, size, inJaws, hint } = view;
  const lc = pitch / n;
  const { csr } = screwRead(t, pitch, n);
  const edge = SLEEVE0 + (t / 1000) * SK;
  const face = ANVIL + (gap / 1000) * SK;
  const startT = useRef(t);
  // Drag the thimble's surface: the lines move with the finger, so pulling them down brings higher numbers to the line.
  const drag = useSvgDrag((_dx, dy) => onTurn(startT.current + Math.round(dy / DIV_PX) * lc));
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    const by: Record<string, number> = { ArrowUp: lc, ArrowRight: lc, ArrowDown: -lc, ArrowLeft: -lc, PageUp: pitch, PageDown: -pitch };
    if (e.key in by) onTurn(t + by[e.key] * (e.shiftKey ? 10 : 1));
    else return;
    e.preventDefault();
  };
  const sizePx = (size / 1000) * SK;
  return (
    <svg className="sim-figure sim-figure-wide measure-figure" viewBox="0 0 700 250" role="group" aria-label={label}>
      {/* The frame: a U from the anvil round to the sleeve. */}
      <path d={`M${ANVIL - 50},${LINE_Y - 16} L${ANVIL - 50},${200} Q${ANVIL - 50},${236} ${ANVIL - 14},${236} L${SLEEVE0 - 50},${236} Q${SLEEVE0 - 24},${236} ${SLEEVE0 - 24},${200} L${SLEEVE0 - 24},${LINE_Y - 16}`} fill="none" stroke="var(--rule-2)" strokeWidth={12} strokeLinejoin="round" />
      <Label x={(ANVIL + SLEEVE0) / 2 - 30} y={220} size={11} color="var(--ink-2)">
        frame
      </Label>
      {/* Anvil and spindle. */}
      <rect x={ANVIL - 40} y={LINE_Y - 8} width={40} height={16} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
      <rect x={face} y={LINE_Y - 7} width={Math.max(0, SLEEVE0 - 30 - face)} height={14} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth={1.2} />
      <Label x={ANVIL - 20} y={LINE_Y - 22} size={11} color="var(--ink-2)">
        anvil
      </Label>
      <Label x={Math.min(face + 40, SLEEVE0 - 60)} y={LINE_Y - 22} size={11} color="var(--ink-2)">
        spindle
      </Label>
      {/* The object between the faces. */}
      {inJaws && object === 'wire' && <circle cx={ANVIL + sizePx / 2} cy={LINE_Y} r={sizePx / 2} fill="var(--pencil-1)" fillOpacity={0.3} stroke="var(--pencil-1)" strokeWidth={1.5} />}
      {inJaws && object === 'sheet' && <rect x={ANVIL} y={LINE_Y - 34} width={sizePx} height={68} fill="var(--pencil-1)" fillOpacity={0.25} stroke="var(--pencil-1)" strokeWidth={1.5} />}
      {/* The sleeve, with its reference line and the pitch scale: whole mm above the line, half mm below. */}
      <rect x={SLEEVE0 - 30} y={LINE_Y - 12} width={edge - SLEEVE0 + 30} height={24} fill="var(--paper)" stroke="var(--ink)" strokeWidth={1.2} />
      <line x1={SLEEVE0 - 6} x2={edge} y1={LINE_Y} y2={LINE_Y} stroke="var(--ink)" strokeWidth={1} />
      <SleeveMarks pitch={pitch} x={(mm) => SLEEVE0 + mm * SK} y={LINE_Y} len={9} cover={edge} big={false} />
      <Label x={SLEEVE0 - 26} y={LINE_Y + 26} size={11} color="var(--ink-2)" anchor="start">
        sleeve
      </Label>
      {/* The thimble: drag its lines up or down, or use the arrow keys. */}
      <g className="measure-drag measure-thimble" role="slider" tabIndex={0} aria-label="Thimble" aria-valuetext={valueText} aria-valuenow={t / 1000} aria-valuemin={-1} aria-valuemax={SCALE_MM} onKeyDown={onKey} {...drag} onPointerDown={(e) => { startT.current = t; drag.onPointerDown(e); }}>
        <path d={`M${edge},${LINE_Y - 34} L${edge + 12},${LINE_Y - 40} L${edge + 120},${LINE_Y - 40} L${edge + 120},${LINE_Y + 40} L${edge + 12},${LINE_Y + 40} L${edge},${LINE_Y + 34} Z`} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth={1.2} />
        <CircularScale n={n} csr={csr} x={edge} y={LINE_Y} spacing={DIV_PX} hint={hint} big={false} />
        <rect x={edge - 6} y={LINE_Y - 44} width={140} height={88} fill="transparent" />
      </g>
      <Label x={edge + 70} y={LINE_Y + 54} size={11} color="var(--ink-2)">
        thimble
      </Label>
      {/* The ratchet. */}
      <rect x={edge + 120} y={LINE_Y - 12} width={26} height={24} rx={3} fill="var(--paper-3)" stroke="var(--ink)" strokeWidth={1.2} />
      {[4, 9, 14, 19].map((d) => (
        <line key={d} x1={edge + 122 + d} x2={edge + 122 + d} y1={LINE_Y - 10} y2={LINE_Y + 10} stroke="var(--ink-3)" />
      ))}
      <Label x={edge + 133} y={LINE_Y + 26} size={11} color="var(--ink-2)">
        ratchet
      </Label>
      {!inJaws && (
        <Label x={ANVIL + 60} y={60} size={12} color="var(--ink-3)">
          Nothing between the faces
        </Label>
      )}
    </svg>
  );
}

/** The screw gauge's scales up close, at the thimble's edge. */
export function ScrewLens({ pitch, n, t, hint }: { pitch: ScrewPitch; n: ScrewN; t: number; hint: boolean }) {
  const W = 300;
  const zoom = 60; // px per mm
  const y = 60;
  const edgeMm = t / 1000;
  const x = (mm: number) => 150 + (mm - edgeMm) * zoom;
  const { csr } = screwRead(t, pitch, n);
  return (
    <figure className="measure-lens">
      <figcaption>At the thimble's edge</figcaption>
      <svg viewBox={`0 0 ${W} 120`} aria-hidden="true">
        <defs>
          <clipPath id="lens-screw">
            <rect x={0} y={0} width={W} height={120} rx={10} />
          </clipPath>
        </defs>
        <g clipPath="url(#lens-screw)">
          <rect x={0} y={0} width={W} height={120} fill="var(--paper)" />
          <line x1={0} x2={150} y1={y} y2={y} stroke="var(--ink)" strokeWidth={1.4} />
          <SleeveMarks pitch={pitch} x={x} y={y} len={26} cover={150} big />
          <path d={`M150,0 L170,0 L170,120 L150,120 Z`} fill="var(--paper-3)" />
          <rect x={150} y={0} width={W - 150} height={120} fill="var(--paper-2)" />
          <line x1={150} x2={150} y1={0} y2={120} stroke="var(--ink)" strokeWidth={1.4} />
          <CircularScale n={n} csr={csr} x={150} y={y} spacing={11} hint={hint} big />
          <line x1={0} x2={150} y1={y} y2={y} stroke="var(--ink)" strokeWidth={1.4} />
        </g>
        <rect x={0.5} y={0.5} width={W - 1} height={119} rx={10} fill="none" stroke="var(--rule-2)" />
      </svg>
    </figure>
  );
}

/* ---------- Zero error, explained ---------- */

/** Two small vernier pictures: the vernier zero right of the main zero (positive) and left of it (negative), N = 10, 0.3 mm. */
export function VernierZeroDiagram() {
  const one = (R: number, line: number, title: string, rule: string) => (
    <figure className="measure-zero">
      <svg viewBox="0 0 200 84" aria-hidden="true">
        <MainTicks fromMm={-1} toMm={9} x={(mm) => 40 + mm * 16} edge={42} k={16} numbers="none" />
        <Label x={40} y={10} size={11} weight={600}>0</Label>
        <VernierTicks n={10} R={R} x={(um) => 40 + (um / 1000) * 16} edge={42} k={9} hint={line} />
        <line x1={0} x2={200} y1={42} y2={42} stroke="var(--ink)" />
        <line x1={40} x2={40} y1={42} y2={20} stroke="var(--accent)" strokeDasharray="2 2" />
      </svg>
      <figcaption>
        <b>{title}</b> {rule}
      </figcaption>
    </figure>
  );
  return (
    <div className="measure-zeros">
      {one(300, 3, 'Positive:', 'the vernier zero is right of the main zero. Line 3 meets a mark, so the zero error is +3 × 0.1 = +0.3 mm.')}
      {one(-300, 7, 'Negative:', 'the vernier zero is left of the main zero. Line 7 meets a mark, so the zero error is −(10 − 7) × 0.1 = −0.3 mm.')}
    </div>
  );
}

/** Two small circular scales: the zero below the reference line (positive) and above it (negative), N = 50. */
export function ScrewZeroDiagram() {
  const one = (csr: number, title: string, rule: string) => (
    <figure className="measure-zero">
      <svg viewBox="0 0 200 84" aria-hidden="true">
        <rect x={20} y={30} width={70} height={24} fill="var(--paper)" stroke="var(--ink)" />
        <line x1={20} x2={100} y1={42} y2={42} stroke="var(--ink)" />
        <rect x={100} y={4} width={80} height={76} fill="var(--paper-2)" stroke="var(--ink)" />
        <CircularScale n={50} csr={csr} x={100} y={42} spacing={7} hint={false} big />
        <Label x={60} y={70} size={10} color="var(--ink-2)">reference line</Label>
      </svg>
      <figcaption>
        <b>{title}</b> {rule}
      </figcaption>
    </figure>
  );
  return (
    <div className="measure-zeros">
      {one(4, 'Positive:', 'the circular zero is below the reference line, with division 4 on it: +4 × 0.01 = +0.04 mm.')}
      {one(46, 'Negative:', 'the circular zero is above the reference line, with division 46 on it: −(50 − 46) × 0.01 = −0.04 mm.')}
    </div>
  );
}
