// The 3D lines and planes viewer: type objects in any ISC form, see them in space, and work out
// intersections, distances, feet, images, projections, angles, and planes and lines through given
// conditions, each drawn in the view. A line under the objects says how each pair stands; a point can
// be slid along a line; objects can be hidden and restyled; two objects tapped in measure mode give
// their distance and angle at once.
import { Download, Eye, EyeOff, Maximize2, Plus, Ruler, Trash2 } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { useToolState } from '../shared/state';
import { BeyondSyllabus, Describe, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines } from '../shared/Working';
import { angleBetween, coplanar, directionCosines, linePlane, planesLine, pointLine, pointPlane, shortestDistance, vectorBasics, type CalcResult } from './calc';
import {
  imageInLine,
  lineCrossings,
  lineIntersection,
  linePointParallel,
  linePointPerp2,
  linePointPerpPlane,
  lineTwoPoints,
  measure,
  originFoot,
  parallelPlanes,
  planeFamily,
  planeIntercepts,
  planePointLine,
  planePointParallel,
  planePointPerp2,
  planeThree,
  planeTwoLines,
  projectLine,
  reflectLine,
  relate,
  threePlanes,
  type Shape,
} from './calc-more';
import { cartesianLineTex, cartesianLineText, intercepts, isZ, norm2, nv, over, planeFoot, planeTex, planeText, pointOnLine, ptText, q, qTex, sqrtQ, surdTex, vecTex, type Line, type Plane, type V } from './geom';
import { InputError, parseLine, parsePlane, parseVector, simplifyPlane } from './parse';
import { sceneRadius, VIEWS, type Camera, type P3, type Scene } from './view';
import { Viewport, type ViewportHandle } from './Viewport';
import './space.css';

type Kind = 'point' | 'vector' | 'line' | 'plane';

interface Obj {
  kind: Kind;
  name: string;
  src: string;
  /** Hidden from the view (still listed, still usable). */
  hidden?: boolean;
  /** Pencil and dash, chosen by the student; by default from the object's place in the list. */
  color?: number;
  dash?: number;
}

type CalcKind =
  | 'meet-lines'
  | 'line-plane'
  | 'plane-plane'
  | 'three-planes'
  | 'coplanar'
  | 'sd'
  | 'parallel-planes'
  | 'point-plane'
  | 'point-line'
  | 'origin-plane'
  | 'image-line'
  | 'project'
  | 'reflect-line'
  | 'angle'
  | 'plane-3pts'
  | 'plane-point-line'
  | 'plane-two-lines'
  | 'plane-family'
  | 'plane-parallel'
  | 'plane-perp2'
  | 'line-2pts'
  | 'line-parallel'
  | 'line-perp2'
  | 'line-perp-plane'
  | 'intercepts'
  | 'crossings'
  | 'dc'
  | 'vectors';

interface CalcDef {
  id: CalcKind;
  label: string;
  group: string;
  a: Kind[];
  b?: Kind[];
  c?: Kind[];
  beyond?: boolean;
}

/** The Work out menu, grouped as the chapter is. */
const CALCS: CalcDef[] = [
  { id: 'meet-lines', group: 'Intersections', label: 'Point where two lines meet', a: ['line'], b: ['line'] },
  { id: 'line-plane', group: 'Intersections', label: 'Point where a line meets a plane', a: ['line'], b: ['plane'] },
  { id: 'plane-plane', group: 'Intersections', label: 'Line where two planes meet', a: ['plane'], b: ['plane'] },
  { id: 'three-planes', group: 'Intersections', label: 'Point where three planes meet', a: ['plane'], b: ['plane'], c: ['plane'] },
  { id: 'coplanar', group: 'Intersections', label: 'Are two lines coplanar?', a: ['line'], b: ['line'] },
  { id: 'sd', group: 'Distances', label: 'Shortest distance between two lines (skew or parallel)', a: ['line'], b: ['line'] },
  { id: 'parallel-planes', group: 'Distances', label: 'Distance between two parallel planes', a: ['plane'], b: ['plane'] },
  { id: 'point-plane', group: 'Distances', label: 'Point and plane: distance, foot and image', a: ['point'], b: ['plane'] },
  { id: 'point-line', group: 'Distances', label: 'Point and line: foot and distance', a: ['point'], b: ['line'] },
  { id: 'origin-plane', group: 'Distances', label: 'Foot of the perpendicular from O to a plane', a: ['plane'] },
  { id: 'image-line', group: 'Images and projections', label: 'Image of a point in a line', a: ['point'], b: ['line'] },
  { id: 'project', group: 'Images and projections', label: 'Projection of a line on a plane', a: ['line'], b: ['plane'] },
  { id: 'reflect-line', group: 'Images and projections', label: 'Image of a line in a plane', a: ['line'], b: ['plane'], beyond: true },
  { id: 'angle', group: 'Angles', label: 'Angle between two lines, two planes, or a line and a plane', a: ['line', 'plane'], b: ['line', 'plane'] },
  { id: 'plane-3pts', group: 'Make a plane', label: 'Plane through three points', a: ['point'], b: ['point'], c: ['point'] },
  { id: 'plane-point-line', group: 'Make a plane', label: 'Plane through a point and a line', a: ['point'], b: ['line'] },
  { id: 'plane-two-lines', group: 'Make a plane', label: 'Plane containing two lines', a: ['line'], b: ['line'] },
  { id: 'plane-family', group: 'Make a plane', label: 'Plane through the line of two planes and a point (π₁ + kπ₂ = 0)', a: ['plane'], b: ['plane'], c: ['point'] },
  { id: 'plane-parallel', group: 'Make a plane', label: 'Plane through a point, parallel to a plane', a: ['point'], b: ['plane'] },
  { id: 'plane-perp2', group: 'Make a plane', label: 'Plane through a point, perpendicular to two planes', a: ['point'], b: ['plane'], c: ['plane'] },
  { id: 'line-2pts', group: 'Make a line', label: 'Line through two points', a: ['point'], b: ['point'] },
  { id: 'line-parallel', group: 'Make a line', label: 'Line through a point, parallel to a line', a: ['point'], b: ['line'] },
  { id: 'line-perp2', group: 'Make a line', label: 'Line through a point, perpendicular to two lines', a: ['point'], b: ['line'], c: ['line'] },
  { id: 'line-perp-plane', group: 'Make a line', label: 'Line through a point, perpendicular to a plane', a: ['point'], b: ['plane'] },
  { id: 'intercepts', group: 'Intercepts and crossings', label: 'Where a plane cuts the axes', a: ['plane'] },
  { id: 'crossings', group: 'Intercepts and crossings', label: 'Where a line crosses the coordinate planes', a: ['line'] },
  { id: 'dc', group: 'Vectors', label: 'Direction ratios and cosines', a: ['line', 'vector'] },
  { id: 'vectors', group: 'Vectors', label: 'Dot, cross, area and projection', a: ['vector'], b: ['vector'] },
];
const GROUPS = [...new Set(CALCS.map((c) => c.group))];

