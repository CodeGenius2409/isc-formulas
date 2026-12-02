// The v9 tools, as data only: names, words to find them by, the chapters they belong to, and how a
// chapter or formula opens them. No tool code lives here, so the contents, search and formula pages
// can name a tool without loading it. src/sims/registry.ts loads them.
import type { ClassLevel, SubjectId } from '../data/types';
import { SIM_PREFILL, SIM_TOOLS } from './catalog-sims';

export type ToolId = 'boolean' | 'baseconv' | 'matrices' | 'lines-planes' | 'optics' | 'periodic' | 'titration-lab' | 'salt-analysis';

export interface ToolPlace {
  subject: SubjectId;
  level: ClassLevel;
  /** The unit's official number, as in "6. Optics". */
  unit: number;
  /** Sections of that unit whose formulas link to the tool. Every section when left out. */
  sections?: string[];
}

/** The older simulators, upgraded in v10: they have chapters, search words and a syllabus line too. */
export type SimToolId =
  | 'atwood' | 'inclined' | 'collision' | 'projectile' | 'spring' | 'shm' | 'wave' | 'circuits' | 'capacitor' | 'lcr' | 'snell' | 'ydse' | 'bohr' | 'photoelectric' | 'radioactive'
  | 'ph' | 'molality' | 'titration' | 'gaslaw' | 'equilibrium' | 'kinetics' | 'arrhenius' | 'nernst'
  | 'binomial' | 'binomialprob' | 'quadratic' | 'complex' | 'trig' | 'combinatorics' | 'derivative' | 'integral' | 'limits' | 'vectors' | 'plotter'
  | 'logic' | 'adder';

export interface ToolEntry {
  id: ToolId | SimToolId;
  title: string;
  desc: string;
  /** A fuller description for the top of the tool's own page; lists use the one-line desc. */
  about?: string;
  subject: SubjectId;
  /** What a search should find it by, beyond its title. */
  keywords: string[];
  /** The syllabus it covers, in words, for its page and for search. */
  covers: string;
  places: ToolPlace[];
  /** "Open in …" on a formula page, and the address it opens at. */
  action: string;
}

