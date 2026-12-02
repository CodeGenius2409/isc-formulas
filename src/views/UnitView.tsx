import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { additions, mergeCustom } from '../custom/merge';
import { customStore, ensureCustomLoaded } from '../custom/store';
import { getClass, getSubject, loadPrintedUnits, unitTitle, splitUnitName } from '../data/book';
import type { ClassLevel, SubjectId } from '../data/types';
import { useAsync } from '../lib/hooks';
import { dropQuery, href, trackSection, useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { lastReadStore, rememberClass } from '../state/library';
import { FormulaList, type ListItem } from '../components/FormulaList';
import { STATUS_LABEL } from '../components/shell/Contents';
import { SyllabusNote } from '../components/SyllabusNote';
import { toolsForUnit } from '../tools/catalog';
import '../tools/links.css';
import './unit-tools-touch.css';
import { Wrench } from 'lucide-react';

interface Props {
  subject: SubjectId;
  level: ClassLevel;
  unitIndex: number;
  subtopicIndex: number | null;
  /** Changes on each real move to a place in this unit, as opposed to the reader scrolling. */
  navigation: number;
  scrollRef: RefObject<HTMLElement | null>;
}

export default function UnitView({ subject, level, unitIndex, subtopicIndex, navigation, scrollRef }: Props) {
  const state = useAsync(() => loadPrintedUnits(subject, level), `${subject}-${level}`);
  const custom = useStore(customStore);
  useEffect(() => {
    void ensureCustomLoaded();
  }, []);
  const merged = useMemo(() => (state.status === 'ready' ? mergeCustom(state.value, custom.formulas, subject, level) : null), [state, custom.formulas, subject, level]);
  const added = useMemo(() => additions(custom.formulas, subject, level).get(unitIndex), [custom.formulas, subject, level, unitIndex]);
  // A formula just saved: scroll to it and pick it out, once.
  const route = useRoute();
  const [highlightId] = useState(() => route.query.get('hl'));
  useEffect(() => {
    if (!highlightId) return undefined;
    const timer = window.setTimeout(() => dropQuery('hl'), 2600);
    return () => window.clearTimeout(timer);
  }, [highlightId]);
  const info = getSubject(subject);
  const cls = getClass(subject, level);
  const meta = cls?.units[unitIndex];
  const unit = merged?.[unitIndex];
  // Undefined until the list has reported, so a section in the URL isn't wiped while it restores.
  const [topIndex, setTopIndex] = useState<number | null | undefined>(undefined);

  const items = useMemo<ListItem[]>(() => {
    if (!unit) return [];
    const out: ListItem[] = [];
    for (const sub of unit.subtopics) {
      out.push({ kind: 'section', key: `s${sub.index}`, number: `${unit.number}.${sub.index + 1}`, name: sub.name, count: sub.formulas.length, subtopicIndex: sub.index, custom: sub.custom, addHref: href('mine/new', { subject, level, unit: unit.number, sub: sub.name }) });
      for (const formula of sub.formulas) out.push({ kind: 'formula', key: formula.id, formula });
    }
    return out;
  }, [unit, subject, level]);

  const sectionPositions = useMemo(() => {
    const map = new Map<number, number>();
    items.forEach((item, i) => {
      if (item.kind === 'section') map.set(item.subtopicIndex, i);
    });
    return map;
  }, [items]);

  // The running head follows the section at the top of the screen.
  const hereSection = useMemo(() => {
    for (let i = Math.min(topIndex ?? -1, items.length - 1); i >= 0; i--) {
      const item = items[i];
      if (item?.kind === 'section') return item;
    }
    return null;
  }, [items, topIndex]);

  useEffect(() => {
    rememberClass(subject, level);
  }, [subject, level]);

  useEffect(() => {
    if (!meta) return;
    lastReadStore.set({ subject, classLevel: level, unit: meta.name, unitIndex, subtopic: hereSection?.name ?? null, subtopicIndex: hereSection?.subtopicIndex });
  }, [subject, level, unitIndex, meta, hereSection]);

  useEffect(() => {
    if (topIndex !== undefined) trackSection(hereSection?.subtopicIndex ?? null);
  }, [topIndex, hereSection]);

  const onTopItemChange = useCallback((i: number | null) => setTopIndex(i), []);

  useEffect(() => {
    document.title = meta ? `${unitTitle(meta.name)}: ${info.label} ${level}` : 'ISC Formula Book';
  }, [meta, info.label, level]);

  if (!meta) return <div className="page-pad">This unit does not exist. Pick one from the contents.</div>;

  const prev = unitIndex > 0 ? cls?.units[unitIndex - 1] : undefined;
  const next = cls?.units[unitIndex + 1];

  return (
    <div className="page" data-subject={subject}>
      <div className="running-head">
        <div className="crumbs">
          <a href={href(`book/${subject}/${level}`)}>
            {info.label} {level}
          </a>
          <span aria-hidden> / </span>
          <span className="here">{hereSection?.name ?? unitTitle(meta.name)}</span>
        </div>
        <button type="button" className="btn btn-quiet no-print" onClick={() => window.print()} aria-label="Print this unit">
          <Printer size={17} aria-hidden />
        </button>
      </div>

      <header className="unit-title">
        <h1 data-morph-hero={`unit:${subject}-${level}-${unitIndex}`}>{unitTitle(meta.name)}</h1>
        <p>
          {meta.count + (added?.total ?? 0)} formulas in {meta.subtopics.length + (added?.extraSections.length ?? 0)} sections{added?.total ? `, ${added.total} of them yours` : ''}
        </p>
        {STATUS_LABEL[meta.status] && <p className="status-label">{STATUS_LABEL[meta.status]}</p>}
        <SyllabusNote subject={subject} level={level} number={Number(splitUnitName(meta.name).number)} />
        {toolsForUnit(subject, level, Number(splitUnitName(meta.name).number)).length > 0 && (
          <p className="unit-tools no-print">
            <Wrench size={14} aria-hidden /> Tools for this chapter:{' '}
            {toolsForUnit(subject, level, Number(splitUnitName(meta.name).number)).map((t, i) => (
              <span key={t.id}>
                {i > 0 && ', '}
                <a href={href(`tools/${t.id}`)}>{t.title}</a>
              </span>
            ))}
          </p>
        )}
      </header>

      {state.status === 'loading' && <p className="spinner-line page-loading" data-loading>Opening {unitTitle(meta.name)}</p>}
      {state.status === 'error' && <p className="spinner-line">This unit could not load. Reload the page to try again.</p>}
      {unit && (
        <FormulaList items={items} scrollRef={scrollRef} scrollKey={navigation} highlightId={highlightId} scrollToIndex={highlightId && items.some((i) => i.key === highlightId) ? items.findIndex((i) => i.key === highlightId) : subtopicIndex != null ? (sectionPositions.get(subtopicIndex) ?? null) : null} onTopItemChange={onTopItemChange} />
      )}

      {unit && (
        <nav aria-label="Other units" className="no-print unit-nav">
          {prev ? (
            <a className="btn btn-line" href={href(`book/${subject}/${level}/${unitIndex - 1}`)}>
              <ChevronLeft size={16} aria-hidden /> <span>{unitTitle(prev.name)}</span>
            </a>
          ) : (
            <span />
          )}
          {next && (
            <a className="btn btn-line" href={href(`book/${subject}/${level}/${unitIndex + 1}`)}>
              <span>{unitTitle(next.name)}</span> <ChevronRight size={16} aria-hidden />
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
