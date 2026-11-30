// The periodic table: coloured by a property on a scale that reads in both themes and without
// colour, with the trends, their reasons and the anomalies, a graph along a period or group, a
// detail panel with orbital boxes, a comparison of up to four elements, and a quiz.
import { Minus, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Toggle } from '../../sims/lib/ui';
import { qNum, useToolState } from '../shared/state';
import { TabPanel, Tabs, ToolBar } from '../shared/ui';
import { ANOMALIES, BY_SYMBOL, BY_Z, findElements, formatValue, legendRanges, PROPS, scaleEdges, spokenValue, stepOf, type PropKey, type ViewKey } from './data';
import { Detail } from './Detail';
import type { GraphPick } from './data';
import { CompareMode, GraphMode, QuizMode, type QuizState } from './Modes';
import { PeriodicTable, ScaleLegend } from './Table';
import './periodic.css';

type Tab = 'explore' | 'graph' | 'compare' | 'quiz';
type GraphProp = Exclude<PropKey, 'character'>;

interface State {
  tab: Tab;
  view: ViewKey;
  layout: 'table' | 'list';
  values: boolean;
  anomalies: boolean;
  sel: number | null;
  picked: number[];
  graphProp: GraphProp;
  graph: GraphPick;
  quiz: QuizState;
  zoom: number;
}

const VIEWS: ViewKey[] = ['block', 'radius', 'ie', 'en', 'egh', 'character'];
const TABS: Tab[] = ['explore', 'graph', 'compare', 'quiz'];

const DEFAULT: State = {
  tab: 'explore',
  view: 'block',
  layout: 'table',
  values: false,
  anomalies: false,
  sel: null,
  picked: [],
  graphProp: 'ie',
  graph: { kind: 'period', n: 3 },
  quiz: { prop: 'any', at: 0, chose: null, right: 0, done: 0 },
  zoom: 0,
};

const zFrom = (s: string | null) => {
  if (!s) return null;
  const n = Number(s);
  if (Number.isInteger(n) && BY_Z.has(n)) return n;
  return BY_SYMBOL.get(s.toLowerCase())?.z ?? null;
};

