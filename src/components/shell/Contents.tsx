import { Suspense, useEffect, useRef } from 'react';
import { lazyRetry } from '../../lib/retry-import';
import { Search } from 'lucide-react';
import { additions } from '../../custom/merge';
import { customStore } from '../../custom/store';
import { getClass, getSubject, splitUnitName, unitTitle } from '../../data/book';
import type { ClassLevel, SubjectId, UnitStatus } from '../../data/types';
import { shouldAnimate } from '../../lib/motion';
import { goAgainIfHere, href } from '../../lib/router';
import { useStore } from '../../lib/store';
import { openPalette } from '../../state/ui';

export const STATUS_LABEL: Partial<Record<UnitStatus, string>> = {
  practical: 'Practical, no theory marks',
};

// The subject's tools, at the foot of its contents, loaded after the contents themselves.
const ContentsTools = lazyRetry<{ subject: SubjectId; onNavigate?: () => void; current?: string | null }>(() => import('./ContentsTools'));

/** Room left around the current item, so its neighbours show too. */
const TOC_MARGIN = 48;

interface Props {
  subject: SubjectId;
  level: ClassLevel;
  unitIndex: number | null;
  subtopicIndex: number | null;
  onNavigate?: () => void;
  /** The tool whose page is open, marked in the Tools group. */
  currentTool?: string | null;
}

/** The syllabus tree: units with counts, and the open unit's sub-topics. */
export function Contents({ subject, level, unitIndex, subtopicIndex, onNavigate, currentTool }: Props) {
  const info = getSubject(subject);
  const cls = getClass(subject, level);
  const toc = useRef<HTMLElement>(null);
  const placed = useRef(false);
  const custom = useStore(customStore);
  const added = additions(custom.formulas, subject, level);

  // The contents can be longer than the screen, so it keeps the reader's place in view.
  // A frame later, because a sheet isn't laid out until its own effect has opened it.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const list = toc.current;
      const here = list?.querySelector('[aria-current="location"]');
      if (!list || !here) return;
      const box = list.getBoundingClientRect();
      const item = here.getBoundingClientRect();
      const above = item.top - box.top - TOC_MARGIN;
      const below = item.bottom - box.bottom + TOC_MARGIN;
      const delta = above < 0 ? above : below > 0 ? below : 0;
      if (delta) list.scrollBy({ top: delta, behavior: placed.current && shouldAnimate() ? 'smooth' : 'auto' });
      placed.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [unitIndex, subtopicIndex]);

  return (
    <>
      <div className="contents-head" data-subject={subject}>
        <div className="contents-title">
          <a href={href(`book/${subject}/${level}`)} className="font-display text-step-2 font-bold no-underline" onClick={onNavigate}>
            {info.label}
          </a>
          <span className="num text-step--1 text-ink-3" title={`ISC paper code ${info.code}`}>
            {info.code}
          </span>
        </div>
        <div className="seg mt-2" role="group" aria-label="Class">
          {info.classes.map((c) => (
            <a key={c.level} href={href(`book/${subject}/${c.level}`)} aria-current={c.level === level ? 'true' : undefined} onClick={onNavigate}>
              Class {c.level}
            </a>
          ))}
        </div>
        <button type="button" className="find-trigger" onClick={openPalette}>
          <Search size={16} aria-hidden /> Find a formula
          <kbd aria-hidden>/</kbd>
        </button>
      </div>
      <nav ref={toc} className="toc" aria-label={`${info.label} Class ${level} contents`} data-subject={subject}>
        {cls?.units.map((unit, i) => {
          const { number } = splitUnitName(unit.name);
          const open = unitIndex === i;
          return (
            <div key={unit.name}>
              <a
                className="toc-unit"
                href={href(`book/${subject}/${level}/${i}`)}
                data-open={open || undefined}
                aria-current={open && subtopicIndex == null ? 'location' : undefined}
                onClick={() => {
                  goAgainIfHere(href(`book/${subject}/${level}/${i}`));
                  onNavigate?.();
                }}
              >
                <span className="toc-num num">{number}</span>
                <span>
                  {unitTitle(unit.name)}
                  {STATUS_LABEL[unit.status] && <span className="status-label block">{STATUS_LABEL[unit.status]}</span>}
                </span>
                <span className="toc-count num">{unit.count + (added.get(i)?.total ?? 0)}</span>
              </a>
              {open &&
                [...unit.subtopics.map((sub) => ({ name: sub.name, count: sub.count + (added.get(i)?.inSection.get(sub.name) ?? 0) })), ...(added.get(i)?.extraSections ?? [])].map((sub, j) => (
                  <a
                    key={sub.name}
                    className="toc-sub"
                    href={href(`book/${subject}/${level}/${i}`, { s: String(j) })}
                    aria-current={subtopicIndex === j ? 'location' : undefined}
                    onClick={() => {
                      goAgainIfHere(href(`book/${subject}/${level}/${i}`, { s: String(j) }));
                      onNavigate?.();
                    }}
                  >
                    <span className="toc-num num">
                      {number}.{j + 1}
                    </span>
                    <span>{sub.name}</span>
                    <span className="toc-count num">{sub.count}</span>
                  </a>
                ))}
            </div>
          );
        })}
        <Suspense fallback={null}>
          <ContentsTools subject={subject} onNavigate={onNavigate} current={currentTool} />
        </Suspense>
      </nav>
    </>
  );
}