export const TOOLS: ToolEntry[] = [
  {
    id: 'boolean',
    title: 'Boolean algebra toolkit',
    desc: 'Expressions, truth tables, K-maps with every grouping explained, and logic circuits you can build.',
    subject: 'computerscience',
    keywords: ['K-map', 'Karnaugh map', 'karnaugh', 'kmap', 'truth table', 'SOP', 'POS', 'minterm', 'maxterm', 'canonical form', 'logic gate', 'circuit', 'NAND', 'NOR', 'XOR', 'universal gate', 'half adder', 'full adder', 'multiplexer', 'decoder', 'encoder', 'De Morgan', 'absorption', 'Quine McCluskey', 'reduce', 'simplify'],
    covers: 'Class XII Boolean Algebra and Computer Hardware; Class XI propositional logic and gates',
    places: [
      { subject: 'computerscience', level: 'XII', unit: 1 },
      { subject: 'computerscience', level: 'XII', unit: 2 },
      { subject: 'computerscience', level: 'XI', unit: 3 },
    ],
    action: 'Open in the Boolean algebra toolkit',
  },
  {
    id: 'baseconv',
    title: 'Number base converter',
    desc: 'Binary, octal, decimal and hexadecimal, with fractions, worked as an ISC answer: the division ladder, place values and groups of bits. Arithmetic, complements, character codes and practice too.',
    subject: 'computerscience',
    keywords: ['number system', 'base', 'binary', 'octal', 'decimal', 'hexadecimal', 'hex', 'conversion', 'convert', 'radix', 'place value', 'bit', 'binary fraction', 'binary addition', 'binary subtraction', 'binary multiplication', "1's complement", "2's complement", 'ones complement', 'twos complement', 'signed number', 'overflow', 'ASCII', 'ISCII', 'Unicode', 'BCD', 'character code', 'toBinaryString', 'parseInt'],
    covers: 'Class XI System of Numeration and Encodings',
    places: [
      { subject: 'computerscience', level: 'XI', unit: 1 },
      { subject: 'computerscience', level: 'XI', unit: 2 },
    ],
    action: 'Open in the Number base converter',
  },
  {
    id: 'matrices',
    title: 'Matrix calculator',
    desc: 'Determinants, adjoints, inverses and simultaneous equations, worked in exact fractions as an ISC answer is.',
    subject: 'mathematics',
    keywords: ['matrix', 'matrices', 'inverse matrix', 'inverse', 'determinant', 'adjoint', 'adj', 'cofactor', 'minor', 'transpose', 'symmetric', 'skew-symmetric', 'Cramer', 'Cramer rule', 'simultaneous equations', 'linear equations', 'AX = B', 'consistent', 'inconsistent', 'singular'],
    covers: 'Class XII Algebra: Matrices and Determinants',
    places: [{ subject: 'mathematics', level: 'XII', unit: 2 }],
    action: 'Open in the Matrix calculator',
  },
  {
    id: 'lines-planes',
    title: '3D lines and planes',
    desc: 'Lines, planes and vectors you can turn in space, with shortest distances, angles and images worked out.',
    subject: 'mathematics',
    keywords: ['plane', 'planes', 'line in space', 'skew lines', 'shortest distance', 'coplanar', 'direction cosines', 'direction ratios', 'angle between planes', 'image of a point', 'foot of perpendicular', 'vector', 'cross product', 'dot product', 'projection', '3D', '3-D geometry', 'normal'],
    covers: 'Class XII Vectors and Three-dimensional Geometry',
    places: [
      { subject: 'mathematics', level: 'XII', unit: 4 },
      { subject: 'mathematics', level: 'XII', unit: 5 },
    ],
    action: 'Open in the 3D viewer',
  },
  {
    id: 'optics',
    title: 'Optics bench',
    desc: 'Lenses and mirrors on a centimetre bench, with the principal rays, the image, and the u–v experiment.',
    subject: 'physics',
    keywords: ['lens', 'mirror', 'convex lens', 'concave lens', 'concave mirror', 'convex mirror', 'ray diagram', 'focal length', 'image', 'magnification', 'power of a lens', 'dioptre', 'lens formula', 'mirror formula', 'u-v method', 'parallax', 'optical bench', 'lenses in contact'],
    covers: 'Class XII Optics: ray optics, and the u–v practical',
    places: [{ subject: 'physics', level: 'XII', unit: 6, sections: ['Ray & Wave Optics', 'Reflection & Spherical Mirrors', 'Spherical Surfaces & Lenses', 'Practical: Optics'] }],
    action: 'Try it on the Optics bench',
  },
  {
    id: 'periodic',
    title: 'Periodic table',
    desc: 'The long form, shaded by any trend, with configurations as orbital boxes and the exceptions ISC asks about.',
    subject: 'chemistry',
    keywords: ['periodic table', 'periodic trends', 'electronegativity', 'ionisation enthalpy', 'ionization energy', 'electron gain enthalpy', 'electron affinity', 'atomic radius', 'covalent radius', 'metallic character', 'electronic configuration', 'orbital', 'Hund', 'aufbau', 'element', 'group', 'period', 'block'],
    covers: 'Class XI Classification of Elements and Periodicity; Structure of Atom (configurations)',
    places: [
      { subject: 'chemistry', level: 'XI', unit: 3 },
      { subject: 'chemistry', level: 'XI', unit: 2, sections: ['Electronic Configuration', 'Quantum Mechanical Model'] },
    ],
    action: 'Open in the Periodic table',
  },
  {
    id: 'titration-lab',
    title: 'Titration simulator',
    desc: 'The volumetric practical: fill, read and titrate, get concordant readings, and work the calculation.',
    subject: 'chemistry',
    keywords: ['titration', 'burette', 'pipette', 'meniscus', 'concordant', 'titre', 'volumetric analysis', 'KMnO4', 'potassium manganate', 'oxalic acid', "Mohr's salt", 'ferrous ammonium sulphate', 'methyl orange', 'molarity', 'percentage purity', 'water of crystallisation', 'end point'],
    covers: 'Paper II practical: volumetric analysis, Class XI (acid–base) and Class XII (redox)',
    places: [
      { subject: 'chemistry', level: 'XI', unit: 10, sections: ['Titration Calculations'] },
      { subject: 'chemistry', level: 'XII', unit: 11, sections: ['Volumetric Analysis (Titrations)'] },
      { subject: 'chemistry', level: 'XI', unit: 7, sections: ['Equivalents & Redox Titrations'] },
    ],
    action: 'Try it in the Titration simulator',
  },
  {
    id: 'salt-analysis',
    title: 'Salt analysis',
    desc: 'Identify one anion and one cation, test by test, and build the Experiment, Observation and Inference table.',
    subject: 'chemistry',
    keywords: ['salt analysis', 'qualitative analysis', 'anion', 'cation', 'group analysis', 'group reagent', 'confirmatory test', 'flame test', 'brown ring', 'lime water', 'sodium carbonate extract', 'original solution', 'precipitate', 'inference'],
    covers: 'Paper II practical: qualitative analysis of a single salt, Classes XI and XII',
    places: [
      { subject: 'chemistry', level: 'XI', unit: 10, sections: ['Qualitative Analysis: Anions', 'Qualitative Analysis: Cations'] },
      { subject: 'chemistry', level: 'XII', unit: 11, sections: ['Qualitative Analysis: Anions', 'Qualitative Analysis: Cations'] },
    ],
    action: 'Practise it in Salt analysis',
  },
];

