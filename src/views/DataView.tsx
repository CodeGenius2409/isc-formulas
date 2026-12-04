// The Data page (v11): constants, atomic masses, electrode potentials and common values, with search across all of
// them and a Copy value button on every row. `?c=<id>` opens it at one row (the links in formulas' Where lists);
// `?q=` keeps a search. Loaded only when opened.
import { useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { Math as MathTex } from '../components/Math';
import { loadAllFormulas } from '../data/book';
import constantsFile from '../data/reference/constants.json';
import { DATA_GROUPS, matchRows, type DataRow, type DataTable } from '../data/reference/data-page';
import type { Formula } from '../data/types';
import { href, useRoute, writeToolQuery } from '../lib/router';
import { copyText } from '../state/toast';
import './data.css';

/** Tables whose symbols are whole expressions: the expression goes on its own line, not in the margin column. */
const WIDE = new Set(['potentials', 'electro', 'trig', 'limits', 'derivatives']);

/** Constants that formulas' Where lists link to, so their rows can list those formulas. */
const LINKED = new Set((constantsFile as { constants: { id: string }[] }).constants.map((c) => c.id));

export default function DataView() {
  const route = useRoute();
  const target = route.query.get('c');
  const [query, setQuery] = useState(() => (target ? '' : (route.query.get('q') ?? '')));

  useEffect(() => {
    document.title = 'Data: ISC Formula Book';
  }, []);

  // Opened at a row: clear any search, bring the row to the middle of the screen and put focus on it.
  useEffect(() => {
    if (!target) return;
    setQuery('');
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const row = document.getElementById(`d-${target}`);
        row?.scrollIntoView({ block: 'center' });
        row?.focus({ preventScroll: true });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, route.navigation]);

  const results = useMemo(() => matchRows(query), [query]);
  const shown = new Set(results.flatMap((r) => r.rows.map((row) => row.id)));
  const count = shown.size;
  const searching = query.trim() !== '';

  const onQuery = (value: string) => {
    setQuery(value);
    writeToolQuery({ q: value.trim() || null, c: null });
  };

  return (
    <div className="page data-page">
      <div className="page-pad">
        <h1 className="text-step-3">Data</h1>
        <p className="mt-1 max-w-(--measure) text-ink-2">Constants, atomic masses, electrode potentials and common values. Each shows the value ISC prints on its papers beside the precise one, and names its source.</p>

        <div className="data-search" role="search">
          <label htmlFor="data-q" className="data-search-label">
            Search the data
          </label>
          <input id="data-q" className="field" type="search" value={query} placeholder="A symbol or a name: h, ε₀, Planck, copper, log 2" autoComplete="off" spellCheck={false} onChange={(e) => onQuery(e.target.value)} />
          <p className="data-count" aria-live="polite">
            {searching ? (count ? `${count} ${count === 1 ? 'row' : 'rows'} match` : `Nothing matches "${query.trim()}". Try a symbol, or fewer words.`) : ''}
          </p>
        </div>

        {!searching && (
          <nav className="data-jump" aria-label="Parts of this page">
            {DATA_GROUPS.map((g) => (
              <button key={g.id} type="button" className="btn btn-line" onClick={() => document.getElementById(`data-${g.id}`)?.scrollIntoView({ block: 'start' })}>
                {g.title}
              </button>
            ))}
          </nav>
        )}

        {DATA_GROUPS.map((group) => {
          const tables = group.tables.filter((t) => results.some((r) => r.table === t));
          if (!tables.length) return null;
          return (
            <section key={group.id} id={`data-${group.id}`} className="data-group" aria-labelledby={`data-${group.id}-h`}>
              <h2 id={`data-${group.id}-h`} className="data-group-h">
                {group.title}
              </h2>
              {tables.map((table) => (
                <Table key={table.id} table={table} rows={results.find((r) => r.table === table)!.rows} own={group.tables.length > 1} target={target} />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Table({ table, rows, own, target }: { table: DataTable; rows: DataRow[]; own: boolean; target: string | null }) {
  const headId = `data-t-${table.id}`;
  return (
    <section className="data-table" data-subject={table.subject} aria-labelledby={own ? headId : undefined}>
      {own && (
        <h3 id={headId} className="data-table-h">
          {table.title}
        </h3>
      )}
      {table.intro && <p className="data-intro">{table.intro}</p>}
      {table.id === 'masses' && (
        <p className="data-intro">
          <a href={href('tools/periodic')}>Open the periodic table</a> for every other element.
        </p>
      )}
      {table.id === 'potentials' && (
        <p className="data-intro">
          <a href={href('tools/nernst')}>Build a cell with these in the Electrochemical cells tool</a>.
        </p>
      )}
      <ul className="data-rows">
        {rows.map((row) => (
          <Row key={row.id} row={row} table={table} target={target === row.id} />
        ))}
      </ul>
      <p className="data-source">
        <span className="data-label">Source</span> {table.source}
      </p>
    </section>
  );
}

function Row({ row, table, target }: { row: DataRow; table: DataTable; target: boolean }) {
  const printedSame = row.printed && !row.printed.as;
  const label = printedSame ? 'ISC' : table.valueLabel;
  const copy = row.copy ?? row.value;
  const showPrecise = row.precise && row.precise !== row.value;
  const wide = WIDE.has(table.id);
  return (
    <li id={`d-${row.id}`} tabIndex={-1} className="data-row" data-target={target || undefined} data-wide={wide || undefined}>
      {!wide && (
        <div className="data-sym math-host" aria-hidden={row.tex ? undefined : true}>
          {row.tex ? <MathTex latex={row.tex} /> : row.symbol}
        </div>
      )}
      <div className="data-head">
        {wide && row.tex ? (
          <div className="data-expr math-host">
            <MathTex latex={row.tex} />
          </div>
        ) : (
          <p className="data-name">{row.name}</p>
        )}
      </div>
      <button type="button" className="btn btn-quiet data-copy" aria-label={`Copy value: ${row.name}`} onClick={() => void copyText(copy, `Copied ${copy}`)}>
        <Copy size={15} aria-hidden /> Copy
      </button>
      <div className="data-body">
        {wide && row.tex && <p className="data-line">{row.name}</p>}
        <p className="data-value">
          <span className="data-label">{label}</span> <span className="data-v math-host">{row.valueTex ? <MathTex latex={row.valueTex} /> : keep(row.value)}</span>
        </p>
        {row.printed === null && <p className="data-line">{showPrecise ? 'Not printed on the ISC papers checked: the precise value, rounded.' : 'Not given on the ISC papers checked.'}</p>}
        {row.printed?.as && (
          <p className="data-line">
            ISC papers print <b>{keep(row.printed.as)}</b>: {row.printed.in}.
          </p>
        )}
        {printedSame && <p className="data-line">Printed on ISC papers: {row.printed!.in}.</p>}
        {showPrecise && (
          <p className="data-line">
            <span className="data-label">{row.preciseFrom ? 'Precise' : (table.preciseLabel ?? 'Precise')}</span> {keep(row.precise!)}
            {row.exact ? ' (exact)' : ''}
            {row.preciseFrom ? `, ${row.preciseFrom}` : ''}
          </p>
        )}
        {!showPrecise && row.exact && (table.id === 'prefixes' || table.id === 'conversions') && <p className="data-line">Exact.</p>}
        {row.note && <p className="data-line data-note">{row.note}</p>}
        {table.id === 'constants' && LINKED.has(row.id) && <Uses id={row.id} />}
      </div>
    </li>
  );
}

/** A number never breaks across lines: its digit groups and "× 10ⁿ" are held together. */
function keep(text: string): string {
  const nbsp = '\u00a0';
  return text
    .replace(/(\d) (?=\d)/g, `$1${nbsp}`)
    .replace(/ × /g, `${nbsp}×${nbsp}`)
    .replace(/([\d…)]) (?=[A-Za-zμΩ°Å]{1,3}[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:[\s;,)]|$))/g, `$1${nbsp}`);
}

/** The formulas whose Where list uses this constant, read from the book only when asked for. */
function Uses({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Formula[] | null>(null);
  useEffect(() => {
    if (!open || list) return;
    let live = true;
    void loadAllFormulas().then((all) => {
      if (!live) return;
      const seen = new Set<string>();
      setList(all.filter((f) => !seen.has(f.id) && (f.where ?? []).some((w) => w.k === id) && seen.add(f.id)));
    });
    return () => {
      live = false;
    };
  }, [open, list, id]);
  return (
    <details className="data-uses" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Formulas that use it{list ? ` (${list.length})` : ''}</summary>
      {list ? (
        list.length ? (
          <ul>
            {list.map((f) => (
              <li key={f.id}>
                <a href={href(`f/${f.id}`)}>{f.name}</a> <span className="data-uses-where">{f.unit.replace(/^\d+\.\s*/, '')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No formula in the book uses it yet.</p>
        )
      ) : open ? (
        <p className="spinner-line">Finding them</p>
      ) : null}
    </details>
  );
}
