// The converter's link: everything on screen as a short query, so a link reproduces it. Kept apart
// from the component so that blueprints and tests can read a link without a browser.
import type { Via } from './working';

export type Tab = 'chart' | 'arith' | 'comp' | 'codes' | 'practice' | 'java';
export type ArithOp = 'add' | 'sub' | 'mul';
export type CompMode = 'neg' | 'sub' | 'add';

export interface State {
  /** The base of the number typed, and the text as typed. */
  from: number;
  text: string;
  to: number;
  /** The "Any base" box's base. */
  any: number;
  /** Which box is being typed in, when two boxes show the same base. Not in the link. */
  box?: string;
  places: number;
  group: boolean;
  via: Via;
  show: boolean;
  step: boolean;
  tab: Tab;
  bits: number;
  fbits: boolean;
  ab: number;
  op: ArithOp;
  a: string;
  b: string;
  cm: CompMode;
  /** Width for complements; 0 is "as written". */
  cw: number;
  ck: 'ones' | 'twos';
  nx: string;
  sa: string;
  sb: string;
  xa: string;
  xb: string;
  ch: string;
  code: string;
  cb: number;
  bcd: string;
  ref: boolean;
}

export const DEFAULT: State = {
  from: 10,
  text: '10.625',
  to: 2,
  any: 5,
  places: 6,
  group: true,
  via: 'binary',
  show: true,
  step: false,
  tab: 'chart',
  bits: 8,
  fbits: false,
  ab: 2,
  op: 'add',
  a: '11011110',
  b: '101001',
  cm: 'sub',
  cw: 0,
  ck: 'ones',
  nx: '-45',
  sa: '1011010',
  sb: '0110111',
  xa: '100',
  xb: '50',
  ch: 'Java',
  code: '65',
  cb: 10,
  bcd: '2028',
  ref: false,
};

const KEYS = ['f', 'n', 'to', 'y', 'p', 'g', 'v', 'h', 's', 'tab', 'w', 'fb', 'ab', 'op', 'a', 'b', 'cm', 'cw', 'ck', 'nx', 'sa', 'sb', 'xa', 'xb', 'ch', 'code', 'cb', 'bcd', 'ref'];

const base = (raw: string | null, fallback: number) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 2 && n <= 16 ? n : fallback;
};
const oneOf = <T extends string>(raw: string | null, options: readonly T[], fallback: T): T => (options.includes(raw as T) ? (raw as T) : fallback);

export function readState(p: URLSearchParams): State | null {
  if (!KEYS.some((k) => p.has(k))) return null;
  const from = base(p.get('f'), DEFAULT.from);
  return {
    ...DEFAULT,
    from,
    text: p.get('n') ?? DEFAULT.text,
    to: base(p.get('to'), from === 10 ? 2 : 10),
    any: base(p.get('y'), DEFAULT.any),
    places: Math.min(20, Math.max(1, Number(p.get('p')) || DEFAULT.places)),
    group: p.get('g') !== '0',
    via: p.get('v') === 'decimal' ? 'decimal' : 'binary',
    show: p.get('h') !== '1',
    step: p.get('s') === '1',
    tab: oneOf(p.get('tab'), ['chart', 'arith', 'comp', 'codes', 'practice', 'java'] as const, DEFAULT.tab),
    bits: [4, 8, 12, 16].includes(Number(p.get('w'))) ? Number(p.get('w')) : DEFAULT.bits,
    fbits: p.get('fb') === '1',
    ab: [2, 8, 16].includes(Number(p.get('ab'))) ? Number(p.get('ab')) : DEFAULT.ab,
    op: oneOf(p.get('op'), ['add', 'sub', 'mul'] as const, DEFAULT.op),
    a: p.get('a') ?? DEFAULT.a,
    b: p.get('b') ?? DEFAULT.b,
    cm: oneOf(p.get('cm'), ['neg', 'sub', 'add'] as const, DEFAULT.cm),
    cw: [0, 4, 8, 16].includes(Number(p.get('cw'))) ? Number(p.get('cw')) : DEFAULT.cw,
    ck: p.get('ck') === 'twos' ? 'twos' : 'ones',
    nx: p.get('nx') ?? DEFAULT.nx,
    sa: p.get('sa') ?? DEFAULT.sa,
    sb: p.get('sb') ?? DEFAULT.sb,
    xa: p.get('xa') ?? DEFAULT.xa,
    xb: p.get('xb') ?? DEFAULT.xb,
    ch: p.get('ch') ?? DEFAULT.ch,
    code: p.get('code') ?? DEFAULT.code,
    cb: [2, 10, 16].includes(Number(p.get('cb'))) ? Number(p.get('cb')) : DEFAULT.cb,
    bcd: p.get('bcd') ?? DEFAULT.bcd,
    ref: p.get('ref') === '1',
  };
}

export function writeState(s: State): Record<string, string | null> {
  const tab = s.tab;
  const not = <T,>(v: T, d: T) => (v === d ? null : String(v));
  return {
    f: String(s.from),
    n: s.text,
    to: String(s.to),
    y: not(s.any, DEFAULT.any),
    p: not(s.places, DEFAULT.places),
    g: s.group ? null : '0',
    v: s.via === 'decimal' ? 'decimal' : null,
    h: s.show ? null : '1',
    s: s.step ? '1' : null,
    tab: not(tab, DEFAULT.tab),
    w: tab === 'chart' ? not(s.bits, DEFAULT.bits) : null,
    fb: tab === 'chart' && s.fbits ? '1' : null,
    ab: tab === 'arith' ? String(s.ab) : null,
    op: tab === 'arith' ? s.op : null,
    a: tab === 'arith' ? s.a : null,
    b: tab === 'arith' ? s.b : null,
    cm: tab === 'comp' ? s.cm : null,
    cw: tab === 'comp' ? String(s.cw) : null,
    ck: tab === 'comp' && s.cm === 'sub' ? s.ck : null,
    nx: tab === 'comp' && s.cm === 'neg' ? s.nx : null,
    sa: tab === 'comp' && s.cm === 'sub' ? s.sa : null,
    sb: tab === 'comp' && s.cm === 'sub' ? s.sb : null,
    xa: tab === 'comp' && s.cm === 'add' ? s.xa : null,
    xb: tab === 'comp' && s.cm === 'add' ? s.xb : null,
    ch: tab === 'codes' ? s.ch : null,
    code: tab === 'codes' ? s.code : null,
    cb: tab === 'codes' ? not(s.cb, DEFAULT.cb) : null,
    bcd: tab === 'codes' ? s.bcd : null,
    ref: s.ref ? '1' : null,
  };
}
