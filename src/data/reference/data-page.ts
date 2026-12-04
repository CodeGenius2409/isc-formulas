// The Data page (v11): constants, atomic masses, electrode potentials and common values, each beside the value
// ISC prints on its papers. Every value here was checked against the source its table names, and the sources are
// listed in reports/v11-sources.md. Loaded only with the Data page and with Find's index, never on first load.
import type { SubjectId } from '../types';

export interface Printed {
  /** Where ISC prints it: "Physics specimen 2022, 2025 and 2026". */
  in: string;
  /** The form the papers print, when it is not the value shown (another unit, or a related quantity). */
  as?: string;
}

export interface DataRow {
  /** Unique across the page; `#/data?c=<id>` opens the page at this row. A constant's id is its id in constants.json. */
  id: string;
  /** The symbol as KaTeX, when it is a symbol. */
  tex?: string;
  /** The symbol as plain text, for search. */
  symbol: string;
  name: string;
  /** Other names and spellings search should find it by. */
  aka?: string[];
  /** The value to use in working: ISC's where the papers print one. Copy value copies this (or `copy`). */
  value: string;
  /** The value as KaTeX, for Maths rows. */
  valueTex?: string;
  /** What Copy value puts on the clipboard, when it differs from `value`. */
  copy?: string;
  /** Where ISC prints it, or null when no ISC paper checked prints it. */
  printed?: Printed | null;
  /** The precise value, from the table's source. */
  precise?: string;
  /** Exact by definition (the SI since 2019, or a defined unit). */
  exact?: boolean;
  /** Where the precise value comes from, when it isn't the table's source. */
  preciseFrom?: string;
  note?: string;
}

export interface DataTable {
  id: string;
  title: string;
  subject: SubjectId;
  /** Other subjects that use it, for search filters. */
  also?: SubjectId[];
  intro?: string;
  /** Where the values come from: shown under the table. */
  source: string;
  /** The label for a row's value when the papers don't print it as shown. */
  valueLabel: string;
  /** The label for the precise value. */
  preciseLabel?: string;
  rows: DataRow[];
}

export interface DataGroup {
  id: string;
  title: string;
  tables: DataTable[];
}

const CHEM_LINE = 'the data line on Chemistry Paper 1: board 2018–2020 and 2023–2026, specimen 2018, 2019 and 2022–2027';

