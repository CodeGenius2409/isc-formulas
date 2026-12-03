// "Where" (or "Terms", for code) and "When it applies" on a formula page (v11).
import { bodyExpr, parseBodyExpr } from '../data/expr';
import type { Formula, WhereItem } from '../data/types';
import { href } from '../lib/router';
import { Math } from './Math';
import './where-when.css';

/** A symbol as the formula writes it: KaTeX, or code for a Computer Science term. */
export function SymbolTex({ item, lang }: { item: WhereItem; lang: 'java' | 'python' }) {
  const code = /^`[\s\S]*`$/.test(item.s);
  return <Math latex={code ? bodyExpr(item.s, lang) : item.s} />;
}

/** "linear momentum (vector), kg m s⁻¹", with a constant's value linked to its row on the Data page. */
export function Meaning({ item }: { item: WhereItem }) {
  return (
    <>
      {item.m}
      {item.v ? ' (vector)' : ''}
      {item.u ? <span className="where-unit">, {item.u}</span> : null}
      {item.k && item.c ? (
        <>
          {'; '}
          <a className="where-const" href={href('data', { c: item.k })} aria-label={`${item.c}, the value ISC uses, on the Data page`}>
            {item.c}
          </a>
        </>
      ) : null}
    </>
  );
}

/** The short "Where" line under an opened row in a chapter's list: each symbol and its meaning, on one wrapping line. */
export function RowWhere({ formula: f }: { formula: Formula }) {
  const lang = parseBodyExpr(f.latex)?.lang ?? 'java';
  return (
    <span className="row-where">
      <span className="row-where-h">{f.subject === 'computerscience' ? 'Terms: ' : 'Where '}</span>
      {(f.where ?? []).map((item, i) => (
        <span key={`${item.s}${i}`} className="row-where-item">
          {i > 0 && <span aria-hidden> · </span>}
          <SymbolTex item={item} lang={lang} /> {item.m}
        </span>
      ))}
    </span>
  );
}

/** Your own formula's variables, as Where items. */
function customItems(f: Formula): WhereItem[] {
  return (f.variables ?? []).filter((v) => v.symbol.trim()).map((v) => ({ s: v.symbol.trim(), m: v.meaning.trim() || '—', ...(v.unit.trim() ? { u: v.unit.trim() } : {}) }));
}

export function WhereWhen({ formula: f }: { formula: Formula }) {
  const items = f.custom ? customItems(f) : (f.where ?? []);
  const when = f.when ?? [];
  const code = parseBodyExpr(f.latex);
  const lang = code?.lang ?? 'java';
  const terms = f.subject === 'computerscience';
  if (!items.length && !when.length && !f.needsReview) return null;
  return (
    <div className="where-when">
      {items.length > 0 && (
        <section aria-labelledby="where-h">
          <h2 id="where-h" className="where-h">
            {terms ? 'Terms' : 'Where'}
          </h2>
          <dl className="where-list">
            {items.map((item, i) => (
              <div key={`${item.s}${i}`} className="where-row">
                <dt className="math-host">
                  <SymbolTex item={item} lang={lang} />
                </dt>
                <dd>
                  <Meaning item={item} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {when.length > 0 && (
        <section aria-labelledby="when-h">
          <h2 id="when-h" className="where-h">
            When it applies
          </h2>
          <ul className="when-list">
            {when.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      {f.needsReview && <p className="where-review">Still being checked: only what is certain is shown here.</p>}
    </div>
  );
}