interface State {
  objs: Obj[];
  calc: CalcKind;
  a: string;
  b: string;
  c: string;
  cam: Camera;
  labels: boolean;
  grid: boolean;
  /** The line a point slides along, and where. */
  move: string;
  t: number;
}

interface Example {
  title: string;
  objs: Obj[];
  calc: CalcKind;
}

const L = (name: string, src: string): Obj => ({ kind: 'line', name, src });
const PL = (name: string, src: string): Obj => ({ kind: 'plane', name, src });
const PT = (name: string, src: string): Obj => ({ kind: 'point', name, src });
const VC = (name: string, src: string): Obj => ({ kind: 'vector', name, src });

export const EXAMPLES: Example[] = [
  { title: 'Two skew lines', calc: 'sd', objs: [L('L₁', 'r = (i + 2j + k) + λ(i − j + k)'), L('L₂', 'r = (2i − j − k) + μ(2i + j + 2k)')] },
  { title: 'Two lines that meet: where?', calc: 'meet-lines', objs: [L('L₁', '(x − 1)/2 = (y − 2)/3 = (z − 3)/4'), L('L₂', '(x − 4)/5 = (y − 1)/2 = z/1')] },
  { title: 'Parallel lines and their distance', calc: 'sd', objs: [L('L₁', 'r = (i + 2j − 4k) + λ(2i + 3j + 6k)'), L('L₂', 'r = (3i + 3j − 5k) + μ(2i + 3j + 6k)')] },
  { title: 'Coplanar lines and their plane', calc: 'plane-two-lines', objs: [L('L₁', '(x + 3)/(−3) = (y − 1)/1 = (z − 5)/5'), L('L₂', '(x + 1)/(−1) = (y − 2)/2 = (z − 5)/5')] },
  { title: 'Image of a point in a plane', calc: 'point-plane', objs: [PT('P', '(1, 2, 3)'), PL('π', 'x + 2y + 4z = 38')] },
  { title: 'Image of a point in a line', calc: 'image-line', objs: [PT('P', '(1, 6, 3)'), L('L', 'x/1 = (y − 1)/2 = (z − 2)/3')] },
  { title: 'A line meeting a plane', calc: 'line-plane', objs: [L('L', 'r = (2i − j + 2k) + λ(3i + 4j + 2k)'), PL('π', 'r · (i − j + k) = 5')] },
  { title: 'A line lying in a plane', calc: 'line-plane', objs: [L('L', '(x − 1)/1 = (y − 2)/1 = (z − 3)/(−2)'), PL('π', 'x + y + z = 6')] },
  { title: 'A line parallel to a plane', calc: 'line-plane', objs: [L('L', 'r = (i + j) + λ(2i − j + k)'), PL('π', 'x + 3y + z = 7')] },
  { title: 'Projection of a line on a plane', calc: 'project', objs: [L('L', '(x − 1)/2 = (y + 1)/(−1) = (z − 3)/4'), PL('π', 'x + 2y + z = 9')] },
  { title: 'Where two planes meet', calc: 'plane-plane', objs: [PL('π₁', 'x + y + z = 1'), PL('π₂', '2x + 3y + 4z = 5')] },
  { title: 'Three planes meeting in a point', calc: 'three-planes', objs: [PL('π₁', 'x + y + z = 6'), PL('π₂', 'x − y + z = 2'), PL('π₃', '2x + y − z = 1')] },
  { title: 'Three planes through one line', calc: 'three-planes', objs: [PL('π₁', 'x + y + z = 3'), PL('π₂', 'x − y + z = 1'), PL('π₃', '2x + 2z = 4')] },
  { title: 'Distance between parallel planes', calc: 'parallel-planes', objs: [PL('π₁', '2x − y + 2z = 3'), PL('π₂', '4x − 2y + 4z = 15')] },
  { title: 'Perpendicular planes', calc: 'angle', objs: [PL('π₁', 'x + 2y + 3z = 4'), PL('π₂', '2x + 2y − 2z = 7')] },
  { title: 'Angle between two lines', calc: 'angle', objs: [L('L₁', '(x − 2)/3 = (y + 1)/(−2) = z/0'), L('L₂', '(x − 1)/1 = (2y + 3)/3 = (z + 5)/2')] },
  { title: 'Angle between two planes', calc: 'angle', objs: [PL('π₁', '2x + y − 2z = 5'), PL('π₂', '3x − 6y − 2z = 7')] },
  { title: 'Angle between a line and a plane', calc: 'angle', objs: [L('L', '(x + 1)/2 = y/3 = (z − 3)/6'), PL('π', '10x + 2y − 11z = 3')] },
  { title: 'Plane through three points', calc: 'plane-3pts', objs: [PT('A', '(1, 1, 0)'), PT('B', '(1, 2, 1)'), PT('C', '(−2, 2, −1)')] },
  { title: 'Plane through a point and a line', calc: 'plane-point-line', objs: [PT('P', '(1, 0, −1)'), L('L', '(x − 1)/2 = (y − 2)/1 = (z − 3)/(−1)')] },
  { title: 'Plane through the line of two planes and a point', calc: 'plane-family', objs: [PL('π₁', 'x + y + z = 1'), PL('π₂', '2x + 3y + 4z = 5'), PT('P', '(1, 1, 1)')] },
  { title: 'Plane through a point, perpendicular to two planes', calc: 'plane-perp2', objs: [PT('P', '(−1, 3, 2)'), PL('π₁', 'x + 2y + 3z = 5'), PL('π₂', '3x + 3y + z = 0')] },
  { title: 'Line through a point, perpendicular to two lines', calc: 'line-perp2', objs: [PT('P', '(2, −1, 3)'), L('L₁', '(x − 1)/1 = (y + 1)/2 = (z − 3)/(−1)'), L('L₂', '(x + 1)/2 = (y − 2)/(−1) = z/3')] },
  { title: 'Line through a point, perpendicular to a plane', calc: 'line-perp-plane', objs: [PT('P', '(1, 2, 3)'), PL('π', '2x − 3y + 6z = 7')] },
  { title: 'Where a plane cuts the axes', calc: 'intercepts', objs: [PL('π', '2x + 3y + 6z = 12')] },
  { title: 'Foot of the perpendicular from O', calc: 'origin-plane', objs: [PL('π', '2x − 3y + 4z = 29')] },
  { title: 'Where a line crosses the coordinate planes', calc: 'crossings', objs: [L('L', '(x − 2)/1 = (y + 3)/2 = (z − 4)/(−2)')] },
  { title: 'Two vectors', calc: 'vectors', objs: [VC('a', '2i − j + 3k'), VC('b', 'i + 2j − k')] },
];