const CONSTANTS: DataTable = {
  id: 'constants',
  title: 'Physical constants',
  subject: 'physics',
  also: ['chemistry'],
  intro: 'The value to use in working, the value printed on ISC papers, and the precise value.',
  source:
    'Precise values: CODATA 2022 recommended values (NIST). ISC values: the "useful constants" printed on ISC Physics papers and the data line on ISC Chemistry papers, 2018–2027. Where no paper checked prints a constant, the CODATA value is rounded and says so.',
  valueLabel: 'Use',
  preciseLabel: 'CODATA 2022',
  rows: [
    { id: 'c', tex: 'c', symbol: 'c', name: 'Speed of light in vacuum', aka: ['velocity of light', 'light'], value: '3 × 10⁸ m s⁻¹', printed: { in: 'Physics specimen 2022, 2025, 2026 and 2027' }, precise: '299 792 458 m s⁻¹', exact: true },
    { id: 'G', tex: 'G', symbol: 'G', name: 'Universal gravitational constant', aka: ['gravitation', 'big G', 'Newton'], value: '6.67 × 10⁻¹¹ N m² kg⁻²', printed: null, precise: '6.674 30(15) × 10⁻¹¹ N m² kg⁻²' },
    { id: 'g', tex: 'g', symbol: 'g', name: 'Acceleration due to gravity (standard)', aka: ['gravity', 'free fall'], value: '9.8 m s⁻²', printed: { in: 'Physics specimen 2019 (Class XI) and 2027' }, precise: '9.806 65 m s⁻²', exact: true, note: 'CODATA gives the standard value, fixed by definition; the real g varies a little from place to place.' },
    { id: 'h', tex: 'h', symbol: 'h', name: 'Planck constant', aka: ['Planck'], value: '6.6 × 10⁻³⁴ J s', printed: { in: 'Physics specimen 2022, 2025 and 2026; board 2019' }, precise: '6.626 070 15 × 10⁻³⁴ J s', exact: true, note: 'ISC rounds to 6.6, not 6.63.' },
    { id: 'hbar', tex: '\\hbar', symbol: 'ħ', name: 'Reduced Planck constant', aka: ['h bar', 'hbar', 'Dirac constant', 'h/2π'], value: '1.05 × 10⁻³⁴ J s', printed: null, precise: '1.054 571 817… × 10⁻³⁴ J s', exact: true, note: 'ħ = h/2π.' },
    { id: 'e', tex: 'e', symbol: 'e', name: 'Elementary charge', aka: ['charge of an electron', 'electronic charge', 'charge of a proton'], value: '1.6 × 10⁻¹⁹ C', printed: { in: 'Physics specimen 2022, 2023, 2025 and 2026' }, precise: '1.602 176 634 × 10⁻¹⁹ C', exact: true },
    { id: 'me', tex: 'm_e', symbol: 'mₑ', name: 'Mass of an electron', aka: ['electron mass', 'rest mass'], value: '9.1 × 10⁻³¹ kg', printed: { in: 'Physics specimen 2022, 2023, 2025, 2026 and 2027' }, precise: '9.109 383 7139(28) × 10⁻³¹ kg' },
    { id: 'mp', tex: 'm_p', symbol: 'mₚ', name: 'Mass of a proton', aka: ['proton mass'], value: '1.67 × 10⁻²⁷ kg', printed: { in: 'Physics specimen 2024', as: '1.0073 u' }, precise: '1.672 621 925 95(52) × 10⁻²⁷ kg = 1.007 276 466 5789(83) u' },
    { id: 'mn', tex: 'm_n', symbol: 'mₙ', name: 'Mass of a neutron', aka: ['neutron mass'], value: '1.675 × 10⁻²⁷ kg', printed: { in: 'Physics specimen 2024', as: '1.0087 u' }, precise: '1.674 927 500 56(85) × 10⁻²⁷ kg = 1.008 664 916 06(40) u' },
    { id: 'eps0', tex: '\\varepsilon_0', symbol: 'ε₀', name: 'Permittivity of free space', aka: ['permittivity of vacuum', 'epsilon nought', 'electric constant'], value: '8.85 × 10⁻¹² C² N⁻¹ m⁻²', printed: { in: 'Physics specimen 2023 and 2027', as: '8.85 × 10⁻¹² F m⁻¹' }, precise: '8.854 187 8188(14) × 10⁻¹² F m⁻¹', note: 'F m⁻¹ and C² N⁻¹ m⁻² are the same unit.' },
    { id: 'mu0', tex: '\\mu_0', symbol: 'μ₀', name: 'Permeability of free space', aka: ['permeability of vacuum', 'mu nought', 'magnetic constant'], value: '4π × 10⁻⁷ T m A⁻¹', printed: { in: 'Physics specimen 2023', as: 'μ₀/4π = 10⁻⁷ H m⁻¹' }, precise: '1.256 637 061 27(20) × 10⁻⁶ N A⁻²', note: 'Since the 2019 redefinition of the SI, μ₀ is measured rather than fixed; 4π × 10⁻⁷ still agrees with it to 10 significant figures.' },
    { id: 'k', tex: '\\frac{1}{4\\pi\\varepsilon_0}', symbol: 'k', name: 'Coulomb constant', aka: ['1/4πε₀', 'Coulomb', 'electrostatic constant'], value: '9 × 10⁹ N m² C⁻²', printed: { in: 'Physics specimen 2023; board 2023 and 2026', as: '1/4πε₀ = 9 × 10⁹ m F⁻¹' }, precise: '8.987 551 79 × 10⁹ N m² C⁻²', preciseFrom: 'worked out as 1/4πε₀ from the CODATA 2022 ε₀', note: 'CODATA does not list it on its own.' },
    { id: 'kB', tex: 'k_B', symbol: 'k_B', name: 'Boltzmann constant', aka: ['Boltzmann'], value: '1.38 × 10⁻²³ J K⁻¹', printed: null, precise: '1.380 649 × 10⁻²³ J K⁻¹', exact: true },
    { id: 'NA', tex: 'N_A', symbol: 'N_A', name: 'Avogadro constant', aka: ["Avogadro's number", 'Avogadro number', 'mole'], value: '6.023 × 10²³ mol⁻¹', printed: { in: CHEM_LINE }, precise: '6.022 140 76 × 10²³ mol⁻¹', exact: true, note: 'ISC prints 6.023, an older rounding; the exact value rounds to 6.022.' },
    { id: 'R', tex: 'R', symbol: 'R', name: 'Molar gas constant', aka: ['gas constant', 'universal gas constant'], value: '8.314 J mol⁻¹ K⁻¹', printed: { in: CHEM_LINE }, precise: '8.314 462 618… J mol⁻¹ K⁻¹', exact: true, note: 'In other units, see "R in different units" below.' },
    { id: 'sigma', tex: '\\sigma', symbol: 'σ', name: 'Stefan–Boltzmann constant', aka: ['Stefan', 'Stefan-Boltzmann', 'black body'], value: '5.67 × 10⁻⁸ W m⁻² K⁻⁴', printed: null, precise: '5.670 374 419… × 10⁻⁸ W m⁻² K⁻⁴', exact: true },
    { id: 'b', tex: 'b', symbol: 'b', name: "Wien's displacement constant", aka: ['Wien', 'Wien displacement law'], value: '2.9 × 10⁻³ m K', printed: null, precise: '2.897 771 955… × 10⁻³ m K', exact: true },
    { id: 'RH', tex: 'R', symbol: 'R', name: 'Rydberg constant', aka: ['Rydberg', 'R_H', 'R infinity', 'hydrogen spectrum'], value: '1.097 × 10⁷ m⁻¹', printed: { in: 'Physics board 2018' }, precise: 'R∞ = 10 973 731.568 157(12) m⁻¹', note: 'CODATA gives R∞, for a nucleus of infinite mass. For hydrogen itself, R∞/(1 + mₑ/mₚ) = 1.096 78 × 10⁷ m⁻¹.' },
    { id: 'a0', tex: 'a_0', symbol: 'a₀', name: 'Bohr radius', aka: ['radius of the first orbit', 'Bohr'], value: '5.3 × 10⁻¹¹ m', printed: { in: 'Physics specimen 2026' }, precise: '5.291 772 105 44(82) × 10⁻¹¹ m' },
    { id: 'EH', tex: 'E_1', symbol: 'E₁', name: 'Ionisation energy of hydrogen', aka: ['ionization energy', 'ground state energy', 'Rydberg energy'], value: '13.6 eV', printed: { in: 'Physics specimen 2026' }, precise: '13.605 693 122 990(15) eV', note: 'CODATA gives R∞hc, the Rydberg energy, for a nucleus of infinite mass.' },
    { id: 'u', tex: 'u', symbol: 'u', name: 'Unified atomic mass unit', aka: ['amu', 'atomic mass unit', 'dalton', '931.5 MeV'], value: '1.66 × 10⁻²⁷ kg (931.5 MeV)', copy: '1.66 × 10⁻²⁷ kg', printed: { in: 'Physics specimen 2027 (in kg); specimen 2024 and 2025 (931.5 MeV)' }, precise: '1.660 539 068 92(52) × 10⁻²⁷ kg = 931.494 103 72(29) MeV/c²' },
    { id: 'eV', tex: '\\text{eV}', symbol: 'eV', name: 'Electronvolt', aka: ['electron volt', 'eV to joule'], value: '1.6 × 10⁻¹⁹ J', printed: { in: 'Physics specimen 2022, 2025, 2026 and 2027' }, precise: '1.602 176 634 × 10⁻¹⁹ J', exact: true },
    { id: 'atm', tex: '\\text{atm}', symbol: 'atm', name: 'Standard atmosphere', aka: ['atmosphere', 'standard pressure', 'atmospheric pressure'], value: '1.013 × 10⁵ Pa', printed: { in: CHEM_LINE, as: '1 L atm = 1 dm³ atm = 101.3 J' }, precise: '101 325 Pa', exact: true },
    { id: 'F', tex: 'F', symbol: 'F', name: 'Faraday constant', aka: ['Faraday', 'charge on a mole of electrons'], value: '96500 C mol⁻¹', printed: { in: CHEM_LINE, as: '1 Faraday = 96500 coulombs' }, precise: '96 485.332 12… C mol⁻¹', exact: true },
    { id: 'Vm', tex: 'V_m', symbol: 'V_m', name: 'Molar volume of an ideal gas at STP (273.15 K, 1 atm)', aka: ['molar volume', 'STP', '22.4 litres'], value: '22.4 L mol⁻¹', printed: null, precise: '22.413 969 54… L mol⁻¹', exact: true, note: 'At 273.15 K and 1 bar instead of 1 atm, it is 22.710 954 64… L mol⁻¹.' },
    { id: 'Kw', tex: 'K_w', symbol: 'K_w', name: 'Ionic product of water at 298 K', aka: ['ionic product', 'water', 'pKw', 'self-ionisation'], value: '1.0 × 10⁻¹⁴ mol² L⁻²', printed: null, precise: 'pK_w = 13.99 at 25 °C', preciseFrom: 'Bandura and Lvov (2006), J. Phys. Chem. Ref. Data 35, 15', note: 'Kw changes with temperature; 1.0 × 10⁻¹⁴ is the value at 25 °C to two figures.' },
  ],
};

