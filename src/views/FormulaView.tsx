import { CustomActions } from '../components/FormulaRow';
import { navigate } from '../lib/router';
import { CustomStructure } from '../components/custom/CustomStructure';
import { PenLine } from 'lucide-react';
import { LazyLewis } from '../components/LazyLewis';
import { useEffect, useState } from 'react';
import { pop } from '../lib/motion';
import { Calculator, Check, Copy, ListChecks, Star } from 'lucide-react';
import { isRemovedId } from '../data/aliases';
import { findFormula, getSubject, splitUnitName, unitTitle } from '../data/book';
import { copyableExpr, isBodyExpr } from '../data/expr';
import { useAsync } from '../lib/hooks';
import { href, openWork } from '../lib/router';
import { useStore } from '../lib/store';
import { favouritesStore, noteRecent, rememberPlace, toggleFavourite } from '../state/library';
import { copyText, toast } from '../state/toast';
import { useSolvableIds } from '../solver/index-lite';
import { startPracticeOn } from '../practice/session-link';
import { Math } from '../components/Math';
import { EntryStructures } from '../components/Structures';
import { toolsForFormula } from '../tools/catalog';
import { Wrench } from 'lucide-react';

export default function FormulaView({ id }: { id: string }) {
  const state = useAsync(() => findFormula(id), id);
  const favourites = useStore(favouritesStore);
  // Copying confirms in the button for a moment, as well as in the toast.
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const solvable = useSolvableIds();
  const f = state.status === 'ready' ? state.value : null;

  useEffect(() => {
    if (f) {
      noteRecent(f.id);
      rememberPlace(f.subject, f.classLevel);
      document.title = `${f.name}: ISC Formula Book`;
    }
  }, [f]);

  if (state.status === 'loading') return <p className="spinner-line page-loading" data-loading>Opening formula</p>;
  if (!f && isRemovedId(id)) {
    return (
      <div className="page-pad">
        <h1 className="text-step-3">This formula has left the book</h1>
        <p className="mt-2 text-ink-2">It is outside the official 2028 syllabus, or not needed for the exam. Try finding what you need by name.</p>
      </div>
    );
  }
  if (!f) {
    return (
      <div className="page-pad">
        <h1 className="text-step-3">No formula with that id</h1>
        <p className="mt-2 text-ink-2">It may have been a mistyped link. Try finding it by name.</p>
      </div>
    );
  }
  const saved = favourites.includes(f.id);
  const canSolve = solvable.has(f.id);
  const tools = toolsForFormula({ id: f.id, subject: f.subject, classLevel: f.classLevel, unitNumber: Number(splitUnitName(f.unit).number), subtopic: f.subtopic });
  return (
    <div className="page" data-subject={f.subject} data-formula={f.id}>
      <div className="page-pad">
        <p className="text-ink-2 text-step--1">
          <a className="crumb-link" href={href(`book/${f.subject}/${f.classLevel}/${f.unitIndex}`, { s: String(f.subtopicIndex) })}>
            {getSubject(f.subject).label} {f.classLevel}, {unitTitle(f.unit)}, {f.subtopic}
          </a>
        </p>
        <h1 className="mt-1 text-step-3" style={{ color: 'var(--subject)' }}>
          <span className="num mr-2 text-step-0 font-normal text-ink-3">{f.number}</span>
          {f.name}
        </h1>
        <div className="big-formula mt-3 math-host" tabIndex={0} role="group" aria-label="Formula">
          <div data-morph-hero={`formula:${f.id}`}>
            <Math latex={f.latex} />
          </div>
        </div>
        {f.structure && <EntryStructures structure={f.structure} scale={1.15} />}
        {f.lewis && <LazyLewis ids={f.lewis} scale={1.1} />}
        {f.smiles && <CustomStructure smiles={f.smiles} scale={0.8} />}
        {f.custom && (
          <p className="row-yours mt-2">
            <PenLine size={14} aria-hidden /> Your formula
          </p>
        )}
        {f.custom && (
          <div className="row-acts no-print mt-1">
            <CustomActions formula={f} onDeleted={() => navigate('mine')} />
          </div>
        )}
        {f.variables && f.variables.length > 0 && (
          <dl className="readouts mt-2">
            {f.variables.map((v) => (
              <div key={v.symbol} className="contents">
                <dt className="num">{v.symbol}</dt>
                <dd>
                  {v.meaning}
                  {v.unit ? ` (${v.unit})` : ''}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {f.note && <p className="mt-3 max-w-(--measure)">{f.note}</p>}
        {f.aka && f.aka.length > 0 && <p className="mt-2 text-ink-2">Also called {f.aka.join(', ')}.</p>}
        {f.shared && f.shared.placements.length > 1 && (
          <div className="mt-3">
            <h2 className="text-step-0 font-body font-semibold">Appears in</h2>
            <ul className="m-0 list-none p-0 text-ink-2">
              {f.shared.placements.map((p) => (
                <li key={`${p.subject}${p.classLevel}${p.unit}`} data-subject={p.subject}>
                  {getSubject(p.subject).label} {p.classLevel}, {unitTitle(p.unit)}, {p.subtopic}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2 no-print">
          {canSolve && (
            <button type="button" className="btn btn-solid" onClick={() => openWork('solve', f.id)}>
              <Calculator size={16} aria-hidden /> Solve with this
            </button>
          )}
          <button type="button" className={canSolve ? 'btn btn-line' : 'btn btn-solid'} onClick={() => startPracticeOn(f.id)}>
            <ListChecks size={16} aria-hidden /> Practise
          </button>
          <button
            type="button"
            className="btn btn-line"
            aria-pressed={saved}
            onClick={(e) => {
              const nowSaved = toggleFavourite(f.id);
              if (nowSaved) pop(e.currentTarget.querySelector('svg'));
              toast(nowSaved ? 'Saved' : 'Removed from saved');
            }}
          >
            <Star size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden /> {saved ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              setCopied(true);
              void copyText(copyableExpr(f.latex), isBodyExpr(f.latex) ? 'Copied' : 'Copied LaTeX');
            }}
          >
            {copied ? <Check size={16} aria-hidden className="copy-done" /> : <Copy size={16} aria-hidden />} {copied ? 'Copied' : isBodyExpr(f.latex) ? 'Copy' : 'Copy LaTeX'}
          </button>
          {tools.map((tool) => (
            <a key={tool.tool.id} className="btn btn-line" href={`#/tools/${tool.tool.id}${tool.query ? `?${tool.query}` : ''}`}>
              <Wrench size={16} aria-hidden /> {tool.tool.action}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
