// Salt analysis as the ISC practical sets it: one salt, one anion and one cation from the syllabus's
// lists, found by the formal procedure. This file holds the ions, the salts, and what every test
// shows for every salt. The app shows only what is seen; the student writes the inference.
//
// The observations and equations are the standard ones of school qualitative analysis, as in the
// NCERT Laboratory Manual (Chemistry, Class XII, "Systematic qualitative analysis") and Vogel's
// Qualitative Inorganic Analysis. Sources are listed in reports/v9-sources.md.

export type Anion = 'CO3' | 'NO2' | 'S' | 'SO3' | 'SO4' | 'NO3' | 'CH3COO' | 'Cl' | 'Br' | 'I' | 'C2O4' | 'PO4';
export type Cation = 'NH4' | 'Pb' | 'Cu' | 'Al' | 'Fe' | 'Zn' | 'Mn' | 'Ni' | 'Co' | 'Ba' | 'Sr' | 'Ca' | 'Mg';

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

export const ANIONS: Record<Anion, IonInfo & { group: 'dilute' | 'concentrated' | 'special' }> = {
  CO3: { label: 'CO₃²⁻', tex: '\\mathrm{CO_3^{2-}}', name: 'carbonate', charge: -2, formula: 'CO₃', bracket: true, group: 'dilute' },
  NO2: { label: 'NO₂⁻', tex: '\\mathrm{NO_2^{-}}', name: 'nitrite', charge: -1, formula: 'NO₂', bracket: true, group: 'dilute' },
  S: { label: 'S²⁻', tex: '\\mathrm{S^{2-}}', name: 'sulphide', charge: -2, formula: 'S', bracket: false, group: 'dilute' },
  SO3: { label: 'SO₃²⁻', tex: '\\mathrm{SO_3^{2-}}', name: 'sulphite', charge: -2, formula: 'SO₃', bracket: true, group: 'dilute' },
  NO3: { label: 'NO₃⁻', tex: '\\mathrm{NO_3^{-}}', name: 'nitrate', charge: -1, formula: 'NO₃', bracket: true, group: 'concentrated' },
  Cl: { label: 'Cl⁻', tex: '\\mathrm{Cl^{-}}', name: 'chloride', charge: -1, formula: 'Cl', bracket: false, group: 'concentrated' },
  Br: { label: 'Br⁻', tex: '\\mathrm{Br^{-}}', name: 'bromide', charge: -1, formula: 'Br', bracket: false, group: 'concentrated' },
  I: { label: 'I⁻', tex: '\\mathrm{I^{-}}', name: 'iodide', charge: -1, formula: 'I', bracket: false, group: 'concentrated' },
  CH3COO: { label: 'CH₃COO⁻', tex: '\\mathrm{CH_3COO^{-}}', name: 'acetate', charge: -1, formula: 'CH₃COO', bracket: true, group: 'concentrated' },
  SO4: { label: 'SO₄²⁻', tex: '\\mathrm{SO_4^{2-}}', name: 'sulphate', charge: -2, formula: 'SO₄', bracket: true, group: 'special' },
  PO4: { label: 'PO₄³⁻', tex: '\\mathrm{PO_4^{3-}}', name: 'phosphate', charge: -3, formula: 'PO₄', bracket: true, group: 'special' },
  C2O4: { label: 'C₂O₄²⁻', tex: '\\mathrm{C_2O_4^{2-}}', name: 'oxalate', charge: -2, formula: 'C₂O₄', bracket: true, group: 'special' },
};

export const CATIONS: Record<Cation, IonInfo & { group: number }> = {
  NH4: { label: 'NH₄⁺', tex: '\\mathrm{NH_4^{+}}', name: 'ammonium', charge: 1, formula: 'NH₄', bracket: true, group: 0 },
  Pb: { label: 'Pb²⁺', tex: '\\mathrm{Pb^{2+}}', name: 'lead(II)', charge: 2, formula: 'Pb', bracket: false, group: 1 },
  Cu: { label: 'Cu²⁺', tex: '\\mathrm{Cu^{2+}}', name: 'copper(II)', charge: 2, formula: 'Cu', bracket: false, group: 2 },
  Al: { label: 'Al³⁺', tex: '\\mathrm{Al^{3+}}', name: 'aluminium', charge: 3, formula: 'Al', bracket: false, group: 3 },
  Fe: { label: 'Fe³⁺', tex: '\\mathrm{Fe^{3+}}', name: 'iron(III)', charge: 3, formula: 'Fe', bracket: false, group: 3 },
  Zn: { label: 'Zn²⁺', tex: '\\mathrm{Zn^{2+}}', name: 'zinc', charge: 2, formula: 'Zn', bracket: false, group: 4 },
  Mn: { label: 'Mn²⁺', tex: '\\mathrm{Mn^{2+}}', name: 'manganese(II)', charge: 2, formula: 'Mn', bracket: false, group: 4 },
  Ni: { label: 'Ni²⁺', tex: '\\mathrm{Ni^{2+}}', name: 'nickel(II)', charge: 2, formula: 'Ni', bracket: false, group: 4 },
  Co: { label: 'Co²⁺', tex: '\\mathrm{Co^{2+}}', name: 'cobalt(II)', charge: 2, formula: 'Co', bracket: false, group: 4 },
  Ba: { label: 'Ba²⁺', tex: '\\mathrm{Ba^{2+}}', name: 'barium', charge: 2, formula: 'Ba', bracket: false, group: 5 },
  Sr: { label: 'Sr²⁺', tex: '\\mathrm{Sr^{2+}}', name: 'strontium', charge: 2, formula: 'Sr', bracket: false, group: 5 },
  Ca: { label: 'Ca²⁺', tex: '\\mathrm{Ca^{2+}}', name: 'calcium', charge: 2, formula: 'Ca', bracket: false, group: 5 },
  Mg: { label: 'Mg²⁺', tex: '\\mathrm{Mg^{2+}}', name: 'magnesium', charge: 2, formula: 'Mg', bracket: false, group: 6 },
};

