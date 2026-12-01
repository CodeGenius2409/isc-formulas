// The modern physics simulators. v10: each is its own chunk, reached through this group's chunk so
// the registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Bohr = lazyRetry(() => import('./physics/Bohr'));

export const Photoelectric = lazyRetry(() => import('./physics/Photoelectric'));

export const Radioactive = lazyRetry(() => import('./physics/Radioactive'));