// [symbol, name, ISC value, where ISC prints it, CIAAW 2024 abridged value]
const MASSES: [string, string, string, string, string][] = [
  ['H', 'Hydrogen', '1', 'board 2018, 2019, 2020 and 2025; specimen 2018, 2022 and 2027', '1.0080'],
  ['C', 'Carbon', '12', 'board 2019, 2020 and 2025; specimen 2018, 2022 and 2027', '12.011'],
  ['N', 'Nitrogen', '14', 'board 2018 and 2020', '14.007'],
  ['O', 'Oxygen', '16', 'board 2018, 2019, 2020 and 2025; specimen 2018, 2019, 2022 and 2027', '15.999'],
  ['Na', 'Sodium', '23', 'board 2018; competency-focused questions 2024', '22.990'],
  ['Al', 'Aluminium', '27', 'board 2025 and 2026; specimen 2023', '26.982'],
  ['S', 'Sulphur', '32', 'board 2018 and 2020; specimen 2019', '32.06'],
  ['Cl', 'Chlorine', '35.5', 'board 2018; competency-focused questions 2024', '35.45'],
  ['K', 'Potassium', '39', 'board 2018, 2019 and 2020; specimen 2018', '39.098'],
  ['Ca', 'Calcium', '40', 'competency-focused questions 2024', '40.078'],
  ['Cr', 'Chromium', '52', 'specimen 2026', '51.996'],
  ['Mn', 'Manganese', '55', 'board 2018, 2019 and 2020; specimen 2018', '54.938'],
  ['Fe', 'Iron', '56', 'board 2018 and 2020', '55.845'],
  ['Cu', 'Copper', '63.5', 'board 2023 and 2024; specimen 2022 and 2027', '63.546'],
  ['Zn', 'Zinc', '65.3', 'board 2024; specimen 2027', '65.38'],
  ['Br', 'Bromine', '80', 'board 2025; specimen 2019', '79.904'],
  ['Ag', 'Silver', '108', 'board 2019 and 2024; specimen 2019, 2022 and 2027', '107.87'],
  ['Ba', 'Barium', '137', 'board 2018; specimen 2019', '137.33'],
  ['Au', 'Gold', '197', 'board 2025', '196.97'],
];

const MASS_NOTES: Record<string, string> = {
  Zn: 'Board 2026 uses 65.',
};

const ATOMIC_MASSES: DataTable = {
  id: 'masses',
  title: 'Atomic masses',
  subject: 'chemistry',
  intro: 'The relative atomic masses ISC gives in its Chemistry papers. In g mol⁻¹, they are molar masses. For any other element, use the periodic table tool.',
  source: 'ISC values: ISC Chemistry papers, 2018–2027, as named on each row. Precise values: CIAAW abridged standard atomic weights, 2024.',
  valueLabel: 'ISC',
  preciseLabel: 'CIAAW 2024',
  rows: MASSES.map(([symbol, name, isc, where, ciaaw]) => ({
    id: `m-${symbol}`,
    tex: `\\text{${symbol}}`,
    symbol,
    name,
    aka: [`atomic mass of ${name.toLowerCase()}`, `atomic weight of ${name.toLowerCase()}`, 'molar mass', ...(name === 'Sulphur' ? ['sulfur'] : []), ...(name === 'Aluminium' ? ['aluminum'] : [])],
    value: isc,
    printed: { in: `Chemistry ${where}` },
    precise: ciaaw,
    ...(MASS_NOTES[symbol] ? { note: MASS_NOTES[symbol] } : {}),
  })),
};

