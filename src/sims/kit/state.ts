// State for a simulator, kept in the address as the v9 study tools keep theirs (useToolState): a link
// reproduces exactly what is on screen, a reload brings it back, and this device remembers the last
// visit. Inside a practice question, the question's values come first and nothing is kept.
import { useCallback, useMemo } from 'react';
import { getRoute } from '../../lib/router';
import { qNum, useToolState, type Codec } from '../../tools/shared/state';
import { useSimQuestion } from '../lib/question-mode';

export type SimValue = number | string | boolean;
export type SimState = Record<string, SimValue>;

export interface SimSpec<T extends SimState> {
  /** The values a first visit shows. Their types are the types of the state. */
  defaults: T;
  /** The words a string may be, such as the modes. Anything else in a link is ignored. */
  choices?: Partial<Record<keyof T, readonly string[]>>;
  /** Limits a number from a link must keep to; out-of-range values in a link are clamped. */
  limits?: Partial<Record<keyof T, readonly [number, number]>>;
}

function clamp(v: number, lim?: readonly [number, number]): number {
  return lim ? Math.min(lim[1], Math.max(lim[0], v)) : v;
}

/** Reads a set-up from an address: only the keys it names, each checked; null when it names none. */
export function readSim<T extends SimState>(spec: SimSpec<T>, params: URLSearchParams): T | null {
  const out: SimState = { ...spec.defaults };
  let any = false;
  for (const key of Object.keys(spec.defaults)) {
    const raw = params.get(key);
    if (raw == null) continue;
    const def = spec.defaults[key];
    if (typeof def === 'number') {
      const n = qNum(params, key);
      if (n == null) continue;
      out[key] = clamp(n, spec.limits?.[key]);
    } else if (typeof def === 'boolean') {
      if (raw !== '1' && raw !== '0' && raw !== 'true' && raw !== 'false') continue;
      out[key] = raw === '1' || raw === 'true';
    } else {
      const allowed = spec.choices?.[key];
      if (allowed && !allowed.includes(raw)) continue;
      out[key] = raw;
    }
    any = true;
  }
  return any ? (out as T) : null;
}

/** The query for a set-up: only what differs from a first visit, so a link stays short. */
export function writeSim<T extends SimState>(spec: SimSpec<T>, state: T): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const key of Object.keys(spec.defaults)) {
    const v = state[key];
    const def = spec.defaults[key];
    if (v === def || v == null) out[key] = null;
    else if (typeof v === 'boolean') out[key] = v ? '1' : '0';
    else if (typeof v === 'number') out[key] = String(Number(v.toPrecision(12)));
    else out[key] = v;
  }
  return out;
}

function validSim<T extends SimState>(spec: SimSpec<T>, value: unknown): value is T {
  if (!value || typeof value !== 'object') return false;
  const v = value as SimState;
  return Object.keys(spec.defaults).every((k) => typeof v[k] === typeof spec.defaults[k] && (typeof v[k] !== 'number' || Number.isFinite(v[k] as number)));
}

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
  const set: SimSetter<T> = useCallback((patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) })), [setState]);
  return [state, set, reset];
}