export const GROUP_IONS: Record<number, Cation[]> = { 0: ['NH4'], 1: ['Pb'], 2: ['Cu', 'Pb'], 3: ['Al', 'Fe'], 4: ['Zn', 'Mn', 'Ni', 'Co'], 5: ['Ba', 'Sr', 'Ca'], 6: ['Mg'] };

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
  /** What the solid looks like. */
  look: string;
  /** Dissolves in water; if not, the original solution is made in dilute HCl. */
  soluble: boolean;
  smell?: string;
}

const salt = (cation: Cation, anion: Anion, look: string, soluble = true, smell?: string): Salt => ({ id: `${cation}-${anion}`, cation, anion, look, soluble, smell });

/**
 * Salts a school laboratory gives for this practical, every one made only of the syllabus's ions.
 * Insoluble sulphates (Pb, Ba, Ca, Sr) are excluded, as the syllabus says, and so are salts whose
 * anion would interfere with the group analysis (phosphates and oxalates of Groups III–VI).
 */
export const SALTS: Salt[] = [
  salt('NH4', 'Cl', 'white crystalline solid'),
  salt('NH4', 'CO3', 'white powder', true, 'a smell of ammonia'),
  salt('NH4', 'SO4', 'white crystalline solid'),
  salt('NH4', 'NO3', 'white crystalline solid'),
  salt('NH4', 'Br', 'white crystalline solid'),
  salt('NH4', 'I', 'white crystalline solid'),
  salt('NH4', 'C2O4', 'white crystalline solid'),
  salt('NH4', 'PO4', 'white crystalline solid'),
  salt('NH4', 'SO3', 'white crystalline solid'),
  salt('NH4', 'CH3COO', 'white crystalline solid', true, 'a faint smell of vinegar'),
  salt('Pb', 'NO3', 'white crystalline solid'),
  salt('Pb', 'CH3COO', 'white crystalline solid'),
  salt('Cu', 'SO4', 'blue crystalline solid'),
  salt('Cu', 'Cl', 'bluish-green crystalline solid'),
  salt('Cu', 'NO3', 'blue crystalline solid'),
  salt('Cu', 'CO3', 'green powder', false),
  salt('Al', 'SO4', 'white crystalline solid'),
  salt('Al', 'NO3', 'white crystalline solid'),
  salt('Fe', 'Cl', 'yellowish-brown solid'),
  salt('Zn', 'SO4', 'white crystalline solid'),
  salt('Zn', 'Cl', 'white solid'),
  salt('Zn', 'NO3', 'white crystalline solid'),
  salt('Zn', 'CO3', 'white powder', false),
  salt('Zn', 'S', 'white powder', false),
  salt('Zn', 'CH3COO', 'white crystalline solid'),
  salt('Mn', 'SO4', 'light pink crystalline solid'),
  salt('Mn', 'Cl', 'light pink crystalline solid'),
  salt('Mn', 'CO3', 'light pink powder', false),
  salt('Ni', 'SO4', 'green crystalline solid'),
  salt('Ni', 'Cl', 'green crystalline solid'),
  salt('Ni', 'NO3', 'green crystalline solid'),
  salt('Co', 'Cl', 'pink crystalline solid'),
  salt('Co', 'SO4', 'pink crystalline solid'),
  salt('Co', 'NO3', 'red crystalline solid'),
  salt('Ba', 'Cl', 'white crystalline solid'),
  salt('Ba', 'NO3', 'white crystalline solid'),
  salt('Ba', 'CO3', 'white powder', false),
  salt('Ba', 'NO2', 'white crystalline solid'),
  salt('Ba', 'Br', 'white crystalline solid'),
  salt('Sr', 'Cl', 'white crystalline solid'),
  salt('Sr', 'NO3', 'white crystalline solid'),
  salt('Sr', 'CO3', 'white powder', false),
  salt('Ca', 'Cl', 'white solid'),
  salt('Ca', 'NO3', 'white crystalline solid'),
  salt('Ca', 'CO3', 'white powder', false),
  salt('Ca', 'CH3COO', 'white solid'),
  salt('Mg', 'SO4', 'white crystalline solid'),
  salt('Mg', 'Cl', 'white crystalline solid'),
  salt('Mg', 'CO3', 'white powder', false),
  salt('Mg', 'CH3COO', 'white crystalline solid'),
];

export const saltById = (id: string) => SALTS.find((s) => s.id === id);

/** The colour of the original solution. */
export function solutionColour(c: Cation): string {
  return { Cu: 'blue', Ni: 'green', Co: 'pink', Fe: 'yellowish-brown', Mn: 'very pale pink, almost colourless' }[c as string] ?? 'colourless';
}
