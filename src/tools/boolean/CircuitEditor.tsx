// The circuit builder. Gates are dragged on a grid and wired from an output pin to an input pin;
// wires take right angles by themselves. A drag moves the drawing directly, through refs, and only
// the dropped position goes into state, so even 30 gates stay smooth on a slow phone.
import { Cable, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { gateH, GATE_NAMES, GATE_W, hasOut, pinAt, pinsIn, simulate, wireLabels, type Circuit, type Gate, type GateKind, type Wire } from './circuit';
import { GateBody, GateIcon, U } from './gates';

const PALETTE: GateKind[] = ['input', 'and', 'or', 'not', 'nand', 'nor', 'xor', 'xnor', 'output'];
const MORE: GateKind[] = ['const0', 'const1'];
const LETTERS = 'ABCDEGHIJKLMNOPQRSTUVWXYZ'.split('');

/** A right-angled path from an output pin to an input pin, with a turn in the gap between them. */
export function route(a: { x: number; y: number }, b: { x: number; y: number }, lane = 0): string {
  const x1 = a.x * U;
  const y1 = a.y * U;
  const x2 = b.x * U;
  const y2 = b.y * U;
  if (x2 - x1 >= 2 * U) {
    const xm = Math.round((x2 - U * 0.9 - lane * 4) / 2) * 2;
    return `M${x1} ${y1} H${Math.max(x1 + 6, xm)} V${y2} H${x2}`;
  }
  // Going back to the left: out, round, and in from the left.
  const ym = Math.max(y1, y2) + U * 1.5 + lane * 4;
  return `M${x1} ${y1} H${x1 + 10} V${ym} H${x2 - 10} V${y2} H${x2}`;
}

interface Props {
  circuit: Circuit;
  onChange: (c: Circuit) => void;
  /** Switch values, keyed by gate id. */
  switches: Record<string, boolean>;
  onSwitches: (s: Record<string, boolean>) => void;
}

let uid = 0;
const newId = (p: string) => `${p}u${Date.now().toString(36)}${uid++}`;

export function CircuitEditor({ circuit, onChange, switches, onSwitches }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gateRefs = useRef(new Map<string, SVGGElement>());
  const wireRefs = useRef(new Map<string, SVGPathElement[]>());
  const [sel, setSel] = useState<string | null>(null);
  const [selWire, setSelWire] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [labels, setLabels] = useState(true);
  const [more, setMore] = useState(false);
  const past = useRef<Circuit[]>([]);
  const future = useRef<Circuit[]>([]);
  const [, bump] = useState(0);

  const commit = useCallback(
    (next: Circuit) => {
      past.current.push(circuit);
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      onChange(next);
      bump((x) => x + 1);
    },
    [circuit, onChange],
  );

  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(circuit);
    onChange(prev);
    bump((x) => x + 1);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(circuit);
    onChange(next);
    bump((x) => x + 1);
  };

  const sim = useMemo(() => simulate(circuit, switches), [circuit, switches]);
  const exprs = useMemo(() => wireLabels(circuit), [circuit]);
  const byId = useMemo(() => new Map(circuit.gates.map((g) => [g.id, g])), [circuit]);

  const extent = useMemo(() => {
    let w = 26;
    let h = 10;
    for (const g of circuit.gates) {
      w = Math.max(w, g.x + GATE_W + (g.kind === 'output' ? 6 : 10));
      h = Math.max(h, g.y + gateH(g) + 3);
    }
    return { w, h };
  }, [circuit]);

  // Lanes keep wires turning into the same gate from sitting on top of each other.
  const lanes = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of circuit.wires) m.set(w.id, w.pin);
    return m;
  }, [circuit]);

  const toSvg = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: p.x / U, y: p.y / U };
  };

  // Dragging: the gate and its wires move by direct writes; state changes once, on release.
  const drag = useRef<{ id: string; dx: number; dy: number; x: number; y: number; moved: boolean; frame: number } | null>(null);
  const redrawWires = (id: string, at: { x: number; y: number }) => {
    const moved = { ...byId.get(id)!, ...at };
    for (const w of circuit.wires) {
      if (w.from !== id && w.to !== id) continue;
      const a = w.from === id ? moved : byId.get(w.from);
      const b = w.to === id ? moved : byId.get(w.to);
      if (!a || !b) continue;
      const d = route(pinAt(a, 'out'), pinAt(b, w.pin), lanes.get(w.id));
      wireRefs.current.get(w.id)?.forEach((p) => p.setAttribute('d', d));
    }
  };

  const onGateDown = (e: PointerEvent<SVGGElement>, g: Gate) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSel(g.id);
    setSelWire(null);
    const p = toSvg(e);
    drag.current = { id: g.id, dx: p.x - g.x, dy: p.y - g.y, x: g.x, y: g.y, moved: false, frame: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onGateMove = (e: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toSvg(e);
    const x = Math.max(0, Math.round(p.x - d.dx));
    const y = Math.max(0, Math.round(p.y - d.dy));
    if (x === d.x && y === d.y) return;
    d.x = x;
    d.y = y;
    d.moved = true;
    // One write per frame, however fast the pointer reports.
    if (d.frame) return;
    d.frame = requestAnimationFrame(() => {
      d.frame = 0;
      gateRefs.current.get(d.id)?.setAttribute('transform', `translate(${d.x * U} ${d.y * U})`);
      redrawWires(d.id, { x: d.x, y: d.y });
    });
  };
  const onGateUp = (g: Gate) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.frame) cancelAnimationFrame(d.frame);
    if (d.moved) commit({ ...circuit, gates: circuit.gates.map((x) => (x.id === d.id ? { ...x, x: d.x, y: d.y } : x)) });
    else if (g.kind === 'input') onSwitches({ ...switches, [g.id]: !switches[g.id] });
  };

  const connect = (fromId: string, toId: string, pin: number) => {
    if (fromId === toId) return;
    const wires = circuit.wires.filter((w) => !(w.to === toId && w.pin === pin));
    commit({ ...circuit, wires: [...wires, { id: newId('w'), from: fromId, to: toId, pin }] });
  };

  const remove = (id: string) => {
    commit({ gates: circuit.gates.filter((g) => g.id !== id), wires: circuit.wires.filter((w) => w.from !== id && w.to !== id) });
    setSel(null);
  };

  const add = (kind: GateKind) => {
    const used = new Set(circuit.gates.map((g) => g.name));
    const name = kind === 'input' ? LETTERS.find((l) => !used.has(l)) : kind === 'output' ? ['F', 'G', 'H', 'X', 'Y', 'Z'].find((l) => !used.has(l)) ?? 'F' : undefined;
    const right = Math.max(0, ...circuit.gates.map((g) => g.x));
    const x = kind === 'input' ? 0 : kind === 'output' ? right + 7 : Math.max(7, Math.min(right, 14));
    const y = Math.max(0, ...circuit.gates.filter((g) => Math.abs(g.x - x) < GATE_W + 2).map((g) => g.y + gateH(g) + 1));
    const g: Gate = { id: newId('g'), kind, x, y, ins: kind === 'not' || kind === 'output' ? 1 : kind === 'input' || kind.startsWith('const') ? 0 : 2, name };
    commit({ ...circuit, gates: [...circuit.gates, g] });
    setSel(g.id);
    requestAnimationFrame(() => gateRefs.current.get(g.id)?.focus());
  };

  const onGateKey = (e: KeyboardEvent<SVGGElement>, g: Gate) => {
    const step = e.shiftKey ? 4 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      const [dx, dy] = moves[e.key];
      commit({ ...circuit, gates: circuit.gates.map((x) => (x.id === g.id ? { ...x, x: Math.max(0, x.x + dx), y: Math.max(0, x.y + dy) } : x)) });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove(g.id);
    } else if ((e.key === 'Enter' || e.key === ' ') && g.kind === 'input') {
      e.preventDefault();
      onSwitches({ ...switches, [g.id]: !switches[g.id] });
    } else if (e.key === 'Enter' && from && pinsIn(g) > 0) {
      e.preventDefault();
      const free = Array.from({ length: pinsIn(g) }, (_, p) => p).find((p) => !circuit.wires.some((w) => w.to === g.id && w.pin === p)) ?? 0;
      connect(from, g.id, free);
      setFrom(null);
    } else if (e.key.toLowerCase() === 'c' && hasOut(g)) {
      e.preventDefault();
      setFrom(g.id);
    }
  };

  const onRootKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selWire && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault();
      commit({ ...circuit, wires: circuit.wires.filter((w) => w.id !== selWire) });
      setSelWire(null);
    } else if (e.key === 'Escape') {
      setFrom(null);
    }
  };

  useEffect(() => {
    if (sel && !byId.has(sel)) setSel(null);
  }, [sel, byId]);

  const ordered = useMemo(() => [...circuit.gates].sort((a, b) => a.x - b.x || a.y - b.y), [circuit]);
  // Logic gates are numbered in reading order, as "The expression, gate by gate" lists them.
  const numbers = useMemo(() => new Map(ordered.filter((g) => g.kind !== 'input' && g.kind !== 'output' && g.kind !== 'const0' && g.kind !== 'const1').map((g, i) => [g.id, i + 1])), [ordered]);
  const selected = sel ? byId.get(sel) : undefined;
  const fromGate = from ? byId.get(from) : undefined;

  return (
    <div className="circuit" onKeyDown={onRootKey}>
      <div className="circuit-palette" role="toolbar" aria-label="Add a gate">
        {PALETTE.map((k) => (
          // The name holds the word on the button, so speech control finds it by what it shows.
          <button key={k} type="button" className="palette-gate" onClick={() => add(k)} aria-label={k === 'input' ? 'Add switch (an input)' : k === 'output' ? 'Add lamp (the output)' : `Add ${GATE_NAMES[k]}`}>
            <GateIcon kind={k} />
            <span>{k === 'input' ? 'Switch' : k === 'output' ? 'Lamp' : GATE_NAMES[k]}</span>
          </button>
        ))}
        <button type="button" className="btn btn-quiet" aria-expanded={more} onClick={() => setMore(!more)}>
          More
        </button>
        {more &&
          MORE.map((k) => (
            <button key={k} type="button" className="palette-gate" onClick={() => add(k)} aria-label={`Add ${GATE_NAMES[k]}`}>
              <GateIcon kind={k} />
              <span>{GATE_NAMES[k]}</span>
            </button>
          ))}
      </div>
      <div className="circuit-bar">
        <button type="button" className="btn btn-quiet" onClick={undo} disabled={!past.current.length} aria-label="Undo (Ctrl+Z)">
          <Undo2 size={16} aria-hidden /> Undo
        </button>
        <button type="button" className="btn btn-quiet" onClick={redo} disabled={!future.current.length} aria-label="Redo (Ctrl+Y)">
          <Redo2 size={16} aria-hidden /> Redo
        </button>
        <label className="check-row">
          <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} /> Label the wires
        </label>
        {from && (
          <span className="circuit-hint" role="status">
            <Cable size={15} aria-hidden /> Wiring from {describeGate(fromGate)}: press an input pin{fromGate ? ', or Tab to a gate and press Enter' : ''}. Escape cancels.
          </span>
        )}
      </div>
      <div className="circuit-stage">
        <svg
          ref={svgRef}
          className="circuit-svg"
          viewBox={`-8 -8 ${extent.w * U + 16} ${extent.h * U + 24}`}
          style={{ minWidth: Math.min(extent.w * U * 0.62, 900), aspectRatio: `${extent.w * U + 16} / ${extent.h * U + 24}` }}
          onPointerDown={() => {
            setSel(null);
            setSelWire(null);
          }}
          role="group"
          aria-label={`Circuit with ${circuit.gates.length} gates and ${circuit.wires.length} wires`}
        >
          <defs>
            <pattern id="circuit-grid" width={U} height={U} patternUnits="userSpaceOnUse">
              <circle cx={0.5} cy={0.5} r={0.9} className="circuit-dot" />
            </pattern>
          </defs>
          <rect x={-8} y={-8} width={extent.w * U + 16} height={extent.h * U + 24} fill="url(#circuit-grid)" />
          {circuit.wires.map((w) => {
            const a = byId.get(w.from);
            const b = byId.get(w.to);
            if (!a || !b) return null;
            const on = sim.value.get(w.from) ?? false;
            const d = route(pinAt(a, 'out'), pinAt(b, w.pin), lanes.get(w.id));
            const setRef = (i: number) => (el: SVGPathElement | null) => {
              const list = wireRefs.current.get(w.id) ?? [];
              if (el) list[i] = el;
              wireRefs.current.set(w.id, list);
            };
            return (
              <g key={w.id}>
                <path
                  ref={setRef(0)}
                  d={d}
                  className="wire-hit"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelWire(w.id);
                    setSel(null);
                  }}
                />
                <path ref={setRef(1)} d={d} className="wire" data-on={on || undefined} data-selected={selWire === w.id || undefined} />
              </g>
            );
          })}
          {ordered.map((g) => {
            const value = sim.value.get(g.id);
            const label = labels ? exprs.get(g.id) : undefined;
            const out = pinAt(g, 'out');
            // What the drawing shows beside the gate, its number and the expression on its output, starts
            // its spoken name, so a reader and a speech-control user meet the same words.
            const shown = label && label.length <= 16 && g.kind !== 'input' ? label : '';
            const head = numbers.has(g.id) ? `Gate ${numbers.get(g.id)}${shown ? ` ${shown}` : ''}: ` : '';
            return (
              <g
                key={g.id}
                ref={(el) => {
                  if (el) gateRefs.current.set(g.id, el);
                  else gateRefs.current.delete(g.id);
                }}
                transform={`translate(${g.x * U} ${g.y * U})`}
                className="gate"
                data-selected={sel === g.id || undefined}
                data-open={sim.open.has(g.id) || undefined}
                tabIndex={0}
                role="button"
                aria-label={`${head}${g.kind === 'input' ? `Switch ${g.name} ${value ? 1 : 0} (${g.name} is ${value ? 1 : 0}). Enter switches it` : g.kind === 'output' ? `Lamp ${g.name} ${value ? 1 : 0} (it shows ${value ? 1 : 0})` : `${describeGate(g)}, output ${value ? 1 : 0}`}${exprs.get(g.id) ? `, gives ${exprs.get(g.id)}` : ''}. Arrow keys move it, Shift with an arrow moves further, Delete removes it${hasOut(g) ? ', C starts a wire from it' : ''}.`}
                onPointerDown={(e) => onGateDown(e, g)}
                onPointerMove={onGateMove}
                onPointerUp={() => onGateUp(g)}
                onKeyDown={(e) => onGateKey(e, g)}
                onFocus={() => setSel(g.id)}
              >
                <rect x={-4} y={-4} width={GATE_W * U + 8} height={gateH(g) * U + 8} className="gate-hit" />
                <GateBody gate={g} value={value} />
                {hasOut(g) && (
                  <circle
                    cx={(out.x - g.x) * U}
                    cy={(out.y - g.y) * U}
                    r={6}
                    className="pin pin-out"
                    data-active={from === g.id || undefined}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setFrom(from === g.id ? null : g.id);
                    }}
                  />
                )}
                {Array.from({ length: pinsIn(g) }, (_, p) => {
                  const pt = pinAt(g, p);
                  return (
                    <circle
                      key={p}
                      cx={(pt.x - g.x) * U}
                      cy={(pt.y - g.y) * U}
                      r={6}
                      className="pin pin-in"
                      data-ready={from ? true : undefined}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (from) {
                          connect(from, g.id, p);
                          setFrom(null);
                        }
                      }}
                    />
                  );
                })}
                {numbers.has(g.id) && (
                  <text x={10} y={-3} className="gate-number">
                    {numbers.get(g.id)}
                  </text>
                )}
                {shown && ' '}
                {shown && (
                  <text x={GATE_W * U + 3} y={(out.y - g.y) * U - 5} className="wire-label">
                    {shown}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="tool-note mt-1">
        Drag gates; press an output pin (right) and then an input pin (left) to wire them. Press a switch to change it. Tab moves between gates; arrows move one; C starts a wire from it and Enter on another gate ends it; Delete removes. Ctrl+Z undoes.
      </p>
      <ConnectPanel circuit={circuit} byId={byId} onConnect={connect} selected={selected} onRemove={remove} onRemoveWire={(id) => commit({ ...circuit, wires: circuit.wires.filter((w) => w.id !== id) })} onIns={(g, ins) => commit({ ...circuit, gates: circuit.gates.map((x) => (x.id === g.id ? { ...x, ins } : x)), wires: circuit.wires.filter((w) => !(w.to === g.id && w.pin >= ins)) })} onRename={(g, name) => commit({ ...circuit, gates: circuit.gates.map((x) => (x.id === g.id ? { ...x, name } : x)) })} />
    </div>
  );
}

