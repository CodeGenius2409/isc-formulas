// The Computer Science simulators. v10: each is its own chunk, reached through this group's chunk so
// the registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const LogicGates = lazyRetry(() => import('./cs/LogicGates'));

export const Adder = lazyRetry(() => import('./cs/Adder'));

/**
 * The number base converter (v9.1) is a study tool with its own chunk. It is reached through this
 * group's chunk, so the list of files it needs stays out of the first load with it.
 */
export const BaseConverter = lazyRetry(() => import('../tools/baseconv/BaseTool'));
