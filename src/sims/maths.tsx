// The algebra and geometry simulators. v10: each is its own chunk, reached through this group's chunk
// so the registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Quadratic = lazyRetry(() => import('./maths/Quadratic'));

export const Binomial = lazyRetry(() => import('./maths/Binomial'));

export const Trig = lazyRetry(() => import('./maths/Trig'));

export const ComplexLab = lazyRetry(() => import('./maths/Complex'));

export const Vectors = lazyRetry(() => import('./maths/Vectors'));
