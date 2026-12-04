// v11 part 2: a formula links to a tool only when the tool really computes or draws it.
//  - Every linked formula exists, and every tool exists.
//  - Every query uses only the keys the tool reads, and only the choices it offers; the larger tools'
//    own readers accept each query (Boolean expressions parse, matrices and equations read, the
//    lines-and-planes objects and calculation are valid, the salt and titration labs know the ion or
//    scenario).
//  - Each tool's formulas are about what the tool does: a check on the formula's name, section and LaTeX.
//  - Formulas reviewed and left out stay out, and a spot-check of 30 formulas has exactly the expected tools.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Chunk, Manifest, SharedEntry } from '../../src/data/types';
import { readState } from '../../src/tools/baseconv/link';
import { READY_MADE } from '../../src/tools/boolean/circuit';
import { LETTER_SETS, parseInput } from '../../src/tools/boolean/expr';
import { TOOLS } from '../../src/tools/catalog';
import { FORMULA_TOOLS, toolsForFormula } from '../../src/tools/formula-tools';
import { paramToGrid } from '../../src/tools/matrix/MatrixInput';
import { parseSystem } from '../../src/tools/matrix/equations';
import { BY_SYMBOL } from '../../src/tools/periodic/data';
import { ANIONS, CATIONS } from '../../src/tools/salt/chemistry';
import { parseBlock } from '../../src/sims/lib/circuit-v10';
import { scenarioById } from '../../src/tools/titration/model';

const generated = path.resolve('src/data/generated');
const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8')) as T;
const manifest = read<Manifest>('manifest.json');
const shared = read<Record<string, SharedEntry>>('shared.json');

/** Every formula in the book: its name, its section's name and its LaTeX. */
const formulas = new Map<string, { name: string; section: string; latex: string }>();
for (const s of manifest.subjects) {
  for (const level of ['XI', 'XII'] as const) {
    const file = `${s.id}-${level}.json`;
    if (!fs.existsSync(path.join(generated, file))) continue;
    for (const u of read<Chunk>(file).units) {
      for (const sub of u.subtopics) {
        for (const it of sub.items) {
          const e = 'ref' in it ? shared[it.ref] : it;
          const id = 'ref' in it ? it.ref : it.id;
          if (!formulas.has(id)) formulas.set(id, { name: e.name, section: sub.name, latex: e.latex ?? '' });
        }
      }
    }
  }
}

const links = Object.entries(FORMULA_TOOLS).flatMap(([tool, ids]) => Object.keys(ids).map((id) => ({ tool, id, query: toolsForFormula(id).find((t) => t.tool.id === tool)?.query ?? '' })));
const params = (q: string) => new URLSearchParams(q);

// The simulators' state: the keys of each SPEC's defaults, and each choice's options, read from the source.
const SIM_FILES: Record<string, string> = {
  vernier: 'physics/Measure.tsx', atwood: 'physics/Atwood.tsx', inclined: 'physics/Inclined.tsx', collision: 'physics/Collision.tsx', projectile: 'Projectile.tsx', spring: 'physics/Spring.tsx',
  shm: 'physics/Shm.tsx', wave: 'physics/Wave.tsx', circuits: 'Circuits.tsx', capacitor: 'physics/Capacitor.tsx', lcr: 'physics/Lcr.tsx', snell: 'physics/Snell.tsx',
  ydse: 'physics/Ydse.tsx', bohr: 'physics/Bohr.tsx', photoelectric: 'physics/Photoelectric.tsx', radioactive: 'physics/Radioactive.tsx', ph: 'chem/Ph.tsx',
  molality: 'chem/Molality.tsx', titration: 'Titration.tsx', gaslaw: 'chem/GasLaw.tsx', equilibrium: 'chem/Equilibrium.tsx', kinetics: 'chem/Kinetics.tsx',
  arrhenius: 'chem/Arrhenius.tsx', nernst: 'chem/Nernst.tsx', binomial: 'maths/Binomial.tsx', binomialprob: 'maths/BinomialProb.tsx', quadratic: 'maths/Quadratic.tsx',
  complex: 'maths/Complex.tsx', trig: 'maths/Trig.tsx', combinatorics: 'maths/Combinatorics.tsx', derivative: 'maths/Derivative.tsx', integral: 'maths/Integral.tsx',
  limits: 'maths/Limits.tsx', vectors: 'maths/Vectors.tsx', logic: 'cs/LogicGates.tsx', adder: 'cs/Adder.tsx',
};
const SIM_SOURCES = fs
  .readdirSync(path.resolve('src/sims'), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => fs.readFileSync(path.resolve('src/sims', f), 'utf8'))
  .join('\n');
