// Physics questions answered by the Optics bench's own solver: a lens or mirror, the image's position,
// size and nature, worked in the New Cartesian convention, with the ray diagram in the answer and the
// bench opened on the same set-up.
import type { Gen } from '../../practice/gen/gen';
import { image, isLens, nature, signedF, working, type ElementKind } from '../../tools/optics/physics';
import { blueprintsFor } from './dsl';
import { modelOf, plainOf, toolLink } from './tools-common';
import type { Blueprint, TheoryBody } from './types';

const { custom } = blueprintsFor('physics', 'XII');

const r2 = (x: number) => String(Number(x.toFixed(2))).replace('-', '−');

function benchQuestion(g: Gen): TheoryBody {
  const kind = g.pick(['convex-lens', 'concave-lens', 'concave-mirror', 'convex-mirror'] as ElementKind[]);
  const F = g.pick([10, 12, 15, 20]);
  const U = g.pick([5, 6, 8, 18, 20, 24, 25, 30, 36, 40, 45, 60].filter((d) => d !== F));
  const f = signedF(kind, F);
  const u = -U;
  const img = image(kind, u, f);
  if (img.atInfinity || Math.abs(img.v) > 200) g.retry('image too far');
  const steps = working(kind, u, f);
  const name = kind.replace('-', ' ');
  const lens = isLens(kind);
  const results = steps.filter((s) => s.result);
  const mStep = steps.find((s) => s.say === 'Magnification:')!;
  const diagram = lens
    ? ({ kind: 'lens', lens: kind === 'convex-lens' ? 'convex' : 'concave', f: F, u: U, fLabel: `f = ${F} cm`, uLabel: `${U} cm` } as const)
    : ({ kind: 'mirror', mirror: kind === 'concave-mirror' ? 'concave' : 'convex', f: F, u: U, fLabel: `f = ${F} cm`, uLabel: `${U} cm` } as const);
  return g.theory(
    `An object 2 cm tall stands ${U} cm in front of a ${name} of focal length ${F} cm. Find the position of the image, its magnification, height and nature, and draw a ray diagram.`,
    [
      [`${lens ? '1/v − 1/u = 1/f' : '1/v + 1/u = 1/f'} with u = −${U} cm and f = ${r2(f)} cm (New Cartesian signs, or any consistent convention).`, 1],
      [`${plainOf(results[0])}.`, 1],
      [`${plainOf(mStep)}, so the image is ${r2(Math.abs(img.m) * 2)} cm tall.`, 1],
      [`${nature(img)}.`, 1],
      ['A ray diagram with two principal rays meeting (or appearing to meet) at the image.', 1],
    ],
    {
      model: modelOf(steps),
      diagram,
      answerDiagram: { ...diagram, rays: 1 },
      simulator: toolLink('optics', { el: kind, f: String(F), u: String(u), h: '2' }),
      facts: [`bench-${kind}`],
    },
  );
}

export const physicsTools: Blueprint[] = [custom('tool-bench', [6, 'a', 5, 2], { type: 'numerical', format: 'long' }, benchQuestion)];
