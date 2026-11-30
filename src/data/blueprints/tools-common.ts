// What the tool-based blueprints share: a tool's "Show working" turned into a model answer and a
// marking scheme, and the link that opens the tool on the question's exact set-up. The answers come
// from the tools' own solvers, so a question and the tool can never disagree.
import type { SimulatorRef } from '../../practice/bank/types';
import type { Step as SolverStep } from '../../solver/solve';
import type { ToolId } from '../../tools/catalog';
import type { Step } from '../../tools/shared/Working';
import { texToText } from '../../tools/shared/tex-text';

export const $ = (tex: string) => `$${tex}$`;

/** One line of working as the model answer writes it: the words, then the maths. */
export function lineOf(s: Step): string {
  return [s.say, s.tex ? $(s.tex) : s.text].filter(Boolean).join(' ');
}

/** The whole working, one line each, as "Show a full model answer" lays it out. */
export function modelOf(steps: Step[]): string {
  return steps.map(lineOf).join('\n');
}

/** The working as the numeric parts' steps. */
export function solverSteps(steps: Step[]): SolverStep[] {
  return steps.filter((s) => s.tex || s.text || s.say).map((s) => ({ label: s.say ?? '', math: s.tex ? [s.tex] : [], note: !s.tex && s.text ? s.text : undefined }));
}

/** The plain-text answer of a working, for an MCQ or a mark point. */
export function plainOf(s: Step): string {
  return s.text ?? (s.tex ? texToText(s.tex) : (s.say ?? ''));
}

/** Opens the tool on exactly this question. Empty values are left out. */
export function toolLink(id: ToolId, query: Record<string, string | null | undefined>): SimulatorRef {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) if (v != null && v !== '') clean[k] = v;
  return { id, preset: {}, query: clean };
}
