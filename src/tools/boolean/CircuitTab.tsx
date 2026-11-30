// The Circuit tab: the builder, the expression read back gate by gate, ready-made circuits from the
// syllabus, and conversion to NAND or NOR gates only, with the steps.
import { Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Math as MathTex } from '../../components/Math';
import { CopyWorking, WorkingLines, type Step } from '../shared/Working';
import { treesOf, gnodeOf, gTex, gText, countGates, universal, READY_MADE, type Circuit, type GNode, type ReadyMade } from './circuit';
import { CircuitEditor, describeGate } from './CircuitEditor';
import { parseExpression, toTex, type Node } from './expr';

interface Props {
  circuit: Circuit;
  onChange: (c: Circuit) => void;
  tree: Node | null;
  name: string;
  readyMade: string | null;
  onReadyMade: (id: string | null) => void;
  onTidy: () => void;
  onUniversal: (gate: 'nand' | 'nor', trees: { name: string; tree: GNode }[]) => void;
  universalShown: 'nand' | 'nor' | null;
  /** What was converted, so the steps start from it rather than from the converted circuit. */
  universalFrom: { name: string; expr: string }[] | null;
}

/** A NAND or NOR tree written as nested complements, the way ISC answers write it. */
function universalText(g: GNode): string {
  if (g.kind === 'var') return g.name;
  if (g.kind === 'const') return String(g.v);
  const ins = g.ins.length === 1 ? [g.ins[0], g.ins[0]] : g.ins;
  const inner = ins.map(universalText);
  if (g.kind === 'nand') return `(${inner.join('.')})′`;
  if (g.kind === 'nor') return `(${inner.join(' + ')})′`;
  return gText(g);
}

function universalTex(g: GNode): string {
  if (g.kind === 'var') return g.name;
  if (g.kind === 'const') return String(g.v);
  const ins = g.ins.length === 1 ? [g.ins[0], g.ins[0]] : g.ins;
  const inner = ins.map(universalTex);
  if (g.kind === 'nand') return `\\overline{${inner.join('\\cdot ')}}`;
  if (g.kind === 'nor') return `\\overline{${inner.join('+')}}`;
  return gTex(g);
}

