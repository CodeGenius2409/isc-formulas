// The tools for a subject, at the foot of its contents. Loaded after the contents themselves, so the
// first screen carries none of it.
import { Wrench } from 'lucide-react';
import type { SubjectId } from '../../data/types';
import { href } from '../../lib/router';
import { toolsForSubject } from '../../tools/catalog';
import '../../tools/links.css';

export default function ContentsTools({ subject, onNavigate, current }: { subject: SubjectId; onNavigate?: () => void; current?: string | null }) {
  const tools = toolsForSubject(subject).filter((t) => t.subject === subject);
  if (!tools.length) return null;
  return (
    <div className="toc-tools">
      <p className="toc-tools-head">
        <Wrench size={14} aria-hidden /> Tools
      </p>
      {tools.map((t) => (
        <a key={t.id} className="toc-sub toc-tool" href={href(`tools/${t.id}`)} aria-current={current === t.id ? 'page' : undefined} onClick={onNavigate}>
          <span className="toc-num" aria-hidden />
          <span>{t.title}</span>
          <span />
        </a>
      ))}
    </div>
  );
}
