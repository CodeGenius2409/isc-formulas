// The mechanics and oscillation simulators. v10: each is its own chunk, reached through this group's
// chunk so the registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Shm = lazyRetry(() => import('./physics/Shm'));

export const Wave = lazyRetry(() => import('./physics/Wave'));

export const Atwood = lazyRetry(() => import('./physics/Atwood'));

export const Inclined = lazyRetry(() => import('./physics/Inclined'));

export const Collision = lazyRetry(() => import('./physics/Collision'));

export const Spring = lazyRetry(() => import('./physics/Spring'));

export const Vernier = lazyRetry(() => import('./physics/Measure'));