// [half-reaction, couple, E° in V, ISC value and where it is printed]
const POTENTIALS: [string, string, string, [string, string]?][] = [
  ['Li⁺ + e⁻ → Li', 'Li⁺/Li', '−3.0401'],
  ['K⁺ + e⁻ → K', 'K⁺/K', '−2.931'],
  ['Ca²⁺ + 2e⁻ → Ca', 'Ca²⁺/Ca', '−2.868'],
  ['Na⁺ + e⁻ → Na', 'Na⁺/Na', '−2.71'],
  ['Mg²⁺ + 2e⁻ → Mg', 'Mg²⁺/Mg', '−2.372'],
  ['Al³⁺ + 3e⁻ → Al', 'Al³⁺/Al', '−1.662', ['−1.66', 'specimen 2025']],
  ['2H₂O + 2e⁻ → H₂ + 2OH⁻', 'H₂O/H₂', '−0.8277'],
  ['Zn²⁺ + 2e⁻ → Zn', 'Zn²⁺/Zn', '−0.7618', ['−0.76', 'board 2024; specimen 2024']],
  ['Cr³⁺ + 3e⁻ → Cr', 'Cr³⁺/Cr', '−0.74', ['−0.74', 'specimen 2023; competency-focused questions 2024']],
  ['Fe²⁺ + 2e⁻ → Fe', 'Fe²⁺/Fe', '−0.44', ['−0.44', 'specimen 2023']],
  ['Cd²⁺ + 2e⁻ → Cd', 'Cd²⁺/Cd', '−0.40', ['−0.40', 'specimen 2023']],
  ['Co²⁺ + 2e⁻ → Co', 'Co²⁺/Co', '−0.28'],
  ['Ni²⁺ + 2e⁻ → Ni', 'Ni²⁺/Ni', '−0.257'],
  ['Sn²⁺ + 2e⁻ → Sn', 'Sn²⁺/Sn', '−0.13', ['−0.14', 'specimen 2022, 2024 and 2025']],
  ['Pb²⁺ + 2e⁻ → Pb', 'Pb²⁺/Pb', '−0.126', ['−0.13', 'competency-focused questions 2024']],
  ['Fe³⁺ + 3e⁻ → Fe', 'Fe³⁺/Fe', '−0.04'],
  ['2H⁺ + 2e⁻ → H₂', 'H⁺/H₂', '0'],
  ['Sn⁴⁺ + 2e⁻ → Sn²⁺', 'Sn⁴⁺/Sn²⁺', '+0.151'],
  ['Cu²⁺ + e⁻ → Cu⁺', 'Cu²⁺/Cu⁺', '+0.159'],
  ['AgCl + e⁻ → Ag + Cl⁻', 'AgCl/Ag', '+0.22233'],
  ['Cu²⁺ + 2e⁻ → Cu', 'Cu²⁺/Cu', '+0.337', ['+0.337', 'board 2024']],
  ['Cu⁺ + e⁻ → Cu', 'Cu⁺/Cu', '+0.52'],
  ['I₂ + 2e⁻ → 2I⁻', 'I₂/I⁻', '+0.54'],
  ['O₂ + 2H⁺ + 2e⁻ → H₂O₂', 'O₂/H₂O₂', '+0.695'],
  ['Fe³⁺ + e⁻ → Fe²⁺', 'Fe³⁺/Fe²⁺', '+0.771'],
  ['Hg₂²⁺ + 2e⁻ → 2Hg', 'Hg₂²⁺/Hg', '+0.7973'],
  ['Ag⁺ + e⁻ → Ag', 'Ag⁺/Ag', '+0.7996', ['+0.80', 'board 2024 (also 0.799); specimen 2022 and 2023']],
  ['NO₃⁻ + 4H⁺ + 3e⁻ → NO + 2H₂O', 'NO₃⁻/NO', '+0.958'],
  ['Br₂ + 2e⁻ → 2Br⁻', 'Br₂/Br⁻', '+1.066'],
  ['O₂ + 4H⁺ + 4e⁻ → 2H₂O', 'O₂/H₂O', '+1.229'],
  ['Cr₂O₇²⁻ + 14H⁺ + 6e⁻ → 2Cr³⁺ + 7H₂O', 'Cr₂O₇²⁻/Cr³⁺', '+1.33'],
  ['Cl₂ + 2e⁻ → 2Cl⁻', 'Cl₂/Cl⁻', '+1.36'],
  ['MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O', 'MnO₄⁻/Mn²⁺', '+1.51'],
  ['H₂O₂ + 2H⁺ + 2e⁻ → 2H₂O', 'H₂O₂/H₂O', '+1.78'],
  ['F₂ + 2e⁻ → 2F⁻', 'F₂/F⁻', '+2.87'],
];

/** "Zn²⁺/Zn" → "Zn2+/Zn", so ids and search work in plain letters. */
const plainChem = (s: string) => s.normalize('NFKC').replace(/⁺/g, '+').replace(/⁻/g, '-').replace(/−/g, '-');

