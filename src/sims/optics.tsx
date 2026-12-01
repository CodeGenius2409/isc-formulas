// The optics simulators. v10: each is its own chunk, reached through this group's chunk so the
// registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Snell = lazyRetry(() => import('./physics/Snell'));

export const Ydse = lazyRetry(() => import('./physics/Ydse'));
