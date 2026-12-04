// Vernier caliper and screw gauge (v11): the Class XI practical's two measuring instruments. Two tabs, each
// with Learn (step by step, with the working), Practice (a random object and zero error; each step the
// student types is checked) and Exam (an ISC-style observation table, marked). Everything is worked in whole
// micrometres (src/sims/calc/measure.ts), and the drawing reads the same numbers, so what is seen is what is marked.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Lightbulb, Shuffle, X } from 'lucide-react';
import {
  areaPercentError,
  clampGap,
  cmText,
  decimalsFor,
  mmText,
  parseMm,
  parseWhole,
  screwLC,
  screwRead,
  screwSetup,
  screwZero,
  SCREW_OBJECTS,
  sigFigsOf,
  sigText,
  sphereVolumeCm3,
  touching,
  turnScrew,
  vernierLC,
  vernierRead,
  vernierSetup,
  vernierZero,
  VERNIER_OBJECTS,
  type ScrewN,
  type ScrewObject,
  type ScrewPitch,
  type VernierN,
  type VernierObject,
} from '../calc/measure';
import { ShowWorking, SimFrame, type Preset, type WorkingBlock } from '../kit/Frame';
import { useSimState, type SimSetter } from '../kit/state';
import { Choice, Readouts, Toggle } from '../lib/ui';
import { ScrewFigure, ScrewLens, ScrewZeroDiagram, VernierFigure, VernierLens, VernierZeroDiagram } from './MeasureFigures';
import './measure.css';

const SPEC = {
  defaults: { tab: 'vernier', mode: 'learn', vn: '10', vobj: 'sphere', vin: true, vg: 19400, vze: 'none', vz: 3, sp: '0.5', sn: '50', sobj: 'wire', sin: true, st: 820, slag: 0, sze: 'none', sz: 4, seed: 1, ex: 0, hint: false, lens: 0 },
  choices: { tab: ['vernier', 'screw'], mode: ['learn', 'practice', 'exam'], vn: ['10', '20', '50'], vobj: ['sphere', 'cylinder', 'ring', 'beaker'], vze: ['none', 'positive', 'negative'], sp: ['0.5', '1'], sn: ['50', '100'], sobj: ['wire', 'sheet'], sze: ['none', 'positive', 'negative'] },
  limits: { vg: [0, 75000] as const, vz: [1, 49] as const, st: [-1000, 4000] as const, slag: [0, 3] as const, sz: [1, 49] as const, seed: [1, 99999] as const, ex: [0, 3] as const, lens: [0, 50] as const },
};
type State = typeof SPEC.defaults;

const VERNIER_MAX = 75_000;
const SCREW_MAX = 4_000;
/** The screw's play, in divisions of the circular scale. */
const PLAY = 3;

/* ---------- The two instruments, worked out from the state ---------- */

function vernierModel(s: State) {
  const n = Number(s.vn) as VernierN;
  const lc = vernierLC(n);
  const setup = s.mode === 'learn' ? null : vernierSetup(s.seed, n, s.mode === 'exam' ? 'sphere' : undefined);
  const object = (setup?.object ?? s.vobj) as VernierObject;
  const info = VERNIER_OBJECTS[object];
  const size = setup ? (s.mode === 'exam' ? setup.places[s.ex] : setup.size) : info.learn;
  const zero = setup ? setup.zero : s.vze === 'none' ? 0 : (s.vze === 'positive' ? 1 : -1) * Math.min(s.vz, n - 1) * lc;
  const body = s.vin ? { jaws: info.jaws, size } : null;
  const gap = clampGap(s.vg, lc, body, VERNIER_MAX);
  const R = gap + zero;
  const read = vernierRead(R, n);
  const places = decimalsFor(lc);
  return { n, lc, setup, object, info, size, zero, body, gap, R, read, places, zr: vernierZero(zero, n), closed: touching(gap, body), observed: read.msr * 1000 + read.vsc * lc };
}

function screwModel(s: State) {
  const pitch = (s.sp === '1' ? 1000 : 500) as ScrewPitch;
  const n = Number(s.sn) as ScrewN;
  const lc = screwLC(pitch, n);
  const setup = s.mode === 'learn' ? null : screwSetup(s.seed, pitch, n, s.mode === 'exam' ? 'wire' : undefined);
  const object = (setup?.object ?? s.sobj) as ScrewObject;
  const info = SCREW_OBJECTS[object];
  const size = setup ? (s.mode === 'exam' ? setup.places[s.ex] : setup.size) : info.learn;
  const zero = setup ? setup.zero : s.sze === 'none' ? 0 : (s.sze === 'positive' ? 1 : -1) * Math.min(s.sz, n - 1) * lc;
  const lag = Math.min(PLAY, Math.max(0, Math.round(s.slag))) * lc;
  const floor = (s.sin ? size : 0) + zero;
  const t = Math.min(SCREW_MAX + zero, Math.max(Math.round(s.st / lc) * lc, floor + lag));
  const gap = t - lag - zero;
  const read = screwRead(t, pitch, n);
  const places = decimalsFor(lc);
  return { pitch, n, lc, setup, object, info, size, zero, lag, t, gap, read, places, zr: screwZero(zero, pitch, n), closed: lag === 0 && t === floor, observed: t };
}

type VModel = ReturnType<typeof vernierModel>;
type SModel = ReturnType<typeof screwModel>;

const mm = (um: number, places: number) => `${mmText(um, places)} mm`;
const signed = (um: number, places: number) => (um > 0 ? `+${mmText(um, places)}` : mmText(um, places));
const lcText = (lc: number) => mmText(lc, decimalsFor(lc));
/** A value in LaTeX, with a true minus. */
const tx = (s: string) => s.replace(/−/g, '-');

/* ---------- Working ---------- */

