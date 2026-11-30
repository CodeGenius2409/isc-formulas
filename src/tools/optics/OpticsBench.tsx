// The optics bench: lenses and mirrors on a centimetre scale, the principal rays, the image and its
// readouts live while anything is dragged, the u–v practical, the prism, and a few challenges.
import { Check, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { useSimQuestion } from '../../sims/lib/question-mode';
import { Choice } from '../../sims/lib/ui';
import { qNum, useToolState } from '../shared/state';
import { BeyondSyllabus, Describe, NumberBox, TabPanel, Tabs, ToolBar } from '../shared/ui';
import { CopyWorking, WorkingLines } from '../shared/Working';
import { BenchView, makeLive, useLive, type LiveStore } from './Bench';
import type { BenchState } from './draw';
import { combination, ELEMENT_NAMES, image, isLens, nature, objectZone, power, powerSteps, signedF, working, type ElementKind } from './physics';
import { Practical } from './Practical';
import { PrismPanel } from './Prism';
import './optics.css';

type Tab = 'bench' | 'practical' | 'prism' | 'challenges';

interface State extends BenchState {
  tab: Tab;
}

const DEFAULT: State = { tab: 'bench', kind: 'convex-lens', el: 70, f: 15, obj: 30, h: 3, second: 'none', el2: 90, f2: 20, rays: 'three' };

const KINDS: ElementKind[] = ['convex-lens', 'concave-lens', 'concave-mirror', 'convex-mirror', 'plane-mirror'];

const r1 = (x: number) => (Number.isFinite(x) ? String(Number(x.toFixed(2))).replace('-', '−') : '∞');

export function OpticsBench() {
  // A question from the bank can open the bench with its own values, and hides the answers until it's answered.
  const question = useSimQuestion();
  const [state, setState, reset] = useToolState<State>('optics', () => DEFAULT, {
    read: (p) => {
      const kind = KINDS.find((k) => k === p.get('el'));
      const u = qNum(p, 'u');
      const f = qNum(p, 'f');
      const mode = p.get('mode');
      if (!kind && u === null && f === null && !mode && !p.get('t')) return null;
      const k = kind ?? (f !== null && f < 0 ? 'concave-lens' : 'convex-lens');
      const el = qNum(p, 'x') ?? DEFAULT.el;
      const second = p.get('second') === 'convex-lens' || p.get('second') === 'concave-lens' ? (p.get('second') as BenchState['second']) : 'none';
      const tab = mode === 'practical' ? 'practical' : (['bench', 'practical', 'prism', 'challenges'] as Tab[]).find((t) => t === p.get('t')) ?? 'bench';
      return {
        ...DEFAULT,
        tab,
        kind: k,
        el,
        f: Math.abs(f ?? DEFAULT.f) || DEFAULT.f,
        obj: Math.max(0, el + (u ?? -(el - DEFAULT.obj))),
        h: qNum(p, 'h') ?? DEFAULT.h,
        second,
        f2: Math.abs(qNum(p, 'f2') ?? DEFAULT.f2) || DEFAULT.f2,
        el2: el + (qNum(p, 'd') ?? 20),
        rays: (['three', 'two', 'many'] as const).find((r) => r === p.get('rays')) ?? 'three',
      };
    },
    write: (s) => ({ t: s.tab === 'bench' ? null : s.tab, mode: null, el: s.kind, x: String(s.el), u: String(Number((s.obj - s.el).toFixed(1))), f: String(s.f), h: String(s.h), second: s.second === 'none' ? null : s.second, f2: s.second === 'none' ? null : String(s.f2), d: s.second === 'none' ? null : String(Number((s.el2 - s.el).toFixed(1))), rays: s.rays === 'three' ? null : s.rays }),
    valid: (v): v is State => typeof v === 'object' && v !== null && 'kind' in v && 'el' in v,
  });

  // A bank question's values: f and u, which the lens simulator used to take.
  const preset = question.preset;
  const initial = useMemo(() => (preset ? { ...state, kind: (preset.f ?? 15) < 0 ? ('concave-lens' as const) : ('convex-lens' as const), f: Math.abs(preset.f ?? 15), obj: Math.max(0, state.el + (preset.u ?? -40)) } : state), []); // eslint-disable-line react-hooks/exhaustive-deps
  const live = useMemo(() => makeLive(initial), []); // eslint-disable-line react-hooks/exhaustive-deps

  // The tool's state follows the bench when a drag ends, and the bench follows the tool's state
  // when it changes another way (a link, Reset, the saved state arriving).
  const last = useRef<BenchState>(initial);
  useEffect(() => {
    // Inside a question, the question's values stand: nothing saved may replace them.
    if (preset) return;
    const { tab: _t, ...bench } = state;
    void _t;
    const cur = live.get();
    if (JSON.stringify(bench) !== JSON.stringify(cur) && JSON.stringify(bench) !== JSON.stringify(last.current)) live.set(bench);
  }, [state, live, preset]);
  const commit = (s: BenchState) => {
    last.current = s;
    // A question's set-up isn't remembered as this device's own bench.
    if (!preset) setState((st) => ({ ...st, ...s }));
  };
  const set = (patch: Partial<BenchState>) => {
    const next = { ...live.get(), ...patch };
    live.set(next);
    commit(next);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'bench', label: 'Bench' },
    { id: 'practical', label: 'u–v experiment' },
    { id: 'prism', label: 'Prism' },
    { id: 'challenges', label: 'Challenges' },
  ];

  return (
    <div className="optics-tool">
      <ToolBar
        onReset={() => {
          reset();
          live.set(DEFAULT);
          last.current = DEFAULT;
        }}
      />
      {!question.hide && <Tabs idBase="optics" label="Optics" tabs={tabs} value={state.tab} onChange={(tab) => setState((s) => ({ ...s, tab }))} />}
      <TabPanel idBase="optics" tab={state.tab}>
        {(state.tab === 'bench' || question.hide) && <BenchTab live={live} commit={commit} set={set} hide={Boolean(question.hide)} />}
        {state.tab === 'practical' && !question.hide && <Practical />}
        {state.tab === 'prism' && !question.hide && <PrismPanel />}
        {state.tab === 'challenges' && !question.hide && <Challenges live={live} commit={commit} />}
      </TabPanel>
    </div>
  );
}

