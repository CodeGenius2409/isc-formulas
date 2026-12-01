// Gate symbols in the distinctive (ANSI/IEEE) shapes the papers draw: the flat-backed AND, the
// curved OR, the NOT triangle and its bubble. Line drawings in currentColor, like the book's figures.
import type { ReactElement } from 'react';
import { gateH, GATE_W, pinsIn, type Gate } from './circuit';

export const U = 16;

const bubble = (x: number, y: number) => <circle cx={x + 4} cy={y} r={4} className="gate-line" />;

/** The body, drawn in the gate's own box: (0, 0) top left, GATE_W × height grid units. */
/** A gate as drawn in the circuit. `bare` leaves out its letters and values, for an icon beside its name. */
export function GateBody({ gate, value, bare }: { gate: Gate; value?: boolean; bare?: boolean }) {
  const h = gateH(gate) * U;
  const w = GATE_W * U;
  const mid = h / 2;
  const k = pinsIn(gate);
  const pinY = (p: number) => (h / (k + 1)) * (p + 1);
  const front = w - 12;
  const stubs: ReactElement[] = [];
  if (gate.kind !== 'input' && gate.kind !== 'const0' && gate.kind !== 'const1' && gate.kind !== 'output') {
    stubs.push(<line key="out" x1={front} y1={mid} x2={w} y2={mid} className="gate-line" />);
  }
  switch (gate.kind) {
    case 'input':
    case 'const0':
    case 'const1': {
      const label = gate.kind === 'input' ? gate.name : gate.kind === 'const1' ? '1' : '0';
      return (
        <g>
          <rect x={0} y={4} width={2 * U - 4} height={h - 8} rx={3} className="gate-line gate-switch" data-on={value || undefined} />
          {!bare && (
            <text x={U - 2} y={mid} dy="0.35em" textAnchor="middle" className="gate-text">
              {label}
            </text>
          )}
          <line x1={2 * U - 4} y1={mid} x2={2 * U} y2={mid} className="gate-line" />
          {/* A space between the letter and the value, so they read as two words. */}
          {gate.kind === 'input' && !bare && ' '}
          {gate.kind === 'input' && !bare && (
            <text x={U - 2} y={h + 9} textAnchor="middle" className="gate-small">
              {value ? '1' : '0'}
            </text>
          )}
        </g>
      );
    }
    case 'output':
      return (
        <g>
          <line x1={0} y1={mid} x2={10} y2={mid} className="gate-line" />
          <circle cx={22} cy={mid} r={11} className="gate-line gate-lamp" data-on={value || undefined} />
          {!bare && (
            <>
              {/* The name first, then the value, as the gate's spoken name gives them. */}
              <text x={38} y={mid} dy="0.35em" className="gate-text">
                {gate.name}
              </text>{' '}
              <text x={22} y={mid} dy="0.35em" textAnchor="middle" className="gate-text gate-lamp-text" data-on={value || undefined}>
                {value ? '1' : '0'}
              </text>
            </>
          )}
        </g>
      );
    case 'not':
      return (
        <g>
          <line x1={0} y1={mid} x2={10} y2={mid} className="gate-line" />
          <path d={`M10 ${mid - 11} L${front - 8} ${mid} L10 ${mid + 11} Z`} className="gate-line gate-fill" />
          {bubble(front - 8, mid)}
          {stubs}
        </g>
      );
    case 'and':
    case 'nand': {
      const end = gate.kind === 'nand' ? front - 8 : front;
      const r = Math.min(h / 2, (end - 8) / 1.2);
      const flat = end - r;
      return (
        <g>
          {Array.from({ length: k }, (_, p) => (
            <line key={p} x1={0} y1={pinY(p)} x2={8} y2={pinY(p)} className="gate-line" />
          ))}
          <path d={`M8 2 H${flat} A${r} ${mid - 2} 0 0 1 ${flat} ${h - 2} H8 Z`} className="gate-line gate-fill" />
          {gate.kind === 'nand' && bubble(end, mid)}
          {stubs}
        </g>
      );
    }
    case 'or':
    case 'nor':
    case 'xor':
    case 'xnor': {
      const end = gate.kind === 'nor' || gate.kind === 'xnor' ? front - 8 : front;
      const back = gate.kind === 'xor' || gate.kind === 'xnor' ? 12 : 7;
      const bow = 8;
      // Input lines run in to the curved back.
      const curveX = (y: number) => back + bow * (1 - ((2 * (y - mid)) / h) ** 2);
      return (
        <g>
          {Array.from({ length: k }, (_, p) => (
            <line key={p} x1={0} y1={pinY(p)} x2={curveX(pinY(p))} y2={pinY(p)} className="gate-line" />
          ))}
          {(gate.kind === 'xor' || gate.kind === 'xnor') && <path d={`M${back - 6} 2 Q${back - 6 + bow * 2} ${mid} ${back - 6} ${h - 2}`} className="gate-line" fill="none" />}
          <path d={`M${back} 2 Q${back + bow * 2} ${mid} ${back} ${h - 2} Q${end - 12} ${h - 2} ${end} ${mid} Q${end - 12} 2 ${back} 2 Z`} className="gate-line gate-fill" />
          {(gate.kind === 'nor' || gate.kind === 'xnor') && bubble(end, mid)}
          {stubs}
        </g>
      );
    }
  }
}

/** A small picture of a gate for the palette. */
export function GateIcon({ kind }: { kind: Gate['kind'] }) {
  const g: Gate = { id: 'icon', kind, x: 0, y: 0, ins: kind === 'not' || kind === 'output' ? 1 : 2, name: kind === 'input' ? 'A' : 'F' };
  const h = gateH(g) * U;
  return (
    <svg width={GATE_W * U * 0.6} height={h * 0.6} viewBox={`-2 -2 ${GATE_W * U + 4} ${h + 14}`} aria-hidden className="gate-icon">
      <GateBody gate={g} bare />
    </svg>
  );
}