const ELECTRODE_POTENTIALS: DataTable = {
  id: 'potentials',
  title: 'Standard electrode potentials at 298 K',
  subject: 'chemistry',
  intro:
    'The electrochemical series: from the most negative E° (the strongest reducing agents) to the most positive (the strongest oxidising agents). In a cell the electrode with the higher E° is the cathode, and E°cell = E°cathode − E°anode.',
  source:
    'Standard reduction potentials at 298.15 K and 1 bar, from Wikipedia\'s "Standard electrode potential (data page)", which takes them from the CRC Handbook of Chemistry and Physics (Vanýsek) and other references it names. ISC values, where the papers give one: ISC Chemistry papers, as named on each row.',
  valueLabel: 'E°',
  preciseLabel: 'Table',
  rows: POTENTIALS.map(([reaction, couple, e0, isc]) => ({
    id: `e-${plainChem(couple).replace(/\+/g, 'p').replace(/-/g, 'm').replace(/\//g, '_')}`,
    symbol: couple,
    name: reaction,
    aka: ['E°', 'E nought', 'standard reduction potential', 'electrode potential', 'electrochemical series', plainChem(couple)],
    value: `${isc ? isc[0] : e0} V`,
    // Rows ISC gives no value for say nothing about it: the intro says the ISC values are marked.
    ...(isc ? { printed: { in: `Chemistry ${isc[1]}` } } : {}),
    precise: `${e0} V`,
    ...(couple === 'H⁺/H₂' ? { note: 'Zero by definition: every other E° is measured against this electrode.', exact: true } : {}),
    ...(couple === 'Sn²⁺/Sn' ? { note: 'ISC papers use −0.14 V; tables differ in the second decimal place.' } : {}),
  })),
};

const PREFIXES: DataTable = {
  id: 'prefixes',
  title: 'SI prefixes',
  subject: 'physics',
  also: ['chemistry'],
  source: 'BIPM, The International System of Units (SI Brochure), 9th edition, 2019.',
  valueLabel: 'Factor',
  rows: (
    [
      ['exa', 'E', '18'],
      ['peta', 'P', '15'],
      ['tera', 'T', '12'],
      ['giga', 'G', '9'],
      ['mega', 'M', '6'],
      ['kilo', 'k', '3'],
      ['hecto', 'h', '2'],
      ['deca', 'da', '1'],
      ['deci', 'd', '-1'],
      ['centi', 'c', '-2'],
      ['milli', 'm', '-3'],
      ['micro', 'μ', '-6'],
      ['nano', 'n', '-9'],
      ['pico', 'p', '-12'],
      ['femto', 'f', '-15'],
      ['atto', 'a', '-18'],
    ] as const
  ).map(([name, symbol, power]) => ({ id: `p-${name}`, symbol, name, aka: ['prefix', 'SI prefix'], value: `10${superscript(power)}`, exact: true })),
};

const CONVERSIONS: DataTable = {
  id: 'conversions',
  title: 'Unit conversions',
  subject: 'physics',
  also: ['chemistry'],
  source:
    'CODATA 2022 (atmosphere, electronvolt); NIST Special Publication 811, Guide for the Use of the SI (calorie, ångström, bar, torr, erg, kilowatt hour); the SI Brochure (litre, degree Celsius).',
  valueLabel: 'Equals',
  rows: [
    { id: 'v-atm', symbol: 'atm', name: '1 atmosphere', aka: ['atm to pascal', 'pressure', 'torr', 'mm Hg', 'bar'], value: '101 325 Pa', copy: '101325 Pa', exact: true, note: '= 1.013 25 bar = 760 torr. ISC uses 1.013 × 10⁵ Pa (1 L atm = 101.3 J).' },
    { id: 'v-bar', symbol: 'bar', name: '1 bar', aka: ['pressure'], value: '10⁵ Pa', exact: true },
    { id: 'v-eV', symbol: 'eV', name: '1 electronvolt', aka: ['eV to joule', 'electron volt'], value: '1.602 176 634 × 10⁻¹⁹ J', exact: true, note: 'ISC uses 1.6 × 10⁻¹⁹ J.' },
    { id: 'v-cal', symbol: 'cal', name: '1 calorie (thermochemical)', aka: ['calorie to joule', 'heat'], value: '4.184 J', exact: true },
    { id: 'v-A', symbol: 'Å', name: '1 ångström', aka: ['angstrom', 'wavelength'], value: '10⁻¹⁰ m', exact: true, note: '= 0.1 nm = 100 pm.' },
    { id: 'v-L', symbol: 'L', name: '1 litre', aka: ['liter', 'dm3', 'cubic decimetre', 'volume', 'mL', 'cm3'], value: '1 dm³ = 10⁻³ m³', copy: '10⁻³ m³', exact: true, note: '1 mL = 1 cm³.' },
    { id: 'v-Latm', symbol: 'L atm', name: '1 litre atmosphere', aka: ['work', 'pV work', 'L atm to joule'], value: '101.325 J', exact: true, note: 'ISC uses 101.3 J.' },
    { id: 'v-erg', symbol: 'erg', name: '1 erg', aka: ['cgs'], value: '10⁻⁷ J', exact: true },
    { id: 'v-kWh', symbol: 'kWh', name: '1 kilowatt hour', aka: ['unit of electricity', 'board of trade unit'], value: '3.6 × 10⁶ J', exact: true },
    { id: 'v-C', symbol: '°C', name: '0 °C', aka: ['celsius to kelvin', 'temperature'], value: '273.15 K', exact: true, note: 'T/K = t/°C + 273.15; a change of 1 °C is a change of 1 K.' },
  ],
};

