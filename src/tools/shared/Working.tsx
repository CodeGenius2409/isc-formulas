// "Show working": a calculation set out as an ISC answer is written, formula first, then the
// values substituted, then the result with its unit. Each line is LaTeX for the screen and plain
// text for Copy working, which pastes into notes.
import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Math as MathTex } from '../../components/Math';
import { prefersReducedMotion } from '../../lib/motion';
import { stepsReveal } from '../../lib/motion-kit';
import { copyText } from '../../state/toast';
import { texToText } from './tex-text';

export interface Step {
  /** Words before the maths, such as "Expanding along R₁". */
  say?: string;
  tex?: string;
  /** The plain text to copy, when the automatic reading of the LaTeX isn't right. */
  text?: string;
  /** The line the answer is on, drawn heavier. */
  result?: boolean;
}

export function stepText(step: Step): string {
  const maths = step.text ?? (step.tex ? texToText(step.tex) : '');
  return [step.say, maths].filter(Boolean).join(step.say && maths ? ' ' : '');
}

export function workingText(title: string, steps: Step[]): string {
  return [title, ...steps.map(stepText)].join('\n');
}

/** The working itself, written out line by line when it first appears. */
export function WorkingLines({ steps, revealKey }: { steps: Step[]; revealKey?: string }) {
  const ref = useRef<HTMLOListElement>(null);
  const key = revealKey ?? steps.map(stepText).join('|');
  useEffect(() => {
    // The tools snap under reduced motion: the working is simply there.
    if (ref.current && !prefersReducedMotion()) stepsReveal(Array.from(ref.current.children));
  }, [key]);
  return (
    <ol className="working-lines" ref={ref}>
      {steps.map((s, i) => (
        <li key={i} data-result={s.result || undefined}>
          {s.say && <span className="working-say">{s.say}</span>}
          {s.tex && (
            <span className="working-math math-host">
              <MathTex latex={s.tex} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function CopyWorking({ title, steps, label = 'Copy working' }: { title: string; steps: Step[]; label?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const t = window.setTimeout(() => setDone(false), 1400);
    return () => window.clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className="btn btn-line"
      onClick={() => {
        setDone(true);
        void copyText(workingText(title, steps), 'Working copied');
      }}
    >
      {done ? <Check size={16} aria-hidden className="copy-done" /> : <Copy size={16} aria-hidden />} {done ? 'Copied' : label}
    </button>
  );
}

/** A collapsible "Show working" with its copy button. Open by default when `open` is set. */
export function Working({ title, steps, open, children, summary = 'Show working' }: { title: string; steps: Step[]; open?: boolean; children?: ReactNode; summary?: string }) {
  const [shown, setShown] = useState(Boolean(open));
  return (
    <details className="working" open={open} onToggle={(e) => setShown(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {shown && (
        <div className="working-body">
          <p className="working-title">{title}</p>
          {children}
          <WorkingLines steps={steps} />
          <div className="mt-2">
            <CopyWorking title={title} steps={steps} />
          </div>
        </div>
      )}
    </details>
  );
}