function simSpec(tool: string) {
  const src = fs.readFileSync(path.resolve('src/sims', SIM_FILES[tool]), 'utf8').replace(/\r\n/g, '\n');
  const start = src.indexOf('const SPEC = {');
  const spec = src.slice(start, src.indexOf('\n};', start));
  const defaults = spec.slice(spec.indexOf('defaults:'), spec.indexOf('choices:') > 0 ? spec.indexOf('choices:') : undefined);
  const keys = new Set([...defaults.matchAll(/[{,\s](\w+):/g)].map((m) => m[1]));
  // The choices line(s) only: up to "limits:" or the end of the SPEC.
  const ci = spec.indexOf('choices:');
  const choicesText = ci > 0 ? spec.slice(ci, spec.indexOf('limits:', ci) > 0 ? spec.indexOf('limits:', ci) : undefined) : '';
  const choices = new Map<string, string[] | 'elsewhere'>();
  for (const m of choicesText.slice('choices:'.length).matchAll(/(\w+):\s*(\[[^\]]*\]|[\w.]+(?:\([^)]*\))?)/g)) {
    choices.set(m[1], m[2].startsWith('[') ? [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1]) : 'elsewhere');
  }
  return { keys, choices };
}

/** Keys the larger tools read from a link. */
const TOOL_KEYS: Record<string, string[]> = {
  boolean: ['e', 'v', 't', 'f', 'u', 'r', 'c', 'n', 'a'],
  baseconv: ['f', 'n', 'to', 'y', 'p', 'g', 'v', 'h', 's', 'tab', 'w', 'fb', 'ab', 'op', 'a', 'b', 'cm', 'cw', 'ck', 'nx', 'sa', 'sb', 'xa', 'xb', 'ch', 'code', 'cb', 'bcd', 'ref'],
  matrices: ['a', 'b', 'c', 'op', 'k', 'along', 'props', 'method', 'solve', 'eqs', 'n', 'id', 'x', 'nice', 'big'],
  'lines-planes': ['o', 'calc', 'a', 'b', 'c', 'v', 'lab', 'grid', 'mv', 't'],
  optics: ['el', 'u', 'f', 'x', 'second', 'f2', 'd', 'h', 'rays', 'mode', 't'],
  periodic: ['t', 'v', 'el', 'cmp', 'vals', 'anom', 'list', 'g', 'gp'],
  'titration-lab': ['s', 'seed', 'mode', 'b', 'f', 'v', 'pip'],
  'salt-analysis': ['n', 'mode', 'ion'],
};

/**
 * What each tool's formulas are about, tested on name, section and LaTeX together. A typing slip in an
 * id lands on a neighbouring formula, which this catches.
 */
