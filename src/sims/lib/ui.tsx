// Controls shared by the simulators.
import { useSimQuestion } from './question-mode';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { boxText, sig } from '../kit/num';
import { Math as MathTex } from '../../components/Math';
import '../../styles/motion-later.css';
import './sims.css';

export function ToolLayout({ controls, children }: { controls: ReactNode; children?: ReactNode }) {
  return (
    <div className="tool-layout">
      <div className="tool-controls">{controls}</div>
      <div className="tool-output">{children}</div>
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  /** A number box beside the slider, for typing an exact value. On unless a tool opts out. */
  box?: boolean;
  /** What may be typed, when it is wider than the slider's own range (the slider then rests at its end). */
  typedMin?: number;
  typedMax?: number;
  /** Words under the slider, such as where the angle of repose falls. */
  note?: ReactNode;
  /** Marks on the track: a value and what it is, such as the angle of repose. */
  marks?: { value: number; label: string }[];
}

/** A slider with a number box beside it. A typed value outside the limits isn't used, and says why. */
export function Slider({ label, value, min, max, step = 1, unit, onChange, format, box = true, typedMin = min, typedMax = max, note, marks }: SliderProps) {
  const id = useId();
  const shown = format ? format(value) : String(value);
  const marksId = `${id}-marks`;
  return (
    <div className="slider">
      <div className="slider-head">
        <label htmlFor={id}>{label}</label>
        {box ? (
          <ExactBox label={label} value={value} min={typedMin} max={typedMax} unit={unit} step={step} onChange={onChange} />
        ) : (
          <output htmlFor={id}>
            {shown}
            {unit ? ` ${unit}` : ''}
          </output>
        )}
      </div>
      <div className="slider-track">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, value))}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={`${shown}${unit ? ` ${unit}` : ''}`}
          aria-describedby={marks?.length ? marksId : undefined}
        />
        {marks?.length ? (
          <span className="slider-marks" id={marksId}>
            {marks
              .filter((m) => m.value >= min && m.value <= max)
              .map((m) => (
                <span key={m.label} className="slider-mark" style={{ left: `calc(0.6rem + (100% - 1.2rem) * ${(m.value - min) / (max - min)})` }}>
                  <span className="sr-only">{m.label}</span>
                  <span aria-hidden="true">{m.label}</span>
                </span>
              ))}
          </span>
        ) : null}
      </div>
      {note && <p className="slider-note">{note}</p>}
    </div>
  );
}

/** Shows a limit in words: 0.5, 1 × 10⁻⁸. */
function limitText(v: number): string {
  if (Math.abs(v) >= 1e6 || (v !== 0 && Math.abs(v) < 1e-3)) return fmt(v, 3);
  return String(Number(v.toPrecision(6))).replace('-', '−');
}

/** A number box that keeps what is typed, applies a good value at once, and explains a bad one. */
export function ExactBox({ label, value, min = -Infinity, max = Infinity, unit, step = 1, onChange }: { label: string; value: number; min?: number; max?: number; unit?: string; step?: number; onChange: (v: number) => void }) {
  const id = useId();
  const shownText = boxText(value);
  const [text, setText] = useState(shownText);
  const [problem, setProblem] = useState('');
  const editing = useRef(false);
  useEffect(() => {
    if (!editing.current) {
      setText(shownText);
      setProblem('');
    }
  }, [shownText]);
  const read = (raw: string): number => Number(raw.trim().replace('−', '-').replace(/[×x]\s*10\^?/i, 'e'));
  const range = `${limitText(min)} to ${limitText(max)}${unit ? ` ${unit}` : ''}`;
  return (
    <span className="exact-box">
      <span className="exact-box-field">
        <input
          id={id}
          className="field num"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label={`${label}, exact value${unit ? ` in ${unit}` : ''}`}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          value={text}
          onFocus={() => (editing.current = true)}
          onBlur={() => {
            editing.current = false;
            setText(shownText);
            setProblem('');
          }}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.trim() === '' || e.target.value.trim() === '-') {
              setProblem('');
              return;
            }
            const v = read(e.target.value);
            if (!Number.isFinite(v)) setProblem('Type a number, such as 2.5');
            else if (v < min || v > max) setProblem(`Use a value from ${range}.`);
            else {
              setProblem('');
              onChange(v);
            }
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const delta = (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
            const v = Math.min(max, Math.max(min, Number((value + delta).toPrecision(12))));
            onChange(v);
            setText(boxText(v));
            setProblem('');
          }}
        />
        {unit && <span className="exact-box-unit">{unit}</span>}
      </span>
      {problem && (
        <span className="exact-box-problem" id={`${id}-problem`} role="status">
          {problem}
        </span>
      )}
    </span>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  inputMode?: 'decimal' | 'text' | 'numeric';
  invalid?: boolean;
}

export function Field({ label, value, onChange, hint, inputMode = 'decimal', invalid }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        {label} {hint && <small>{hint}</small>}
      </label>
      <input id={id} className="field num" inputMode={inputMode} autoComplete="off" spellCheck={false} value={value} aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** A number box that keeps its text while typing. Bad values become NaN for the caller. */
export function NumField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return <Field label={label} value={value} onChange={onChange} hint={hint} invalid={value.trim() !== '' && !Number.isFinite(Number(value))} />;
}

export function Readouts({ items }: { items: [ReactNode, ReactNode][] }) {
  const { hide } = useSimQuestion();
  if (hide) return <p className="readouts-hidden text-step--1 text-ink-2" data-testid="readouts-hidden">Results are hidden until you’ve answered.</p>;
  return (
    <dl className="readouts" aria-live="polite">
      {items.map(([k, v], i) => (
        <div key={i} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: ReactNode }[]; onChange: (id: T) => void }) {
  return (
    <div>
      <span className="lbl">{label}</span>
      <div className="seg flex-wrap" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check-row font-semibold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Equation({ latex }: { latex: string }) {
  return (
    <div className="math-host py-1">
      <MathTex latex={latex} />
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.label}>
          <i style={{ '--c': `var(--${i.color})` } as React.CSSProperties} data-dash={i.dash} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Formats to a sensible number of figures for a readout, with "× 10⁻¹²" for very large or small values. */
export function fmt(value: number, figures = 4): string {
  return sig(value, figures);
}

export const num = (text: string, fallback = NaN): number => {
  const v = Number(text);
  return text.trim() !== '' && Number.isFinite(v) ? v : fallback;
};