function describe(s: BenchState): string {
  const f = signedF(s.kind, s.f);
  const u = s.obj - s.el;
  const img = image(s.kind, u, f);
  const where = img.atInfinity ? 'at infinity' : `at v = ${img.v > 0 ? '+' : '−'}${Math.abs(img.v).toFixed(1)} cm`;
  const times = img.atInfinity ? '' : `, ${Math.abs(img.m).toFixed(2).replace(/\.?0+$/, '')}× ${Math.abs(img.m) >= 1 ? 'magnified' : 'diminished'}`.replace(' 1× magnified', ' same size');
  return `${ELEMENT_NAMES[s.kind]} of focal length ${s.f} cm, object ${Math.abs(u).toFixed(1)} cm in front of it. ${img.atInfinity ? 'The rays leave parallel: image at infinity.' : `Image is ${img.real ? 'real' : 'virtual'}, ${img.m < 0 ? 'inverted' : 'upright'}${times}, ${where}.`}`;
}

function BenchTab({ live, commit, set, hide }: { live: LiveStore; commit: (s: BenchState) => void; set: (p: Partial<BenchState>) => void; hide: boolean }) {
  const s = useLive(live);
  const lens = isLens(s.kind);
  return (
    <div className="tool-split optics-split">
      <div className="optics-stage">
        <BenchView live={live} onCommit={commit} label={`Optical bench. ${hide ? 'The image is hidden until you answer.' : describe(s)}`} />
        <Choice
          label="Rays"
          value={s.rays}
          onChange={(rays) => set({ rays })}
          options={[
            { id: 'three', label: 'All three rays' },
            { id: 'two', label: 'Two rays' },
            { id: 'many', label: 'Many rays' },
          ]}
        />
        <p className="tool-note">Drag the object, its tip, or the {lens ? 'lens' : 'mirror'}. Each is also a slider: Tab to it, then arrows move it 1 cm, Shift and an arrow 5 cm. Rays: 1 parallel to the axis, 2 through the {lens ? 'optical centre' : 'centre of curvature'}, 3 through the focus. Solid lines are real rays; dashed ones are where rays appear to come from.</p>
        {!hide && <Describe>{describe(s)}</Describe>}
      </div>
      <div className="optics-panel">
        <label className="lbl" htmlFor="optics-kind">
          Element
        </label>
        <select id="optics-kind" className="field" value={s.kind} onChange={(e) => set({ kind: e.target.value as ElementKind, second: isLens(e.target.value as ElementKind) ? s.second : 'none' })}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {ELEMENT_NAMES[k]}
            </option>
          ))}
        </select>
        <div className="optics-numbers">
          {s.kind !== 'plane-mirror' && <NumberBox label="Focal length, size" value={s.f} min={2} max={60} step={1} bigStep={5} places={1} unit="cm" onChange={(f) => set({ f })} />}
          <NumberBox label="Object at" value={s.obj} min={0} max={s.el - 0.5} step={1} bigStep={5} places={1} unit="cm" onChange={(obj) => set({ obj })} />
          <NumberBox label={lens ? 'Lens at' : 'Mirror at'} value={s.el} min={s.obj + 0.5} max={150} step={1} bigStep={5} places={1} unit="cm" onChange={(el) => set({ el })} />
          <NumberBox label="Object height" value={s.h} min={-9} max={9} step={0.5} bigStep={1} places={1} unit="cm" onChange={(h) => set({ h: h || 0.5 })} />
        </div>
        {s.kind !== 'plane-mirror' && (
          <input type="range" className="optics-range" aria-label="Focal length" min={2} max={60} step={1} value={s.f} onChange={(e) => set({ f: Number(e.target.value) })} />
        )}
        {lens && (
          <div className="optics-second">
            <label className="lbl" htmlFor="optics-second">
              A second lens
            </label>
            <select id="optics-second" className="field" value={s.second} onChange={(e) => set({ second: e.target.value as BenchState['second'], el2: Math.max(s.el2, s.el) })}>
              <option value="none">None</option>
              <option value="convex-lens">Convex lens</option>
              <option value="concave-lens">Concave lens</option>
            </select>
            {s.second !== 'none' && (
              <div className="optics-numbers">
                <NumberBox label="Its focal length, size" value={s.f2} min={2} max={80} step={1} bigStep={5} places={1} unit="cm" onChange={(f2) => set({ f2 })} />
                <NumberBox label="Gap between them" value={s.el2 - s.el} min={0} max={150 - s.el} step={1} bigStep={5} places={1} unit="cm" onChange={(d) => set({ el2: s.el + d })} />
              </div>
            )}
          </div>
        )}
        {hide ? <p className="readouts-hidden text-step--1 text-ink-2">Results are hidden until you’ve answered.</p> : <Readouts s={s} />}
      </div>
      {!hide && <BenchWorking s={s} />}
    </div>
  );
}

