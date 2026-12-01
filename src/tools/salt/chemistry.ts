// Salt analysis as the student's own laboratory practical notes set it out ("Scheme of systematic salt
// analysis"): one salt, one anion and one cation, found by the notes' procedure. The notes cover five
// anions (carbonate, acetate, chloride, nitrate, sulphate) and eight cations (ammonium, lead, aluminium,
// zinc, barium, strontium, calcium, magnesium); copper appears in them only as "absent" in Group II.
// Only those ions, and only salts the notes' procedure can analyse, are here. reports/v9-fixes.md
// lists what changed from v9 and why.

export type Anion = 'CO3' | 'CH3COO' | 'Cl' | 'NO3' | 'SO4';
export type Cation = 'NH4' | 'Pb' | 'Al' | 'Zn' | 'Ba' | 'Sr' | 'Ca' | 'Mg';

export interface IonInfo {
  /** As printed: "CO₃²⁻". */
  label: string;
  tex: string;
  name: string;
  charge: number;
  /** For building a formula: the group's symbols, and whether it needs brackets when multiplied. */
  formula: string;
  bracket: boolean;
}

/** The anions, in the order the notes' confirmatory tests take them. */
export const ANIONS: Record<Anion, IonInfo & { test: 'dil' | 'conc' | 'bacl2' }> = {
  CO3: { label: 'CO₃²⁻', tex: '\\mathrm{CO_3^{2-}}', name: 'carbonate', charge: -2, formula: 'CO₃', bracket: true, test: 'dil' },
  CH3COO: { label: 'CH₃COO⁻', tex: '\\mathrm{CH_3COO^{-}}', name: 'acetate', charge: -1, formula: 'CH₃COO', bracket: true, test: 'dil' },
  Cl: { label: 'Cl⁻', tex: '\\mathrm{Cl^{-}}', name: 'chloride', charge: -1, formula: 'Cl', bracket: false, test: 'conc' },
  NO3: { label: 'NO₃⁻', tex: '\\mathrm{NO_3^{-}}', name: 'nitrate', charge: -1, formula: 'NO₃', bracket: true, test: 'conc' },
  SO4: { label: 'SO₄²⁻', tex: '\\mathrm{SO_4^{2-}}', name: 'sulphate', charge: -2, formula: 'SO₄', bracket: true, test: 'bacl2' },
};

/** The cations and their groups, as the notes' group analysis finds them. */
export const CATIONS: Record<Cation, IonInfo & { group: number }> = {
  NH4: { label: 'NH₄⁺', tex: '\\mathrm{NH_4^{+}}', name: 'ammonium', charge: 1, formula: 'NH₄', bracket: true, group: 0 },
  Pb: { label: 'Pb²⁺', tex: '\\mathrm{Pb^{2+}}', name: 'lead', charge: 2, formula: 'Pb', bracket: false, group: 1 },
  Al: { label: 'Al³⁺', tex: '\\mathrm{Al^{3+}}', name: 'aluminium', charge: 3, formula: 'Al', bracket: false, group: 3 },
  Zn: { label: 'Zn²⁺', tex: '\\mathrm{Zn^{2+}}', name: 'zinc', charge: 2, formula: 'Zn', bracket: false, group: 4 },
  Ba: { label: 'Ba²⁺', tex: '\\mathrm{Ba^{2+}}', name: 'barium', charge: 2, formula: 'Ba', bracket: false, group: 5 },
  Sr: { label: 'Sr²⁺', tex: '\\mathrm{Sr^{2+}}', name: 'strontium', charge: 2, formula: 'Sr', bracket: false, group: 5 },
  Ca: { label: 'Ca²⁺', tex: '\\mathrm{Ca^{2+}}', name: 'calcium', charge: 2, formula: 'Ca', bracket: false, group: 5 },
  Mg: { label: 'Mg²⁺', tex: '\\mathrm{Mg^{2+}}', name: 'magnesium', charge: 2, formula: 'Mg', bracket: false, group: 6 },
};

export const GROUP_IONS: Record<number, Cation[]> = { 0: ['NH4'], 1: ['Pb'], 3: ['Al'], 4: ['Zn'], 5: ['Ba', 'Sr', 'Ca'], 6: ['Mg'] };

const SUB: Record<string, string> = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const sub = (n: number) => (n === 1 ? '' : String(n).replace(/\d/g, (d) => SUB[d]));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** The neutral formula from the two ions: Al³⁺ and SO₄²⁻ give Al₂(SO₄)₃. */
export function formulaOf(c: Cation, a: Anion): string {
  const ci = CATIONS[c];
  const ai = ANIONS[a];
  const g = gcd(ci.charge, -ai.charge);
  const nc = -ai.charge / g;
  const na = ci.charge / g;
  const part = (ion: IonInfo, n: number) => (n > 1 && ion.bracket ? `(${ion.formula})${sub(n)}` : `${ion.formula}${sub(n)}`);
  return part(ci, nc) + part(ai, na);
}

export function nameOf(c: Cation, a: Anion): string {
  return `${CATIONS[c].name} ${ANIONS[a].name}`.replace(/^./, (x) => x.toUpperCase());
}

export interface Salt {
  id: string;
  cation: Cation;
  anion: Anion;
  /** What the solid looks like, in the notes' words. */
  look: string;
}

const salt = (cation: Cation, anion: Anion): Salt => ({ id: `${cation}-${anion}`, cation, anion, look: 'colourless crystalline solid' });

/**
 * The salts the notes' procedure can analyse: made of the notes' ions, and soluble in water, because
 * the notes prepare the original solution "by dissolving a little of the salt in water". So the
 * insoluble carbonates (of lead, zinc, barium, strontium, calcium and magnesium) and the insoluble
 * sulphates (of lead, barium, strontium and calcium) are left out, and every salt is colourless, as the
 * notes' first preliminary test expects.
 */
export const SALTS: Salt[] = [
  salt('NH4', 'Cl'),
  salt('NH4', 'CO3'),
  salt('NH4', 'SO4'),
  salt('NH4', 'NO3'),
  salt('NH4', 'CH3COO'),
  salt('Pb', 'NO3'),
  salt('Pb', 'CH3COO'),
  salt('Al', 'SO4'),
  salt('Al', 'NO3'),
  salt('Zn', 'SO4'),
  salt('Zn', 'Cl'),
  salt('Zn', 'NO3'),
  salt('Zn', 'CH3COO'),
  salt('Ba', 'Cl'),
  salt('Ba', 'NO3'),
  salt('Sr', 'Cl'),
  salt('Sr', 'NO3'),
  salt('Ca', 'Cl'),
  salt('Ca', 'NO3'),
  salt('Ca', 'CH3COO'),
  salt('Mg', 'SO4'),
  salt('Mg', 'Cl'),
  salt('Mg', 'CH3COO'),
];

export const saltById = (id: string) => SALTS.find((s) => s.id === id);

/**
 * Salts v9 offered that the notes don't support, and why, for the report and the tests. None is
 * offered any more.
 */
export const LEFT_OUT: { id: string; why: string }[] = [
  { id: 'Cu, Fe, Mn, Ni, Co salts', why: 'The notes have no tests for copper(II), iron(III), manganese(II), nickel(II) or cobalt(II) (copper appears only as "absent" in Group II).' },
  { id: 'Nitrites, sulphides, sulphites, bromides, iodides, oxalates, phosphates', why: 'The notes test only carbonate, acetate, chloride, nitrate and sulphate.' },
  { id: 'ZnCO₃, BaCO₃, SrCO₃, CaCO₃, MgCO₃', why: 'Insoluble in water; the notes prepare the original solution in water only.' },
];
