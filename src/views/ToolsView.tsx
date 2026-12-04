import { lazy, Suspense, useEffect, useMemo } from 'react';
import { retryImport } from '../lib/retry-import';
import { ArrowLeft } from 'lucide-react';
import { manifest } from '../data/book';
import { href } from '../lib/router';
import { SIM_ALIASES, SIMS, simsForSubject } from '../sims/registry';
import { openToolStore } from '../state/ui';
import { toolById } from '../tools/catalog';

export default function ToolsView({ toolId, visit = 0 }: { toolId: string | null; visit?: number }) {
  const id = toolId ? (SIM_ALIASES[toolId] ?? toolId) : null;
  const sim = id ? SIMS.find((s) => s.id === id) : null;

  useEffect(() => {
    document.title = sim ? `${sim.title}: ISC Formula Book` : 'Tools: ISC Formula Book';
  }, [sim]);

  if (toolId && !sim) {
    return (
      <div className="page-pad">
        <h1 className="text-step-3">No tool called "{toolId}"</h1>
        <p className="mt-2">
          <a href={href('tools')}>See all tools</a>
        </p>
      </div>
    );
  }
  // A new visit (a link to this tool with another set-up, or Back) opens the tool afresh from its link.
  if (sim) return <ToolPage key={`${sim.id}-${visit}`} simId={sim.id} path={toolId ?? sim.id} />;

  return <ToolIndex />;
}

/**
 * Where the list of tools was scrolled to when a tool was opened from it, so Back (or the tool's own
 * "All tools") comes back to the same place rather than the top. For this tab only.
 */
const LIST_SCROLL_KEY = 'isc-tools-scroll';

function historyEntry(): number | null {
  const state = window.history.state as { iscIndex?: unknown } | null;
  return typeof state?.iscIndex === 'number' ? state.iscIndex : null;
}

function rememberListScroll(): void {
  try {
    sessionStorage.setItem(LIST_SCROLL_KEY, JSON.stringify({ entry: historyEntry(), top: document.getElementById('main')?.scrollTop ?? 0, back: false }));
  } catch {
    // Storage may be blocked: the list then opens at the top, as before.
  }
}

/** The tool page's "All tools" is a way back too: the list comes back where it was. */
function markReturnToList(): void {
  try {
    const saved = JSON.parse(sessionStorage.getItem(LIST_SCROLL_KEY) ?? 'null') as { entry: number | null; top: number } | null;
    if (saved) sessionStorage.setItem(LIST_SCROLL_KEY, JSON.stringify({ ...saved, back: true }));
  } catch {
    // As above.
  }
}

function ToolIndex() {
  useEffect(() => {
    let saved: { entry: number | null; top: number; back: boolean } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(LIST_SCROLL_KEY) ?? 'null');
    } catch {
      saved = null;
    }
    // Back to the very entry it was left from, or through the tool's "All tools": not a fresh visit.
    if (!saved || !(saved.back || (saved.entry != null && saved.entry === historyEntry()))) return;
    // After the page change has put the page at the top (a layout effect higher up).
    document.getElementById('main')?.scrollTo({ top: saved.top });
    if (saved.back) {
      try {
        sessionStorage.setItem(LIST_SCROLL_KEY, JSON.stringify({ ...saved, back: false, entry: historyEntry() }));
      } catch {
        // As above.
      }
    }
  }, []);

  return (
    <div className="page">
      <div className="page-pad">
        <h1 className="text-step-3">Tools</h1>
        <p className="mt-1 text-ink-2">Simulators and calculators. All of them work offline.</p>
        <section className="today-section" aria-labelledby="tools-data">
          <h2 id="tools-data">Reference</h2>
          <div className="tool-index">
            <a className="tool-link" href={href('data')} onClick={rememberListScroll}>
              <b>Data</b>
              <span>Physical constants, atomic masses, electrode potentials, SI prefixes, conversions and standard values, each with the value ISC uses.</span>
            </a>
          </div>
        </section>
        {manifest.subjects.map((subject) => (
          <section key={subject.id} className="today-section" data-subject={subject.id} aria-labelledby={`tools-${subject.id}`}>
            <h2 id={`tools-${subject.id}`} style={{ color: 'var(--subject)' }}>
              {subject.label}
            </h2>
            <div className="tool-index">
              {simsForSubject(subject.id).map((s) => (
                <a key={s.id} className="tool-link" data-morph-scope href={href(`tools/${s.id}`)} onClick={rememberListScroll}>
                  <b data-morph={`tool:${s.id}`}>{s.title}</b>
                  <span>{toolById(s.id)?.desc ?? s.desc}</span>
                </a>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function ToolPage({ simId, path }: { simId: string; path: string }) {
  const sim = SIMS.find((s) => s.id === simId)!;
  const entry = toolById(sim.id);
  const Component = useMemo(() => lazy(() => retryImport(() => sim.load()).then((c) => ({ default: c }))), [sim]);
  // The contents beside or in the sheet show this tool's subject, with the tool marked.
  useEffect(() => {
    openToolStore.set({ path, id: sim.id, subject: sim.subject });
    return () => openToolStore.set(null);
  }, [sim, path]);
  return (
    <div className="page" data-subject={sim.subject}>
      <div className="page-pad">
        <a className="btn btn-quiet -ml-2" href={href('tools')} onClick={markReturnToList}>
          <ArrowLeft size={16} aria-hidden /> All tools
        </a>
        <h1 className="mt-1 text-step-3" data-morph-hero={`tool:${sim.id}`} style={{ color: 'var(--subject)' }}>
          {sim.title}
        </h1>
        <p className={`${entry ? 'mb-1' : 'mb-4'} mt-1 max-w-(--measure) text-ink-2`}>{entry?.about ?? entry?.desc ?? sim.desc}</p>
        {entry && <p className="mb-4 text-step--1 text-ink-3">Syllabus: {entry.covers}.</p>}
        <Suspense fallback={<p className="text-ink-3">Opening</p>}>
          <Component />
        </Suspense>
      </div>
    </div>
  );
}