TOOLS.push(...SIM_TOOLS);

export const toolById = (id: string): ToolEntry | undefined => TOOLS.find((t) => t.id === id);

/** The tools for one unit of the book, for its page and its contents. */
export function toolsForUnit(subject: SubjectId, level: ClassLevel, unit: number): ToolEntry[] {
  return TOOLS.filter((t) => t.places.some((p) => p.subject === subject && p.level === level && p.unit === unit));
}

export function toolsForSubject(subject: SubjectId): ToolEntry[] {
  return TOOLS.filter((t) => t.subject === subject || t.places.some((p) => p.subject === subject));
}

interface FormulaPlace {
  id: string;
  subject: SubjectId;
  classLevel: ClassLevel;
  unitNumber: number;
  subtopic: string;
}

/**
 * Formulas that open a tool already set up. Lens formulas open the bench with a convex lens, mirror
 * formulas with a concave mirror, and so on; anything else in a linked section opens it as it was.
 */
const PREFILL: Record<string, string> = {
  'p-xii-6-1': 'el=concave-mirror&f=15&u=-30',
  'p-xii-6-2': 'el=concave-mirror&f=15&u=-25',
  'p-xii-6-25': 'el=concave-mirror&f=15&u=-30',
  'p-xii-6-26': 'el=concave-mirror&f=15&u=-30',
  'p-xii-6-28': 'el=concave-mirror&f=15&u=-20',
  'p-xii-6-3': 'el=convex-lens&f=15&u=-30',
  'p-xii-6-23': 'el=convex-lens&f=15&u=-20',
  'p-xii-6-48': 'el=convex-lens&f=15&u=-30',
  'p-xii-6-49': 'el=convex-lens&f=15&u=-20',
  'p-xii-6-5': 'el=convex-lens&f=25&u=-40',
  'p-xii-6-140': 'el=convex-lens&f=25&u=-40',
  'p-xii-6-13': 'el=convex-lens&f=20&u=-40&second=concave-lens&f2=-30&d=0',
  'p-xii-6-14': 'el=convex-lens&f=20&u=-40&second=concave-lens&f2=-30&d=0',
  'p-xii-6-56': 'el=convex-lens&f=20&u=-40&second=convex-lens&f2=30&d=0',
  'p-xii-6-57': 'el=convex-lens&f=20&u=-40&second=convex-lens&f2=30&d=20',
  'p-xii-6-58': 'el=convex-lens&f=20&u=-40&second=convex-lens&f2=30&d=20',
  'p-xii-6-127': 'mode=practical',
  'p-xii-6-128': 'mode=practical',
  'p-xii-6-129': 'mode=practical',
};

/** The tool a formula opens, if any, and the query it opens with. */
export function toolForFormula(f: FormulaPlace): { tool: ToolEntry; query: string } | null {
  return toolsForFormula(f)[0] ?? null;
}

/** Every tool a formula opens, the study tools first, each with the query it opens with. */
export function toolsForFormula(f: FormulaPlace): { tool: ToolEntry; query: string }[] {
  const out: { tool: ToolEntry; query: string }[] = [];
  for (const tool of TOOLS) {
    const place = tool.places.find((p) => p.subject === f.subject && p.level === f.classLevel && p.unit === f.unitNumber && (!p.sections || p.sections.includes(f.subtopic)));
    if (place) out.push({ tool, query: (tool.id === 'optics' ? PREFILL[f.id] : SIM_PREFILL[tool.id]?.[f.id]) ?? '' });
  }
  return out;
}