export function CircuitTab({ circuit, onChange, tree, name, readyMade, onReadyMade, onTidy, onUniversal, universalShown, universalFrom }: Props) {
  const [switches, setSwitches] = useState<Record<string, boolean>>({});
  const outputs = useMemo(() => treesOf(circuit), [circuit]);
  const rm: ReadyMade | undefined = READY_MADE.find((r) => r.id === readyMade);

  // Gates in order of how far from the inputs they are, each with what it gives.
  const order = useMemo(() => {
    const byId = new Map(circuit.gates.map((g) => [g.id, g]));
    return circuit.gates
      .filter((g) => g.kind !== 'input' && g.kind !== 'output' && g.kind !== 'const0' && g.kind !== 'const1')
      .sort((a, b) => a.x - b.x || a.y - b.y)
      .map((g, i) => ({ g, i, byId }));
  }, [circuit]);

  const steps: Step[] = [];
  order.forEach(({ g }, i) => {
    const sub = gateExpression(circuit, g.id);
    steps.push({ say: `Gate ${i + 1}, ${describeGate(g)}:`, tex: sub.tex, text: sub.text });
  });
  outputs.forEach((o) => steps.push({ say: `Output ${o.output.name}:`, tex: `${o.output.name}=${gTex(o.tree)}`, text: `${o.output.name} = ${gText(o.tree)}`, result: true }));

  const sources = universalFrom?.flatMap((u) => {
    try {
      return [{ name: u.name, tree: gnodeOf(parseExpression(u.expr)) }];
    } catch {
      return [];
    }
  }) ?? outputs.map((o) => ({ name: o.output.name ?? 'F', tree: o.tree }));
  const uni = universalShown ? sources.map((o) => ({ name: o.name, tree: universal(o.tree, universalShown) })) : null;
  const uniSteps: Step[] = uni
    ? [
        { say: universalShown === 'nand' ? 'Using NAND gates only: NOT A = (A.A)′, A.B = ((A.B)′)′ and A + B = (A′.B′)′.' : 'Using NOR gates only: NOT A = (A + A)′, A + B = ((A + B)′)′ and A.B = (A′ + B′)′.' },
        ...sources.map((o) => ({ say: `Start from ${o.name}:`, tex: `${o.name}=${gTex(o.tree)}`, text: `${o.name} = ${gText(o.tree)}` })),
        { say: universalShown === 'nand' ? 'Complement twice and apply De Morgan’s law, so every AND and OR becomes a NAND:' : 'Complement twice and apply De Morgan’s law, so every AND and OR becomes a NOR:' },
        ...uni.map((u) => ({ tex: `${u.name}=${universalTex(u.tree)}`, text: `${u.name} = ${universalText(u.tree)}`, result: true })),
        { say: `${uni.reduce((s, u) => s + countGates(u.tree), 0)} ${universalShown === 'nand' ? 'NAND' : 'NOR'} gates, where a gate used as NOT has both its inputs joined.` },
      ]
    : [];

  return (
    <div>
      <div className="circuit-top">
        <label>
          <span className="lbl">Ready-made circuits</span>
          <select className="field" value={readyMade ?? ''} onChange={(e) => onReadyMade(e.target.value || null)}>
            <option value="">From the expression</option>
            {READY_MADE.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
        <div className="tool-actions">
          <button type="button" className="btn btn-line" onClick={onTidy}>
            <Wand2 size={16} aria-hidden /> Draw it tidily
          </button>
          <button type="button" className="btn btn-line" aria-pressed={universalShown === 'nand'} onClick={() => onUniversal('nand', outputs.map((o) => ({ name: o.output.name ?? 'F', tree: o.tree })))}>
            NAND gates only
          </button>
          <button type="button" className="btn btn-line" aria-pressed={universalShown === 'nor'} onClick={() => onUniversal('nor', outputs.map((o) => ({ name: o.output.name ?? 'F', tree: o.tree })))}>
            NOR gates only
          </button>
        </div>
      </div>
      {rm && (
        <div className="circuit-rm">
          <p>
            <b>{rm.title}.</b> {rm.key}
          </p>
          <ul>
            {rm.outputs.map((o) => (
              <li key={o.name} className="math-host">
                {o.name} = {o.expr}
              </li>
            ))}
          </ul>
          <p className="tool-note">Its truth table is on the Truth table tab. Everything here can be edited.</p>
        </div>
      )}
      <CircuitEditor circuit={circuit} onChange={onChange} switches={switches} onSwitches={setSwitches} />
      <section className="tool-section" aria-labelledby="circuit-expr-h">
        <h3 id="circuit-expr-h">The expression, gate by gate</h3>
        {outputs.length === 0 ? (
          <p className="tool-note">Add an output lamp and wire it up to see the expression.</p>
        ) : (
          <>
            <WorkingLines steps={steps} />
            <div className="tool-actions">
              <CopyWorking title={`The circuit's expression${outputs.length > 1 ? 's' : ''}, gate by gate`} steps={steps} />
            </div>
          </>
        )}
        {tree && outputs.length === 1 && (
          <p className="tool-note mt-1">
            The {name} on the other tabs is{' '}
            <span className="math-host">
              <MathTex latex={toTex(tree)} />
            </span>
            .
          </p>
        )}
      </section>
      {uni && (
        <section className="tool-section" aria-labelledby="universal-h">
          <h3 id="universal-h">{universalShown === 'nand' ? 'NAND' : 'NOR'} gates only</h3>
          <WorkingLines steps={uniSteps} />
          <div className="tool-actions">
            <CopyWorking title={`Converting to ${universalShown === 'nand' ? 'NAND' : 'NOR'} gates only`} steps={uniSteps} />
          </div>
        </section>
      )}
    </div>
  );
}

function gateExpression(c: Circuit, id: string): { tex: string; text: string } {
  const trees = treesOf({ gates: [...c.gates, { id: '__probe', kind: 'output', x: 0, y: 0, ins: 1, name: '?' }], wires: [...c.wires, { id: '__w', from: id, to: '__probe', pin: 0 }] });
  const t = trees.find((x) => x.output.id === '__probe')!.tree;
  return { tex: gTex(t), text: gText(t) };
}