export function PeriodicTool() {
  const [s, setS, reset] = useToolState<State>('periodic', () => DEFAULT, {
    read: (p) => {
      const keys = ['t', 'v', 'el', 'cmp', 'g', 'vals', 'anom', 'list'];
      if (!keys.some((k) => p.has(k))) return null;
      const g = p.get('g');
      const gm = g ? /^(p|g)(\d+)$/.exec(g) : null;
      const gp = (['radius', 'ie', 'en', 'egh'] as GraphProp[]).find((k) => k === p.get('gp'));
      return {
        ...DEFAULT,
        tab: TABS.find((t) => t === p.get('t')) ?? 'explore',
        view: VIEWS.find((v) => v === p.get('v')) ?? DEFAULT.view,
        layout: p.get('list') === '1' ? 'list' : 'table',
        values: p.get('vals') === '1',
        anomalies: p.get('anom') === '1',
        sel: zFrom(p.get('el')),
        picked: (p.get('cmp') ?? '')
          .split(',')
          .map(zFrom)
          .filter((z): z is number => z !== null)
          .slice(0, 4),
        graphProp: gp ?? DEFAULT.graphProp,
        graph: gm
          ? {
              kind: gm[1] === 'p' ? 'period' : 'group',
              n: Math.min(gm[1] === 'p' ? 7 : 18, Math.max(1, Number(gm[2]))),
            }
          : DEFAULT.graph,
        zoom: Math.max(-2, Math.min(2, qNum(p, 'zoom') ?? 0)),
      };
    },
    write: (x) => ({
      t: x.tab === 'explore' ? null : x.tab,
      v: x.view === 'block' ? null : x.view,
      list: x.layout === 'list' ? '1' : null,
      vals: x.values ? '1' : null,
      anom: x.anomalies ? '1' : null,
      el: x.sel ? BY_Z.get(x.sel)!.symbol : null,
      cmp: x.picked.length ? x.picked.map((z) => BY_Z.get(z)!.symbol).join(',') : null,
      g: x.tab === 'graph' ? `${x.graph.kind === 'period' ? 'p' : 'g'}${x.graph.n}` : null,
      gp: x.tab === 'graph' ? x.graphProp : null,
      zoom: x.zoom ? String(x.zoom) : null,
    }),
    valid: (v): v is State => typeof v === 'object' && v !== null && 'view' in v && 'quiz' in v && Array.isArray((v as State).picked),
  });
  const set = (patch: Partial<State>) => setS((x) => ({ ...x, ...patch }));
  const [focusZ, setFocusZ] = useState(() => s.sel ?? 1);

  const view = s.view;
  const edges = useMemo(() => (view === 'block' ? [] : scaleEdges(view)), [view]);
  const ranges = useMemo(() => (view === 'block' ? [] : legendRanges(view, edges)), [view, edges]);
  const comparing = s.tab === 'compare';
  const selected = s.sel ? BY_Z.get(s.sel)! : null;

  const pick = (z: number) => {
    if (comparing) {
      setS((x) => ({
        ...x,
        picked: x.picked.includes(z) ? x.picked.filter((p) => p !== z) : [...x.picked, z].slice(-4),
      }));
    } else set({ sel: s.sel === z ? null : z });
  };

  const viewLabel = view === 'block' ? 'block' : PROPS[view].label.toLowerCase();
  const legend = <ScaleLegend view={view} ranges={ranges} source={view === 'block' ? undefined : PROPS[view].source} />;
  const showTable = s.tab === 'explore' || s.tab === 'compare';

  return (
    <div className="periodic-tool" style={{ ['--pt-zoom' as string]: String(1 + s.zoom * 0.15) }}>
      <ToolBar onReset={reset}>
        {showTable && (
          <>
            <label className="pt-colour">
              <span className="lbl">Colour by</span>
              <select className="field" value={view} onChange={(e) => set({ view: e.target.value as ViewKey })}>
                {VIEWS.map((v) => (
                  <option key={v} value={v}>
                    {v === 'block' ? 'Block' : PROPS[v].label}
                  </option>
                ))}
              </select>
            </label>
            <Toggle label="Show values" checked={s.values} onChange={(values) => set({ values })} />
            <Toggle label="Mark anomalies" checked={s.anomalies} onChange={(anomalies) => set({ anomalies })} />
          </>
        )}
      </ToolBar>
      <Tabs
        idBase="pt"
        label="Periodic table"
        value={s.tab}
        onChange={(tab) => set({ tab })}
        tabs={[
          { id: 'explore', label: 'Explore' },
          { id: 'graph', label: 'Graph' },
          { id: 'compare', label: 'Compare' },
          { id: 'quiz', label: 'Quiz' },
        ]}
      />
      <TabPanel idBase="pt" tab={s.tab}>
        {showTable && (
          <>
            <div className="pt-layout-bar">
              <div className="seg" role="group" aria-label="Layout">
                <button type="button" aria-pressed={s.layout === 'table'} onClick={() => set({ layout: 'table' })}>
                  Table
                </button>
                <button type="button" aria-pressed={s.layout === 'list'} onClick={() => set({ layout: 'list' })}>
                  List
                </button>
              </div>
              {s.layout === 'table' && (
                <span className="pt-zoom">
                  <button type="button" className="btn btn-quiet" onClick={() => set({ zoom: Math.max(-2, s.zoom - 1) })} disabled={s.zoom <= -2} aria-label="Smaller cells">
                    <Minus size={16} aria-hidden />
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => set({ zoom: Math.min(2, s.zoom + 1) })} disabled={s.zoom >= 2} aria-label="Larger cells">
                    <Plus size={16} aria-hidden />
                  </button>
                </span>
              )}
              <p className="tool-note pt-hint">{comparing ? 'Pick two to four elements to compare.' : 'Pick an element for its details. In the table, the arrow keys move and Enter opens.'}</p>
            </div>
            {view !== 'block' && <Trends prop={view} />}
            {s.layout === 'table' ? (
              <>
                <div className="pt-legend-out">{legend}</div>
                <div className="pt-scroll">
                  <PeriodicTable
                    view={view}
                    edges={edges}
                    values={s.values}
                    anomalies={s.anomalies}
                    selected={s.sel}
                    picked={comparing ? s.picked : undefined}
                    onPick={pick}
                    legend={legend}
                    label={`Periodic table, coloured by ${viewLabel}`}
                    focusZ={focusZ}
                    onFocusZ={setFocusZ}
                  />
                </div>
              </>
            ) : (
              <>
                {legend}
                <ElementList view={view} edges={edges} picked={comparing ? s.picked : undefined} selected={s.sel} onPick={pick} />
              </>
            )}
            {s.anomalies && <AnomalyList view={view} />}
          </>
        )}
        {s.tab === 'explore' && selected && <Detail e={selected} onClose={() => set({ sel: null })} />}
        {s.tab === 'explore' && !selected && <p className="tool-note mt-2">No element picked yet. Try Cr or Cu for configurations that break the Aufbau order, or colour by ionisation enthalpy and mark the anomalies.</p>}
        {comparing && <CompareMode picked={s.picked} onRemove={(z) => set({ picked: s.picked.filter((p) => p !== z) })} />}
        {s.tab === 'graph' && <GraphMode prop={s.graphProp} onProp={(graphProp) => set({ graphProp })} pick={s.graph} onPick={(graph) => set({ graph })} />}
        {s.tab === 'quiz' && <QuizMode quiz={s.quiz} onQuiz={(quiz) => set({ quiz })} />}
      </TabPanel>
    </div>
  );
}

