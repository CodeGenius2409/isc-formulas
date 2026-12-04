import { useEffect, useMemo, type FormEvent, type RefObject } from 'react';
import { Search } from 'lucide-react';
import { getSubject, loadAllFormulas, unitTitle } from '../data/book';
import { useAsync } from '../lib/hooks';
import { href, navigate, useRoute } from '../lib/router';
import { search } from '../search/client';
import { nearMatches } from '../search/near';
import { noteSearch, tidyQuery } from '../state/searches';
import { openPalette } from '../state/ui';
import { FormulaList, type ListItem } from '../components/FormulaList';
import FindStart from '../components/FindStart';
import '../components/find-start.css';

/** Find: the start page when empty, or every result for a query, when the palette's short list is not enough. */
export default function SearchView({ scrollRef }: { scrollRef: RefObject<HTMLElement | null> }) {
  const route = useRoute();
  const query = tidyQuery(route.query.get('q') ?? '');
  const onlyMine = route.query.get('mine') === '1';

  useEffect(() => {
    document.title = query ? `Results for ${query}: ISC Formula Book` : 'Find: ISC Formula Book';
    if (query) noteSearch(query);
  }, [query]);

  return query ? <Results query={query} onlyMine={onlyMine} scrollRef={scrollRef} /> : <FindPage />;
}

/** The search box at the top of the page: Enter opens the results for what is typed. */
function FindForm({ query }: { query: string }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = tidyQuery(String(new FormData(e.currentTarget).get('q') ?? ''));
    if (q) navigate('find', { q });
  };
  return (
    <form role="search" className="find-form" onSubmit={submit}>
      <label htmlFor="find-q" className="sr-only">
        Find a formula
      </label>
      <Search size={18} aria-hidden className="find-form-icon" />
      <input key={query} id="find-q" name="q" type="search" defaultValue={query} placeholder="Name, symbol, or: have v, u, t want s" autoComplete="off" spellCheck={false} enterKeyHint="search" />
      <button type="submit" className="btn btn-solid">
        Find
      </button>
    </form>
  );
}

function FindPage() {
  return (
    <div className="page">
      <header className="unit-title">
        <h1 style={{ color: 'var(--ink)' }}>Find</h1>
        <p>Every formula in the book, and your own.</p>
        <FindForm query="" />
      </header>
      <div className="page-pad pt-0">
        <FindStart browse onPick={(q) => navigate('find', { q })} />
      </div>
    </div>
  );
}

function Results({ query, onlyMine, scrollRef }: { query: string; onlyMine: boolean; scrollRef: RefObject<HTMLElement | null> }) {
  const state = useAsync(() => search(query, { custom: onlyMine }, 1000), `find-${query}-${onlyMine}`);
  const items = useMemo<ListItem[]>(() => (state.status === 'ready' ? state.value.hits.map(({ formula }) => ({ kind: 'formula', key: formula.id, formula })) : []), [state]);
  const none = state.status === 'ready' && state.value.total === 0 && state.value.tools.length === 0 && state.value.data.length === 0;

  return (
    <div className="page">
      <header className="unit-title">
        <h1 style={{ color: 'var(--ink)' }}>Results for “{query}”</h1>
        <p aria-live="polite">
          {state.status === 'loading' && 'Searching'}
          {state.status === 'ready' && `${state.value.total} ${state.value.total === 1 ? 'formula' : 'formulas'}${onlyMine ? ' of your own' : ''}`}
        </p>
        <FindForm query={query} />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-line" onClick={openPalette}>
            Search again
          </button>
          <a className="btn btn-line" aria-pressed={onlyMine} role="button" href={href('find', { q: query, mine: onlyMine ? undefined : '1' })}>
            {onlyMine ? 'Show the whole book' : 'Only your formulas'}
          </a>
          <a className="btn btn-line" href={href('find')}>
            New search
          </a>
        </div>
      </header>
      {none && <NoResults query={query} onlyMine={onlyMine} />}
      {state.status === 'ready' && state.value.tools.length > 0 && (
        <section className="page-pad pt-0" aria-labelledby="find-tools">
          <h2 id="find-tools" className="text-step-1 font-display font-bold">
            Tools
          </h2>
          <div className="tool-index mt-1">
            {state.value.tools.map((t) => (
              <a key={t.id} className="tool-link" data-subject={t.subject} href={href(`tools/${t.id}`)}>
                <b>{t.title}</b>
                <span>{t.desc}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      {state.status === 'ready' && state.value.data.length > 0 && (
        <section className="page-pad pt-0" aria-labelledby="find-data">
          <h2 id="find-data" className="text-step-1 font-display font-bold">
            Data
          </h2>
          <div className="tool-index mt-1">
            {state.value.data.slice(0, 8).map(({ row, table }) => (
              <a key={row.id} className="tool-link" data-subject={table.subject} href={href('data', { c: row.id })}>
                <b>{row.name}</b>
                <span>
                  {table.title}: {row.value}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
      <h2 className="sr-only">Results</h2>
      {items.length > 0 && <FormulaList items={items} scrollRef={scrollRef} showWhere />}
    </div>
  );
}

/** Nothing matched: the query respelt with the book's words, the nearest names, and what to try. */
function NoResults({ query, onlyMine }: { query: string; onlyMine: boolean }) {
  const near = useAsync(async () => nearMatches(query, await loadAllFormulas(), 5), `near-${query}`);
  return (
    <section className="page-pad pt-0 find-none" aria-labelledby="find-none-h">
      <h2 id="find-none-h">Nothing matches “{query}”</h2>
      {onlyMine && (
        <p>
          You searched only your own formulas. <a href={href('find', { q: query })}>Search the whole book</a>.
        </p>
      )}
      {near.status === 'ready' && near.value.respelt && (
        <p>
          Did you mean <a href={href('find', { q: near.value.respelt })}>{near.value.respelt}</a>?
        </p>
      )}
      {near.status === 'ready' && near.value.closest.length > 0 && (
        <>
          <h3>Closest names in the book</h3>
          <ul className="find-viewed">
            {near.value.closest.map((f) => (
              <li key={f.id} data-subject={f.subject}>
                <a href={href(`f/${f.id}`)}>
                  <span className="find-viewed-name">{f.name}</span>
                  <span className="find-viewed-where">
                    {getSubject(f.subject).label} {f.classLevel} · {unitTitle(f.unit)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>What to try</h3>
      <ul className="find-tips">
        <li>Fewer words: one or two that a formula's name would use, such as “lens” or “molarity”.</li>
        <li>The name of a symbol instead of the symbol: “lambda” for λ, “delta H” for ΔH.</li>
        <li>What you have and want, such as “have v, u, t want s”.</li>
        <li>
          Browse the chapters on the <a href={href('find')}>Find page</a>.
        </li>
      </ul>
    </section>
  );
}