const GAS_CONSTANT: DataTable = {
  id: 'gas',
  title: 'R in different units',
  subject: 'chemistry',
  also: ['physics'],
  source: 'ISC values: the data line on ISC Chemistry papers. Precise values: worked out from the exact SI value of R (CODATA 2022), with 1 atm = 101 325 Pa, 1 cal = 4.184 J and 1 bar = 10⁵ Pa.',
  valueLabel: 'Use',
  preciseLabel: 'Precise',
  rows: [
    { id: 'r-J', symbol: 'R', name: 'In joules', aka: ['gas constant', 'J K mol'], value: '8.314 J K⁻¹ mol⁻¹', printed: { in: CHEM_LINE }, precise: '8.314 462 618… J K⁻¹ mol⁻¹', exact: true },
    { id: 'r-Latm', symbol: 'R', name: 'In litre atmospheres', aka: ['gas constant', 'dm3 atm', 'L atm', '0.0821'], value: '0.0821 L atm K⁻¹ mol⁻¹', printed: { in: CHEM_LINE, as: '0.0821 dm³ atm K⁻¹ mol⁻¹' }, precise: '0.082 057 366… L atm K⁻¹ mol⁻¹' },
    { id: 'r-cal', symbol: 'R', name: 'In calories', aka: ['gas constant', 'cal', '1.987', '2 cal'], value: '1.987 cal K⁻¹ mol⁻¹', printed: { in: CHEM_LINE, as: '1.987 cal deg⁻¹ mol⁻¹' }, precise: '1.987 204 … cal K⁻¹ mol⁻¹' },
    { id: 'r-Lbar', symbol: 'R', name: 'In litre bars', aka: ['gas constant', 'bar'], value: '0.083 14 L bar K⁻¹ mol⁻¹', copy: '0.08314 L bar K⁻¹ mol⁻¹', printed: null, precise: '0.083 144 626… L bar K⁻¹ mol⁻¹', exact: true },
    { id: 'r-erg', symbol: 'R', name: 'In ergs', aka: ['gas constant', 'cgs', 'erg'], value: '8.314 × 10⁷ erg K⁻¹ mol⁻¹', printed: null, precise: '8.314 462 618… × 10⁷ erg K⁻¹ mol⁻¹', exact: true },
  ],
};

const ELECTRO: DataTable = {
  id: 'electro',
  title: 'The Nernst factor',
  subject: 'chemistry',
  intro: 'In E = E° − (2.303RT/nF) log Q, the factor 2.303RT/F at room temperature.',
  source: 'ISC value: the worked answers in the ISC Chemistry specimen papers 2026 and 2027. Precise values: worked out from the exact CODATA 2022 R and F.',
  valueLabel: 'Use',
  preciseLabel: 'Precise',
  rows: [
    { id: 'n-nernst', tex: '\\frac{2.303RT}{F}', symbol: '2.303RT/F', name: '2.303RT/F at 298 K', aka: ['0.0591', '0.059', 'Nernst equation', 'Nernst factor'], value: '0.0591 V', printed: { in: 'Chemistry specimen 2026 and 2027 (worked answers)', as: '0.059 V' }, precise: '0.059 13 V at 298 K; 0.059 16 V at 298.15 K', note: '0.0591 is right for 298 K; at 298.15 K it rounds to 0.0592.' },
    { id: 'n-RTF', tex: '\\frac{RT}{F}', symbol: 'RT/F', name: 'RT/F at 298 K', aka: ['thermal voltage'], value: '0.0257 V', printed: null, precise: '0.025 68 V at 298 K' },
    { id: 'n-ln10', tex: '\\ln 10', symbol: 'ln 10', name: 'The 2.303 in 2.303RT/F', aka: ['2.303', 'ln to log', 'natural log'], value: '2.303', printed: { in: 'Chemistry specimen 2026; competency-focused questions 2024' }, precise: '2.302 585 093…', note: 'ln x = 2.303 log x.' },
  ],
};

const NUMBERS: DataTable = {
  id: 'numbers',
  title: 'Logarithms and numbers',
  subject: 'mathematics',
  also: ['physics', 'chemistry'],
  source: 'Worked out to the digits shown. ISC values: the ISC papers named on each row.',
  valueLabel: 'Use',
  preciseLabel: 'Precise',
  rows: [
    { id: 'x-log2', tex: '\\log 2', symbol: 'log 2', name: 'Common logarithm of 2', aka: ['log10 2', 'logarithm'], value: '0.3010', printed: { in: 'Chemistry specimen 2026' }, precise: '0.301 029 996…' },
    { id: 'x-log3', tex: '\\log 3', symbol: 'log 3', name: 'Common logarithm of 3', aka: ['log10 3', 'logarithm'], value: '0.4771', printed: null, precise: '0.477 121 255…' },
    { id: 'x-log5', tex: '\\log 5', symbol: 'log 5', name: 'Common logarithm of 5', aka: ['log10 5', 'logarithm'], value: '0.6990', printed: null, precise: '0.698 970 004…', note: 'log 5 = 1 − log 2.' },
    { id: 'x-log7', tex: '\\log 7', symbol: 'log 7', name: 'Common logarithm of 7', aka: ['log10 7', 'logarithm'], value: '0.8451', printed: null, precise: '0.845 098 040…' },
    { id: 'x-ln2', tex: '\\ln 2', symbol: 'ln 2', name: 'Natural logarithm of 2', aka: ['half-life', 'half life', 'decay', '0.693'], value: '0.693', printed: { in: 'Physics specimen 2018; Chemistry specimen 2025 and 2026' }, precise: '0.693 147 181…', note: 'In t½ = 0.693/λ (radioactive decay) and t½ = 0.693/k (first-order reactions).' },
    { id: 'x-pi', tex: '\\pi', symbol: 'π', name: 'Pi', aka: ['pi', 'circle'], value: '3.1416', printed: null, precise: '3.141 592 654…' },
    { id: 'x-e', tex: 'e', symbol: 'e', name: "Euler's number, the base of natural logarithms", aka: ['exponential', 'Euler', 'natural log base'], value: '2.7183', printed: null, precise: '2.718 281 828…' },
  ],
};

