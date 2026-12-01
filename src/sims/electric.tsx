// The electricity simulators. v10: each is its own chunk, reached through this group's chunk so the
// registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Lcr = lazyRetry(() => import('./physics/Lcr'));

export const Capacitor = lazyRetry(() => import('./physics/Capacitor'));
