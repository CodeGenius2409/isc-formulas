// One element in full: every value with its source's kind, the configuration written both ways,
// orbital boxes filled by Hund's rule, why Cr and Cu (and the others) differ from the Aufbau
// prediction, and the formula pages that mention it.
import { useEffect, useState, type ReactNode } from 'react';
import { href } from '../../lib/router';
import { boxes, configText, exceptionReason, formatValue, fullConfig, hasStandardWeight, latexMentions, PROPS, unpaired, valenceSubshells, type Element, type PropKey } from './data';

const SHOWN: PropKey[] = ['radius', 'ie', 'en', 'egh'];

export function Detail({ e, onClose }: { e: Element; onClose?: () => void }) {
  const full = fullConfig(e);
  const exception = exceptionReason(e);
  const valence = valenceSubshells(e);
  return (
    <section className="pt-detail" aria-labelledby="pt-detail-name">
      <header className="pt-detail-head">
        <span className="pt-detail-z">{e.z}</span>
        <span className="pt-detail-sym">{e.symbol}</span>
        <h2 id="pt-detail-name" className="pt-detail-name">
          {e.name}
        </h2>
        {onClose && (
          <button type="button" className="btn btn-quiet pt-detail-close" onClick={onClose}>
            Close
          </button>
        )}
      </header>
      <div className="pt-detail-grid">
        <dl className="pt-facts">
          <Fact term="Atomic mass">
            {e.mass}
            {!hasStandardWeight(e) && <small> (the mass number of its longest-lived isotope: it has no stable isotopes, so no standard atomic weight)</small>}
          </Fact>
          <Fact term="Place">
            Period {e.period}, group {e.group}, {e.block}-block
            {e.block === 'f' ? ` (${e.period === 6 ? 'a lanthanoid' : 'an actinoid'}, drawn below the table)` : ''}
          </Fact>
          <Fact term="Configuration">
            <span className="pt-config">{configText(full)}</span>
            {e.core && (
              <>
                <br />
                <span className="pt-config">{configText(full, true, e)}</span>
              </>
            )}
            {e.predicted && <small> (predicted, not measured)</small>}
          </Fact>
          {SHOWN.map((k) => {
            const v = formatValue(k, e);
            return (
              <Fact key={k} term={PROPS[k].label}>
                {v === null ? <span className="pt-none">no reliable value</span> : `${v}${PROPS[k].unit ? ` ${PROPS[k].unit}` : ''}`}
              </Fact>
            );
          })}
          <Fact term="Metallic character">
            {e.character[0].toUpperCase() + e.character.slice(1)} ({e.category.toLowerCase()})
          </Fact>
          <Fact term="Common oxidation states">{e.oxidation.replace(/-/g, '−') || <span className="pt-none">no reliable value</span>}</Fact>
          <Fact term="State at 25 °C">{e.state}</Fact>
        </dl>
        <div className="pt-orbitals">
          <h3>Orbital boxes{e.core ? `, outside [${e.core}]` : ''}</h3>
          <div className="pt-boxes" role="img" aria-label={`${valence.map((s) => `${s.n}${s.l}: ${s.e} electron${s.e === 1 ? '' : 's'}`).join('; ')}. ${unpaired(valence)} unpaired.`}>
            {valence.map((s) => (
              <div key={`${s.n}${s.l}`} className="pt-subshell">
                <span className="pt-boxrow">
                  {boxes(s).map((b, i) => (
                    <span key={i} className="pt-box" data-fill={b}>
                      {b === 'pair' ? '↑↓' : b === 'up' ? '↑' : ''}
                    </span>
                  ))}
                </span>
                <span className="pt-subshell-name">
                  {s.n}
                  {s.l}
                </span>
              </div>
            ))}
          </div>
          <p className="tool-note">
            {unpaired(valence)} unpaired electron
            {unpaired(valence) === 1 ? '' : 's'}. Hund’s rule: each box takes one electron, spins parallel, before any takes a second.
          </p>
          {exception && (
            <div className="pt-exception">
              <h3>Not as the Aufbau order predicts</h3>
              <p>{exception}</p>
            </div>
          )}
        </div>
      </div>
      <Mentions e={e} />
    </section>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="pt-fact">
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Chemistry formula pages that name the element or write it in a formula. */
function Mentions({ e }: { e: Element }) {
  const [list, setList] = useState<{ id: string; name: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    setList(null);
    void import('../../data/book')
      .then((m) => m.loadAllFormulas())
      .then((all) => {
        if (!live) return;
        const word = new RegExp(`\\b${e.name}\\b`, 'i');
        const hits = all.filter((f) => f.subject === 'chemistry' && !f.custom && (word.test(f.name) || word.test(f.note ?? '') || latexMentions(f.latex, e.symbol)));
        const seen = new Set<string>();
        setList(
          hits
            .filter((f) => !seen.has(f.name) && seen.add(f.name))
            .sort((a, b) => Number(word.test(b.name)) - Number(word.test(a.name)))
            .slice(0, 8)
            .map((f) => ({ id: f.id, name: f.name })),
        );
      })
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, [e]);
  if (!list || list.length === 0) return null;
  return (
    <div className="pt-mentions">
      <h3>In the book</h3>
      <ul>
        {list.map((f) => (
          <li key={f.id}>
            <a href={href(`f/${f.id}`)}>{f.name}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