const ABOUT: Record<string, RegExp> = {
  vernier: /vernier|screw gauge|least count|zero error|zero correction|pitch|sphere|wire/i,
  atwood: /pulley|atwood|string|tension|connected|table/i,
  inclined: /incline|slope|friction|repose/i,
  collision: /collision|restitution|elastic|momentum|wall|rebound/i,
  projectile: /projectile|range|flight|height|horizontal|trajectory|thrown|launch/i,
  spring: /spring|hooke|elastic potential/i,
  shm: /SHM|harmonic|oscillat|pendulum|spring|displacement|velocity|acceleration|energy|phase|period/i,
  wave: /beat|standing|stationary|harmonic|overtone|pipe|string|node|fundamental|wave|frequenc/i,
  circuits: /kirchhoff|series|parallel|wheatstone|metre bridge|potentiometer|internal resistance|cell|terminal|resist|ohm|current|emf/i,
  capacitor: /capacit|dielectric|slab|energy/i,
  lcr: /impedance|resonan|quality|reactance|LCR|power|bandwidth|phase|rms|current/i,
  snell: /snell|refract|critical|total internal|apparent|depth|lateral/i,
  ydse: /fringe|young|double|YDSE|path difference|bright|dark/i,
  bohr: /bohr|orbit|energy|radius|rydberg|spectral|wavelength|velocity|level|hydrogen|series/i,
  photoelectric: /photo|work function|threshold|stopping|einstein|photon|kinetic/i,
  radioactive: /decay|half|activity|mean life|radioactiv|remaining|nuclei/i,
  ph: /pH|pOH|buffer|henderson|hydrolysis|ionisation|ionic product|K_w|acid|base/i,
  molality: /molarity|molality|mole fraction|dilution|mass percent|solution|moles|concentration|M_1V_1/i,
  titration: /titration|equivalence|indicator|buffer|half.neutral/i,
  gaslaw: /boyle|charles|gay|ideal gas|combined|gas equation|PV/i,
  equilibrium: /K_?c|K_?p|quotient|chatelier|equilibrium/i,
  kinetics: /order|half.life|integrated|rate|concentration/i,
  arrhenius: /arrhenius|activation|temperature|catalyst/i,
  nernst: /nernst|cell|emf|electrode|gibbs|E\^/i,
  binomial: /binomial|term|pascal|coefficient|independent|expansion/i,
  binomialprob: /binomial|bernoulli|P\(X/i,
  quadratic: /quadratic|discriminant|roots|vertex|sum and product/i,
  complex: /complex|modulus|argument|polar|conjugate|square root|argand|i\^|real|imaginary|euler/i,
  trig: /trig|angle|quadrant|ratio|allied|sin|cos|tan|°|degree|radian/i,
  combinatorics: /permutation|combination|nPr|nCr|factorial|circular|arrangement|selection|word|at least/i,
  derivative: /derivative|differentiat|slope|tangent|first principles|increasing|decreasing|maxim|minim|critical|product rule|quotient|d\/dx|\\frac\{d/i,
  integral: /area|integral|\\int/i,
  limits: /lim/i,
  vectors: /vector|resultant|dot|scalar product|cross|angle between|addition|projection|triangle|parallelogram|magnitude/i,
  logic: /gate|NAND|NOR|XOR|XNOR|AND|OR|NOT|negation|conjunction|disjunction|truth/i,
  adder: /adder/i,
  boolean: /law|theorem|K-map|karnaugh|minterm|maxterm|SOP|POS|gate|adder|subtractor|multiplexer|decoder|encoder|de morgan|absorption|consensus|negation|complement|canonical|postulate|NAND|NOR|XOR|XNOR|majority|universal|truth|identity|idempotent|commutative|associative|distributive|excluded|contradiction|K-map|from NAND|from NOR|layout|cells|group|corners|adjacen|don.t care|three-input|gray/i,
  baseconv: /binary|octal|hexa|decimal|base|complement|ASCII|unicode|positional|subtraction|addition|multiplication|range|codes?|java/i,
  matrices: /matri|determinant|adjoint|inverse|system|cofactor|minor|singular|consisten|transpose|symmetric|scalar|addition|multipl|AX|equation|row operation|triangular/i,
  'lines-planes': /line|plane|distance|angle|image|foot|direction|skew|coplanar|intersect|vector|cross|dot|scalar|projection|intercept|unit|perpendicular|collinear|area/i,
  optics: /lens|mirror|magnification|focal|power|prism|deviation|practical|combination/i,
  periodic: /configuration|ionisation|electronegativ|radi|electron gain|block|periodic|aufbau|anomal|valence|exceptional|d-block|chromium|copper/i,
  'titration-lab': /titr|molarity|strength|crystallisation|purity|concordant|KMnO|mohr|oxalic|carbonate|hydroxide|permanganate|indicator|methyl orange/i,
  'salt-analysis': /carbonate|acetate|chloride|nitrate|sulphate|ammoni|lead|alumin|zinc|barium|strontium|calcium|magnesium|flame|group|CO2|silver halide/i,
};

describe('formula → tool links', () => {
  it('link only formulas in the book, to tools that exist', () => {
    const toolIds = new Set(TOOLS.map((t) => t.id));
    for (const tool of Object.keys(FORMULA_TOOLS)) expect(toolIds.has(tool as never), tool).toBe(true);
    const missing = links.filter((l) => !formulas.has(l.id)).map((l) => `${l.tool} ${l.id}`);
    expect(missing).toEqual([]);
    expect(links.length).toBeGreaterThan(800);
  });

  it('open each simulator with keys and choices it really has', () => {
    const bad: string[] = [];
    for (const tool of Object.keys(SIM_FILES)) {
      const { keys, choices } = simSpec(tool);
      for (const [id, query] of Object.entries(FORMULA_TOOLS[tool] ?? {})) {
        for (const [k, v] of params(query)) {
          if (!keys.has(k)) bad.push(`${tool} ${id}: no key ${k}`);
          const options = choices.get(k);
          if (options === 'elsewhere' && !SIM_SOURCES.includes(`'${v}'`)) bad.push(`${tool} ${id}: ${k}=${v} is not an option anywhere in the simulators`);
          if (Array.isArray(options) && !options.includes(v)) bad.push(`${tool} ${id}: ${k}=${v} is not one of ${options.join(', ')}`);
          if (!options && v !== '' && k !== 'c' && k !== 'word' && !Number.isFinite(Number(v))) bad.push(`${tool} ${id}: ${k}=${v} is not a number`);
        }
        const c = params(query).get('c');
        if (tool === 'circuits' && c) expect(parseBlock(c), `${id} circuit ${c}`).not.toBeNull();
      }
    }
    expect(bad).toEqual([]);
  });

  it('open the larger tools with queries their own readers accept', () => {
    const bad: string[] = [];
    for (const [tool, keys] of Object.entries(TOOL_KEYS)) {
      for (const [id, query] of Object.entries(FORMULA_TOOLS[tool] ?? {})) {
        const p = params(toolsForFormula(id).find((t) => t.tool.id === tool)!.query);
        for (const k of p.keys()) if (!keys.includes(k)) bad.push(`${tool} ${id}: no key ${k}`);
        const fail = (why: string) => bad.push(`${tool} ${id}: ${why} (${query})`);
        if (tool === 'boolean') {
          const e = p.get('e');
          const r = p.get('r');
          if (!e && !r) fail('neither an expression nor a ready-made circuit');
          if (r && !READY_MADE.some((m) => m.id === r)) fail(`no ready-made ${r}`);
          if (e) {
            const letters = LETTER_SETS[p.get('v') ?? 'ABCD'];
            try {
              parseInput(e, letters);
            } catch (err) {
              fail(`expression does not parse: ${(err as Error).message}`);
            }
          }
          if (p.get('t') && !['expression', 'truth', 'kmap', 'circuit'].includes(p.get('t')!)) fail('no such tab');
        }
        if (tool === 'baseconv') {
          const s = readState(p);
          if (!s) fail('the converter reads nothing');
          if (p.get('tab') && s?.tab !== p.get('tab')) fail('tab not read');
          if (p.get('n') && p.get('f')) {
            const digits = '0123456789ABCDEF'.slice(0, Number(p.get('f')));
            if (![...p.get('n')!.toUpperCase()].every((ch) => ch === '.' || digits.includes(ch))) fail('number has digits outside its base');
          }
        }
        if (tool === 'matrices') {
          for (const k of ['a', 'b']) if (p.get(k) && !paramToGrid(p.get(k))) fail(`grid ${k} does not read`);
          if (!p.get('a') && !p.get('op') && !p.get('eqs')) fail('the tool reads nothing');
          if (p.get('eqs')) {
            try {
              parseSystem(p.get('eqs')!);
            } catch (err) {
              fail(`equations do not parse: ${(err as Error).message}`);
            }
          }
        }
        if (tool === 'lines-planes') {
          const objs = JSON.parse(p.get('o') ?? '[]') as [string, string, string][];
          if (!objs.length) fail('no objects');
          const names = objs.map((o) => o[1]);
          for (const k of ['a', 'b', 'c']) if (p.get(k) && !names.includes(p.get(k)!)) fail(`${k} names no object`);
          if (!p.get('calc')) fail('no calculation');
        }
        if (tool === 'periodic' && p.get('el') && !BY_SYMBOL.has(p.get('el')!.toLowerCase())) fail('no such element');
        if (tool === 'titration-lab' && !scenarioById(p.get('s') ?? '')) fail('no such scenario');
        if (tool === 'salt-analysis') {
          const ion = p.get('ion') ?? '';
          if (p.get('mode') !== 'ion' || !(ion in ANIONS || ion in CATIONS)) fail('no such ion in the lab');
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("link formulas that are about what the tool does", () => {
    const bad = links
      .filter((l) => {
        const f = formulas.get(l.id);
        const re = ABOUT[l.tool];
        return !f || !re || !re.test(`${f.name} ${f.section} ${f.latex}`);
      })
      .map((l) => `${l.tool} ${l.id} ${formulas.get(l.id)?.name}`);
    expect(bad).toEqual([]);
  });

  it('leave out formulas a tool does not compute', () => {
    const OUT: [string, string][] = [
      ['derivative', 'm-xi-4-99'], ['derivative', 'm-xi-4-104'], ['derivative', 'm-xi-4-107'],
      ['combinatorics', 'm-xi-2-306'], ['combinatorics', 'm-xi-2-333'],
      ['inclined', 'p-xi-3-56'], ['inclined', 'p-xi-3-78'], ['inclined', 'p-xi-3-83'], ['inclined', 'p-xi-3-84'], ['inclined', 'p-xi-3-85'],
      ['atwood', 'p-xi-3-97'], ['atwood', 'p-xi-3-98'],
      ['optics', 'p-xii-6-4'], ['optics', 'p-xii-6-50'], ['optics', 'p-xii-6-130'], ['optics', 'p-xii-6-131'],
      ['boolean', 'cs-xii-1-18'], ['boolean', 'cs-xii-1-19'], ['boolean', 'cs-xi-1-85'],
      ['salt-analysis', 'c-xi-12-60'], ['salt-analysis', 'c-xi-12-37'], ['salt-analysis', 'c-xi-12-79'],
      ['titration-lab', 'c-xi-8-96'], ['titration-lab', 'c-xii-11-7'], ['titration-lab', 'c-xii-11-16'],
    ];
    for (const [tool, id] of OUT) expect(FORMULA_TOOLS[tool]?.[id], `${tool} ${id}`).toBeUndefined();
  });

  // The spot-check in reports/v11.md: each formula with exactly the tools expected for it.
  const SPOT: [string, string[]][] = [
    ['p-xi-2-8', ['projectile']],
    ['p-xi-3-8', ['inclined']],
    ['p-xi-4-11', ['collision']],
    ['p-xi-10-5', ['shm']],
    ['p-xi-10-15', ['wave']],
    ['p-xii-2-7', ['circuits']],
    ['p-xii-1-19', ['capacitor']],
    ['p-xii-4-8', ['lcr']],
    ['p-xii-6-3', ['optics']],
    ['p-xii-6-4', []],
    ['p-xii-6-8', ['snell']],
    ['p-xii-6-9', ['ydse']],
    ['p-xii-8-4', ['radioactive']],
    ['c-xi-7-3', ['ph']],
    ['c-xii-4-24', ['kinetics']],
    ['c-xii-3-1', ['nernst']],
    ['c-xi-3-40', ['periodic']],
    ['c-xii-11-13', ['titration-lab']],
    ['c-xii-11-70', ['salt-analysis']],
    ['c-xi-12-60', []],
    ['m-xi-2-20', ['combinatorics']],
    ['m-xi-2-306', []],
    ['m-xi-4-1', ['limits']],
    ['m-xi-4-99', []],
    ['m-xii-2-7', ['matrices']],
    ['m-xii-4-14', ['lines-planes']],
    ['m-xii-4-61', ['vectors', 'lines-planes']],
    ['cs-xi-1-13', ['boolean']],
    ['cs-xii-1-1', ['logic', 'boolean']],
    ['cs-xi-1-2', ['baseconv']],
  ];
  it.each(SPOT)('%s opens %j', (id, expected) => {
    expect(toolsForFormula(id).map((t) => t.tool.id).sort()).toEqual([...expected].sort());
  });
});