/** λ as printed, with a true minus sign. */
const lam = (t: number) => t.toFixed(2).replace('-', '−');

/** Whether two azimuths, in degrees, are the same direction to within half a degree. */
const angleNear = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180) < 0.5;
const DEFAULT_CAM: Camera = { az: VIEWS.iso.az, el: VIEWS.iso.el, zoom: 1, panX: 0, panY: 0 };
const DEFAULT: State = { objs: EXAMPLES[0].objs, calc: 'sd', a: 'L₁', b: 'L₂', c: '', cam: DEFAULT_CAM, labels: true, grid: true, move: '', t: 0 };

const PENCIL = ['pencil-1', 'pencil-2', 'pencil-3', 'pencil-4'];
const PENCIL_NAME = ['blue', 'orange', 'green', 'purple'];
const DASH = [[], [8, 5], [2, 4], [10, 3, 2, 3]];
const DASH_NAME = ['solid', 'dashed', 'dotted', 'dash-dot'];
const colorOf = (o: Obj, i: number) => o.color ?? i % 4;
const dashOf = (o: Obj, i: number) => o.dash ?? (i + Math.floor(i / 4)) % 4;

type Parsed = { obj: Obj; ok: true; v?: V; line?: Line; plane?: Plane } | { obj: Obj; ok: false; error: string };

function parseObj(o: Obj): Parsed {
  try {
    if (o.kind === 'line') return { obj: o, ok: true, line: parseLine(o.src) };
    if (o.kind === 'plane') return { obj: o, ok: true, plane: parsePlane(o.src) };
    return { obj: o, ok: true, v: parseVector(o.src) };
  } catch (e) {
    return { obj: o, ok: false, error: e instanceof InputError ? e.message : 'This couldn’t be read.' };
  }
}

const shapeOf = (p: Extract<Parsed, { ok: true }>): Shape => (p.line ? { kind: 'line', line: p.line } : p.plane ? { kind: 'plane', plane: p.plane } : p.obj.kind === 'point' ? { kind: 'point', v: p.v! } : { kind: 'vector', v: p.v! });

const NEXT_NAME: Record<Kind, string[]> = {
  point: ['P', 'Q', 'R', 'S', 'A', 'B'],
  vector: ['a', 'b', 'c', 'd'],
  line: ['L₁', 'L₂', 'L₃', 'L₄'],
  plane: ['π₁', 'π₂', 'π₃', 'π₄'],
};

