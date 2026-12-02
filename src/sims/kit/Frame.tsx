// What every simulator shares (v10): the bar with Copy link and Reset, "Try this" set-ups, the
// controls beside the drawing, "Show working" in ISC answer style, playback controls, and links to the
// book's sections and to practice.
import { BookMarked, Lightbulb, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { loadPrintedUnits, getSubject } from '../../data/book';
import type { ClassLevel, SubjectId } from '../../data/types';
import { useAsync } from '../../lib/hooks';
import { prefersReducedMotion } from '../../lib/motion';
import { href } from '../../lib/router';
import { toolById } from '../../tools/catalog';
import { ToolBar } from '../../tools/shared/ui';
import { CopyWorking, WorkingLines, type Step } from '../../tools/shared/Working';
import { useSimQuestion } from '../lib/question-mode';
import { ToolLayout } from '../lib/ui';
import { useClock, type SimClock } from './clock';
import type { SimState } from './state';
import './kit.css';

export type { Step };

export interface Preset<T> {
  id: string;
  label: string;
  /** One line on what to notice. */
  note: string;
  values: Partial<T>;
}

function same(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  return a === b;
}

export function matchesPreset<T extends SimState>(state: T, values: Partial<T>): boolean {
  return Object.entries(values).every(([k, v]) => same(state[k], v));
}

/** One-tap set-ups that show something worth seeing, each with a line saying what to notice. */
export function TryThis<T extends SimState>({ presets, state, onApply }: { presets: Preset<T>[]; state: T; onApply: (values: Partial<T>) => void }) {
  const active = presets.find((p) => matchesPreset(state, p.values));
  return (
    <div className="try-this">
      <div className="try-this-row" role="group" aria-label="Try this">
        <span className="try-this-label" aria-hidden="true">
          <Lightbulb size={15} aria-hidden /> Try this
        </span>
        {presets.map((p) => (
          <button key={p.id} type="button" className="btn btn-line try-this-btn" aria-pressed={active?.id === p.id} onClick={() => onApply(p.values)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="try-this-note" role="status">
        {active ? (
          <>
            <b>{active.label}:</b> {active.note}
          </>
        ) : null}
      </p>
    </div>
  );
}

export interface WorkingBlock {
  heading: string;
  steps: Step[];
}

/** The Settings choice for the simulators' working: "open" shows it from the start; otherwise it starts closed. */
export const WORKING_PREF_KEY = 'isc-sim-working';

function workingShownByDefault(): boolean {
  try {
    return localStorage.getItem(WORKING_PREF_KEY) === 'open';
  } catch {
    return false;
  }
}

/** "Show working": each result as an ISC answer sets it out, with one Copy working for all of it. */
export function ShowWorking({ title, blocks, note }: { title: string; blocks: WorkingBlock[]; note?: ReactNode }) {
  const { hide } = useSimQuestion();
  // The working is typeset afresh for each new value, which is slow next to the drawing. It is brought
  // up to date when there is time, so a slider dragged across its range keeps up with the finger; the
  // moment the drag stops, the working shows the values on screen.
  // Keyed by what it says, so a frame of the motion that leaves the working as it was costs nothing.
  // (A note written as JSX is fixed text in every simulator.)
  const said = [title, typeof note === 'string' ? note : '', ...blocks.flatMap((b) => [b.heading, ...b.steps.map((st) => `${st.say ?? ''}|${st.tex ?? ''}|${st.text ?? ''}|${st.result ? 1 : 0}`)])].join('\n');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const latest = useMemo(() => ({ title, blocks, note }), [said]);
  const view = useDeferredValue(latest);
  const body = useMemo(() => {
    const all = view.blocks.flatMap((b) => [{ say: `${b.heading}:` } as Step, ...b.steps]);
    return (
      <div className="working-body">
        {view.note && <p className="tool-note mb-2">{view.note}</p>}
        {view.blocks.map((b) => (
          <section key={b.heading} className="sim-working-block" aria-label={b.heading}>
            <h3 className="working-title">{b.heading}</h3>
            {/* Written out once, when the block appears: as a slider moves, the numbers just change (a drag never waits on the pen). */}
            <WorkingLines steps={b.steps} revealKey={b.heading} />
          </section>
        ))}
        <div className="mt-2">
          <CopyWorking title={view.title} steps={all} />
        </div>
      </div>
    );
  }, [view]);
  // Closed until opened, unless Settings says to show it from the start. Read once, so opening or closing
  // it on a tool is never undone by a redraw.
  const [startOpen] = useState(workingShownByDefault);
  if (hide) return null;
  return (
    <details className="working sim-working" open={startOpen}>
      <summary>
        <h2 className="sim-working-summary">Show working</h2>
      </summary>
      {body}
    </details>
  );
}

const SPEEDS = [0.25, 0.5, 1];

/**
 * Play, Pause, Restart, the speed and the time. Under reduced motion nothing plays: Step and the time
 * slider move it instead.
 */
export function AnimControls({ clock, label = 'Motion' }: { clock: SimClock; label?: string }) {
  const s = useClock(clock);
  const reduced = prefersReducedMotion();
  const atEnd = s.end != null && s.t >= s.end - 1e-9;
  return (
    <div className="anim-controls" role="group" aria-label={`${label} controls`}>
      {reduced ? (
        <>
          <button type="button" className="btn btn-line" disabled={s.t <= 1e-9} onClick={() => clock.step(-1)}>
            <SkipBack size={16} aria-hidden /> Step back
          </button>
          <button type="button" className="btn btn-line" disabled={atEnd} onClick={() => clock.step(1)}>
            <SkipForward size={16} aria-hidden /> Step
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-line anim-play" onClick={clock.toggle}>
            {s.playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {s.playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={clock.restart}>
            <RotateCcw size={16} aria-hidden /> Restart
          </button>
          <div className="seg anim-speed" role="group" aria-label="Speed">
            {SPEEDS.map((v) => (
              <button key={v} type="button" aria-pressed={s.speed === v} onClick={() => clock.setSpeed(v)}>
                {v}×
              </button>
            ))}
          </div>
        </>
      )}
      {s.end != null && (
        <input
          className="anim-time"
          type="range"
          aria-label="Time"
          min={0}
          max={s.end}
          step={Math.max(s.end / 400, 1e-4)}
          value={s.t}
          aria-valuetext={`${s.t.toFixed(2)} seconds`}
          onChange={(e) => {
            clock.pause();
            clock.seek(Number(e.target.value));
          }}
        />
      )}
      <output className="anim-readout num" aria-live="off">
        t = {s.t.toFixed(2)} s
      </output>
    </div>
  );
}

const LEVEL_WORD: Record<ClassLevel, string> = { XI: 'Class XI', XII: 'Class XII' } as Record<ClassLevel, string>;

/** The book's sections this tool belongs to, and practice on them. */
export function SimLinks({ id }: { id: string }) {
  const entry = toolById(id);
  const places = entry?.places ?? [];
  const key = places.map((p) => `${p.subject}${p.level}${p.unit}`).join('|');
  const loaded = useAsync(
    () =>
      Promise.all(
        places.map(async (p) => {
          const units = await loadPrintedUnits(p.subject as SubjectId, p.level);
          const unit = units.find((u) => Number(u.number) === p.unit);
          if (!unit) return null;
          const sections = p.sections ? unit.subtopics.filter((s) => p.sections!.includes(s.name)) : [];
          return { place: p, unit, sections };
        }),
      ),
    key,
  );
  if (!entry || !places.length || loaded.status !== 'ready') return null;
  const rows = loaded.value.filter((r): r is NonNullable<typeof r> => Boolean(r));
  if (!rows.length) return null;
  return (
    <section className="sim-links" aria-labelledby={`sim-links-${id}`}>
      <h2 id={`sim-links-${id}`} className="tool-subhead">
        In the book
      </h2>
      <ul>
        {rows.map(({ place, unit, sections }) => (
          <li key={`${place.subject}-${place.level}-${place.unit}`}>
            <span className="sim-links-unit">
              <BookMarked size={15} aria-hidden /> {getSubject(place.subject as SubjectId).label} {LEVEL_WORD[place.level]},{' '}
              <a href={href(`book/${place.subject}/${place.level}/${unit.index}`)}>{unit.name.replace(/^\d+\.\s*/, '')}</a>
            </span>
            {sections.length > 0 && (
              <span className="sim-links-sections">
                {sections.map((s, i) => (
                  <span key={s.index}>
                    {i > 0 && ', '}
                    <a href={href(`book/${place.subject}/${place.level}/${unit.index}`, { s: String(s.index) })}>{s.name}</a>
                  </span>
                ))}
              </span>
            )}
            <a className="sim-links-practise" href={href(`book/${place.subject}/${place.level}/${unit.index}`, { work: 'practice' })}>
              Practise this
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface FrameProps<T extends SimState> {
  id: string;
  state: T;
  set: (patch: Partial<T>) => void;
  reset: () => void;
  presets?: Preset<T>[];
  controls: ReactNode;
  /** The drawing and graphs beside the controls. */
  children: ReactNode;
  /** Full width under both: the working, a second graph, a table. */
  below?: ReactNode;
}

/** A simulator's page: the bar, the set-ups, controls beside the drawing, then the working and the links. */
export function SimFrame<T extends SimState>({ id, state, set, reset, presets, controls, children, below }: FrameProps<T>) {
  const { preset } = useSimQuestion();
  // Inside a practice question there is no address to copy, and Reset goes back to the question.
  const embedded = Boolean(preset);
  return (
    <div className="sim" data-sim={id}>
      {!embedded && <ToolBar onReset={reset} />}
      {presets && presets.length > 0 && !embedded && <TryThis presets={presets} state={state} onApply={set} />}
      <ToolLayout controls={controls}>{children}</ToolLayout>
      {below && <div className="sim-below">{below}</div>}
      {!embedded && <SimLinks id={id} />}
    </div>
  );
}