function vernierWorking(m: VModel, full: boolean): WorkingBlock[] {
  const { n, lc, places } = m;
  const blocks: WorkingBlock[] = [
    {
      heading: 'Least count',
      steps: [
        { say: `${n} vernier divisions are as long as ${n - 1} main-scale divisions:` },
        { tex: `${n}\\ \\text{VSD}=${n - 1}\\ \\text{MSD}\\ \\Rightarrow\\ 1\\ \\text{VSD}=\\frac{${n - 1}}{${n}}\\ \\text{mm}` },
        { tex: `\\text{LC}=1\\ \\text{MSD}-1\\ \\text{VSD}=1-\\frac{${n - 1}}{${n}}=\\frac{1}{${n}}\\ \\text{mm}=${lcText(lc)}\\ \\text{mm}`, result: true },
        { say: 'Or: the value of 1 MSD divided by the number of vernier divisions:' },
        { tex: `\\text{LC}=\\frac{1\\ \\text{mm}}{${n}}=${lcText(lc)}\\ \\text{mm}=${cmText(lc, decimalsFor(lc))}\\ \\text{cm}` },
      ],
    },
  ];
  if (!full) return blocks;
  const z = m.zr;
  blocks.push({
    heading: 'Zero error',
    steps:
      z.side === 'none'
        ? [{ say: 'With the jaws closed, the vernier zero is on the main zero: no zero error.' }]
        : z.side === 'positive'
          ? [{ say: `With the jaws closed, the vernier zero is right of the main zero and division ${z.coinciding} coincides: a positive zero error.` }, { tex: `\\text{zero error}=+${z.coinciding}\\times${lcText(lc)}=${tx(signed(z.value, places))}\\ \\text{mm}`, result: true }]
          : [{ say: `With the jaws closed, the vernier zero is left of the main zero and division ${z.coinciding} coincides: a negative zero error.` }, { tex: `\\text{zero error}=-(${n}-${z.coinciding})\\times${lcText(lc)}=${tx(signed(z.value, places))}\\ \\text{mm}`, result: true }],
  });
  const { msr, vsc } = m.read;
  blocks.push({
    heading: `Reading the ${m.info.measure}`,
    steps: [
      { say: `The vernier zero is just past the ${msr} mm mark, and vernier division ${vsc} lines up with a main-scale mark.` },
      { tex: `\\text{reading}=\\text{MSR}+\\text{VSC}\\times\\text{LC}=${tx(String(msr))}+${vsc}\\times${lcText(lc)}=${tx(mmText(m.observed, places))}\\ \\text{mm}`, result: true },
      { say: 'Corrected for the zero error, with its sign:' },
      { tex: `\\text{corrected}=\\text{observed}-\\text{zero error}=${tx(mmText(m.observed, places))}-(${tx(signed(m.zero, places))})=${tx(mmText(m.observed - m.zero, places))}\\ \\text{mm}`, result: true },
    ],
  });
  return blocks;
}

function screwWorking(m: SModel, full: boolean): WorkingBlock[] {
  const { pitch, n, lc, places } = m;
  const blocks: WorkingBlock[] = [
    {
      heading: 'Pitch and least count',
      steps: [
        { say: `Five full turns of the thimble move its edge ${mmText(5 * pitch, 1)} mm along the sleeve:` },
        { tex: `\\text{pitch}=\\frac{\\text{distance moved}}{\\text{number of rotations}}=\\frac{${mmText(5 * pitch, 1)}\\ \\text{mm}}{5}=${mmText(pitch, 1)}\\ \\text{mm}` },
        { tex: `\\text{LC}=\\frac{\\text{pitch}}{\\text{circular-scale divisions}}=\\frac{${mmText(pitch, 1)}}{${n}}=${lcText(lc)}\\ \\text{mm}`, result: true },
      ],
    },
  ];
  if (!full) return blocks;
  const z = m.zr;
  blocks.push({
    heading: 'Zero error',
    steps:
      z.side === 'none'
        ? [{ say: 'With the faces touching, the circular zero is on the reference line: no zero error.' }]
        : z.side === 'positive'
          ? [{ say: `With the faces touching, the circular zero is below the reference line, with division ${z.onLine} on it: a positive zero error.` }, { tex: `\\text{zero error}=+${z.onLine}\\times${lcText(lc)}=${tx(signed(z.value, places))}\\ \\text{mm}`, result: true }]
          : [{ say: `With the faces touching, the circular zero is above the reference line, with division ${z.onLine} on it: a negative zero error.` }, { tex: `\\text{zero error}=-(${n}-${z.onLine})\\times${lcText(lc)}=${tx(signed(z.value, places))}\\ \\text{mm}`, result: true }],
  });
  const { psr, csr } = m.read;
  blocks.push({
    heading: `Reading the ${m.info.measure}`,
    steps: [
      ...(m.lag > 0 ? [{ say: `The thimble was last turned back, so ${m.lag / lc} division${m.lag / lc === 1 ? '' : 's'} of play (backlash) are not yet taken up: this reading is ${mm(m.lag, places)} more than the gap. Close onto the object again before reading.` }] : []),
      { say: `The last mark the thimble uncovers is ${mmText(psr, 1)} mm, and circular division ${csr} is on the reference line.` },
      { tex: `\\text{reading}=\\text{PSR}+\\text{CSR}\\times\\text{LC}=${tx(mmText(psr, 1))}+${csr}\\times${lcText(lc)}=${tx(mmText(m.observed, places))}\\ \\text{mm}`, result: true },
      { tex: `\\text{corrected}=\\text{observed}-\\text{zero error}=${tx(mmText(m.observed, places))}-(${tx(signed(m.zero, places))})=${tx(mmText(m.observed - m.zero, places))}\\ \\text{mm}`, result: true },
    ],
  });
  return blocks;
}

/* ---------- Set-ups worth trying (Learn) ---------- */

const VERNIER_PRESETS: Preset<State>[] = [
  { id: 'pos', label: 'Positive zero error', note: 'Jaws closed, nothing between them: the vernier zero sits right of the main zero. Read it as +n × LC.', values: { tab: 'vernier', vin: false, vg: 0, vze: 'positive', vz: 3 } },
  { id: 'neg', label: 'Negative zero error', note: 'Jaws closed: the vernier zero sits left of the main zero. Read it as −(N − n) × LC.', values: { tab: 'vernier', vin: false, vg: 0, vze: 'negative', vz: 3 } },
  { id: 'ring', label: 'Inside a ring', note: 'The upper jaws open inside the ring until they touch its inner wall: the reading is its inner diameter.', values: { tab: 'vernier', vobj: 'ring', vin: true, vg: 75000 } },
  { id: 'beaker', label: 'Depth of a beaker', note: 'The beam rests on the rim and the depth rod reaches the bottom: the reading is the depth.', values: { tab: 'vernier', vobj: 'beaker', vin: true, vg: 75000 } },
  { id: 'fine', label: '50 divisions', note: 'A 50-division vernier reads to 0.02 mm: use the magnifier to find the one line that meets a mark.', values: { tab: 'vernier', vn: '50', vobj: 'sphere', vin: true, vg: 0 } },
];

