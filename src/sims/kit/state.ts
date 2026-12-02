// State for a simulator, kept in the address as the v9 study tools keep theirs (useToolState): a link
// reproduces exactly what is on screen, a reload brings it back, and this device remembers the last
// visit. Inside a practice question, the question's values come first and nothing is kept.
import { useCallback, useMemo } from 'react';
import { getRoute } from '../../lib/router';
import { useToolState, type Codec } from '../../tools/shared/state';
import { clampSim, readSim, validSim, writeSim, type SimSpec, type SimState } from './codec';
import { useSimQuestion } from '../lib/question-mode';

export type { SimSpec, SimState, SimValue } from './codec';
export { readSim, writeSim } from './codec';

export type SimSetter<T> = (patch: Partial<T> | ((s: T) => Partial<T>)) => void;

/**
 * A simulator's state. `set` takes the keys that change. Inside a practice question (a preset in the
 * context), the question's numbers start it, the address is left alone and nothing is saved.
 */
export function useSimState<T extends SimState>(id: string, spec: SimSpec<T>): [T, SimSetter<T>, () => void] {
  const { preset } = useSimQuestion();
  const route = getRoute();
  const embedded = Boolean(preset) || !(route.path[0] === 'tools' && route.path[1] === id);
  const codec: Codec<T> = useMemo(
    () => ({
      read: (params) => (embedded ? null : readSim(spec, params)),
      write: (state) => writeSim(spec, state),
      valid: (v): v is T => validSim(spec, v),
    }),
    // The spec is a constant of the tool.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [embedded],
  );
  const initial = useCallback((): T => {
    if (!preset) return { ...spec.defaults };
    const out: SimState = { ...spec.defaults };
    for (const [k, v] of Object.entries(preset)) if (k in out && typeof out[k] === 'number' && Number.isFinite(v)) out[k] = v;
    return out as T;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);
  const [state, setState, reset] = useToolState<T>(id, initial, codec, { remember: !embedded });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const set: SimSetter<T> = useCallback((patch) => setState((s) => clampSim(spec, { ...s, ...(typeof patch === 'function' ? patch(s) : patch) })), [setState]);
  return [state, set, reset];
}