const TRIG: DataTable = {
  id: 'trig',
  title: 'Trigonometric values',
  subject: 'mathematics',
  also: ['physics'],
  source: 'Exact values, from the unit circle; each is checked numerically in the app\'s tests.',
  valueLabel: 'sin, cos, tan',
  rows: (
    [
      ['0', '0', '0', '1', '0', '0', '1', '0'],
      ['30', '\\frac{\\pi}{6}', '\\frac{1}{2}', '\\frac{\\sqrt{3}}{2}', '\\frac{1}{\\sqrt{3}}', '1/2', '√3/2', '1/√3'],
      ['45', '\\frac{\\pi}{4}', '\\frac{1}{\\sqrt{2}}', '\\frac{1}{\\sqrt{2}}', '1', '1/√2', '1/√2', '1'],
      ['60', '\\frac{\\pi}{3}', '\\frac{\\sqrt{3}}{2}', '\\frac{1}{2}', '\\sqrt{3}', '√3/2', '1/2', '√3'],
      ['90', '\\frac{\\pi}{2}', '1', '0', '\\text{not defined}', '1', '0', 'not defined'],
    ] as const
  ).map(([deg, rad, sin, cos, tan, sinP, cosP, tanP]) => ({
    id: `t-${deg}`,
    tex: `${deg}^\\circ${deg === '0' ? '' : ` = ${rad}`}`,
    symbol: `${deg}°`,
    name: `${deg} degrees`,
    aka: ['sin', 'cos', 'tan', 'sine', 'cosine', 'tangent', 'trigonometry', 'trig ratios', 'standard angles'],
    value: `sin ${sinP}, cos ${cosP}, tan ${tanP}`,
    valueTex: `\\sin = ${sin},\\; \\cos = ${cos},\\; \\tan = ${tan}`,
    copy: `sin ${deg}° = ${sinP}, cos ${deg}° = ${cosP}, tan ${deg}° = ${tanP}`,
    exact: true,
  })),
};

const LIMITS: DataTable = {
  id: 'limits',
  title: 'Standard limits',
  subject: 'mathematics',
  intro: 'As x → 0, unless the row says otherwise. Angles in radians.',
  source: 'Standard results of the ISC Mathematics syllabus (Class XI, limits); each is checked numerically in the app\'s tests.',
  valueLabel: 'Limit',
  rows: [
    { id: 'l-sin', tex: '\\lim_{x\\to 0}\\frac{\\sin x}{x}', symbol: 'sin x / x', name: 'sin x over x', aka: ['limit', 'sine'], value: '1', exact: true },
    { id: 'l-tan', tex: '\\lim_{x\\to 0}\\frac{\\tan x}{x}', symbol: 'tan x / x', name: 'tan x over x', aka: ['limit', 'tangent'], value: '1', exact: true },
    { id: 'l-cos', tex: '\\lim_{x\\to 0}\\frac{1-\\cos x}{x^2}', symbol: '(1 − cos x)/x²', name: '1 − cos x over x squared', aka: ['limit', 'cosine'], value: '1/2', valueTex: '\\tfrac{1}{2}', exact: true },
    { id: 'l-exp', tex: '\\lim_{x\\to 0}\\frac{e^x-1}{x}', symbol: '(eˣ − 1)/x', name: 'e to the x minus 1, over x', aka: ['limit', 'exponential'], value: '1', exact: true },
    { id: 'l-ax', tex: '\\lim_{x\\to 0}\\frac{a^x-1}{x}', symbol: '(aˣ − 1)/x', name: 'a to the x minus 1, over x', aka: ['limit', 'exponential', 'log a'], value: 'ln a', valueTex: '\\ln a', exact: true },
    { id: 'l-log', tex: '\\lim_{x\\to 0}\\frac{\\ln(1+x)}{x}', symbol: 'ln(1 + x)/x', name: 'log of 1 + x, over x', aka: ['limit', 'logarithm'], value: '1', exact: true },
    { id: 'l-e', tex: '\\lim_{x\\to 0}(1+x)^{1/x}', symbol: '(1 + x)^(1/x)', name: '1 + x to the power 1/x', aka: ['limit', 'e', 'Euler'], value: 'e', valueTex: 'e', exact: true },
    { id: 'l-xn', tex: '\\lim_{x\\to a}\\frac{x^n-a^n}{x-a}', symbol: '(xⁿ − aⁿ)/(x − a)', name: 'x to the n minus a to the n, over x − a, as x → a', aka: ['limit', 'power'], value: 'n aⁿ⁻¹', valueTex: 'n a^{n-1}', exact: true },
  ],
};