const SCREW_PRESETS: Preset<State>[] = [
  { id: 'pos', label: 'Positive zero error', note: 'Faces touching: the circular zero is below the reference line. Read it as +n × LC.', values: { tab: 'screw', sin: false, st: -1000, slag: 0, sze: 'positive', sz: 4 } },
  { id: 'neg', label: 'Negative zero error', note: 'Faces touching: the circular zero is above the reference line. Read it as −(N − n) × LC.', values: { tab: 'screw', sin: false, st: -1000, slag: 0, sze: 'negative', sz: 4 } },
  { id: 'backlash', label: 'Backlash', note: 'Turned back after closing: the thimble has moved 3 divisions but the spindle has not, so the scales read 3 divisions too much. Always close onto the object, turning one way.', values: { tab: 'screw', sobj: 'wire', sin: true, sze: 'none', st: 850, slag: 3 } },
  { id: 'sheet', label: 'Thin sheet', note: 'The same reading, PSR + CSR × LC, gives the thickness of a sheet.', values: { tab: 'screw', sobj: 'sheet', sin: true, st: 0, slag: 0 } },
];

/* ---------- The tool ---------- */

export function Vernier() {
  const [s, set, reset] = useSimState('vernier', SPEC);
  const tabId = useId();
  const vernier = s.tab === 'vernier';
  const vm = useMemo(() => vernierModel(s), [s]);
  const sm = useMemo(() => screwModel(s), [s]);
  const learn = s.mode === 'learn';
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = (i + 1) % 2;
    set({ tab: next === 0 ? 'vernier' : 'screw' });
    tabs.current[next]?.focus();
    e.preventDefault();
  };
  // The working shows only what has been checked in Practice and Exam.
  const [shown, setShown] = useState(false);
  useEffect(() => setShown(false), [s.mode, s.seed, s.tab, s.vn, s.sp, s.sn]);
  const full = learn || shown;
  return (
    <SimFrame
      id="vernier"
      state={s}
      set={set}
      reset={reset}
      presets={learn ? (vernier ? VERNIER_PRESETS : SCREW_PRESETS) : undefined}
      controls={
        <>
          <div className="measure-tabs" role="tablist" aria-label="Instrument">
            {(['vernier', 'screw'] as const).map((t, i) => (
              <button
                key={t}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${tabId}-${t}`}
                aria-selected={s.tab === t}
                aria-controls={`${tabId}-panel`}
                tabIndex={s.tab === t ? 0 : -1}
                onKeyDown={(e) => onTabKey(e, i)}
                onClick={() => set({ tab: t })}
              >
                {t === 'vernier' ? 'Vernier caliper' : 'Screw gauge'}
              </button>
            ))}
          </div>
          <Choice label="Mode" value={s.mode} onChange={(mode) => set({ mode, ex: 0, hint: false })} options={[{ id: 'learn', label: 'Learn' }, { id: 'practice', label: 'Practice' }, { id: 'exam', label: 'Exam' }]} />
          {vernier ? <VernierControls s={s} set={set} m={vm} /> : <ScrewControls s={s} set={set} m={sm} />}
        </>
      }
      below={
        <div id={`${tabId}-panel`} role="tabpanel" aria-labelledby={`${tabId}-${s.tab}`} className="measure-below">
          {s.mode === 'learn' && (vernier ? <VernierSteps m={vm} /> : <ScrewSteps m={sm} />)}
          {s.mode === 'practice' && <Practice key={`${s.tab}-${s.seed}-${s.vn}-${s.sp}-${s.sn}`} kind={s.tab as 'vernier' | 'screw'} set={set} vm={vm} sm={sm} onChecked={() => setShown(true)} hinted={s.hint} />}
          {s.mode === 'exam' && <Exam key={`${s.tab}-${s.seed}-${s.vn}-${s.sp}-${s.sn}`} kind={s.tab as 'vernier' | 'screw'} s={s} set={set} vm={vm} sm={sm} onMarked={() => setShown(true)} />}
          <details className="measure-explain">
            <summary>Positive and negative zero error</summary>
            {vernier ? <VernierZeroDiagram /> : <ScrewZeroDiagram />}
            <p className="tool-note">Corrected reading = observed reading − zero error, with the zero error's sign. A negative zero error is added.</p>
          </details>
          <ShowWorking title={vernier ? 'Vernier caliper' : 'Screw gauge'} blocks={vernier ? vernierWorking(vm, full) : screwWorking(sm, full)} note={full ? undefined : 'The rest of the working appears once your answers are checked.'} />
        </div>
      }
    >
      {vernier ? <VernierStage s={s} set={set} m={vm} /> : <ScrewStage s={s} set={set} m={sm} />}
    </SimFrame>
  );
}

export default Vernier;

/* ---------- Vernier: controls, drawing, steps ---------- */

function VernierControls({ s, set, m }: { s: State; set: SimSetter<State>; m: VModel }) {
  const learn = s.mode === 'learn';
  const close = () => set({ vg: m.body && m.body.jaws !== 'outer' ? VERNIER_MAX : 0 });
  return (
    <>
      <Choice label="Vernier divisions" value={s.vn} onChange={(vn) => set({ vn, lens: 0 })} options={[{ id: '10', label: '10 (0.1 mm)' }, { id: '20', label: '20 (0.05 mm)' }, { id: '50', label: '50 (0.02 mm)' }]} />
      {learn && (
        <Choice
          label="Object"
          value={s.vobj}
          onChange={(vobj) => set({ vobj, vin: true, vg: VERNIER_OBJECTS[vobj as VernierObject].jaws === 'outer' ? 0 : VERNIER_MAX })}
          options={(['sphere', 'cylinder', 'ring', 'beaker'] as const).map((id) => ({ id, label: VERNIER_OBJECTS[id].name.replace(/ \(.*\)/, '') }))}
        />
      )}
      {!learn && <p className="tool-note">{s.mode === 'exam' ? `Experiment 1: the diameter of a sphere (a pendulum bob), read at four places.` : `Your object: a ${m.info.name.toLowerCase()}. Measure its ${m.info.measure}.`}</p>}
      <div className="measure-buttons">
        <button type="button" className="btn btn-line" onClick={() => set({ vin: !s.vin, vg: !s.vin && m.info.jaws === 'outer' ? Math.max(s.vg, m.size + 5_000) : s.vg })}>
          {s.vin ? 'Take the object out' : 'Put the object in'}
        </button>
        <button type="button" className="btn btn-line" onClick={close}>
          {m.body ? 'Close on the object' : 'Close the jaws'}
        </button>
      </div>
      {learn && (
        <>
          <Choice label="Zero error" value={s.vze} onChange={(vze) => set({ vze })} options={[{ id: 'none', label: 'None' }, { id: 'positive', label: 'Positive' }, { id: 'negative', label: 'Negative' }]} />
          {s.vze !== 'none' && <ExactDivisions label="Zero error, in divisions" value={Math.min(s.vz, m.n - 1)} max={m.n - 1} onChange={(vz) => set({ vz })} onRandom={() => set({ vz: 1 + Math.floor(Math.random() * (m.n - 1)) })} />}
        </>
      )}
      {s.mode !== 'exam' && <Toggle label={<><Lightbulb size={15} aria-hidden /> Hint: mark the line that coincides</>} checked={s.hint} onChange={(hint) => set({ hint })} />}
      {learn && (
        <Readouts
          items={[
            ['Least count', `${lcText(m.lc)} mm`],
            ['Main scale reading', `${mmText(m.read.msr * 1000, 0)} mm`],
            ['Vernier division that coincides', String(m.read.vsc)],
            ['Observed reading', mm(m.observed, m.places)],
            ['Zero error', `${signed(m.zero, m.places)} mm`],
            ['Corrected reading', mm(m.observed - m.zero, m.places)],
          ]}
        />
      )}
    </>
  );
}

function VernierStage({ s, set, m }: { s: State; set: SimSetter<State>; m: VModel }) {
  const hint = s.hint && s.mode !== 'exam' ? m.read.vsc : null;
  const lensLine = hint ?? Math.min(s.lens, m.n);
  const lc = m.lc;
  const zoom = { 10: 30, 20: 50, 50: 80 }[m.n];
  const label = `A vernier caliper with a ${m.n}-division vernier${m.body ? `, its ${m.info.jaws === 'outer' ? 'jaws' : m.info.jaws === 'inner' ? 'upper jaws' : 'depth rod'} ${m.closed ? 'touching' : 'not yet touching'} the ${m.object}` : ', with nothing between the jaws'}. Read the scales in the magnifier below.`;
  const valueText = s.mode === 'learn' ? `Reading ${mm(m.observed, m.places)}` : m.closed ? (m.body ? 'Closed on the object' : 'Jaws closed') : 'Open';
  return (
    <div className="measure-stage">
      <VernierFigure view={{ n: m.n, R: m.R, gap: m.gap, object: m.object, size: m.size, inJaws: s.vin, hint }} onGap={(g) => set({ vg: clampGap(g, lc, m.body, VERNIER_MAX) })} label={label} valueText={valueText} max={VERNIER_MAX} />
      <p className="measure-help">Drag the sliding jaw, or focus it and use the arrow keys (Shift for whole millimetres).</p>
      <div className="measure-lenses" role="group" aria-label="Magnifier">
        <VernierLens n={m.n} R={m.R} centre={m.R} zoom={30} hint={hint} title="At the vernier zero" lastLine={3} />
        <div>
          <VernierLens n={m.n} R={m.R} centre={m.R + lensLine * (m.n - 1) * lc} zoom={zoom} hint={hint} title={hint != null ? `Division ${hint} coincides` : `Along the vernier, at division ${lensLine}`} />
          <div className="measure-lens-move">
            <button type="button" className="btn btn-quiet" aria-label="Move the magnifier left" disabled={hint != null || lensLine <= 0} onClick={() => set({ lens: Math.max(0, lensLine - 1) })}>
              <ChevronLeft size={18} aria-hidden />
            </button>
            <input type="range" min={0} max={m.n} value={lensLine} disabled={hint != null} aria-label="Magnifier along the vernier, at division" onChange={(e) => set({ lens: Number(e.target.value) })} />
            <button type="button" className="btn btn-quiet" aria-label="Move the magnifier right" disabled={hint != null || lensLine >= m.n} onClick={() => set({ lens: Math.min(m.n, lensLine + 1) })}>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Step({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="measure-step" data-done={done || undefined}>
      <span className="measure-step-mark" aria-hidden="true">
        {done ? <Check size={14} /> : null}
      </span>
      <div>{children}</div>
    </li>
  );
}

function VernierSteps({ m }: { m: VModel }) {
  const zeroRead = !m.body && m.closed;
  const onObject = Boolean(m.body) && m.closed;
  return (
    <section className="measure-steps" aria-labelledby="vernier-steps">
      <h2 id="vernier-steps" className="tool-subhead">
        Step by step
      </h2>
      <ol>
        <Step done>
          <b>Least count.</b> {m.n} VSD = {m.n - 1} MSD, so LC = 1 MSD − 1 VSD = 1 mm/{m.n} = {lcText(m.lc)} mm.
        </Step>
        <Step done={zeroRead}>
          <b>Zero error.</b> Take the object out and close the jaws.{' '}
          {zeroRead
            ? m.zr.side === 'none'
              ? 'The zeros line up: no zero error.'
              : m.zr.side === 'positive'
                ? `The vernier zero is right of the main zero and division ${m.zr.coinciding} coincides: +${m.zr.coinciding} × ${lcText(m.lc)} = ${signed(m.zero, m.places)} mm.`
                : `The vernier zero is left of the main zero and division ${m.zr.coinciding} coincides: −(${m.n} − ${m.zr.coinciding}) × ${lcText(m.lc)} = ${signed(m.zero, m.places)} mm.`
            : ''}
        </Step>
        <Step done={onObject}>
          <b>Close on the object.</b> Put it in and bring the {m.info.jaws === 'outer' ? 'jaws' : m.info.jaws === 'inner' ? 'upper jaws out' : 'depth rod'} {m.info.jaws === 'outer' ? 'in' : ''} until {m.info.jaws === 'depth' ? 'it touches the bottom' : 'they just touch'}.
        </Step>
        <Step done={onObject}>
          <b>Read.</b> MSR: the last mark before the vernier zero, {m.read.msr} mm. VSC: the vernier line that meets a main-scale mark, {m.read.vsc}. Reading = {m.read.msr} + {m.read.vsc} × {lcText(m.lc)} = {mm(m.observed, m.places)}.
        </Step>
        <Step done={onObject}>
          <b>Correct it.</b> Corrected = observed − zero error = {mmText(m.observed, m.places)} − ({signed(m.zero, m.places)}) = {mm(m.observed - m.zero, m.places)}
          {onObject ? `, the ${m.info.measure} of the ${m.object}.` : '.'}
        </Step>
      </ol>
    </section>
  );
}

/* ---------- Screw gauge: controls, drawing, steps ---------- */

function ScrewControls({ s, set, m }: { s: State; set: SimSetter<State>; m: SModel }) {
  const learn = s.mode === 'learn';
  const turn = (target: number) => {
    const next = turnScrew({ t: m.t, lag: m.lag }, target, { lc: m.lc, zero: m.zero, size: s.sin ? m.size : null, play: PLAY, max: SCREW_MAX });
    set({ st: next.t, slag: next.lag / m.lc });
  };
  return (
    <>
      <Choice label="Pitch" value={s.sp} onChange={(sp) => set({ sp })} options={[{ id: '0.5', label: '0.5 mm' }, { id: '1', label: '1 mm' }]} />
      <Choice label="Circular-scale divisions" value={s.sn} onChange={(sn) => set({ sn })} options={[{ id: '50', label: '50' }, { id: '100', label: '100' }]} />
      {learn && <Choice label="Object" value={s.sobj} onChange={(sobj) => set({ sobj, sin: true })} options={(['wire', 'sheet'] as const).map((id) => ({ id, label: SCREW_OBJECTS[id].name }))} />}
      {!learn && <p className="tool-note">{s.mode === 'exam' ? 'Experiment 2: the diameter of a wire, read at four places, and the percentage error in its cross-section.' : `Your object: a ${m.info.name.toLowerCase()}. Measure its ${m.info.measure}.`}</p>}
      <div className="measure-buttons">
        <button type="button" className="btn btn-solid" onClick={() => turn(m.t - m.pitch)}>
          Ratchet: close one turn
        </button>
        <button type="button" className="btn btn-line" onClick={() => turn(m.t + m.pitch)}>
          Open one turn
        </button>
        <button type="button" className="btn btn-line" onClick={() => set({ sin: !s.sin, st: !s.sin ? Math.max(m.t, m.size + m.zero + 2 * m.pitch) : m.t })}>
          {s.sin ? 'Take the object out' : 'Put the object in'}
        </button>
      </div>
      <p className="tool-note measure-backlash">
        <b>Backlash:</b> the thread has a little play, so after you turn back the thimble moves before the spindle does. Always close onto the object turning one way, with the ratchet.
      </p>
      {m.closed && (
        <p className="measure-status" role="status">
          The ratchet clicks: the spindle is on the {s.sin ? m.object : 'anvil'}.
        </p>
      )}
      {m.lag > 0 && (
        <p className="measure-status measure-warn" role="status">
          Backlash: {m.lag / m.lc} division{m.lag / m.lc === 1 ? '' : 's'} of play not taken up. The scales read more than the gap.
        </p>
      )}
      {learn && (
        <>
          <Choice label="Zero error" value={s.sze} onChange={(sze) => set({ sze })} options={[{ id: 'none', label: 'None' }, { id: 'positive', label: 'Positive' }, { id: 'negative', label: 'Negative' }]} />
          {s.sze !== 'none' && <ExactDivisions label="Zero error, in divisions" value={Math.min(s.sz, m.n - 1)} max={Math.min(m.n - 1, 20)} onChange={(sz) => set({ sz })} onRandom={() => set({ sz: 1 + Math.floor(Math.random() * 10) })} />}
        </>
      )}
      {s.mode !== 'exam' && <Toggle label={<><Lightbulb size={15} aria-hidden /> Hint: mark the division on the line</>} checked={s.hint} onChange={(hint) => set({ hint })} />}
      {learn && (
        <Readouts
          items={[
            ['Pitch', `${mmText(m.pitch, 1)} mm`],
            ['Least count', `${lcText(m.lc)} mm`],
            ['Pitch scale reading', `${mmText(m.read.psr, 1)} mm`],
            ['Circular division on the line', String(m.read.csr)],
            ['Observed reading', mm(m.observed, m.places)],
            ['Zero error', `${signed(m.zero, m.places)} mm`],
            ['Corrected reading', mm(m.observed - m.zero, m.places)],
          ]}
        />
      )}
    </>
  );
}

function ScrewStage({ s, set, m }: { s: State; set: SimSetter<State>; m: SModel }) {
  const turn = (target: number) => {
    const next = turnScrew({ t: m.t, lag: m.lag }, target, { lc: m.lc, zero: m.zero, size: s.sin ? m.size : null, play: PLAY, max: SCREW_MAX });
    set({ st: next.t, slag: next.lag / m.lc });
  };
  const hint = s.hint && s.mode !== 'exam';
  const label = `A screw gauge, pitch ${mmText(m.pitch, 1)} mm with ${m.n} circular divisions${s.sin ? `, ${m.closed ? 'closed on' : 'open around'} a ${m.object}` : ', with nothing between the faces'}. Read the scales in the magnifier below.`;
  const valueText = s.mode === 'learn' ? `Reading ${mm(m.observed, m.places)}` : m.closed ? 'Closed' : 'Open';
  return (
    <div className="measure-stage">
      <ScrewFigure view={{ pitch: m.pitch, n: m.n, t: m.t, gap: m.gap, object: m.object, size: m.size, inJaws: s.sin, hint }} onTurn={turn} label={label} valueText={valueText} />
      <p className="measure-help">Drag the thimble's lines up or down, or focus it and use the arrow keys (Page Up and Page Down for a whole turn).</p>
      <div className="measure-lenses" role="group" aria-label="Magnifier">
        <ScrewLens pitch={m.pitch} n={m.n} t={m.t} hint={hint} />
      </div>
    </div>
  );
}

function ScrewSteps({ m }: { m: SModel }) {
  const zeroRead = !m.setup && m.closed && m.gap === 0;
  const onObject = m.closed && m.gap > 0;
  return (
    <section className="measure-steps" aria-labelledby="screw-steps">
      <h2 id="screw-steps" className="tool-subhead">
        Step by step
      </h2>
      <ol>
        <Step done>
          <b>Pitch and least count.</b> Five turns move the thimble {mmText(5 * m.pitch, 1)} mm, so the pitch is {mmText(m.pitch, 1)} mm, and LC = pitch/{m.n} = {lcText(m.lc)} mm.
        </Step>
        <Step done={zeroRead}>
          <b>Zero error.</b> Take the object out and close with the ratchet until it clicks.{' '}
          {zeroRead
            ? m.zr.side === 'none'
              ? 'The circular zero is on the line: no zero error.'
              : m.zr.side === 'positive'
                ? `The circular zero is below the line, division ${m.zr.onLine} on it: +${m.zr.onLine} × ${lcText(m.lc)} = ${signed(m.zero, m.places)} mm.`
                : `The circular zero is above the line, division ${m.zr.onLine} on it: −(${m.n} − ${m.zr.onLine}) × ${lcText(m.lc)} = ${signed(m.zero, m.places)} mm.`
            : ''}
        </Step>
        <Step done={onObject}>
          <b>Close on the object.</b> Put it between the anvil and spindle, and close with the ratchet, always turning the same way.
        </Step>
        <Step done={onObject}>
          <b>Read.</b> PSR: the last mark uncovered, {mmText(m.read.psr, 1)} mm. CSR: the division on the line, {m.read.csr}. Reading = {mmText(m.read.psr, 1)} + {m.read.csr} × {lcText(m.lc)} = {mm(m.observed, m.places)}.
        </Step>
        <Step done={onObject}>
          <b>Correct it.</b> Corrected = {mmText(m.observed, m.places)} − ({signed(m.zero, m.places)}) = {mm(m.observed - m.zero, m.places)}.
        </Step>
      </ol>
    </section>
  );
}

/** A number of divisions, typed or stepped, with "Random". */
function ExactDivisions({ label, value, max, onChange, onRandom }: { label: string; value: number; max: number; onChange: (v: number) => void; onRandom: () => void }) {
  const id = useId();
  return (
    <div className="measure-divisions">
      <label htmlFor={id} className="lbl">
        {label}
      </label>
      <div className="measure-divisions-row">
        <input id={id} className="field num" type="number" min={1} max={max} step={1} value={value} onChange={(e) => onChange(Math.max(1, Math.min(max, Math.round(Number(e.target.value) || 1))))} />
        <button type="button" className="btn btn-line" onClick={onRandom}>
          <Shuffle size={15} aria-hidden /> Random
        </button>
      </div>
    </div>
  );
}

/* ---------- Practice: each step typed and checked ---------- */

interface Verdict {
  ok: boolean;
  text: string;
}

function Practice({ kind, set, vm, sm, onChecked, hinted }: { kind: 'vernier' | 'screw'; set: SimSetter<State>; vm: VModel; sm: SModel; onChecked: () => void; hinted: boolean }) {
  const v = kind === 'vernier';
  const m = v ? vm : sm;
  const [answers, setAnswers] = useState({ zero: '', main: '', div: '', final: '' });
  const [verdicts, setVerdicts] = useState<Record<string, Verdict> | null>(null);
  const places = m.places;
  const lc = m.lc;
  const expectedMain = v ? vm.read.msr * 1000 : sm.read.psr;
  const expectedDiv = v ? vm.read.vsc : sm.read.csr;
  const closedOnObject = v ? Boolean(vm.body) && vm.closed : sm.closed && sm.gap > 0;
  const check = () => {
    const out: Record<string, Verdict> = {};
    const z = parseMm(answers.zero);
    out.zero = !z
      ? { ok: false, text: 'Zero error: write it in mm, with its sign (for example −0.30).' }
      : z.um === m.zero
        ? { ok: true, text: `Zero error: right, ${signed(m.zero, places)} mm.` }
        : z.um === -m.zero && m.zero !== 0
          ? { ok: false, text: `Zero error: the size is right but the sign is wrong. ${v ? (m.zero > 0 ? 'The vernier zero is right of the main zero' : 'The vernier zero is left of the main zero') : m.zero > 0 ? 'The circular zero is below the reference line' : 'The circular zero is above the reference line'}, so it is ${m.zero > 0 ? 'positive' : 'negative'}.` }
          : { ok: false, text: `Zero error: not ${answers.zero.trim()}. Take the object out, close ${v ? 'the jaws' : 'with the ratchet'}, and read it again.` };
    if (!closedOnObject) {
      out.main = { ok: false, text: `Close ${v ? 'the jaws' : 'the screw'} on the object first: the reading is taken touching it.` };
    } else {
      const mainTyped = parseMm(answers.main);
      out.main = !mainTyped
        ? { ok: false, text: `${v ? 'Main scale reading' : 'Pitch scale reading'}: write it in mm.` }
        : mainTyped.um === expectedMain
          ? { ok: true, text: `${v ? 'Main scale reading' : 'Pitch scale reading'}: right, ${mmText(expectedMain, v ? 0 : 1)} mm.` }
          : { ok: false, text: v ? `Main scale reading: the vernier zero is just past the ${vm.read.msr} mm mark, so MSR = ${vm.read.msr} mm.` : `Pitch scale reading: the last mark the thimble uncovers is ${mmText(sm.read.psr, 1)} mm${sm.pitch === 500 ? ' (count the half-millimetre marks below the line too)' : ''}.` };
      const d = parseWhole(answers.div);
      out.div =
        d == null
          ? { ok: false, text: `${v ? 'Coinciding division' : 'Circular division'}: write a whole number.` }
          : d === expectedDiv
            ? { ok: true, text: `${v ? 'Coinciding division' : 'Circular division'}: right, ${expectedDiv}.` }
            : { ok: false, text: v ? `Coinciding division: not ${d}. Line ${expectedDiv} is the one that meets a main-scale mark; look along the vernier with the magnifier.` : `Circular division: not ${d}. Division ${expectedDiv} is on the reference line.` };
    }
    const f = parseMm(answers.final);
    const expected = m.observed - m.zero;
    if (!f) out.final = { ok: false, text: 'Corrected reading: write it in mm.' };
    else if (f.um === expected && f.places === places) out.final = { ok: true, text: `Corrected reading: right, ${mm(expected, places)}.` };
    else if (f.um === expected) out.final = { ok: false, text: `Corrected reading: the value is right, but write it to the least count: ${mm(expected, places)}.` };
    else {
      // Which step went wrong: work it from their own parts.
      const theirMain = parseMm(answers.main)?.um;
      const theirDiv = parseWhole(answers.div);
      const theirZero = parseMm(answers.zero)?.um;
      const fromTheirs = theirMain != null && theirDiv != null && theirZero != null ? theirMain + theirDiv * lc - theirZero : null;
      if (f.um === m.observed + m.zero && m.zero !== 0) out.final = { ok: false, text: `Corrected reading: you added the zero error. Subtract it, with its sign: ${mmText(m.observed, places)} − (${signed(m.zero, places)}) = ${mm(expected, places)}.` };
      else if (f.um === m.observed && m.zero !== 0) out.final = { ok: false, text: `Corrected reading: that is the observed reading. Now subtract the zero error: ${mm(expected, places)}.` };
      else if (fromTheirs != null && f.um === fromTheirs) out.final = { ok: false, text: `Corrected reading: your sum is right for your parts, so the slip is in an earlier step above. It should be ${mm(expected, places)}.` };
      else out.final = { ok: false, text: `Corrected reading: ${v ? 'MSR + VSC × LC' : 'PSR + CSR × LC'} − zero error = ${mm(expected, places)}.` };
    }
    setVerdicts(out);
    onChecked();
  };
  const field = (key: keyof typeof answers, label: string, unit: string, inputMode: 'decimal' | 'numeric' = 'decimal') => (
    <div className="measure-answer">
      <label htmlFor={`pr-${key}`}>{label}</label>
      <div className="measure-answer-row">
        <input id={`pr-${key}`} className="field num" inputMode={inputMode} autoComplete="off" value={answers[key]} aria-invalid={verdicts?.[key] ? !verdicts[key].ok : undefined} aria-describedby={verdicts?.[key] ? `pr-${key}-v` : undefined} onChange={(e) => setAnswers((a) => ({ ...a, [key]: e.target.value }))} />
        {unit && <span className="measure-unit">{unit}</span>}
      </div>
      {verdicts?.[key] && (
        <p id={`pr-${key}-v`} className="measure-verdict" data-ok={verdicts[key].ok || undefined}>
          {verdicts[key].ok ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />} {verdicts[key].text}
        </p>
      )}
    </div>
  );
  const all = verdicts && Object.values(verdicts).every((x) => x.ok);
  return (
    <section className="measure-practice" aria-labelledby="practice-h">
      <h2 id="practice-h" className="tool-subhead">
        Practice: read it and type each step
      </h2>
      <p className="tool-note">Read the zero error first (object out, {v ? 'jaws closed' : 'ratchet closed'}), then close on the object and read it. Least count: {lcText(lc)} mm.</p>
      <div className="measure-answers">
        {field('zero', 'Zero error', 'mm')}
        {field('main', v ? 'Main scale reading (MSR)' : 'Pitch scale reading (PSR)', 'mm')}
        {field('div', v ? 'Vernier division that coincides (VSC)' : 'Circular division on the line (CSR)', '', 'numeric')}
        {field('final', 'Corrected reading', 'mm')}
      </div>
      <div className="measure-buttons">
        <button type="button" className="btn btn-solid" onClick={check}>
          Check
        </button>
      </div>
      <p className="measure-summary" role="status">
        {verdicts ? (all ? `All four right.${hinted ? ' (You used the hint.)' : ''} Try a new object.` : `${Object.values(verdicts).filter((x) => x.ok).length} of 4 right. The notes say which step to look at.`) : ''}
      </p>
      <NewObject set={set} />
    </section>
  );
}

/** A new random object and zero error: a new seed in the link. */
function NewObject({ set }: { set: SimSetter<State> }) {
  return (
    <button type="button" className="btn btn-line" onClick={() => set({ seed: 1 + Math.floor(Math.random() * 99_998), ex: 0, hint: false })}>
      <Shuffle size={15} aria-hidden /> New object
    </button>
  );
}

/* ---------- Exam: the observation table, marked ---------- */

interface Mark {
  ok: boolean;
  want: string;
}

function Exam({ kind, s, set, vm, sm, onMarked }: { kind: 'vernier' | 'screw'; s: State; set: SimSetter<State>; vm: VModel; sm: SModel; onMarked: () => void }) {
  const v = kind === 'vernier';
  const m = v ? vm : sm;
  const setup = m.setup!;
  const places = m.places;
  const lc = m.lc;
  const [rows, setRows] = useState(() => Array.from({ length: 4 }, () => ({ main: '', div: '', obs: '' })));
  const [summary, setSummary] = useState({ mean: '', zero: '', corrected: '', result: '' });
  const [marks, setMarks] = useState<Record<string, Mark> | null>(null);
  // Every place's reading, as the scales show it there.
  const expectedRows = setup.places.map((size) => {
    const reading = size + setup.zero;
    if (v) {
      const r = vernierRead(reading, vm.n);
      return { main: r.msr * 1000, mainText: String(r.msr), div: r.vsc, obs: reading };
    }
    const r = screwRead(reading, sm.pitch, sm.n);
    return { main: r.psr, mainText: mmText(r.psr, 1), div: r.csr, obs: reading };
  });
  const mean = expectedRows.reduce((a, r) => a + r.obs, 0) / 4;
  const corrected = mean - setup.zero;
  const resultValue = v ? sphereVolumeCm3(corrected) : areaPercentError(corrected, lc);
  const dFigures = sigFigsOf(mmText(corrected, places));
  const resultFigures = v ? dFigures : 3;
  const resultWant = sigText(resultValue, resultFigures);
  const mark = () => {
    const out: Record<string, Mark> = {};
    const mmCell = (key: string, typed: string, want: number) => {
      const p = parseMm(typed);
      out[key] = { ok: Boolean(p) && p!.um === want && p!.places === places, want: mmText(want, places) };
    };
    rows.forEach((row, i) => {
      const e = expectedRows[i];
      const p = parseMm(row.main);
      out[`r${i}-main`] = { ok: Boolean(p) && p!.um === e.main, want: e.mainText };
      out[`r${i}-div`] = { ok: parseWhole(row.div) === e.div, want: String(e.div) };
      mmCell(`r${i}-obs`, row.obs, e.obs);
    });
    mmCell('mean', summary.mean, mean);
    mmCell('zero', summary.zero, setup.zero);
    mmCell('corrected', summary.corrected, corrected);
    const typed = summary.result.trim().replace(',', '.').replace('−', '-');
    out.result = { ok: /^\d*\.?\d+$/.test(typed) && typed !== '' && sigFigsOf(typed) === resultFigures && sigText(Number(typed), resultFigures) === resultWant, want: resultWant };
    setMarks(out);
    onMarked();
  };
  const score = marks ? Object.values(marks).filter((x) => x.ok).length : 0;
  const total = 4 * 3 + 4;
  const cell = (key: string, value: string, onChange: (v: string) => void, label: string) => (
    <td>
      <input className="field num measure-cell" inputMode="decimal" autoComplete="off" aria-label={label} value={value} aria-invalid={marks?.[key] ? !marks[key].ok : undefined} onChange={(e) => onChange(e.target.value)} />
      {marks?.[key] && <MarkNote mark={marks[key]} />}
    </td>
  );
  const mainHead = v ? 'MSR (mm)' : 'PSR (mm)';
  const divHead = v ? 'VSC' : 'CSR';
  return (
    <section className="measure-exam" aria-labelledby="exam-h">
      <h2 id="exam-h" className="tool-subhead">
        Observations
      </h2>
      <p className="tool-note">
        Least count = {lcText(lc)} mm. Take each reading at its own place: choose the place, close on the {v ? 'sphere' : 'wire'} and record the scales. Record every value to the least count, with units at the head of each column.
      </p>
      <div className="measure-places" role="group" aria-label="Place on the object">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} type="button" className="btn btn-line" aria-pressed={s.ex === i} onClick={() => set({ ex: i })}>
            Reading {i + 1}
            {v ? (i % 2 ? ', turned 90°' : '') : i < 2 ? ', one end' : ', other end'}
          </button>
        ))}
      </div>
      <div className="measure-table-wrap" tabIndex={0} role="region" aria-label="Observation table">
        <table className="measure-table">
          <caption className="sr-only">Observation table</caption>
          <thead>
            <tr>
              <th scope="col">No.</th>
              <th scope="col">{mainHead}</th>
              <th scope="col">{divHead}</th>
              <th scope="col">Observed reading (mm)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} data-current={s.ex === i || undefined}>
                <th scope="row">{i + 1}</th>
                {cell(`r${i}-main`, row.main, (x) => setRows((r) => r.map((y, j) => (j === i ? { ...y, main: x } : y))), `Reading ${i + 1}: ${mainHead}`)}
                {cell(`r${i}-div`, row.div, (x) => setRows((r) => r.map((y, j) => (j === i ? { ...y, div: x } : y))), `Reading ${i + 1}: ${divHead}`)}
                {cell(`r${i}-obs`, row.obs, (x) => setRows((r) => r.map((y, j) => (j === i ? { ...y, obs: x } : y))), `Reading ${i + 1}: observed reading in mm`)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="measure-calc">
        <ExamLine label="Mean observed reading (mm)" k="mean" value={summary.mean} onChange={(x) => setSummary((y) => ({ ...y, mean: x }))} marks={marks} />
        <ExamLine label="Zero error, with its sign (mm)" k="zero" value={summary.zero} onChange={(x) => setSummary((y) => ({ ...y, zero: x }))} marks={marks} />
        <ExamLine label={`Corrected ${v ? 'diameter of the sphere' : 'diameter of the wire'}, d (mm)`} k="corrected" value={summary.corrected} onChange={(x) => setSummary((y) => ({ ...y, corrected: x }))} marks={marks} />
        <ExamLine
          label={v ? `Volume, V = πd³/6 (cm³), to ${resultFigures} significant figures, as d has` : 'Percentage error in the area, (ΔA/A) × 100 = 2 (LC/d) × 100 (%), to 3 significant figures'}
          k="result"
          value={summary.result}
          onChange={(x) => setSummary((y) => ({ ...y, result: x }))}
          marks={marks}
        />
      </dl>
      <div className="measure-buttons">
        <button type="button" className="btn btn-solid" onClick={mark}>
          Mark my table
        </button>
        <NewObject set={set} />
      </div>
      <p className="measure-summary" role="status">
        {marks ? `${score} of ${total} marks.${score === total ? ' Full marks.' : ' Each cell marked wrong shows the value it should be.'}` : ''}
      </p>
    </section>
  );
}

function MarkNote({ mark }: { mark: Mark }) {
  return (
    <span className="measure-mark" data-ok={mark.ok || undefined}>
      {mark.ok ? <Check size={13} aria-label="right" /> : <><X size={13} aria-label="wrong" /> {mark.want}</>}
    </span>
  );
}

function ExamLine({ label, k, value, onChange, marks }: { label: string; k: string; value: string; onChange: (v: string) => void; marks: Record<string, Mark> | null }) {
  const id = `exam-${k}`;
  return (
    <div className="measure-calc-row">
      <dt>
        <label htmlFor={id}>{label}</label>
      </dt>
      <dd>
        <input id={id} className="field num" inputMode="decimal" autoComplete="off" value={value} aria-invalid={marks?.[k] ? !marks[k].ok : undefined} onChange={(e) => onChange(e.target.value)} />
        {marks?.[k] && <MarkNote mark={marks[k]} />}
      </dd>
    </div>
  );
}
