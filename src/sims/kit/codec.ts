// A simulator's set-up in the address: reading a link (each value checked) and writing one (only what
// differs from a first visit). Pure, so tests and the state hook share it.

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

function num(raw: string | null): number | null {
  if (raw == null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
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
      const n = num(params.get(key));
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

/** Keeps every number within its limits, however it was entered: a box typed into, a link, a saved visit. */
export function clampSim<T extends SimState>(spec: SimSpec<T>, state: T): T {
  if (!spec.limits) return state;
  let out: SimState | null = null;
  for (const [key, lim] of Object.entries(spec.limits) as [string, readonly [number, number] | undefined][]) {
    const v = state[key];
    if (!lim || typeof v !== 'number' || !Number.isFinite(v)) continue;
    const c = clamp(v, lim);
    if (c !== v) (out ??= { ...state })[key] = c;
  }
  return (out as T | null) ?? state;
}

export function validSim<T extends SimState>(spec: SimSpec<T>, value: unknown): value is T {
  if (!value || typeof value !== 'object') return false;
  const v = value as SimState;
  return Object.keys(spec.defaults).every((k) => {
    if (typeof v[k] !== typeof spec.defaults[k]) return false;
    if (typeof v[k] !== 'number') return true;
    const n = v[k] as number;
    const lim = spec.limits?.[k];
    // A saved visit from outside the limits (from before they were kept) starts afresh.
    return Number.isFinite(n) && (!lim || (n >= lim[0] && n <= lim[1]));
  });
}