const EMPTY_SRC: Record<Kind, string> = { point: '(1, 1, 1)', vector: 'i + j + k', line: 'r = (0, 0, 0) + λ(1, 1, 1)', plane: 'x + y + z = 3' };

/** An object's equation or coordinates, for the label shown on hover or tap. */
function infoOf(p: Extract<Parsed, { ok: true }>): string {
  if (p.line) return `${p.obj.name}: ${cartesianLineText(p.line.a, p.line.b)}`;
  if (p.plane) return `${p.obj.name}: ${planeText(p.plane.n, p.plane.d)}`;
  return `${p.obj.name} ${ptText(p.v!)}`;
}

type Ok = Extract<Parsed, { ok: true }>;

function run(calc: CalcKind, x: Ok, y: Ok | undefined, z: Ok | undefined, names: [string, string, string]): CalcResult | null {
  const n2: [string, string] = [names[0], names[1]];
  switch (calc) {
    case 'meet-lines':
      return lineIntersection(x.line!, y!.line!, n2);
    case 'sd':
      return shortestDistance(x.line!, y!.line!, n2);
    case 'coplanar':
      return coplanar(x.line!, y!.line!, n2);
    case 'angle': {
      const dirA = x.line ? x.line.b : x.plane!.n;
      const dirB = y!.line ? y!.line.b : y!.plane!.n;
      const kind = x.line && y!.line ? 'lines' : x.plane && y!.plane ? 'planes' : 'line-plane';
      return kind === 'line-plane' && x.plane ? angleBetween(kind, dirB, dirA, [names[1], names[0]]) : angleBetween(kind, dirA, dirB, n2);
    }
    case 'point-plane':
      return pointPlane(x.v!, y!.plane!, n2);
    case 'point-line':
      return pointLine(x.v!, y!.line!, n2);
    case 'line-plane':
      return linePlane(x.line!, y!.plane!, n2);
    case 'plane-plane':
      return planesLine(x.plane!, y!.plane!, n2);
    case 'three-planes':
      return threePlanes(x.plane!, y!.plane!, z!.plane!, names);
    case 'parallel-planes':
      return parallelPlanes(x.plane!, y!.plane!, n2);
    case 'origin-plane':
      return originFoot(x.plane!, names[0]);
    case 'image-line':
      return imageInLine(x.v!, y!.line!, n2);
    case 'project':
      return projectLine(x.line!, y!.plane!, n2);
    case 'reflect-line':
      return reflectLine(x.line!, y!.plane!, n2);
    case 'plane-3pts':
      return planeThree(x.v!, y!.v!, z!.v!, names);
    case 'plane-point-line':
      return planePointLine(x.v!, y!.line!, n2);
    case 'plane-two-lines':
      return planeTwoLines(x.line!, y!.line!, n2);
    case 'plane-family':
      return planeFamily(x.plane!, y!.plane!, z!.v!, names);
    case 'plane-parallel':
      return planePointParallel(x.v!, y!.plane!, n2);
    case 'plane-perp2':
      return planePointPerp2(x.v!, y!.plane!, z!.plane!, names);
    case 'line-2pts':
      return lineTwoPoints(x.v!, y!.v!, n2);
    case 'line-parallel':
      return linePointParallel(x.v!, y!.line!, n2);
    case 'line-perp2':
      return linePointPerp2(x.v!, y!.line!, z!.line!, names);
    case 'line-perp-plane':
      return linePointPerpPlane(x.v!, y!.plane!, n2);
    case 'intercepts':
      return planeIntercepts(x.plane!, names[0]);
    case 'crossings':
      return lineCrossings(x.line!, names[0]);
    case 'dc':
      return directionCosines(x.line ? x.line.b : x.v!, names[0]);
    case 'vectors':
      return vectorBasics(x.v!, y!.v!, n2);
  }
  return null;
}

/** Picks the first suitable objects for a calculation, each different. */
function defaultsFor(c: CalcDef, parsed: Parsed[]): { a: string; b: string; c: string } {
  const used: string[] = [];
  const take = (kinds?: Kind[]) => {
    if (!kinds) return '';
    const p = parsed.find((x) => kinds.includes(x.obj.kind) && !used.includes(x.obj.name));
    if (p) used.push(p.obj.name);
    return p?.obj.name ?? '';
  };
  return { a: take(c.a), b: take(c.b), c: take(c.c) };
}

