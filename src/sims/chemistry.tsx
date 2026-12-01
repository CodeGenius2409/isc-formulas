// The chemistry simulators. v10: each is its own chunk, reached through this group's chunk so the
// registry (on the first load) doesn't grow.
import { lazyRetry } from '../lib/retry-import';

export const Ph = lazyRetry(() => import('./chem/Ph'));

export const Molality = lazyRetry(() => import('./chem/Molality'));

export const GasLaw = lazyRetry(() => import('./chem/GasLaw'));

export const Equilibrium = lazyRetry(() => import('./chem/Equilibrium'));

export const Kinetics = lazyRetry(() => import('./chem/Kinetics'));

export const Arrhenius = lazyRetry(() => import('./chem/Arrhenius'));

export const Nernst = lazyRetry(() => import('./chem/Nernst'));
