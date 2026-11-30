// Controls the v9 tools share: the bar with Reset and Copy link, tabs, a number box that steps with
// the arrow keys, and a live region that says what a drawing shows.
import { Check, Link2, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { copyText } from '../../state/toast';
import './tools.css';

export function ToolBar({ onReset, children }: { onReset: () => void; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <div className="tool-bar">
      {children}
      <span className="tool-bar-end">
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            setCopied(true);
            // The link is written a moment after the last change; take the freshest.
            window.setTimeout(() => void copyText(window.location.href, 'Link copied. It opens this exact set-up.'), 300);
          }}
        >
          {copied ? <Check size={16} aria-hidden className="copy-done" /> : <Link2 size={16} aria-hidden />} Copy link
        </button>
        <button type="button" className="btn btn-quiet" onClick={onReset}>
          <RotateCcw size={16} aria-hidden /> Reset
        </button>
      </span>
    </div>
  );
}

export interface TabDef<T extends string> {
  id: T;
  label: ReactNode;
}

/** Tabs drawn as the working area's, with its red-pen underline. Arrow keys move between them. */
export function Tabs<T extends string>({ tabs, value, onChange, label, idBase }: { tabs: TabDef<T>[]; value: T; onChange: (id: T) => void; label: string; idBase: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      onChange(tabs[next].id);
      ref.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
    }
  };
  return (
    <div className="work-tablist tool-tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={onKeyDown}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" id={`${idBase}-tab-${t.id}`} aria-selected={value === t.id} aria-controls={`${idBase}-panel`} tabIndex={value === t.id ? 0 : -1} className="work-tab" onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ idBase, tab, children }: { idBase: string; tab: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-tab-${tab}`} className="tool-panel">
      {children}
    </div>
  );
}

interface NumberBoxProps {
  label: ReactNode;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  bigStep?: number;
  min?: number;
  max?: number;
  unit?: string;
  hint?: string;
  /** Places to show. */
  places?: number;
  id?: string;
}

/** An exact value, typed or stepped: arrow keys move by `step`, Shift with an arrow by `bigStep`. */
export function NumberBox({ label, value, onChange, step = 1, bigStep = step * 5, min = -Infinity, max = Infinity, unit, hint, places = 2, id: given }: NumberBoxProps) {
  const auto = useId();
  const id = given ?? auto;
  const shown = String(Number(value.toFixed(places)));
  const [text, setText] = useState(shown);
  const editing = useRef(false);
  useEffect(() => {
    if (!editing.current) setText(shown);
  }, [shown]);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="number-box">
      <label htmlFor={id}>
        {label}
        {hint && <small> {hint}</small>}
      </label>
      <span className="number-box-field">
        <input
          id={id}
          className="field num"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-invalid={text.trim() !== '' && !Number.isFinite(Number(text)) ? true : undefined}
          onFocus={() => (editing.current = true)}
          onBlur={() => {
            editing.current = false;
            setText(shown);
          }}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value.trim() !== '' && Number.isFinite(v)) onChange(clamp(v));
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? bigStep : step);
            const v = clamp(Number((value + delta).toFixed(6)));
            onChange(v);
            setText(String(Number(v.toFixed(places))));
          }}
        />
        {unit && <span className="number-box-unit">{unit}</span>}
      </span>
    </div>
  );
}

/** Says, in words, what a drawing shows. Polite, so it never interrupts. */
export function Describe({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p className="tool-describe" aria-live="polite" id={id}>
      {children}
    </p>
  );
}

/** A note that something is outside the 2028 syllabus. */
export function BeyondSyllabus({ children = 'Beyond the syllabus' }: { children?: ReactNode }) {
  return <span className="beyond">{children}</span>;
}