const DERIVATIVES: DataTable = {
  id: 'derivatives',
  title: 'Standard derivatives',
  subject: 'mathematics',
  source: 'Standard results of the ISC Mathematics syllabus (Class XII, calculus); each is checked numerically in the app\'s tests.',
  valueLabel: 'd/dx',
  rows: [
    { id: 'd-xn', tex: '\\frac{d}{dx}x^n', symbol: 'xⁿ', name: 'Derivative of x to the n', aka: ['power rule', 'differentiation'], value: 'n xⁿ⁻¹', valueTex: 'n x^{n-1}', exact: true },
    { id: 'd-sin', tex: '\\frac{d}{dx}\\sin x', symbol: 'sin x', name: 'Derivative of sin x', aka: ['differentiation', 'sine'], value: 'cos x', valueTex: '\\cos x', exact: true },
    { id: 'd-cos', tex: '\\frac{d}{dx}\\cos x', symbol: 'cos x', name: 'Derivative of cos x', aka: ['differentiation', 'cosine'], value: '−sin x', valueTex: '-\\sin x', exact: true },
    { id: 'd-tan', tex: '\\frac{d}{dx}\\tan x', symbol: 'tan x', name: 'Derivative of tan x', aka: ['differentiation', 'tangent'], value: 'sec² x', valueTex: '\\sec^2 x', exact: true },
    { id: 'd-cot', tex: '\\frac{d}{dx}\\cot x', symbol: 'cot x', name: 'Derivative of cot x', aka: ['differentiation', 'cotangent'], value: '−cosec² x', valueTex: '-\\operatorname{cosec}^2 x', exact: true },
    { id: 'd-sec', tex: '\\frac{d}{dx}\\sec x', symbol: 'sec x', name: 'Derivative of sec x', aka: ['differentiation', 'secant'], value: 'sec x tan x', valueTex: '\\sec x\\tan x', exact: true },
    { id: 'd-cosec', tex: '\\frac{d}{dx}\\operatorname{cosec} x', symbol: 'cosec x', name: 'Derivative of cosec x', aka: ['differentiation', 'cosecant', 'csc'], value: '−cosec x cot x', valueTex: '-\\operatorname{cosec} x\\cot x', exact: true },
    { id: 'd-exp', tex: '\\frac{d}{dx}e^x', symbol: 'eˣ', name: 'Derivative of e to the x', aka: ['differentiation', 'exponential'], value: 'eˣ', valueTex: 'e^x', exact: true },
    { id: 'd-ax', tex: '\\frac{d}{dx}a^x', symbol: 'aˣ', name: 'Derivative of a to the x', aka: ['differentiation', 'exponential'], value: 'aˣ ln a', valueTex: 'a^x\\ln a', exact: true },
    { id: 'd-ln', tex: '\\frac{d}{dx}\\ln x', symbol: 'ln x', name: 'Derivative of log x', aka: ['differentiation', 'natural logarithm', 'log'], value: '1/x', valueTex: '\\frac{1}{x}', exact: true },
    { id: 'd-asin', tex: '\\frac{d}{dx}\\sin^{-1} x', symbol: 'sin⁻¹ x', name: 'Derivative of sin inverse x', aka: ['differentiation', 'inverse trigonometric', 'arcsin'], value: '1/√(1 − x²)', valueTex: '\\frac{1}{\\sqrt{1-x^2}}', exact: true },
    { id: 'd-acos', tex: '\\frac{d}{dx}\\cos^{-1} x', symbol: 'cos⁻¹ x', name: 'Derivative of cos inverse x', aka: ['differentiation', 'inverse trigonometric', 'arccos'], value: '−1/√(1 − x²)', valueTex: '-\\frac{1}{\\sqrt{1-x^2}}', exact: true },
    { id: 'd-atan', tex: '\\frac{d}{dx}\\tan^{-1} x', symbol: 'tan⁻¹ x', name: 'Derivative of tan inverse x', aka: ['differentiation', 'inverse trigonometric', 'arctan'], value: '1/(1 + x²)', valueTex: '\\frac{1}{1+x^2}', exact: true },
  ],
};

function superscript(power: string): string {
  const map: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  return [...power].map((ch) => map[ch] ?? ch).join('');
}

export const DATA_GROUPS: DataGroup[] = [
  { id: 'constants', title: 'Physical constants', tables: [CONSTANTS] },
  { id: 'masses', title: 'Atomic masses', tables: [ATOMIC_MASSES] },
  { id: 'potentials', title: 'Electrode potentials', tables: [ELECTRODE_POTENTIALS] },
  { id: 'common', title: 'Common values and conversions', tables: [PREFIXES, CONVERSIONS, GAS_CONSTANT, ELECTRO, NUMBERS, TRIG, LIMITS, DERIVATIVES] },
];

export const DATA_TABLES: DataTable[] = DATA_GROUPS.flatMap((g) => g.tables);

export function dataRow(id: string): { row: DataRow; table: DataTable } | null {
  for (const table of DATA_TABLES) {
    const row = table.rows.find((r) => r.id === id);
    if (row) return { row, table };
  }
  return null;
}

/* ---------- Search on the page ---------- */

const GREEK_NAMES: Record<string, string> = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', θ: 'theta', λ: 'lambda', μ: 'mu', ν: 'nu', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', φ: 'phi', ω: 'omega', ħ: 'hbar' };

/** Lower case, sub- and superscripts as plain characters, Greek letters as their names, no marks: so "ε0", "ε₀" and "epsilon0" are one word. */
export function fold(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[αβγδεθλμνπρστφωħ]/g, (ch) => GREEK_NAMES[ch])
    .toLowerCase()
    .replace(/[−–]/g, '-')
    .replace(/[_{}\\]/g, '');
}

const words = (s: string) => fold(s).split(/[^a-z0-9+.-]+/).filter(Boolean);

/** Every word a row can be found by. */
export function rowWords(row: DataRow, table: DataTable): string[] {
  return words([row.symbol, row.name, ...(row.aka ?? []), row.value, row.precise ?? '', table.title].join(' '));
}

/**
 * The rows that match a query: every word of the query starts some word of the row. Within each table, rows whose
 * symbol is the query come first, then those whose name starts with it, so "h" puts Planck's constant at the top.
 */
export function matchRows(query: string): { table: DataTable; rows: DataRow[] }[] {
  const q = words(query);
  if (!q.length) return DATA_TABLES.map((table) => ({ table, rows: table.rows }));
  const whole = fold(query).replace(/\s+/g, '');
  const rank = (row: DataRow) => {
    const symbol = fold(row.symbol).replace(/\s+/g, '');
    if (symbol === whole || (row.aka ?? []).some((a) => fold(a).replace(/\s+/g, '') === whole)) return 0;
    if (fold(row.name).startsWith(fold(query).trim())) return 1;
    return 2;
  };
  return DATA_TABLES.map((table) => {
    const rows = table.rows
      .map((row, i) => ({ row, i, w: rowWords(row, table) }))
      .filter(({ w }) => q.every((qw) => w.some((rw) => rw.startsWith(qw))))
      .sort((a, b) => rank(a.row) - rank(b.row) || a.i - b.i)
      .map(({ row }) => row);
    return { table, rows };
  }).filter((t) => t.rows.length > 0);
}
