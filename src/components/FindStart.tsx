// What Find shows before you type: your recent searches and formulas, things to try, tips, and (on the
// Find page) every chapter. Loaded only when Find opens empty.
import { X } from 'lucide-react';
import { findFormula, manifest, unitTitle } from '../data/book';
import type { Formula } from '../data/types';
import { useAsync } from '../lib/hooks';
import { href } from '../lib/router';
import { useStore } from '../lib/store';
import { recentsStore } from '../state/library';
import { clearSearches, forgetSearch, searchesStore } from '../state/searches';
import './find-start.css';

export const SUGGESTIONS = ['lens formula', 'molarity', 'integration by parts', 'De Morgan'];
const VIEWED = 6;

interface Props {
  /** Runs a search: fills the box in the palette, opens the results on the page. */
  onPick: (query: string) => void;
  /** Called when a link is followed, so the palette can close. */
  onNavigate?: () => void;
  /** The Find page also lists every chapter. */
  browse?: boolean;
  /** Heading level for the sections: 2 on the page, 3 inside the palette's dialog. */
  level?: 2 | 3;
}

export default function FindStart({ onPick, onNavigate, browse = false, level = 2 }: Props) {
  const searches = useStore(searchesStore);
  const recent = useStore(recentsStore).slice(0, VIEWED);
  const viewed = useAsync(async () => (await Promise.all(recent.map(findFormula))).filter((f): f is Formula => f !== null), recent.join());
  const H = level === 2 ? 'h2' : 'h3';

  return (
    <div className="find-start">
      {searches.length > 0 && (
        <section aria-labelledby="find-recent-h">
          <div className="find-start-head">
            <H id="find-recent-h">Recent searches</H>
            <button type="button" className="find-clear" onClick={clearSearches}>
              Clear all
            </button>
          </div>
          <ul className="find-recent">
            {searches.map((q) => (
              <li key={q}>
                <button type="button" className="find-recent-q" onClick={() => onPick(q)}>
                  {q}
                </button>
                <button type="button" className="find-forget" aria-label={`Remove “${q}” from recent searches`} onClick={() => forgetSearch(q)}>
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {viewed.status === 'ready' && viewed.value.length > 0 && (
        <section aria-labelledby="find-viewed-h">
          <H id="find-viewed-h">Recently viewed</H>
          <ul className="find-viewed">
            {viewed.value.map((f) => (
              <li key={f.id} data-subject={f.subject}>
                <a href={href(`f/${f.id}`)} onClick={onNavigate}>
                  <span className="find-viewed-name">{f.name}</span>
                  <span className="find-viewed-where">
                    {manifest.subjects.find((s) => s.id === f.subject)?.label} {f.classLevel} · {unitTitle(f.unit)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="find-try-h">
        <H id="find-try-h">Try</H>
        <ul className="find-try">
          {SUGGESTIONS.map((q) => (
            <li key={q}>
              <button type="button" onClick={() => onPick(q)}>
                {q}
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => onPick('have v, u, t want s')}>
              have v, u, t want s
            </button>
          </li>
        </ul>
      </section>

      <section aria-labelledby="find-tips-h">
        <H id="find-tips-h">Tips</H>
        <ul className="find-tips">
          <li>Search by name, topic, symbol or note. Spelling slips are fine: “lnes formula” still finds the lens formula.</li>
          <li>Type a symbol or a Greek letter, such as λ, ΔH or μ₀, or its name, such as lambda.</li>
          <li>Say what you have and what you want, such as “have v, u, t want s”, to find the formula that gives it and solve it.</li>
          <li className="find-tip-keys">
            Press <kbd>/</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd> on any page to open Find.
          </li>
        </ul>
      </section>

      {browse && (
        <section aria-labelledby="find-browse-h">
          <H id="find-browse-h">Browse by chapter</H>
          <div className="find-browse">
            {manifest.subjects.map((s) => (
              <details key={s.id} data-subject={s.id}>
                <summary>{s.label}</summary>
                {s.classes.map((c) => (
                  <div key={c.level} className="find-browse-class">
                    <p>Class {c.level}</p>
                    <ol>
                      {c.units.map((u, i) => (
                        <li key={u.name}>
                          <a href={href(`book/${s.id}/${c.level}/${i}`)} onClick={onNavigate}>
                            {u.name}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
