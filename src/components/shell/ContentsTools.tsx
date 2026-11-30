// The tools for a subject, at the foot of its contents. Loaded after the contents themselves, so the
// first screen carries none of it. The list is the registry's, in the Tools page's order and names.
import { useId, useState } from 'react';
import { ChevronDown, Wrench } from 'lucide-react';
import type { SubjectId } from '../../data/types';
import { href } from '../../lib/router';
import { SIM_ALIASES, simsForSubject } from '../../sims/registry';
import '../../tools/links.css';

/** How many show while the group is folded. */
export const TOOLS_FOLDED = 5;
const KEY = 'isc:contents-tools-open';

function readOpen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export default function ContentsTools({ subject, onNavigate, current }: { subject: SubjectId; onNavigate?: () => void; current?: string | null }) {
  const [open, setOpen] = useState(readOpen);
  const listId = useId();
  const tools = simsForSubject(subject);
  if (!tools.length) return null;
  const here = current ? (SIM_ALIASES[current] ?? current) : null;
  const hereAt = tools.findIndex((t) => t.id === here);
  const foldable = tools.length > TOOLS_FOLDED + 1;
  // The open tool is always in view, even when the group is folded.
  const shown = !foldable || open ? tools : tools.filter((_, i) => i < TOOLS_FOLDED || i === hereAt);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(KEY, next ? '1' : '0');
    } catch {
      /* private mode: it simply isn't remembered */
    }
  };
  return (
    <div className="toc-tools" data-testid="contents-tools">
      <p className="toc-tools-head">
        <Wrench size={14} aria-hidden /> Tools
        <span className="toc-count num">{tools.length}</span>
      </p>
      <div id={listId}>
        {shown.map((t) => (
          <a key={t.id} className="toc-tool" href={href(`tools/${t.id}`)} aria-current={here === t.id ? 'page' : undefined} onClick={onNavigate}>
            <span aria-hidden />
            <span>{t.title}</span>
          </a>
        ))}
      </div>
      {foldable && (
        <button type="button" className="toc-tools-more" aria-expanded={open} aria-controls={listId} onClick={toggle}>
          <ChevronDown size={14} aria-hidden data-open={open || undefined} />
          {open ? 'Show fewer tools' : `Show all ${tools.length} tools`}
        </button>
      )}
    </div>
  );
}
