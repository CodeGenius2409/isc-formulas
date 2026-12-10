// About the Creator on Settings: every word comes from src/content/about-creator.ts, and a part left empty there
// is not shown. The tests read the file rather than repeat its words, so editing it never breaks them.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AboutCreator, feedbackTarget, type AboutContent } from '../../src/components/AboutCreator';
import { ABOUT } from '../../src/content/about-creator';

const VERSION = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

/** A filled-in copy, so every part shows whatever the owner has left empty in the real file. */
const FULL: AboutContent = {
  ...ABOUT,
  name: 'A Name',
  line: 'A line about them.',
  made: 'What was made.',
  forWho: 'Who it is for.',
  why: 'Why it was made.',
  problems: ['First problem.', 'Second problem.', 'Third problem.'],
  built: 'How it was built.',
  feedbackText: 'Tell me.',
  feedbackLink: 'https://example.com/feedback',
  feedbackLinkText: 'Send feedback',
  newTabNote: '(opens in a new tab)',
  footer: 'Made somewhere',
  versionLabel: 'Version',
  headings: { title: 'About', made: 'Made', forWho: 'For', why: 'Why', problems: 'Problems', built: 'Built', feedback: 'Feedback' },
};

const render = (about: AboutContent = ABOUT, version = VERSION) => renderToStaticMarkup(<AboutCreator about={about} version={version} />);
const text = (html: string) => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const lines = (html: string) => text(html).split('\n').map((s) => s.trim()).filter(Boolean);
const items = (html: string) => html.match(/<li>/g)?.length ?? 0;

describe('About the Creator', () => {
  it('shows every part of the file as it stands, with the version from package.json', () => {
    const shown = lines(render());
    const h = ABOUT.headings;
    for (const value of [h.title, ABOUT.name, ABOUT.line, ABOUT.made, ABOUT.forWho, ABOUT.why, ABOUT.built, ...ABOUT.problems]) {
      if (value) expect(shown).toContain(value);
    }
    for (const [heading, value] of [[h.made, ABOUT.made], [h.forWho, ABOUT.forWho], [h.why, ABOUT.why], [h.built, ABOUT.built]]) {
      if (heading && value) expect(shown).toContain(heading);
    }
    const footer = [ABOUT.versionLabel ? `${ABOUT.versionLabel} ${VERSION}` : '', ABOUT.footer].filter(Boolean).join(' · ');
    if (footer) expect(shown.at(-1)).toBe(footer);
  });

  it('shows the parts in order: heading, name, line, then each part, then the footer', () => {
    const shown = lines(render(FULL, '9.8.7'));
    expect(shown).toEqual(['About', 'A Name', 'A line about them.', 'Made', 'What was made.', 'For', 'Who it is for.', 'Why', 'Why it was made.', 'Problems', 'First problem.', 'Second problem.', 'Third problem.', 'Built', 'How it was built.', 'Feedback', 'Tell me.', 'Send feedback', '(opens in a new tab)', 'Version 9.8.7 · Made somewhere']);
  });

  it('shows one list item per problem in the file', () => {
    expect(items(render())).toBe(ABOUT.problems.filter((p) => p.trim()).length);
    expect(items(render({ ...FULL, problems: ['Only one.'] }))).toBe(1);
    expect(items(render({ ...FULL, problems: ['1', '2', '3', '4', '5', '6'] }))).toBe(6);
  });

  it('hides a part whose text is empty, heading and all', () => {
    const parts = [
      ['made', 'Made', 'What was made.'],
      ['forWho', 'For', 'Who it is for.'],
      ['why', 'Why', 'Why it was made.'],
      ['built', 'Built', 'How it was built.'],
    ] as const;
    for (const [field, heading, value] of parts) {
      const shown = lines(render({ ...FULL, [field]: '' }));
      expect(shown).not.toContain(heading);
      expect(shown).not.toContain(value);
      // Only that part goes.
      for (const [, otherHeading] of parts.filter(([f]) => f !== field)) expect(shown).toContain(otherHeading);
    }
    expect(lines(render({ ...FULL, name: '' }))).not.toContain('A Name');
    expect(lines(render({ ...FULL, line: '' }))).not.toContain('A line about them.');
  });

  it('hides the list and its heading when there are no problems', () => {
    for (const problems of [[], ['', '  ']]) {
      const html = render({ ...FULL, problems });
      expect(html).not.toContain('<ul');
      expect(lines(html)).not.toContain('Problems');
    }
  });

  it('hides the whole Feedback part when there is no link', () => {
    const html = render({ ...FULL, feedbackLink: '' });
    expect(lines(html)).not.toContain('Feedback');
    expect(lines(html)).not.toContain('Tell me.');
    expect(html).not.toContain('<a');
    if (!ABOUT.feedbackLink) expect(render()).not.toContain('<a');
  });

  it('opens a web link in a new tab, and an email address normally', () => {
    const web = render(FULL);
    expect(web).toContain('href="https://example.com/feedback"');
    expect(web).toContain('target="_blank"');
    expect(web).toContain('rel="noopener"');
    expect(web).toContain('<span class="sr-only"> (opens in a new tab)</span>');

    const mail = render({ ...FULL, feedbackLink: 'mailto:someone@example.com' });
    expect(mail).toContain('href="mailto:someone@example.com"');
    expect(mail).not.toContain('target=');
    expect(mail).not.toContain('(opens in a new tab)');

    expect(feedbackTarget('someone@example.com')).toEqual({ href: 'mailto:someone@example.com', label: 'someone@example.com', newTab: false });
    expect(feedbackTarget('example.com/form')).toEqual({ href: 'https://example.com/form', label: 'example.com/form', newTab: true });
    expect(feedbackTarget('javascript:alert(1)')).toBeNull();
    expect(feedbackTarget('   ')).toBeNull();
  });

  it('uses the address as the link text when the link text is empty', () => {
    expect(lines(render({ ...FULL, feedbackLink: 'mailto:someone@example.com', feedbackLinkText: '' }))).toContain('someone@example.com');
  });

  it('builds the footer from what is left', () => {
    expect(lines(render({ ...FULL, footer: '' }, '1.2.3')).at(-1)).toBe('Version 1.2.3');
    expect(lines(render({ ...FULL, versionLabel: '' }, '1.2.3')).at(-1)).toBe('Made somewhere');
    expect(render({ ...FULL, versionLabel: '', footer: '' })).not.toContain('about-footer');
  });

  it('has no words of its own: with the file emptied, nothing is shown', () => {
    const empty: AboutContent = {
      ...FULL,
      ...Object.fromEntries(Object.entries(FULL).filter(([, v]) => typeof v === 'string').map(([k]) => [k, ''])),
      problems: [],
      headings: Object.fromEntries(Object.keys(FULL.headings).map((k) => [k, ''])) as AboutContent['headings'],
    };
    expect(text(render(empty, '1.0.0')).trim()).toBe('');
  });
});
