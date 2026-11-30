// The 3D lines and planes viewer: type objects in any ISC form, see them in space, and work out
// distances, angles, feet, images and intersections, each drawn in the view.
import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { useToolState } from '../shared/state';
import { Describe, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines } from '../shared/Working';
import { angleBetween, coplanar, directionCosines, linePlane, planesLine, pointLine, pointPlane, shortestDistance, vectorBasics, type CalcResult } from './calc';
import { cartesianLineTex, intercepts, isZ, norm2, nv, over, planeFoot, planeTex, qTex, sqrtQ, surdTex, vecTex, type Line, type Plane, type V } from './geom';
import { InputError, parseLine, parsePlane, parseVector, simplifyPlane } from './parse';
import { sceneRadius, VIEWS, type Camera, type P3, type Scene } from './view';
import { Viewport, type ViewportHandle } from './Viewport';
import './space.css';

type Kind = 'point' | 'vector' | 'line' | 'plane';

interface Obj {
  kind: Kind;
  name: string;
  src: string;
}

type CalcKind = 'dc' | 'angle' | 'sd' | 'coplanar' | 'point-plane' | 'point-line' | 'line-plane' | 'plane-plane' | 'vectors';

const CALCS: { id: CalcKind; label: string; a: Kind[]; b?: Kind[] }[] = [
  { id: 'sd', label: 'Shortest distance between two lines', a: ['line'], b: ['line'] },
  { id: 'coplanar', label: 'Are two lines coplanar?', a: ['line'], b: ['line'] },
  { id: 'angle', label: 'Angle between', a: ['line', 'plane'], b: ['line', 'plane'] },
  { id: 'point-plane', label: 'Point and plane: distance, foot, image', a: ['point'], b: ['plane'] },
  { id: 'point-line', label: 'Point and line: foot and distance', a: ['point'], b: ['line'] },
  { id: 'line-plane', label: 'Where a line meets a plane', a: ['line'], b: ['plane'] },
  { id: 'plane-plane', label: 'Line of intersection of two planes', a: ['plane'], b: ['plane'] },
  { id: 'dc', label: 'Direction ratios and cosines', a: ['line', 'vector'] },
  { id: 'vectors', label: 'Dot, cross, area and projection', a: ['vector'], b: ['vector'] },
];

interface State {
  objs: Obj[];
  calc: CalcKind;
  a: string;
  b: string;
  cam: Camera;
}

interface Example {
  title: string;
  objs: Obj[];
  calc: CalcKind;
}

export const EXAMPLES: Example[] = [
  { title: 'Two skew lines', calc: 'sd', objs: [{ kind: 'line', name: 'L₁', src: 'r = (i + 2j + k) + λ(i − j + k)' }, { kind: 'line', name: 'L₂', src: 'r = (2i − j − k) + μ(2i + j + 2k)' }] },
  { title: 'Two lines that meet', calc: 'sd', objs: [{ kind: 'line', name: 'L₁', src: '(x − 1)/2 = (y − 2)/3 = (z − 3)/4' }, { kind: 'line', name: 'L₂', src: '(x − 4)/5 = (y − 1)/2 = z/1' }] },
  { title: 'Parallel lines', calc: 'sd', objs: [{ kind: 'line', name: 'L₁', src: 'r = (i + 2j − 4k) + λ(2i + 3j + 6k)' }, { kind: 'line', name: 'L₂', src: 'r = (3i + 3j − 5k) + μ(2i + 3j + 6k)' }] },
  { title: 'Coplanar lines and their plane', calc: 'coplanar', objs: [{ kind: 'line', name: 'L₁', src: '(x + 3)/(−3) = (y − 1)/1 = (z − 5)/5' }, { kind: 'line', name: 'L₂', src: '(x + 1)/(−1) = (y − 2)/2 = (z − 5)/5' }] },
  { title: 'Image of a point in a plane', calc: 'point-plane', objs: [{ kind: 'point', name: 'P', src: '(1, 2, 3)' }, { kind: 'plane', name: 'π', src: 'x + 2y + 4z = 38' }] },
  { title: 'A line meeting a plane', calc: 'line-plane', objs: [{ kind: 'line', name: 'L', src: 'r = (2i − j + 2k) + λ(3i + 4j + 2k)' }, { kind: 'plane', name: 'π', src: 'r · (i − j + k) = 5' }] },
  { title: 'Angle between two planes', calc: 'angle', objs: [{ kind: 'plane', name: 'π₁', src: '2x + y − 2z = 5' }, { kind: 'plane', name: 'π₂', src: '3x − 6y − 2z = 7' }] },
  { title: 'Angle between a line and a plane', calc: 'angle', objs: [{ kind: 'line', name: 'L', src: '(x + 1)/2 = y/3 = (z − 3)/6' }, { kind: 'plane', name: 'π', src: '10x + 2y − 11z = 3' }] },
  { title: 'Foot of the perpendicular to a line', calc: 'point-line', objs: [{ kind: 'point', name: 'P', src: '(1, 6, 3)' }, { kind: 'line', name: 'L', src: 'x/1 = (y − 1)/2 = (z − 2)/3' }] },
  { title: 'Where two planes meet', calc: 'plane-plane', objs: [{ kind: 'plane', name: 'π₁', src: 'x + y + z = 1' }, { kind: 'plane', name: 'π₂', src: '2x + 3y + 4z = 5' }] },
  { title: 'Two vectors', calc: 'vectors', objs: [{ kind: 'vector', name: 'a', src: '2i − j + 3k' }, { kind: 'vector', name: 'b', src: 'i + 2j − k' }] },
];