function Readouts({ s }: { s: BenchState }) {
  const f = signedF(s.kind, s.f);
  const u = s.obj - s.el;
  const img = image(s.kind, u, f);
  const lens = isLens(s.kind);
  const items: [string, string][] = [
    ['u', `${r1(u)} cm`],
    ['v', img.atInfinity ? '∞' : `${r1(img.v)} cm`],
    ['f', s.kind === 'plane-mirror' ? '∞' : `${r1(f)} cm`],
  ];
  if (!lens && s.kind !== 'plane-mirror') items.push(['R', `${r1(2 * f)} cm`]);
  items.push(['m', img.atInfinity ? '—' : r1(img.m)]);
  items.push(['Object', objectZone(s.kind, u, f)]);
  items.push(['Image', nature(img)]);
  if (lens) items.push(['Power P', `${r1(power(f))} D`]);
  if (lens && s.second !== 'none') {
    const f2 = s.second === 'convex-lens' ? s.f2 : -s.f2;
    const c = combination(f, f2, s.el2 - s.el);
    items.push([s.el2 - s.el < 1e-9 ? 'In contact: P = P₁ + P₂' : 'Combined', `F = ${r1(c.F)} cm, P = ${r1(c.P)} D`]);
  }
  return (
    <dl className="readouts optics-readouts" aria-live="polite">
      {items.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The value once it has stopped changing for a moment: a drag's end, not every step of it. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return settled;
}

function BenchWorking({ s }: { s: BenchState }) {
  // The working is set in KaTeX, which is slow to lay out. Typesetting it on every step of a drag
  // stole frames from the drag on a slow phone, so it follows once the drag pauses.
  const d = useDeferredValue(useSettled(s, 160));
  const f = signedF(d.kind, d.f);
  const u = d.obj - d.el;
  const steps = useMemo(() => {
    const w = working(d.kind, Number(u.toFixed(1)), f);
    if (isLens(d.kind)) w.push(...powerSteps(f));
    if (isLens(d.kind) && d.second !== 'none') w.push(...combination(f, d.second === 'convex-lens' ? d.f2 : -d.f2, d.el2 - d.el).steps);
    return w;
  }, [d.kind, u, f, d.second, d.f2, d.el2, d.el]);
  return (
    <details className="working optics-working" open>
      <summary>Show working</summary>
      <div className="working-body">
        <WorkingLines steps={steps} />
        <div className="tool-actions">
          <CopyWorking title={`${ELEMENT_NAMES[d.kind]}, f = ${f} cm, u = ${u.toFixed(1)} cm`} steps={steps} />
        </div>
      </div>
    </details>
  );
}

const CHALLENGES: { id: string; text: string; check: (s: BenchState) => boolean }[] = [
  { id: 'real2', text: 'Make a real image twice the size of the object.', check: (s) => ok(s, (img) => img.real && !img.atInfinity && Math.abs(Math.abs(img.m) - 2) <= 0.05) },
  { id: 'virtual-big', text: 'Make a virtual, upright, magnified image.', check: (s) => ok(s, (img) => !img.real && img.m > 1.02) },
  { id: 'same', text: 'Make a real image the same size as the object.', check: (s) => ok(s, (img) => img.real && !img.atInfinity && Math.abs(Math.abs(img.m) - 1) <= 0.03) },
  { id: 'infinity', text: 'Make the image form at infinity.', check: (s) => ok(s, (img) => img.atInfinity || Math.abs(img.v) > 2000) },
  { id: 'mirror-small', text: 'With a mirror, make a virtual image smaller than the object.', check: (s) => s.kind.endsWith('mirror') && ok(s, (img) => !img.real && Math.abs(img.m) < 0.98) },
  { id: 'concave-real-small', text: 'With a concave mirror, make a real, diminished image.', check: (s) => s.kind === 'concave-mirror' && ok(s, (img) => img.real && !img.atInfinity && Math.abs(img.m) < 0.98) },
];

function ok(s: BenchState, test: (img: ReturnType<typeof image>) => boolean): boolean {
  return test(image(s.kind, s.obj - s.el, signedF(s.kind, s.f)));
}

function Challenges({ live, commit }: { live: LiveStore; commit: (s: BenchState) => void }) {
  const [pick, setPick] = useState(CHALLENGES[0].id);
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const challenge = CHALLENGES.find((c) => c.id === pick)!;
  const s = useLive(live);
  useEffect(() => setVerdict(null), [pick]);
  return (
    <div className="tool-split optics-split">
      <div className="optics-stage">
        <BenchView live={live} onCommit={commit} label={`Optical bench. ${describe(s)}`} />
        <Describe>{describe(s)}</Describe>
      </div>
      <div className="optics-panel">
        <label className="lbl" htmlFor="optics-challenge">
          Challenge
        </label>
        <select id="optics-challenge" className="field" value={pick} onChange={(e) => setPick(e.target.value)}>
          {CHALLENGES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.text}
            </option>
          ))}
        </select>
        <p className="optics-challenge">{challenge.text}</p>
        <p className="tool-note">Change the element on the Bench tab if you need to; then drag the object and the {s.kind.endsWith('lens') ? 'lens' : 'mirror'} here.</p>
        <button type="button" className="btn btn-solid mt-2" onClick={() => setVerdict(challenge.check(s))}>
          Check my arrangement
        </button>
        {verdict !== null && (
          <p className={verdict ? 'tool-good mt-2' : 'tool-error mt-2'} role="status">
            {verdict ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
            {verdict ? 'Done. ' : 'Not yet. '}
            {describe(s).split('. ').slice(1).join('. ')}
          </p>
        )}
      </div>
    </div>
  );
}

export { BeyondSyllabus, MathTex };
export default OpticsBench;