export function describeGate(g: Gate | undefined): string {
  if (!g) return 'nothing';
  if (g.kind === 'input') return `Switch ${g.name}`;
  if (g.kind === 'output') return `Lamp ${g.name}`;
  if (g.kind === 'const0' || g.kind === 'const1') return GATE_NAMES[g.kind];
  return `${GATE_NAMES[g.kind]} gate${g.kind !== 'not' ? ` with ${g.ins} inputs` : ''}`;
}

/** Wiring and editing without a pointer: pick a source, a destination and a pin. */
function ConnectPanel({ circuit, byId, onConnect, selected, onRemove, onRemoveWire, onIns, onRename }: { circuit: Circuit; byId: Map<string, Gate>; onConnect: (from: string, to: string, pin: number) => void; selected?: Gate; onRemove: (id: string) => void; onRemoveWire: (id: string) => void; onIns: (g: Gate, ins: number) => void; onRename: (g: Gate, name: string) => void }) {
  const sources = circuit.gates.filter(hasOut);
  const targets = circuit.gates.filter((g) => pinsIn(g) > 0);
  const [src, setSrc] = useState('');
  const [dst, setDst] = useState('');
  const [pin, setPin] = useState(0);
  const dstGate = byId.get(dst);
  const name = (g: Gate) => `${describeGate(g)} (${g.x}, ${g.y})`;
  return (
    <details className="working circuit-connect">
      <summary>Connect, edit and list wires</summary>
      <div className="circuit-connect-body">
        <div className="circuit-connect-row">
          <label>
            <span className="lbl">From the output of</span>
            <select className="field" value={src} onChange={(e) => setSrc(e.target.value)}>
              <option value="">Choose a gate</option>
              {sources.map((g) => (
                <option key={g.id} value={g.id}>
                  {name(g)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="lbl">To the input of</span>
            <select
              className="field"
              value={dst}
              onChange={(e) => {
                setDst(e.target.value);
                setPin(0);
              }}
            >
              <option value="">Choose a gate</option>
              {targets.map((g) => (
                <option key={g.id} value={g.id}>
                  {name(g)}
                </option>
              ))}
            </select>
          </label>
          {dstGate && pinsIn(dstGate) > 1 && (
            <label>
              <span className="lbl">Pin</span>
              <select className="field" value={pin} onChange={(e) => setPin(Number(e.target.value))}>
                {Array.from({ length: pinsIn(dstGate) }, (_, p) => (
                  <option key={p} value={p}>
                    Input {p + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" className="btn btn-line" disabled={!src || !dst || src === dst} onClick={() => onConnect(src, dst, pin)}>
            <Cable size={16} aria-hidden /> Connect
          </button>
        </div>
        {selected && (
          <div className="circuit-connect-row">
            <span>
              Selected: <b>{describeGate(selected)}</b>
            </span>
            {(selected.kind === 'and' || selected.kind === 'or' || selected.kind === 'nand' || selected.kind === 'nor' || selected.kind === 'xor' || selected.kind === 'xnor') && (
              <label>
                <span className="lbl">Inputs</span>
                <select className="field" value={selected.ins} onChange={(e) => onIns(selected, Number(e.target.value))}>
                  {[2, 3, 4].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(selected.kind === 'input' || selected.kind === 'output') && (
              <label>
                <span className="lbl">{selected.kind === 'input' ? 'Variable' : 'Name'}</span>
                <input className="field num" style={{ width: '5rem' }} value={selected.name ?? ''} maxLength={selected.kind === 'input' ? 1 : 4} onChange={(e) => onRename(selected, selected.kind === 'input' ? e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 1) : e.target.value.slice(0, 4))} />
              </label>
            )}
            <button type="button" className="btn btn-quiet" onClick={() => onRemove(selected.id)}>
              <Trash2 size={16} aria-hidden /> Remove it
            </button>
          </div>
        )}
        <ul className="circuit-wires">
          {circuit.wires.map((w: Wire) => (
            <li key={w.id}>
              {describeGate(byId.get(w.from))} to {describeGate(byId.get(w.to))}
              {byId.get(w.to) && pinsIn(byId.get(w.to)!) > 1 ? `, input ${w.pin + 1}` : ''}
              <button type="button" className="btn btn-quiet" aria-label={`Remove the wire from ${describeGate(byId.get(w.from))} to ${describeGate(byId.get(w.to))}`} onClick={() => onRemoveWire(w.id)}>
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