const DEFAULT_CAM: Camera = { az: VIEWS.iso.az, el: VIEWS.iso.el, zoom: 1, panX: 0, panY: 0 };
const DEFAULT: State = { objs: EXAMPLES[0].objs, calc: 'sd', a: 'L₁', b: 'L₂', cam: DEFAULT_CAM };

const PENCIL = ['pencil-1', 'pencil-2', 'pencil-3', 'pencil-4'];
const DASH = [[], [8, 5], [2, 4], [10, 3, 2, 3]];
const DASH_NAME = ['solid', 'dashed', 'dotted', 'dash-dot'];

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

const NEXT_NAME: Record<Kind, string[]> = {
  point: ['P', 'Q', 'R', 'S', 'A', 'B'],
  vector: ['a', 'b', 'c', 'd'],
  line: ['L₁', 'L₂', 'L₃', 'L₄'],
  plane: ['π₁', 'π₂', 'π₃', 'π₄'],
};

const EMPTY_SRC: Record<Kind, string> = { point: '(1, 1, 1)', vector: 'i + j + k', line: 'r = (0, 0, 0) + λ(1, 1, 1)', plane: 'x + y + z = 3' };

export function SpaceTool() {
  const [state, setState, reset] = useToolState<State>('lines-planes', () => DEFAULT, {
    read: (p) => {
      const raw = p.get('o');
      if (!raw) return null;
      try {
        const objs = (JSON.parse(raw) as [Kind, string, string][]).map(([kind, name, src]) => ({ kind, name, src }));
        if (!objs.length || objs.length > 8) return null;
        const calc = CALCS.find((c) => c.id === p.get('calc'))?.id ?? 'sd';
        const cam = p.get('v')?.split(',').map(Number);
        return { objs, calc, a: p.get('a') ?? objs[0].name, b: p.get('b') ?? objs[1]?.name ?? '', cam: cam && cam.length === 3 && cam.every(Number.isFinite) ? { az: cam[0], el: cam[1], zoom: cam[2], panX: 0, panY: 0 } : DEFAULT_CAM };
      } catch {
        return null;
      }
    },
    write: (s) => ({ o: JSON.stringify(s.objs.map((o) => [o.kind, o.name, o.src])), calc: s.calc, a: s.a, b: s.b, v: `${Math.round(s.cam.az)},${Math.round(s.cam.el)},${s.cam.zoom.toFixed(2)}` }),
    valid: (v): v is State => typeof v === 'object' && v !== null && Array.isArray((v as State).objs),
  });
  const view = useRef<ViewportHandle>(null);
  const [example, setExample] = useState('');
  const parsed = useMemo(() => state.objs.map(parseObj), [state.objs]);
  const byName = useMemo(() => new Map(parsed.map((p) => [p.obj.name, p])), [parsed]);
  const calcDef = CALCS.find((c) => c.id === state.calc)!;

  const result = useMemo((): CalcResult | { error: string } | null => {
    const A = byName.get(state.a);
    const B = calcDef.b ? byName.get(state.b) : undefined;
    if (!A || (calcDef.b && !B)) return { error: `Choose ${calcDef.b ? 'two objects' : 'an object'} for this.` };
    if (!A.ok) return { error: `${A.obj.name}: ${A.error}` };
    if (B && !B.ok) return { error: `${B.obj.name}: ${B.error}` };
    if (!calcDef.a.includes(A.obj.kind) || (calcDef.b && B && !calcDef.b.includes(B.obj.kind))) return { error: `This works on ${calcDef.a.join(' or ')}${calcDef.b ? ` and ${calcDef.b.join(' or ')}` : ''}. Pick different objects.` };
    if (B && A.obj.name === B.obj.name) return { error: 'Pick two different objects.' };
    const names: [string, string] = [A.obj.name, B?.obj.name ?? ''];
    const a = A as Extract<Parsed, { ok: true }>;
    const b = B as Extract<Parsed, { ok: true }> | undefined;
    switch (state.calc) {
      case 'sd':
        return shortestDistance(a.line!, b!.line!, names);
      case 'coplanar':
        return coplanar(a.line!, b!.line!, names);
      case 'angle': {
        const dirA = a.line ? a.line.b : a.plane!.n;
        const dirB = b!.line ? b!.line.b : b!.plane!.n;
        const kind = a.line && b!.line ? 'lines' : a.plane && b!.plane ? 'planes' : 'line-plane';
        return kind === 'line-plane' && a.plane ? angleBetween(kind, dirB, dirA, [names[1], names[0]]) : angleBetween(kind, dirA, dirB, names);
      }
      case 'point-plane':
        return pointPlane(a.v!, b!.plane!, names);
      case 'point-line':
        return pointLine(a.v!, b!.line!, names);
      case 'line-plane':
        return linePlane(a.line!, b!.plane!, names);
      case 'plane-plane':
        return planesLine(a.plane!, b!.plane!, names);
      case 'dc':
        return directionCosines(a.line ? a.line.b : a.v!, names[0]);
      case 'vectors':
        return vectorBasics(a.v!, b!.v!, names);
    }
    return null;
  }, [state.a, state.b, state.calc, byName, calcDef]);

  const scene = useMemo((): Scene => {
    const pts: P3[] = [];
    const s: Scene = { lines: [], planes: [], points: [], vectors: [], marks: result && 'marks' in result ? result.marks : [], radius: 5 };
    parsed.forEach((p, i) => {
      if (!p.ok) return;
      const color = PENCIL[i % 4];
      const dash = DASH[(i + Math.floor(i / 4)) % 4];
      if (p.line) {
        s.lines.push({ a: nv(p.line.a), b: nv(p.line.b), label: p.obj.name, color, dash });
        pts.push(nv(p.line.a));
      } else if (p.plane) {
        s.planes.push({ n: nv(p.plane.n), d: p.plane.d.valueOf(), label: p.obj.name, color, dash });
        pts.push(nv(planeFoot(p.plane)));
      } else if (p.v && p.obj.kind === 'point') {
        s.points.push({ at: nv(p.v), label: `${p.obj.name}${ptLabel(p.v)}`, color });
        pts.push(nv(p.v));
      } else if (p.v) {
        s.vectors.push({ from: [0, 0, 0], v: nv(p.v), label: p.obj.name, color, dash });
        pts.push(nv(p.v));
      }
    });
    for (const m of s.marks) {
      pts.push(m.at);
      if (m.to) pts.push(m.to);
    }
    s.radius = sceneRadius(pts);
    return s;
    // Theme changes recolour through the canvas's own token reads.
  }, [parsed, result]);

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

  const description = `${parsed.map((p, i) => `${p.obj.name}, a ${p.obj.kind} drawn ${DASH_NAME[(i + Math.floor(i / 4)) % 4]}${p.ok ? '' : ' (not drawn: it can’t be read)'}`).join('; ')}. ${result && 'answer' in result ? result.answer : ''}`;

  return (
    <div className="space-tool">
      <ToolBar
        onReset={() => {
          reset();
          setExample('');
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
              setExample(e.target.value);
              if (ex) setState((s) => ({ ...s, objs: ex.objs, calc: ex.calc, a: ex.objs[0].name, b: ex.objs[1]?.name ?? '' }));
            }}
          >
            <option value="">Examples</option>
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
          <Viewport ref={view} scene={scene} label={`3D view. ${description}`} initial={state.cam} onSettle={onSettle} />
          <div className="space-views" role="group" aria-label="View from">
            {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
              <button key={k} type="button" className="btn btn-line" onClick={() => view.current?.go(k)}>
                {VIEWS[k].label}
              </button>
            ))}
          </div>
          <p className="tool-note">Drag to turn; two fingers, Shift-drag or right-drag to move; scroll or pinch to zoom. With the view focused: arrows turn it, Shift and arrows move it, + and − zoom. A line drawn faint passes behind a plane.</p>
          <Describe>{description}</Describe>
        </div>

        <div className="space-panel">
          <section aria-labelledby="space-objs">
            <h2 id="space-objs" className="space-h">
              Objects
            </h2>
            <ol className="space-objs">
              {parsed.map((p, i) => (
                <ObjectRow key={i} p={p} index={i} onChange={(src) => setObj(i, { src })} onRemove={() => removeObj(i)} />
              ))}
            </ol>
            {state.objs.length < 8 && (
              <div className="tool-actions">
                {(['point', 'vector', 'line', 'plane'] as Kind[]).map((k) => (
                  <button key={k} type="button" className="btn btn-quiet" onClick={() => addObj(k)}>
                    <Plus size={15} aria-hidden /> {k[0].toUpperCase() + k.slice(1)}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="tool-section" aria-labelledby="space-calc">
            <h2 id="space-calc" className="space-h">
              Work out
            </h2>
            <label>
              <span className="sr-only">Calculation</span>
              <select
                className="field"
                value={state.calc}
                onChange={(e) => {
                  const c = CALCS.find((x) => x.id === e.target.value)!;
                  const a = choices(c.a)[0]?.obj.name ?? '';
                  const b = c.b ? choices(c.b).find((x) => x.obj.name !== a)?.obj.name ?? '' : '';
                  setState((s) => ({ ...s, calc: c.id, a, b }));
                }}
              >
                {CALCS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-pick">
              <label>
                <span className="lbl">Of</span>
                <select className="field" value={state.a} onChange={(e) => setState((s) => ({ ...s, a: e.target.value }))}>
                  {choices(calcDef.a).map((p) => (
                    <option key={p.obj.name} value={p.obj.name}>
                      {p.obj.name}
                    </option>
                  ))}
                </select>
              </label>
              {calcDef.b && (
                <label>
                  <span className="lbl">and</span>
                  <select className="field" value={state.b} onChange={(e) => setState((s) => ({ ...s, b: e.target.value }))}>
                    {choices(calcDef.b).map((p) => (
                      <option key={p.obj.name} value={p.obj.name}>
                        {p.obj.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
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
function ObjectRow({ p, index, onChange, onRemove }: { p: Parsed; index: number; onChange: (src: string) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const color = `var(--${PENCIL[index % 4]})`;
  return (
    <li className="space-obj">
      <div className="space-obj-head">
        <span className="space-swatch" style={{ color }} data-dash={DASH_NAME[(index + Math.floor(index / 4)) % 4]} aria-hidden />
        <label className="space-obj-name" htmlFor={`space-src-${index}`}>
          {p.obj.name} <small>{p.obj.kind}</small>
        </label>
        <button type="button" className="btn btn-quiet" aria-label={`Remove ${p.obj.name}`} onClick={onRemove}>
          <Trash2 size={15} aria-hidden />
        </button>
      </div>
      <input id={`space-src-${index}`} className="field num" value={p.obj.src} spellCheck={false} autoComplete="off" aria-invalid={!p.ok || undefined} onChange={(e) => onChange(e.target.value)} />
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
