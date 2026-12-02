// The calculus, counting and probability simulators. v10: each is its own chunk, reached through this
// group's chunk so the registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const DerivativeTool = lazyRetry(() => import('./maths/Derivative'));

export const IntegralTool = lazyRetry(() => import('./maths/Integral'));

export const Limits = lazyRetry(() => import('./maths/Limits'));

export const BinomialProb = lazyRetry(() => import('./maths/BinomialProb'));

export const Combinatorics = lazyRetry(() => import('./maths/Combinatorics'));
