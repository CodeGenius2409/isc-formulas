import type { ReactNode } from 'react';
import { version as appVersion } from '../../package.json';
import { ABOUT } from '../content/about-creator';
// Inlined into the Settings chunk rather than linked: a stylesheet of its own would add its file name to the
// first load's list of lazy files (index.js), and the first load must not grow.
import css from './about-creator.css?inline';

export type AboutContent = typeof ABOUT;

/** Where the feedback link goes, and whether it opens in a new tab. Null when there is no usable link. */
export function feedbackTarget(link: string): { href: string; label: string; newTab: boolean } | null {
  const value = link.trim();
  if (!value) return null;
  if (/^mailto:/i.test(value)) return { href: value, label: value.replace(/^mailto:/i, '').split('?')[0], newTab: false };
  if (/^https?:\/\//i.test(value)) return { href: value, label: value, newTab: true };
  // The file is edited by hand: a bare email address or a bare web address still works.
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(value)) return { href: `mailto:${value}`, label: value, newTab: false };
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) return null;
  return { href: `https://${value}`, label: value, newTab: true };
}

function Part({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="about-part">
      {heading && <h3>{heading}</h3>}
      {children}
    </div>
  );
}

/**
 * "About the Creator", the last box on Settings. Every word comes from src/content/about-creator.ts,
 * and anything left empty there is not shown. The one card in the app, approved in DECISIONS.md.
 */
export function AboutCreator({ about = ABOUT, version = appVersion }: { about?: AboutContent; version?: string }) {
  const h = about.headings;
  const problems = about.problems.filter((p) => p.trim());
  const feedback = feedbackTarget(about.feedbackLink);
  const footer = [about.versionLabel && version ? `${about.versionLabel} ${version}` : '', about.footer].filter(Boolean).join(' · ');

  return (
    <section className="about-creator" aria-labelledby={h.title ? 'about-creator-h' : undefined} aria-label={h.title ? undefined : about.name || undefined} data-testid="about-creator">
      <style href="about-creator" precedence="default">
        {css}
      </style>
      <div className="about-body">
        {h.title && <h2 id="about-creator-h">{h.title}</h2>}
        {about.name && <p className="about-name">{about.name}</p>}
        {about.line && <p className="about-line">{about.line}</p>}
        {about.made && (
          <Part heading={h.made}>
            <p>{about.made}</p>
          </Part>
        )}
        {about.forWho && (
          <Part heading={h.forWho}>
            <p>{about.forWho}</p>
          </Part>
        )}
        {about.why && (
          <Part heading={h.why}>
            <p>{about.why}</p>
          </Part>
        )}
        {problems.length > 0 && (
          <Part heading={h.problems}>
            <ul className="about-list">
              {problems.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </Part>
        )}
        {about.built && (
          <Part heading={h.built}>
            <p>{about.built}</p>
          </Part>
        )}
        {feedback && (
          <Part heading={h.feedback}>
            <p>
              {about.feedbackText && <>{about.feedbackText} </>}
              <a href={feedback.href} {...(feedback.newTab ? { target: '_blank', rel: 'noopener' } : {})}>
                {about.feedbackLinkText || feedback.label}
                {feedback.newTab && about.newTabNote && <span className="sr-only"> {about.newTabNote}</span>}
              </a>
            </p>
          </Part>
        )}
        {footer && <p className="about-footer">{footer}</p>}
      </div>
    </section>
  );
}