export function SpaceTool() {
  const [state, setState, reset] = useToolState<State>('lines-planes', () => DEFAULT, {
    read: (p) => {
      const raw = p.get('o');
      if (!raw) return null;
      try {
        const objs = (JSON.parse(raw) as [Kind, string, string, { h?: 1; c?: number; d?: number }?][]).map(([kind, name, src, st]) => ({ kind, name, src, hidden: st?.h === 1 || undefined, color: st?.c, dash: st?.d }));
        if (!objs.length || objs.length > 8) return null;
        const calc = CALCS.find((c) => c.id === p.get('calc'))?.id ?? 'sd';
        const cam = p.get('v')?.split(',').map(Number);
        return {
          objs,
          calc,
          a: p.get('a') ?? objs[0].name,
          b: p.get('b') ?? objs[1]?.name ?? '',
          c: p.get('c') ?? '',
          cam: cam && cam.length === 3 && cam.every(Number.isFinite) ? { az: cam[0], el: cam[1], zoom: cam[2], panX: 0, panY: 0 } : DEFAULT_CAM,
          labels: p.get('lab') !== '0',
          grid: p.get('grid') !== '0',
          move: p.get('mv') ?? '',
          t: Number(p.get('t')) || 0,
        };
      } catch {
        return null;
      }
    },
    write: (s) => ({
      o: JSON.stringify(
        s.objs.map((o) => {
          const st = { ...(o.hidden ? { h: 1 } : {}), ...(o.color !== undefined ? { c: o.color } : {}), ...(o.dash !== undefined ? { d: o.dash } : {}) };
          return Object.keys(st).length ? [o.kind, o.name, o.src, st] : [o.kind, o.name, o.src];
        }),
      ),
      calc: s.calc,
      a: s.a,
      b: s.b,
      c: s.c || null,
      v: `${Math.round(s.cam.az)},${Math.round(s.cam.el)},${s.cam.zoom.toFixed(2)}`,
      lab: s.labels ? null : '0',
      grid: s.grid ? null : '0',
      mv: s.move || null,
      t: s.move ? String(s.t) : null,
    }),
    valid: (v): v is State => typeof v === 'object' && v !== null && Array.isArray((v as State).objs),
  });
  const st: State = { ...DEFAULT, ...state };
  const view = useRef<ViewportHandle>(null);
  // The example on show, if the objects and the calculation are still one of them: read from the
  // state, so a reload or a link shows it too, and an edit lets it go.
  const example = EXAMPLES.find((x) => x.calc === st.calc && x.objs.length === st.objs.length && x.objs.every((o, i) => o.kind === st.objs[i].kind && o.name === st.objs[i].name && o.src === st.objs[i].src))?.title ?? '';
  const [measuring, setMeasuring] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const parsed = useMemo(() => st.objs.map(parseObj), [st.objs]);
  const byName = useMemo(() => new Map(parsed.map((p) => [p.obj.name, p])), [parsed]);
  const calcDef = CALCS.find((c) => c.id === st.calc)!;

  const result = useMemo((): CalcResult | { error: string } | null => {
    const A = byName.get(st.a);
    const B = calcDef.b ? byName.get(st.b) : undefined;
    const C = calcDef.c ? byName.get(st.c) : undefined;
    const want = 1 + (calcDef.b ? 1 : 0) + (calcDef.c ? 1 : 0);
    if (!A || (calcDef.b && !B) || (calcDef.c && !C)) return { error: `Choose ${want === 1 ? 'an object' : `${want} objects`} for this. Add the ones it needs with the buttons above.` };
    for (const X of [A, B, C]) if (X && !X.ok) return { error: `${X.obj.name}: ${X.error}` };
    const kinds = [calcDef.a, calcDef.b, calcDef.c];
    const objs = [A, B, C];
    for (let i = 0; i < 3; i++) if (kinds[i] && objs[i] && !kinds[i]!.includes(objs[i]!.obj.kind)) return { error: `This works on ${kinds.filter(Boolean).map((k) => k!.join(' or ')).join(', then ')}. Pick different objects.` };
    const names = [A, B, C].filter(Boolean).map((x) => x!.obj.name);
    if (new Set(names).size !== names.length) return { error: 'Pick different objects.' };
    return run(st.calc, A as Ok, B as Ok | undefined, C as Ok | undefined, [A.obj.name, B?.obj.name ?? '', C?.obj.name ?? '']);
  }, [st.a, st.b, st.c, st.calc, byName, calcDef]);

  // How each pair stands to each other, in a line each.
  const relations = useMemo(() => {
    const ok = parsed.filter((p): p is Ok => p.ok);
    const out: string[] = [];
    for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
      const r = relate(shapeOf(ok[i]), shapeOf(ok[j]), ok[i].obj.name, ok[j].obj.name);
      if (r) out.push(r);
    }
    return out;
  }, [parsed]);

  const moveLine = byName.get(st.move);
  const mover = moveLine && moveLine.ok && moveLine.line ? pointOnLine(moveLine.line, q(st.t.toFixed(2))) : null;

  const measured = useMemo(() => {
    if (picked.length < 2) return null;
    const [x, y] = picked.map((n) => byName.get(n));
    if (!x?.ok || !y?.ok) return null;
    return measure(shapeOf(x), shapeOf(y), x.obj.name, y.obj.name);
  }, [picked, byName]);

  const scene = useMemo((): Scene => {
    const pts: P3[] = [];
    const s: Scene = { lines: [], planes: [], points: [], vectors: [], marks: result && 'marks' in result ? result.marks : [], radius: 5, labels: st.labels, grid: st.grid, focus: picked };
    parsed.forEach((p, i) => {
      if (!p.ok || p.obj.hidden) return;
      const color = PENCIL[colorOf(p.obj, i)];
      const dash = DASH[dashOf(p.obj, i)];
      const info = infoOf(p);
      if (p.line) {
        s.lines.push({ a: nv(p.line.a), b: nv(p.line.b), label: p.obj.name, color, dash, info });
        pts.push(nv(p.line.a));
      } else if (p.plane) {
        s.planes.push({ n: nv(p.plane.n), d: p.plane.d.valueOf(), label: p.obj.name, color, dash, info });
        pts.push(nv(planeFoot(p.plane)));
      } else if (p.v && p.obj.kind === 'point') {
        s.points.push({ at: nv(p.v), label: `${p.obj.name}${ptLabel(p.v)}`, color, info });
        pts.push(nv(p.v));
      } else if (p.v) {
        s.vectors.push({ from: [0, 0, 0], v: nv(p.v), label: p.obj.name, color, dash, info });
        pts.push(nv(p.v));
      }
    });
    if (mover && moveLine?.ok) {
      const at = nv(mover);
      s.points.push({ at, label: `λ = ${lam(st.t)} ${ptLabel(mover)}`, color: 'accent', info: `On ${moveLine.obj.name} at λ = ${lam(st.t)}: ${ptText(mover)}`, ring: true });
      pts.push(at);
    }
    for (const m of s.marks) {
      if (m.kind === 'line' || m.kind === 'plane') continue;
      pts.push(m.at);
      if (m.to) pts.push(m.to);
    }
    s.radius = sceneRadius(pts);
    return s;
  }, [parsed, result, st.labels, st.grid, picked, mover, moveLine, st.t]);

  const setObj = (i: number, patch: Partial<Obj>) => setState((s) => ({ ...s, objs: s.objs.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));
  const addObj = (kind: Kind) =>
    setState((s) => {
      const used = new Set(s.objs.map((o) => o.name));
      const name = NEXT_NAME[kind].find((n) => !used.has(n)) ?? `${kind[0].toUpperCase()}${s.objs.length + 1}`;
      return { ...s, objs: [...s.objs, { kind, name, src: EMPTY_SRC[kind] }] };
    });
  const removeObj = (i: number) => setState((s) => ({ ...s, objs: s.objs.filter((_, j) => j !== i) }));

  const choices = (kinds: Kind[]) => parsed.filter((p) => kinds.includes(p.obj.kind));
  const onSettle = useCallback((cam: Camera) => setState((s) => ({ ...s, cam })), [setState]);
  const onTap = useCallback(
    (name: string | null) => {
      if (!measuring || !name) return;
      const base = name.replace(/\(.*$/, '');
      if (!byName.has(base)) return;
      setPicked((p) => (p.includes(base) ? p.filter((x) => x !== base) : [...p, base].slice(-2)));
    },
    [measuring, byName],
  );

  const fit = () => {
    const pts: P3[] = [];
    for (const p of parsed) {
      if (!p.ok || p.obj.hidden) continue;
      if (p.line) pts.push(nv(p.line.a), nv(pointOnLine(p.line, q(2))));
      else if (p.plane) pts.push(nv(planeFoot(p.plane)));
      else if (p.v) pts.push(nv(p.v));
    }
    for (const m of scene.marks) if (m.kind !== 'plane') pts.push(m.at);
    pts.push([0, 0, 0]);
    view.current?.fit(pts);
  };

  const download = () => {
    const url = view.current?.png();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `3d-${(result && 'title' in result ? result.title : 'view').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 50)}.png`;
    a.click();
  };

  const description = `${parsed.map((p, i) => `${p.obj.name}, a ${p.obj.kind}${p.obj.hidden ? ', hidden' : ` drawn ${PENCIL_NAME[colorOf(p.obj, i)]} and ${DASH_NAME[dashOf(p.obj, i)]}`}${p.ok ? '' : ' (not drawn: it can’t be read)'}`).join('; ')}. ${relations.join('. ')}${relations.length ? '. ' : ''}${result && 'answer' in result ? result.answer : ''}`;
  const pickers: { key: 'a' | 'b' | 'c'; kinds?: Kind[]; label: string }[] = [
    { key: 'a', kinds: calcDef.a, label: 'Of' },
    { key: 'b', kinds: calcDef.b, label: 'and' },
    { key: 'c', kinds: calcDef.c, label: 'and' },
  ];

  return (
    <div className="space-tool">
      <ToolBar
        onReset={() => {
          reset();
          setPicked([]);
          setMeasuring(false);
          view.current?.go('iso');
        }}
      >
        <label className="space-example">
          <span className="sr-only">Examples</span>
          <select
            className="field"
            value={example}
            onChange={(e) => {
              const ex = EXAMPLES.find((x) => x.title === e.target.value);
              if (!ex) return;
              const def = CALCS.find((c) => c.id === ex.calc)!;
              const pick = defaultsFor(def, ex.objs.map(parseObj));
              setPicked([]);
              setState((s) => ({ ...s, objs: ex.objs, calc: ex.calc, ...pick, move: '', t: 0 }));
            }}
          >
            <option value="" disabled>
              Examples
            </option>
            {EXAMPLES.map((x) => (
              <option key={x.title} value={x.title}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
      </ToolBar>

      <div className="tool-split space-split">
        <div className="space-stage">
          <Viewport ref={view} scene={scene} label={`3D view. ${description}`} initial={st.cam} onSettle={onSettle} onTap={onTap} />
          <div className="space-views" role="group" aria-label="View">
            {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
              <button key={k} type="button" className="btn btn-line" aria-pressed={angleNear(st.cam.az, VIEWS[k].az) && Math.abs(st.cam.el - VIEWS[k].el) < 0.5} onClick={() => view.current?.go(k)}>
                {VIEWS[k].label}
              </button>
            ))}
            <button type="button" className="btn btn-line" onClick={fit}>
              <Maximize2 size={15} aria-hidden /> Fit view
            </button>
            <button type="button" className="btn btn-line" onClick={download}>
              <Download size={15} aria-hidden /> Download picture
            </button>
          </div>
          <div className="space-toggles">
            <label className="check-row">
              <input type="checkbox" checked={st.labels} onChange={(e) => setState((s) => ({ ...s, labels: e.target.checked }))} /> Show labels
            </label>
            <label className="check-row">
              <input type="checkbox" checked={st.grid} onChange={(e) => setState((s) => ({ ...s, grid: e.target.checked }))} /> Show grid
            </label>
            <button
              type="button"
              className="btn btn-quiet"
              aria-pressed={measuring}
              onClick={() => {
                setMeasuring((m) => !m);
                setPicked([]);
              }}
            >
              <Ruler size={15} aria-hidden /> Measure
            </button>
          </div>
          {measuring && (
            <div className="space-measure" aria-live="polite">
              <p className="tool-note">{picked.length < 2 ? `Tap two objects in the view, or choose them here (${picked.length} of 2 chosen).` : (measured ?? 'Those can’t be measured.')}</p>
              <div className="space-measure-pick">
                {parsed
                  .filter((p) => p.ok)
                  .map((p) => (
                    <button key={p.obj.name} type="button" className="btn btn-line" aria-pressed={picked.includes(p.obj.name)} onClick={() => onTap(p.obj.name)}>
                      {p.obj.name}
                    </button>
                  ))}
              </div>
            </div>
          )}
          <p className="tool-note">Drag to turn; two fingers, Shift-drag or right-drag to move; scroll or pinch to zoom; double-click to reset. Hover over or tap anything to see its equation. With the view focused: arrows turn it, Shift and arrows move it, + and − zoom. A line drawn faint passes behind a plane.</p>
          <Describe>{description}</Describe>
        </div>

        <div className="space-panel">
          <section aria-labelledby="space-objs">
            <h2 id="space-objs" className="space-h">
              Objects
            </h2>
            <ol className="space-objs">
              {parsed.map((p, i) => (
                <ObjectRow key={i} p={p} index={i} onChange={(patch) => setObj(i, patch)} onRemove={() => removeObj(i)} />
              ))}
            </ol>
            {st.objs.length < 8 && (
              <div className="tool-actions">
                {(['point', 'vector', 'line', 'plane'] as Kind[]).map((k) => (
                  <button key={k} type="button" className="btn btn-quiet" onClick={() => addObj(k)}>
                    <Plus size={15} aria-hidden /> {k[0].toUpperCase() + k.slice(1)}
                  </button>
                ))}
              </div>
            )}
            {relations.length > 0 && (
              <ul className="space-relations" aria-label="How the objects relate" data-testid="relations">
                {relations.map((r) => (
                  <li key={r}>{r}.</li>
                ))}
              </ul>
            )}
          </section>

          <section className="tool-section" aria-labelledby="space-move">
            <h2 id="space-move" className="space-h">
              A point on a line
            </h2>
            <div className="space-move">
              <label>
                <span className="lbl">Line</span>
                <select className="field" value={st.move} onChange={(e) => setState((s) => ({ ...s, move: e.target.value }))}>
                  <option value="">None</option>
                  {choices(['line']).map((p) => (
                    <option key={p.obj.name} value={p.obj.name}>
                      {p.obj.name}
                    </option>
                  ))}
                </select>
              </label>
              {st.move && (
                <label className="space-slider">
                  <span className="lbl">λ = {lam(st.t)}</span>
                  <input type="range" min={-5} max={5} step={0.05} value={st.t} aria-valuetext={`λ = ${lam(st.t)}${mover ? `, at ${ptText(mover)}` : ''}`} onChange={(e) => setState((s) => ({ ...s, t: Number(e.target.value) }))} />
                </label>
              )}
            </div>
            {mover && (
              <p className="space-mover" aria-live="polite" data-testid="mover">
                At λ = {lam(st.t)}, the point is {ptText(mover)}.
              </p>
            )}
          </section>

          <section className="tool-section" aria-labelledby="space-calc">
            <h2 id="space-calc" className="space-h">
              Work out
            </h2>
            <label>
              <span className="sr-only">Calculation</span>
              <select
                className="field space-calc-select"
                value={st.calc}
                onChange={(e) => {
                  const c = CALCS.find((x) => x.id === e.target.value)!;
                  setState((s) => ({ ...s, calc: c.id, ...defaultsFor(c, parsed) }));
                }}
              >
                {GROUPS.map((g) => (
                  <optgroup key={g} label={g}>
                    {CALCS.filter((c) => c.group === g).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                        {c.beyond ? ' (beyond the syllabus)' : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {calcDef.beyond && <BeyondSyllabus />}
            <div className="space-pick">
              {pickers
                .filter((x) => x.kinds)
                .map((x) => (
                  <label key={x.key}>
                    <span className="lbl">{x.label}</span>
                    <select className="field" value={st[x.key]} onChange={(e) => setState((s) => ({ ...s, [x.key]: e.target.value }))}>
                      <option value="">Choose</option>
                      {choices(x.kinds!).map((p) => (
                        <option key={p.obj.name} value={p.obj.name}>
                          {p.obj.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
            </div>
            {result && 'error' in result ? (
              <p className="tool-note">{result.error}</p>
            ) : result ? (
              <div className="space-result" aria-live="polite">
                <p className="space-answer">{result.answer}</p>
                <WorkingLines steps={result.steps} />
                <div className="tool-actions">
                  <CopyWorking title={result.title} steps={result.steps} />
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}

function ptLabel(v: V): string {
  return `(${v.map((x) => (x.d === 1n ? String(x.valueOf()) : x.toFraction())).join(', ').replace(/-/g, '−')})`;
}

/** One object: its input, the error if it can't be read, and its other forms. */
function ObjectRow({ p, index, onChange, onRemove }: { p: Parsed; index: number; onChange: (patch: Partial<Obj>) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const ci = colorOf(p.obj, index);
  const di = dashOf(p.obj, index);
  const color = `var(--${PENCIL[ci]})`;
  return (
    <li className="space-obj" data-hidden={p.obj.hidden || undefined}>
      <div className="space-obj-head">
        <span className="space-swatch" style={{ color }} data-dash={DASH_NAME[di]} aria-hidden />
        <label className="space-obj-name" htmlFor={`space-src-${index}`}>
          {p.obj.name} <small>{p.obj.kind}</small>
        </label>
        <select className="field space-style" aria-label={`Colour of ${p.obj.name}`} value={ci} onChange={(e) => onChange({ color: Number(e.target.value) })}>
          {PENCIL_NAME.map((n, i) => (
            <option key={n} value={i}>
              {n}
            </option>
          ))}
        </select>
        {p.obj.kind !== 'point' && (
          <select className="field space-style" aria-label={`Line style of ${p.obj.name}`} value={di} onChange={(e) => onChange({ dash: Number(e.target.value) })}>
            {DASH_NAME.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="btn btn-quiet" aria-label={`${p.obj.hidden ? 'Show' : 'Hide'} ${p.obj.name}`} aria-pressed={!p.obj.hidden} onClick={() => onChange({ hidden: !p.obj.hidden || undefined })}>
          {p.obj.hidden ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
        </button>
        <button type="button" className="btn btn-quiet" aria-label={`Remove ${p.obj.name}`} onClick={onRemove}>
          <Trash2 size={15} aria-hidden />
        </button>
      </div>
      <input id={`space-src-${index}`} className="field num" value={p.obj.src} spellCheck={false} autoComplete="off" aria-invalid={!p.ok || undefined} onChange={(e) => onChange({ src: e.target.value })} />
      {!p.ok ? (
        <p className="tool-error">{p.error}</p>
      ) : (
        p.obj.kind !== 'point' &&
        p.obj.kind !== 'vector' && (
          <details className="space-forms" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
            <summary>Other forms</summary>
            {open && <Forms p={p} />}
          </details>
        )
      )}
    </li>
  );
}

function Forms({ p }: { p: Extract<Parsed, { ok: true }> }) {
  if (p.line) {
    const { a, b } = p.line;
    return (
      <dl className="space-forms-list">
        <dt>Vector form</dt>
        <dd className="math-host">
          <MathTex latex={`\\vec{r}=(${vecTex(a)})+\\lambda(${vecTex(b)})`} />
        </dd>
        <dt>Cartesian form</dt>
        <dd className="math-host">
          <MathTex latex={cartesianLineTex(a, b)} />
        </dd>
        <dt>Direction ratios</dt>
        <dd>{b.map((x) => x.toFraction()).join(', ').replace(/-/g, '−')}</dd>
      </dl>
    );
  }
  const pl = simplifyPlane(p.plane!);
  const n2 = norm2(pl.n);
  const sign = pl.d.s < 0n ? -1 : 1;
  const unitN = pl.n.map((x) => over(sign < 0 ? x.neg() : x, n2));
  const dist = over(pl.d.abs(), n2);
  const ints = intercepts(pl);
  return (
    <dl className="space-forms-list">
      <dt>Cartesian form</dt>
      <dd className="math-host">
        <MathTex latex={planeTex(pl.n, pl.d)} />
      </dd>
      <dt>Vector form</dt>
      <dd className="math-host">
        <MathTex latex={`\\vec{r}\\cdot(${vecTex(pl.n)})=${qTex(pl.d)}`} />
      </dd>
      <dt>Normal form</dt>
      <dd className="math-host">
        <MathTex latex={`\\vec{r}\\cdot\\left(${unitN.map((u, i) => `${i && !(u.c.s < 0n) ? '+' : ''}${surdTex(u)}${['\\hat{i}', '\\hat{j}', '\\hat{k}'][i]}`).join('')}\\right)=${surdTex(dist)}`} />
      </dd>
      <dt>Distance from O</dt>
      <dd className="math-host">
        <MathTex latex={surdTex(dist)} />
      </dd>
      <dt>Intercept form</dt>
      <dd className="math-host">{ints.every(Boolean) ? <MathTex latex={ints.map((c, i) => `\\frac{${'xyz'[i]}}{${qTex(c!)}}`).join('+') + '=1'} /> : isZ(pl.d) ? 'Passes through O: no intercept form.' : 'Parallel to an axis: no intercept on it.'}</dd>
      <dt>|n|</dt>
      <dd className="math-host">
        <MathTex latex={surdTex(sqrtQ(n2))} />
      </dd>
    </dl>
  );
}

export default SpaceTool;