function Trends({ prop }: { prop: PropKey }) {
  const def = PROPS[prop];
  return (
    <div className="pt-trends">
      <p>
        <span className="pt-arrow" aria-hidden>
          →
        </span>
        <span>
          <strong>Across a period, {def.across.dir}.</strong> {def.across.why}
        </span>
      </p>
      <p>
        <span className="pt-arrow" aria-hidden>
          ↓
        </span>
        <span>
          <strong>Down a group, {def.down.dir}.</strong> {def.down.why}
        </span>
      </p>
    </div>
  );
}

function AnomalyList({ view }: { view: ViewKey }) {
  const list = ANOMALIES.filter((a) => view === 'block' || a.prop === view);
  return (
    <section className="tool-section pt-anomalies" aria-labelledby="pt-anom">
      <h2 id="pt-anom">{view === 'block' ? 'Anomalies in the trends' : `Anomalies in ${PROPS[view].label.toLowerCase()}`}</h2>
      {list.length === 0 ? (
        <p className="tool-note">None named in the syllabus for this property. Metallic character follows the trends.</p>
      ) : (
        <dl className="pt-anomaly-list">
          {list.map((a) => (
            <div key={a.id}>
              <dt>
                <span className="pt-flag-inline" aria-hidden>
                  !
                </span>{' '}
                {a.title}
                {view === 'block' && <small> ({PROPS[a.prop].label.toLowerCase()})</small>}
              </dt>
              <dd>{a.why}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function ElementList({ view, edges, selected, picked, onPick }: { view: ViewKey; edges: number[]; selected: number | null; picked?: number[]; onPick: (z: number) => void }) {
  const [q, setQ] = useState('');
  const found = useMemo(() => findElements(q), [q]);
  return (
    <div className="pt-list">
      <label className="pt-search">
        <Search size={16} aria-hidden />
        <span className="sr-only">Find an element</span>
        <input className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, symbol or atomic number" autoComplete="off" spellCheck={false} />
      </label>
      <p className="sr-only" aria-live="polite">
        {found.length} element{found.length === 1 ? '' : 's'}
      </p>
      <ul className="pt-list-items">
        {found.map((e) => {
          const on = picked ? picked.includes(e.z) : selected === e.z;
          const v = view === 'block' ? `${e.block}-block` : formatValue(view, e);
          return (
            <li key={e.z}>
              <button type="button" className="pt-list-row" aria-pressed={on} onClick={() => onPick(e.z)}>
                <span className="sr-only">{`${e.name}, ${e.symbol}, ${e.z}, ${view === 'block' ? `${e.block}-block` : spokenValue(view, e)}`}</span>
                <span className="pt-list-z" aria-hidden>{e.z}</span>
                <span className="pt-swatch" data-step={view === 'block' ? undefined : (stepOf(view, e, edges) ?? undefined)} data-none={view !== 'block' && stepOf(view, e, edges) === null ? '' : undefined} data-block={view === 'block' ? e.block : undefined} aria-hidden />
                <span className="pt-list-sym" aria-hidden>{e.symbol}</span>
                <span className="pt-list-name" aria-hidden>{e.name}</span>
                <span className="pt-list-val" aria-hidden>{v === null ? <span className="pt-none">no value</span> : `${v}${view !== 'block' && PROPS[view].unit ? ` ${PROPS[view].unit}` : ''}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className="tool-note">No element matches “{q}”.</p>}
    </div>
  );
}
