// Every experiment of the formal procedure: what it shows for a given salt, the inferences a student
// may write, which are right, the reagents and balanced equations ("Show chemistry"), the safety
// note, and the rules of order the syllabus sets (Na₂CO₃ extract for wet anion tests; groups in
// order; H₂S removed and conc. HNO₃ before Group III; NH₄Cl before NH₄OH).
import { ANIONS, CATIONS, solutionColour, type Anion, type Cation, type Salt } from './chemistry';

export interface Bench {
  /** Experiments done, in order. */
  done: string[];
  extract: boolean;
  os: 'water' | 'acid' | null;
  /** The last group tested in order, or -1. */
  group: number;
  removedH2S: boolean;
  buffer: 'right' | 'wrong' | null;
  /** The group whose reagent precipitated the cation. */
  pptGroup: number | null;
}

export const NEW_BENCH: Bench = { done: [], extract: false, os: null, group: -1, removedH2S: false, buffer: null, pptGroup: null };

export type Section = 'preliminary' | 'anion' | 'cation';

export interface Result {
  observation: string;
  /** A warning about order or method, shown in practice mode, and kept for marking. */
  warning?: string;
  /** When the experiment can't be done yet: why. Nothing happens. */
  blocked?: string;
  bench: Bench;
}

export interface Experiment {
  id: string;
  section: Section;
  /** The "Experiment" column, as a student writes it. */
  text: string;
  /** Short name for the list of experiments. */
  short: string;
  /** The inferences offered. */
  options: string[];
  run: (s: Salt, b: Bench) => Result;
  /** The right inferences for this salt (any is accepted), given what the experiment showed. */
  right: (s: Salt, b: Bench) => string[];
  chemistry?: (s: Salt, b: Bench) => string[];
  safety?: string;
  /** Confirmatory test for this ion. */
  confirms?: Anion | Cation;
}

const done = (b: Bench, id: string, patch: Partial<Bench> = {}): Bench => ({ ...b, ...patch, done: [...b.done, id] });
const needExtract = 'Prepare the sodium carbonate extract first: the syllabus requires it for the wet tests of anions.';

const DIL: Partial<Record<Anion, string>> = {
  CO3: 'Brisk effervescence. A colourless, odourless gas that turns lime water milky.',
  S: 'A colourless gas with a smell of rotten eggs. It turns lead acetate paper black.',
  SO3: 'A colourless gas with a smell of burning sulphur. It turns orange acidified potassium dichromate paper green.',
  NO2: 'Light brown fumes. They turn moist starch-iodide paper blue.',
};

const CONC: Partial<Record<Anion, string>> = {
  Cl: 'A colourless gas with a pungent smell. It gives dense white fumes with a glass rod dipped in NH₄OH.',
  Br: 'Reddish-brown vapours, which grow denser when a pinch of MnO₂ is added.',
  I: 'Violet vapours. They turn moist starch paper blue.',
  NO3: 'Light brown fumes, which grow denser when copper turnings are added.',
  CH3COO: 'A smell of vinegar.',
  C2O4: 'Effervescence. A colourless gas that burns with a blue flame at the mouth of the tube, and turns lime water milky.',
};

const FLAME: Partial<Record<Cation, string>> = { Ba: 'An apple-green flame.', Sr: 'A crimson-red flame.', Ca: 'A brick-red flame.', Cu: 'A green flame with a blue tinge.' };

const GROUP_NAME = ['Group 0', 'Group I', 'Group II', 'Group III', 'Group IV', 'Group V', 'Group VI'];

/** Whether the cation came down in an earlier group (so the solution no longer holds it). */
const gone = (b: Bench, group: number) => b.pptGroup !== null && b.pptGroup < group && !(b.pptGroup === 1 && group === 2);

/** A group test in order: blocked if the previous group hasn't been tested. */
function groupStep(group: number, b: Bench): string | null {
  if (!b.os) return 'Prepare the original solution first.';
  if (b.group < group - 1) return `Test the groups in order: ${GROUP_NAME[group - 1]} comes first. An ion of an earlier group would also precipitate with this reagent, and be mistaken for one of ${GROUP_NAME[group]}.`;
  return null;
}

function confirmFrom(group: number, b: Bench): string | null {
  if (b.group < group) return `Do ${GROUP_NAME[group]} first: this test is done on its precipitate.`;
  return null;
}

export const EXPERIMENTS: Experiment[] = [
  // Preliminary --------------------------------------------------------------------------------
  {
    id: 'look',
    section: 'preliminary',
    short: 'Colour and appearance',
    text: 'Noted the colour and appearance of the salt.',
    options: ['Cu²⁺ may be present', 'Ni²⁺ may be present', 'Co²⁺ may be present', 'Fe³⁺ may be present', 'Mn²⁺ may be present', 'Cu²⁺, Ni²⁺, Co²⁺, Fe³⁺ and Mn²⁺ are probably absent'],
    run: (s, b) => ({ observation: `A ${s.look}.`, bench: done(b, 'look') }),
    right: (s) => {
      if (s.look.startsWith('blue')) return ['Cu²⁺ may be present'];
      if (s.look.startsWith('bluish-green') || s.look === 'green powder') return ['Cu²⁺ may be present', 'Ni²⁺ may be present'];
      if (s.look.startsWith('green')) return ['Ni²⁺ may be present', 'Cu²⁺ may be present'];
      if (s.look.startsWith('pink') || s.look.startsWith('red')) return ['Co²⁺ may be present'];
      if (s.look.startsWith('light pink')) return ['Mn²⁺ may be present', 'Co²⁺ may be present'];
      if (s.look.startsWith('yellowish-brown')) return ['Fe³⁺ may be present'];
      return ['Cu²⁺, Ni²⁺, Co²⁺, Fe³⁺ and Mn²⁺ are probably absent'];
    },
  },
  {
    id: 'smell',
    section: 'preliminary',
    short: 'Smell',
    text: 'Smelt the salt, wafting the air towards the nose.',
    options: ['NH₄⁺ may be present', 'CH₃COO⁻ may be present', 'No inference'],
    run: (s, b) => ({ observation: s.smell ? `${s.smell[0].toUpperCase()}${s.smell.slice(1)}.` : 'No characteristic smell.', bench: done(b, 'smell') }),
    right: (s) => (s.smell?.includes('ammonia') ? ['NH₄⁺ may be present'] : s.smell?.includes('vinegar') ? ['CH₃COO⁻ may be present'] : ['No inference']),
    safety: 'Never smell a salt or a gas directly: waft it towards you with your hand.',
  },
  {
    id: 'water',
    section: 'preliminary',
    short: 'Solubility in water',
    text: 'Shook a little of the salt with distilled water.',
    options: ['Soluble in water', 'Insoluble in water'],
    run: (s, b) => ({ observation: s.soluble ? `It dissolves, giving a ${solutionColour(s.cation)} solution.` : 'It does not dissolve.', bench: done(b, 'water') }),
    right: (s) => [s.soluble ? 'Soluble in water' : 'Insoluble in water'],
  },
  {
    id: 'flame',
    section: 'preliminary',
    short: 'Flame test',
    text: 'Made a paste of the salt with conc. HCl and held it on a clean platinum wire in the non-luminous flame.',
    options: ['Ba²⁺ may be present', 'Sr²⁺ may be present', 'Ca²⁺ may be present', 'Cu²⁺ may be present', 'Ba²⁺, Sr²⁺, Ca²⁺ and Cu²⁺ probably absent'],
    run: (s, b) => ({ observation: FLAME[s.cation] ?? 'No characteristic colour.', bench: done(b, 'flame') }),
    right: (s) => [FLAME[s.cation] ? `${CATIONS[s.cation].label} may be present` : 'Ba²⁺, Sr²⁺, Ca²⁺ and Cu²⁺ probably absent'],
    safety: 'Conc. HCl is corrosive: use a few drops, and keep your face away from the flame.',
  },

  // Anions -------------------------------------------------------------------------------------
  {
    id: 'dil',
    section: 'anion',
    short: 'Dilute H₂SO₄ test',
    text: 'Warmed a little of the salt with dilute H₂SO₄.',
    options: ['CO₃²⁻ may be present (CO₂)', 'S²⁻ may be present (H₂S)', 'SO₃²⁻ may be present (SO₂)', 'NO₂⁻ may be present (NO₂)', 'Dilute acid group absent'],
    run: (s, b) => ({ observation: DIL[s.anion] ?? 'No gas is given off.', bench: done(b, 'dil') }),
    right: (s) => [ANIONS[s.anion].group === 'dilute' ? `${ANIONS[s.anion].label} may be present (${{ CO3: 'CO₂', S: 'H₂S', SO3: 'SO₂', NO2: 'NO₂' }[s.anion as 'CO3']})` : 'Dilute acid group absent'],
    chemistry: (s) =>
      ({
        CO3: ['\\mathrm{CO_3^{2-} + 2H^+ \\rightarrow CO_2\\uparrow + H_2O}', '\\mathrm{CO_2 + Ca(OH)_2 \\rightarrow CaCO_3\\downarrow + H_2O}'],
        S: ['\\mathrm{S^{2-} + 2H^+ \\rightarrow H_2S\\uparrow}', '\\mathrm{H_2S + (CH_3COO)_2Pb \\rightarrow PbS\\downarrow + 2CH_3COOH}'],
        SO3: ['\\mathrm{SO_3^{2-} + 2H^+ \\rightarrow SO_2\\uparrow + H_2O}', '\\mathrm{K_2Cr_2O_7 + H_2SO_4 + 3SO_2 \\rightarrow K_2SO_4 + Cr_2(SO_4)_3 + H_2O}'],
        NO2: ['\\mathrm{3NO_2^{-} + 2H^+ \\rightarrow NO_3^{-} + 2NO + H_2O}', '\\mathrm{2NO + O_2 \\rightarrow 2NO_2}'],
      })[s.anion as 'CO3'] ?? [],
    safety: 'H₂S and SO₂ are poisonous: use small amounts, in a fume cupboard or near an open window.',
  },
  {
    id: 'conc',
    section: 'anion',
    short: 'Conc. H₂SO₄ test',
    text: 'Heated a little of the salt with conc. H₂SO₄.',
    options: [
      'Cl⁻ may be present (HCl)',
      'Br⁻ may be present (Br₂)',
      'I⁻ may be present (I₂)',
      'NO₃⁻ may be present (NO₂)',
      'CH₃COO⁻ may be present (CH₃COOH)',
      'C₂O₄²⁻ may be present (CO and CO₂)',
      'Concentrated acid group absent',
      'The same gas as with dilute acid: a dilute acid group anion',
    ],
    run: (s, b) => {
      const dilute = ANIONS[s.anion].group === 'dilute';
      const observation = dilute ? (DIL[s.anion] ?? '') : (CONC[s.anion] ?? 'No characteristic gas or vapour.');
      const warning = b.done.includes('dil') ? undefined : 'Test with dilute H₂SO₄ first. Concentrated acid also releases the dilute acid group’s gases (CO₂, SO₂, H₂S, NO₂), so testing it first can mislead.';
      return { observation, warning, bench: done(b, 'conc') };
    },
    right: (s) => {
      if (ANIONS[s.anion].group === 'dilute') return ['The same gas as with dilute acid: a dilute acid group anion'];
      const map: Partial<Record<Anion, string>> = {
        Cl: 'Cl⁻ may be present (HCl)',
        Br: 'Br⁻ may be present (Br₂)',
        I: 'I⁻ may be present (I₂)',
        NO3: 'NO₃⁻ may be present (NO₂)',
        CH3COO: 'CH₃COO⁻ may be present (CH₃COOH)',
        C2O4: 'C₂O₄²⁻ may be present (CO and CO₂)',
      };
      return [map[s.anion] ?? 'Concentrated acid group absent'];
    },
    chemistry: (s) =>
      ({
        Cl: ['\\mathrm{Cl^- + H_2SO_4 \\rightarrow HCl\\uparrow + HSO_4^-}', '\\mathrm{HCl + NH_3 \\rightarrow NH_4Cl}'],
        Br: ['\\mathrm{2Br^- + 2H_2SO_4 \\rightarrow Br_2 + SO_2 + SO_4^{2-} + 2H_2O}'],
        I: ['\\mathrm{2I^- + 2H_2SO_4 \\rightarrow I_2 + SO_2 + SO_4^{2-} + 2H_2O}'],
        NO3: ['\\mathrm{NO_3^- + H_2SO_4 \\rightarrow HNO_3 + HSO_4^-}', '\\mathrm{4HNO_3 \\rightarrow 4NO_2 + O_2 + 2H_2O}'],
        CH3COO: ['\\mathrm{CH_3COO^- + H_2SO_4 \\rightarrow CH_3COOH + HSO_4^-}'],
        C2O4: ['\\mathrm{C_2O_4^{2-} + 2H^+ \\rightarrow H_2C_2O_4}', '\\mathrm{H_2C_2O_4 \\xrightarrow{\\text{conc. } H_2SO_4} CO\\uparrow + CO_2\\uparrow + H_2O}'],
      })[s.anion as 'Cl'] ?? [],
    safety: 'Conc. H₂SO₄ is highly corrosive. Use a dry tube, heat gently, and point it away from everyone.',
  },
  {
    id: 'conc-cu',
    section: 'anion',
    short: 'Conc. H₂SO₄ and copper turnings',
    text: 'Heated the salt with conc. H₂SO₄ and a few copper turnings.',
    options: ['NO₃⁻ may be present', 'NO₃⁻ absent'],
    run: (s, b) => ({ observation: s.anion === 'NO3' ? 'Dense brown fumes; the solution turns blue.' : s.anion === 'NO2' ? 'Brown fumes (from the nitrite).' : 'No brown fumes.', bench: done(b, 'conc-cu') }),
    right: (s) => [s.anion === 'NO3' ? 'NO₃⁻ may be present' : 'NO₃⁻ absent'],
    chemistry: (s) => (s.anion === 'NO3' ? ['\\mathrm{Cu + 4HNO_3 \\rightarrow Cu(NO_3)_2 + 2NO_2\\uparrow + 2H_2O}'] : []),
    safety: 'NO₂ is poisonous: heat gently, in a fume cupboard.',
  },
  {
    id: 'extract',
    section: 'anion',
    short: 'Sodium carbonate extract',
    text: 'Boiled the salt with sodium carbonate solution (1 part salt to 3 parts Na₂CO₃) for 10 minutes and filtered: the sodium carbonate extract (S.E.).',
    options: ['S.E. ready for the wet tests of anions'],
    run: (s, b) => ({
      observation: s.cation === 'NH4' ? 'Ammonia is given off on boiling. A clear solution, the extract.' : 'The metal’s carbonate is left as a precipitate and filtered off. The clear filtrate is the extract.',
      bench: done(b, 'extract', { extract: true }),
    }),
    right: () => ['S.E. ready for the wet tests of anions'],
    chemistry: (s) =>
      s.cation === 'NH4'
        ? ['\\mathrm{2NH_4^+ + CO_3^{2-} \\rightarrow 2NH_3\\uparrow + CO_2\\uparrow + H_2O}']
        : [`\\mathrm{M^{n+} + CO_3^{2-} \\rightarrow \\text{metal carbonate}\\downarrow}`, `\\text{the anion stays in solution as its sodium salt}`],
  },
  {
    id: 'c-CO3',
    section: 'anion',
    short: 'Lime water',
    confirms: 'CO3',
    text: 'Passed the gas from the salt and dilute H₂SO₄ through lime water.',
    options: ['CO₃²⁻ confirmed', 'Milky, but the gas smelt of burning sulphur: SO₂ from SO₃²⁻', 'CO₃²⁻ absent'],
    run: (s, b) => ({
      observation: s.anion === 'CO3' || s.anion === 'SO3' ? 'The lime water turns milky.' : s.anion === 'S' || s.anion === 'NO2' ? 'A gas passes, but the lime water stays clear.' : 'No gas, and no change.',
      bench: done(b, 'c-CO3'),
    }),
    right: (s) => [s.anion === 'CO3' ? 'CO₃²⁻ confirmed' : s.anion === 'SO3' ? 'Milky, but the gas smelt of burning sulphur: SO₂ from SO₃²⁻' : 'CO₃²⁻ absent'],
    chemistry: (s) => (s.anion === 'CO3' ? ['\\mathrm{Ca(OH)_2 + CO_2 \\rightarrow CaCO_3\\downarrow + H_2O}'] : s.anion === 'SO3' ? ['\\mathrm{Ca(OH)_2 + SO_2 \\rightarrow CaSO_3\\downarrow + H_2O}'] : []),
  },
  {
    id: 'c-S',
    section: 'anion',
    short: 'Lead acetate paper',
    confirms: 'S',
    text: 'Warmed the salt with dilute H₂SO₄ and held filter paper moistened with lead acetate solution at the mouth of the tube.',
    options: ['S²⁻ confirmed', 'S²⁻ absent'],
    run: (s, b) => ({ observation: s.anion === 'S' ? 'The paper turns black.' : 'No change.', bench: done(b, 'c-S') }),
    right: (s) => [s.anion === 'S' ? 'S²⁻ confirmed' : 'S²⁻ absent'],
    chemistry: (s) => (s.anion === 'S' ? ['\\mathrm{(CH_3COO)_2Pb + H_2S \\rightarrow PbS\\downarrow + 2CH_3COOH}'] : []),
    safety: 'H₂S is poisonous: use a small amount of salt, in a fume cupboard.',
  },
  {
    id: 'c-SO3',
    section: 'anion',
    short: 'S.E. + BaCl₂, then dilute HCl',
    confirms: 'SO3',
    text: 'To the S.E. added BaCl₂ solution, then dilute HCl to the precipitate.',
    options: ['SO₃²⁻ confirmed', 'SO₄²⁻ indicated: the precipitate is insoluble in HCl', 'Neither SO₃²⁻ nor SO₄²⁻'],
    run: (s, b) => {
      if (!b.extract) return { observation: '', blocked: needExtract, bench: b };
      const observation =
        s.anion === 'SO3'
          ? 'A white precipitate, which dissolves in dilute HCl giving a gas with a smell of burning sulphur.'
          : s.anion === 'SO4'
            ? 'A white precipitate, which does not dissolve in dilute HCl.'
            : 'A white precipitate (barium carbonate, from the extract), which dissolves in dilute HCl with effervescence; the gas has no smell.';
      return { observation, bench: done(b, 'c-SO3') };
    },
    right: (s) => [s.anion === 'SO3' ? 'SO₃²⁻ confirmed' : s.anion === 'SO4' ? 'SO₄²⁻ indicated: the precipitate is insoluble in HCl' : 'Neither SO₃²⁻ nor SO₄²⁻'],
    chemistry: (s) =>
      s.anion === 'SO3'
        ? ['\\mathrm{Ba^{2+} + SO_3^{2-} \\rightarrow BaSO_3\\downarrow}', '\\mathrm{BaSO_3 + 2HCl \\rightarrow BaCl_2 + SO_2\\uparrow + H_2O}']
        : s.anion === 'SO4'
          ? ['\\mathrm{Ba^{2+} + SO_4^{2-} \\rightarrow BaSO_4\\downarrow}']
          : [],
  },
  {
    id: 'c-NO2',
    section: 'anion',
    short: 'S.E. + KI and starch',
    confirms: 'NO2',
    text: 'Acidified the S.E. with acetic acid, then added KI solution and freshly prepared starch solution.',
    options: ['NO₂⁻ confirmed', 'NO₂⁻ absent'],
    run: (s, b) => (b.extract ? { observation: s.anion === 'NO2' ? 'A deep blue colour.' : 'No blue colour.', bench: done(b, 'c-NO2') } : { observation: '', blocked: needExtract, bench: b }),
    right: (s) => [s.anion === 'NO2' ? 'NO₂⁻ confirmed' : 'NO₂⁻ absent'],
    chemistry: (s) => (s.anion === 'NO2' ? ['\\mathrm{2NO_2^- + 2I^- + 4H^+ \\rightarrow 2NO + I_2 + 2H_2O}', '\\mathrm{I_2 + starch \\rightarrow \\text{blue complex}}'] : []),
  },
  {
    id: 'c-halide',
    section: 'anion',
    short: 'S.E. + AgNO₃, then NH₄OH',
    confirms: 'Cl',
    text: 'Acidified the S.E. with dilute HNO₃ and boiled off the CO₂, then added AgNO₃ solution; added NH₄OH to the precipitate.',
    options: ['Cl⁻ confirmed', 'Br⁻ confirmed', 'I⁻ confirmed', 'Cl⁻, Br⁻ and I⁻ absent'],
    run: (s, b) => {
      if (!b.extract) return { observation: '', blocked: needExtract, bench: b };
      const observation =
        { Cl: 'A curdy white precipitate, which dissolves in NH₄OH.', Br: 'A pale yellow precipitate, which dissolves only partly in NH₄OH.', I: 'A yellow precipitate, which does not dissolve in NH₄OH.' }[s.anion as 'Cl'] ??
        'No precipitate.';
      return { observation, bench: done(b, 'c-halide') };
    },
    right: (s) => [s.anion === 'Cl' ? 'Cl⁻ confirmed' : s.anion === 'Br' ? 'Br⁻ confirmed' : s.anion === 'I' ? 'I⁻ confirmed' : 'Cl⁻, Br⁻ and I⁻ absent'],
    chemistry: (s) =>
      ({
        Cl: ['\\mathrm{Ag^+ + Cl^- \\rightarrow AgCl\\downarrow}', '\\mathrm{AgCl + 2NH_3 \\rightarrow [Ag(NH_3)_2]^+ + Cl^-}'],
        Br: ['\\mathrm{Ag^+ + Br^- \\rightarrow AgBr\\downarrow}'],
        I: ['\\mathrm{Ag^+ + I^- \\rightarrow AgI\\downarrow}'],
      })[s.anion as 'Cl'] ?? [],
  },
  {
    id: 'c-layer',
    section: 'anion',
    short: 'S.E. + chlorine water and CHCl₃',
    confirms: 'Br',
    text: 'Acidified the S.E. with dilute HNO₃, added chloroform and chlorine water, and shook.',
    options: ['Br⁻ confirmed', 'I⁻ confirmed', 'Neither Br⁻ nor I⁻'],
    run: (s, b) =>
      b.extract
        ? { observation: s.anion === 'Br' ? 'The chloroform layer turns orange-brown.' : s.anion === 'I' ? 'The chloroform layer turns violet.' : 'The chloroform layer stays colourless.', bench: done(b, 'c-layer') }
        : { observation: '', blocked: needExtract, bench: b },
    right: (s) => [s.anion === 'Br' ? 'Br⁻ confirmed' : s.anion === 'I' ? 'I⁻ confirmed' : 'Neither Br⁻ nor I⁻'],
    chemistry: (s) => (s.anion === 'Br' ? ['\\mathrm{2Br^- + Cl_2 \\rightarrow Br_2 + 2Cl^-}'] : s.anion === 'I' ? ['\\mathrm{2I^- + Cl_2 \\rightarrow I_2 + 2Cl^-}'] : []),
    safety: 'Chlorine water and chloroform are harmful: use a few drops, in a fume cupboard.',
  },
  {
    id: 'c-NO3',
    section: 'anion',
    short: 'Brown ring test',
    confirms: 'NO3',
    text: 'Acidified the S.E. with dilute H₂SO₄, added freshly prepared FeSO₄ solution, then poured conc. H₂SO₄ slowly down the side of the tube.',
    options: ['NO₃⁻ confirmed', 'NO₃⁻ absent'],
    run: (s, b) =>
      b.extract
        ? { observation: s.anion === 'NO3' ? 'A brown ring where the two liquids meet.' : s.anion === 'NO2' ? 'The solution turns brown throughout, not as a ring: nitrite interferes.' : 'No brown ring.', bench: done(b, 'c-NO3') }
        : { observation: '', blocked: needExtract, bench: b },
    right: (s) => [s.anion === 'NO3' ? 'NO₃⁻ confirmed' : 'NO₃⁻ absent'],
    chemistry: (s) => (s.anion === 'NO3' ? ['\\mathrm{NO_3^- + 3Fe^{2+} + 4H^+ \\rightarrow NO + 3Fe^{3+} + 2H_2O}', '\\mathrm{[Fe(H_2O)_6]^{2+} + NO \\rightarrow [Fe(H_2O)_5(NO)]^{2+} + H_2O}'] : []),
    safety: 'Pour conc. H₂SO₄ slowly down the side: it heats as it meets the water.',
  },
  {
    id: 'c-CH3COO',
    section: 'anion',
    short: 'Neutral FeCl₃',
    confirms: 'CH3COO',
    text: 'Neutralised the S.E. with dilute HNO₃, added neutral FeCl₃ solution, then boiled.',
    options: ['CH₃COO⁻ confirmed', 'CH₃COO⁻ absent'],
    run: (s, b) =>
      b.extract
        ? { observation: s.anion === 'CH3COO' ? 'A deep red colour; on boiling, a reddish-brown precipitate.' : s.anion === 'PO4' ? 'A yellowish-white precipitate, but no red colour.' : 'No red colour.', bench: done(b, 'c-CH3COO') }
        : { observation: '', blocked: needExtract, bench: b },
    right: (s) => [s.anion === 'CH3COO' ? 'CH₃COO⁻ confirmed' : 'CH₃COO⁻ absent'],
    chemistry: (s) => (s.anion === 'CH3COO' ? ['\\mathrm{6CH_3COO^- + 3Fe^{3+} + 2H_2O \\rightarrow [Fe_3(OH)_2(CH_3COO)_6]^+ + 2H^+}'] : []),
  },
  {
    id: 'c-SO4',
    section: 'anion',
    short: 'S.E. + dilute HCl and BaCl₂',
    confirms: 'SO4',
    text: 'Acidified the S.E. with dilute HCl, boiled off the CO₂, and added BaCl₂ solution.',
    options: ['SO₄²⁻ confirmed', 'SO₄²⁻ absent'],
    run: (s, b) => (b.extract ? { observation: s.anion === 'SO4' ? 'A white precipitate, insoluble in conc. HCl.' : 'No precipitate.', bench: done(b, 'c-SO4') } : { observation: '', blocked: needExtract, bench: b }),
    right: (s) => [s.anion === 'SO4' ? 'SO₄²⁻ confirmed' : 'SO₄²⁻ absent'],
    chemistry: (s) => (s.anion === 'SO4' ? ['\\mathrm{Ba^{2+} + SO_4^{2-} \\rightarrow BaSO_4\\downarrow}'] : []),
  },
  {
    id: 'c-PO4',
    section: 'anion',
    short: 'Ammonium molybdate',
    confirms: 'PO4',
    text: 'Acidified the S.E. with conc. HNO₃, added ammonium molybdate solution, and heated.',
    options: ['PO₄³⁻ confirmed', 'PO₄³⁻ absent'],
    run: (s, b) => (b.extract ? { observation: s.anion === 'PO4' ? 'A canary-yellow precipitate.' : 'No yellow precipitate.', bench: done(b, 'c-PO4') } : { observation: '', blocked: needExtract, bench: b }),
    right: (s) => [s.anion === 'PO4' ? 'PO₄³⁻ confirmed' : 'PO₄³⁻ absent'],
    chemistry: (s) => (s.anion === 'PO4' ? ['\\mathrm{PO_4^{3-} + 3NH_4^+ + 12MoO_4^{2-} + 24H^+ \\rightarrow (NH_4)_3[P(Mo_3O_{10})_4]\\downarrow + 12H_2O}'] : []),
    safety: 'Conc. HNO₃ is corrosive and gives off fumes: use a few drops.',
  },
  {
    id: 'c-C2O4',
    section: 'anion',
    short: 'S.E. + CaCl₂, then KMnO₄',
    confirms: 'C2O4',
    text: 'Acidified the S.E. with acetic acid and added CaCl₂ solution; warmed the precipitate with dilute H₂SO₄ and added a few drops of KMnO₄.',
    options: ['C₂O₄²⁻ confirmed', 'C₂O₄²⁻ absent'],
    run: (s, b) => (b.extract ? { observation: s.anion === 'C2O4' ? 'A white precipitate. It decolourises the pink KMnO₄.' : 'No precipitate.', bench: done(b, 'c-C2O4') } : { observation: '', blocked: needExtract, bench: b }),
    right: (s) => [s.anion === 'C2O4' ? 'C₂O₄²⁻ confirmed' : 'C₂O₄²⁻ absent'],
    chemistry: (s) => (s.anion === 'C2O4' ? ['\\mathrm{Ca^{2+} + C_2O_4^{2-} \\rightarrow CaC_2O_4\\downarrow}', '\\mathrm{2MnO_4^- + 5C_2O_4^{2-} + 16H^+ \\rightarrow 2Mn^{2+} + 10CO_2 + 8H_2O}'] : []),
  },

  // Cations ------------------------------------------------------------------------------------
  {
    id: 'g0',
    section: 'cation',
    short: 'Group 0: NaOH, warm',
    text: 'Heated a little of the salt with NaOH solution.',
    options: ['NH₄⁺ may be present', 'NH₄⁺ absent'],
    run: (s, b) => ({
      observation: s.cation === 'NH4' ? 'A colourless gas with a smell of ammonia. It turns moist red litmus blue, and gives dense white fumes with a glass rod dipped in conc. HCl.' : 'No smell of ammonia.',
      bench: done(b, 'g0', { pptGroup: s.cation === 'NH4' ? 0 : b.pptGroup }),
    }),
    right: (s) => [s.cation === 'NH4' ? 'NH₄⁺ may be present' : 'NH₄⁺ absent'],
    chemistry: (s) => (s.cation === 'NH4' ? ['\\mathrm{NH_4^+ + OH^- \\rightarrow NH_3\\uparrow + H_2O}', '\\mathrm{NH_3 + HCl \\rightarrow NH_4Cl}'] : []),
  },
  {
    id: 'c-NH4',
    section: 'cation',
    short: 'Nessler’s reagent',
    confirms: 'NH4',
    text: 'To the salt solution added NaOH solution and Nessler’s reagent.',
    options: ['NH₄⁺ confirmed', 'NH₄⁺ absent'],
    run: (s, b) => ({ observation: s.cation === 'NH4' ? 'A brown precipitate.' : 'No brown precipitate.', bench: done(b, 'c-NH4') }),
    right: (s) => [s.cation === 'NH4' ? 'NH₄⁺ confirmed' : 'NH₄⁺ absent'],
    chemistry: (s) => (s.cation === 'NH4' ? ['\\mathrm{2K_2[HgI_4] + NH_3 + 3KOH \\rightarrow HgO{\\cdot}Hg(NH_2)I\\downarrow + 7KI + 2H_2O}'] : []),
    safety: 'Nessler’s reagent contains mercury: a few drops only, and it goes in the waste bottle, not the sink.',
  },
  {
    id: 'os-water',
    section: 'cation',
    short: 'Original solution in water',
    text: 'Prepared the original solution (O.S.) by dissolving the salt in distilled water.',
    options: ['O.S. prepared'],
    run: (s, b) =>
      s.soluble
        ? { observation: `The salt dissolves: a ${solutionColour(s.cation)} solution.`, bench: done(b, 'os-water', { os: 'water' }) }
        : { observation: 'The salt does not dissolve.', warning: 'An insoluble salt needs another solvent. Try dilute HCl.', bench: done(b, 'os-water') },
    right: () => ['O.S. prepared'],
  },
  {
    id: 'os-acid',
    section: 'cation',
    short: 'Original solution in dilute HCl',
    text: 'Prepared the original solution (O.S.) by dissolving the salt in dilute HCl.',
    options: ['O.S. prepared'],
    run: (s, b) => {
      if (s.cation === 'Pb') return { observation: 'A white precipitate forms.', warning: 'A lead salt gives white PbCl₂ with HCl. The specific solvent for this salt is water.', bench: done(b, 'os-acid') };
      if (s.soluble)
        return {
          observation: `The salt dissolves: a ${solutionColour(s.cation)} solution.`,
          warning: 'The salt dissolves in water, so water is the specific solvent: the O.S. should be made in water.',
          bench: done(b, 'os-acid', { os: 'acid' }),
        };
      const how = s.anion === 'S' ? 'with a smell of rotten eggs' : 'with effervescence';
      return { observation: `The salt dissolves ${how}: a ${solutionColour(s.cation)} solution.`, bench: done(b, 'os-acid', { os: 'acid' }) };
    },
    right: () => ['O.S. prepared'],
    chemistry: (s) =>
      !s.soluble && s.anion === 'CO3'
        ? [`\\mathrm{${CATIONS[s.cation].formula}CO_3 + 2HCl \\rightarrow ${CATIONS[s.cation].formula}Cl_2 + CO_2\\uparrow + H_2O}`]
        : !s.soluble && s.anion === 'S'
          ? ['\\mathrm{ZnS + 2HCl \\rightarrow ZnCl_2 + H_2S\\uparrow}']
          : [],
  },
  {
    id: 'g1',
    section: 'cation',
    short: 'Group I: dilute HCl',
    text: 'To the O.S. added dilute HCl.',
    options: ['Group I present: Pb²⁺', 'Group I absent'],
    run: (s, b) => {
      const blocked = b.os ? null : 'Prepare the original solution first.';
      if (blocked) return { observation: '', blocked, bench: b };
      const ppt = s.cation === 'Pb';
      return { observation: ppt ? 'A white precipitate.' : 'No precipitate.', bench: done(b, 'g1', { group: Math.max(b.group, 1), pptGroup: ppt ? 1 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Pb' ? 'Group I present: Pb²⁺' : 'Group I absent'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + 2Cl^- \\rightarrow PbCl_2\\downarrow}'] : []),
  },
  {
    id: 'g2',
    section: 'cation',
    short: 'Group II: H₂S in dilute HCl',
    text: 'Through the filtrate of Group I (still acidic with dilute HCl) passed H₂S gas.',
    options: ['Group II present: Cu²⁺ or Pb²⁺', 'Group II absent', 'Group II absent: the milkiness is sulphur, from an oxidising ion such as Fe³⁺'],
    run: (s, b) => {
      const blocked = groupStep(2, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const ppt = s.cation === 'Cu' || s.cation === 'Pb';
      const observation = ppt ? 'A black precipitate.' : s.cation === 'Fe' ? 'No black precipitate, but the solution turns milky.' : 'No precipitate.';
      return { observation, bench: done(b, 'g2', { group: Math.max(b.group, 2), pptGroup: ppt && b.pptGroup === null ? 2 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Cu' || s.cation === 'Pb' ? 'Group II present: Cu²⁺ or Pb²⁺' : s.cation === 'Fe' ? 'Group II absent: the milkiness is sulphur, from an oxidising ion such as Fe³⁺' : 'Group II absent'],
    chemistry: (s) =>
      s.cation === 'Cu'
        ? ['\\mathrm{Cu^{2+} + H_2S \\rightarrow CuS\\downarrow + 2H^+}']
        : s.cation === 'Pb'
          ? ['\\mathrm{Pb^{2+} + H_2S \\rightarrow PbS\\downarrow + 2H^+}']
          : s.cation === 'Fe'
            ? ['\\mathrm{2Fe^{3+} + H_2S \\rightarrow 2Fe^{2+} + 2H^+ + S\\downarrow}']
            : [],
    safety: 'H₂S is poisonous and smells foul: use it only in a fume cupboard.',
  },
  {
    id: 'g2-boil',
    section: 'cation',
    short: 'Remove H₂S, boil with conc. HNO₃',
    text: 'Boiled the filtrate of Group II until H₂S was expelled, then boiled it with a few drops of conc. HNO₃.',
    options: ['Ready for Group III'],
    run: (s, b) => {
      if (b.group < 2) return { observation: '', blocked: 'This is done to the filtrate of Group II.', bench: b };
      return { observation: `The smell of H₂S goes, and lead acetate paper no longer blackens.${s.cation === 'Fe' ? ' The pale green solution turns yellow.' : ''}`, bench: done(b, 'g2-boil', { removedH2S: true }) };
    },
    right: () => ['Ready for Group III'],
    chemistry: (s) => (s.cation === 'Fe' ? ['\\mathrm{3Fe^{2+} + NO_3^- + 4H^+ \\rightarrow 3Fe^{3+} + NO + 2H_2O}'] : []),
    safety: 'Conc. HNO₃ is corrosive and its fumes are poisonous.',
  },
  {
    id: 'g3',
    section: 'cation',
    short: 'Group III: NH₄Cl, then NH₄OH',
    text: 'To the filtrate added solid NH₄Cl, then NH₄OH in excess.',
    options: ['Group III present: Al³⁺ or Fe³⁺', 'Group III absent'],
    run: (s, b) => {
      const blocked = groupStep(3, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const next = done(b, 'g3', { group: Math.max(b.group, 3), buffer: b.buffer ?? 'right' });
      if (gone(b, 3)) return { observation: 'No precipitate.', bench: next };
      if (!b.removedH2S && ['Zn', 'Mn', 'Ni', 'Co'].includes(s.cation)) {
        const colour = { Zn: 'A dirty white precipitate.', Mn: 'A buff precipitate.', Ni: 'A black precipitate.', Co: 'A black precipitate.' }[s.cation as 'Zn'];
        return {
          observation: colour,
          warning: 'H₂S was not boiled off, so the ammonia turned it into sulphide ions and a Group IV sulphide came down here. It is not a Group III hydroxide. Always boil off H₂S, then boil with conc. HNO₃, before Group III.',
          bench: { ...next, pptGroup: 3 },
        };
      }
      if (s.cation === 'Fe' && !b.removedH2S)
        return {
          observation: 'Only a slight greenish precipitate.',
          warning: 'H₂S reduced Fe³⁺ to Fe²⁺, and without boiling with conc. HNO₃ it stays Fe²⁺, which NH₄OH doesn’t fully precipitate when NH₄Cl is present. Iron could be missed. Boil off H₂S and boil with conc. HNO₃ first.',
          bench: { ...next, pptGroup: 3 },
        };
      const obs = s.cation === 'Al' ? 'A white gelatinous precipitate.' : s.cation === 'Fe' ? 'A reddish-brown precipitate.' : 'No precipitate.';
      const warn = b.removedH2S ? undefined : 'Before Group III, boil off H₂S and boil with conc. HNO₃: the syllabus requires it.';
      return { observation: obs, warning: warn, bench: { ...next, pptGroup: s.cation === 'Al' || s.cation === 'Fe' ? 3 : b.pptGroup } };
    },
    right: (s, b) => [(s.cation === 'Al' || s.cation === 'Fe') && !gone(b, 3) ? 'Group III present: Al³⁺ or Fe³⁺' : 'Group III absent'],
    chemistry: (s) => (s.cation === 'Al' ? ['\\mathrm{Al^{3+} + 3OH^- \\rightarrow Al(OH)_3\\downarrow}'] : s.cation === 'Fe' ? ['\\mathrm{Fe^{3+} + 3OH^- \\rightarrow Fe(OH)_3\\downarrow}'] : []),
  },
  {
    id: 'g3-wrong',
    section: 'cation',
    short: 'Group III: NH₄OH alone',
    text: 'To the filtrate added NH₄OH in excess (no NH₄Cl).',
    options: ['Group III present: Al³⁺ or Fe³⁺', 'Group III absent'],
    run: (s, b) => {
      const blocked = groupStep(3, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const warning =
        'NH₄Cl must be added first, then NH₄OH. The NH₄⁺ ions hold back NH₄OH’s ionisation (the common ion effect), so the OH⁻ concentration stays just high enough for Group III hydroxides; without it, Mg(OH)₂ and Mn(OH)₂ come down here too.';
      const next = done(b, 'g3-wrong', { group: Math.max(b.group, 3), buffer: 'wrong' });
      if (gone(b, 3)) return { observation: 'No precipitate.', warning, bench: next };
      const obs = { Al: 'A white gelatinous precipitate.', Fe: 'A reddish-brown precipitate.', Mg: 'A white precipitate.', Mn: 'A white precipitate, turning brown on standing.' }[s.cation as 'Al'] ?? 'No lasting precipitate.';
      return { observation: obs, warning, bench: { ...next, pptGroup: ['Al', 'Fe', 'Mg', 'Mn'].includes(s.cation) ? 3 : b.pptGroup } };
    },
    right: (s) => [s.cation === 'Al' || s.cation === 'Fe' ? 'Group III present: Al³⁺ or Fe³⁺' : 'Group III absent'],
  },
  {
    id: 'g4',
    section: 'cation',
    short: 'Group IV: H₂S in ammoniacal solution',
    text: 'Through the ammoniacal filtrate of Group III passed H₂S gas.',
    options: ['Group IV present: Zn²⁺', 'Group IV present: Mn²⁺', 'Group IV present: Ni²⁺ or Co²⁺', 'Group IV absent'],
    run: (s, b) => {
      const blocked = groupStep(4, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = !gone(b, 4) && ['Zn', 'Mn', 'Ni', 'Co'].includes(s.cation);
      const obs = here ? { Zn: 'A dirty white precipitate.', Mn: 'A buff (flesh-coloured) precipitate.', Ni: 'A black precipitate.', Co: 'A black precipitate.' }[s.cation as 'Zn'] : 'No precipitate.';
      return { observation: obs, bench: done(b, 'g4', { group: Math.max(b.group, 4), pptGroup: here ? 4 : b.pptGroup }) };
    },
    right: (s, b) => {
      if (gone(b, 4) || !['Zn', 'Mn', 'Ni', 'Co'].includes(s.cation)) return ['Group IV absent'];
      return [s.cation === 'Zn' ? 'Group IV present: Zn²⁺' : s.cation === 'Mn' ? 'Group IV present: Mn²⁺' : 'Group IV present: Ni²⁺ or Co²⁺'];
    },
    chemistry: (s) => (['Zn', 'Mn', 'Ni', 'Co'].includes(s.cation) ? [`\\mathrm{${CATIONS[s.cation].formula}^{2+} + S^{2-} \\rightarrow ${CATIONS[s.cation].formula}S\\downarrow}`] : []),
    safety: 'H₂S is poisonous: fume cupboard only.',
  },
  {
    id: 'g5',
    section: 'cation',
    short: 'Group V: (NH₄)₂CO₃',
    text: 'Boiled off H₂S from the filtrate of Group IV, then added NH₄Cl, NH₄OH and (NH₄)₂CO₃ solution.',
    options: ['Group V present: Ba²⁺, Sr²⁺ or Ca²⁺', 'Group V absent'],
    run: (s, b) => {
      const blocked = groupStep(5, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = !gone(b, 5) && ['Ba', 'Sr', 'Ca'].includes(s.cation);
      return { observation: here ? 'A white precipitate.' : 'No precipitate.', bench: done(b, 'g5', { group: Math.max(b.group, 5), pptGroup: here ? 5 : b.pptGroup }) };
    },
    right: (s, b) => [!gone(b, 5) && ['Ba', 'Sr', 'Ca'].includes(s.cation) ? 'Group V present: Ba²⁺, Sr²⁺ or Ca²⁺' : 'Group V absent'],
    chemistry: (s) => (['Ba', 'Sr', 'Ca'].includes(s.cation) ? [`\\mathrm{${CATIONS[s.cation].formula}^{2+} + CO_3^{2-} \\rightarrow ${CATIONS[s.cation].formula}CO_3\\downarrow}`] : []),
  },
  {
    id: 'g6',
    section: 'cation',
    short: 'Group VI: Na₂HPO₄',
    text: 'To the filtrate of Group V added NH₄OH and disodium hydrogen phosphate solution, and scratched the inside of the tube.',
    options: ['Group VI present: Mg²⁺', 'Group VI absent'],
    run: (s, b) => {
      const blocked = groupStep(6, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = !gone(b, 6) && s.cation === 'Mg';
      return { observation: here ? 'A white crystalline precipitate.' : 'No precipitate.', bench: done(b, 'g6', { group: 6, pptGroup: here ? 6 : b.pptGroup }) };
    },
    right: (s, b) => [!gone(b, 6) && s.cation === 'Mg' ? 'Group VI present: Mg²⁺' : 'Group VI absent'],
    chemistry: (s) => (s.cation === 'Mg' ? ['\\mathrm{Mg^{2+} + HPO_4^{2-} + NH_3 \\rightarrow Mg(NH_4)PO_4\\downarrow}'] : []),
  },
  ...cationConfirms(),
];

function cationConfirms(): Experiment[] {
  const make = (id: Cation, group: number, short: string, text: string, positive: string, chem: string[], negative = 'No change.', also?: (s: Salt) => string | null, safety?: string): Experiment => ({
    id: `c-${id}`,
    section: 'cation',
    short,
    confirms: id,
    text,
    options: [`${CATIONS[id].label} confirmed`, `${CATIONS[id].label} absent`],
    run: (s, b) => {
      const blocked = confirmFrom(group, b);
      if (blocked) return { observation: '', blocked, bench: b };
      if (b.pptGroup !== group && !(group === 2 && b.pptGroup === 1 && s.cation === 'Pb')) return { observation: `${GROUP_NAME[group]} gave no precipitate, so there is nothing to test.`, bench: done(b, `c-${id}`) };
      return { observation: s.cation === id ? positive : (also?.(s) ?? negative), bench: done(b, `c-${id}`) };
    },
    right: (s) => [s.cation === id ? `${CATIONS[id].label} confirmed` : `${CATIONS[id].label} absent`],
    chemistry: (s) => (s.cation === id ? chem : []),
    safety,
  });
  return [
    make(
      'Pb',
      1,
      'KI and K₂CrO₄',
      'Dissolved the Group I precipitate in hot water; to one part added KI solution, to another K₂CrO₄ solution.',
      'A yellow precipitate with KI; a yellow precipitate with K₂CrO₄.',
      ['\\mathrm{PbCl_2 + 2KI \\rightarrow PbI_2\\downarrow + 2KCl}', '\\mathrm{Pb^{2+} + CrO_4^{2-} \\rightarrow PbCrO_4\\downarrow}'],
      undefined,
      undefined,
      'Lead salts are poisonous: wash your hands afterwards.',
    ),
    make(
      'Cu',
      2,
      'NH₄OH and K₄[Fe(CN)₆]',
      'Dissolved the Group II precipitate in hot 50% HNO₃; to one part added NH₄OH in excess, to another acetic acid and K₄[Fe(CN)₆] solution.',
      'A deep blue solution with excess NH₄OH; a chocolate-brown precipitate with K₄[Fe(CN)₆].',
      ['\\mathrm{3CuS + 8HNO_3 \\rightarrow 3Cu(NO_3)_2 + 2NO + 3S + 4H_2O}', '\\mathrm{Cu^{2+} + 4NH_3 \\rightarrow [Cu(NH_3)_4]^{2+}}', '\\mathrm{2Cu^{2+} + [Fe(CN)_6]^{4-} \\rightarrow Cu_2[Fe(CN)_6]\\downarrow}'],
      'No deep blue colour, and no chocolate-brown precipitate.',
    ),
    make(
      'Al',
      3,
      'NaOH; blue lake test',
      'Dissolved the Group III precipitate in dilute HCl; added NaOH drop by drop, then in excess. Blue lake test: to the solution added blue litmus, then NH₄OH.',
      'A white gelatinous precipitate that dissolves in excess NaOH. Blue lake: a blue precipitate floating in a colourless solution.',
      ['\\mathrm{Al^{3+} + 3OH^- \\rightarrow Al(OH)_3\\downarrow}', '\\mathrm{Al(OH)_3 + OH^- \\rightarrow [Al(OH)_4]^-}'],
      'A precipitate that does not dissolve in excess NaOH; no blue lake.',
    ),
    make(
      'Fe',
      3,
      'K₄[Fe(CN)₆] and KSCN',
      'Dissolved the Group III precipitate in dilute HCl; to one part added K₄[Fe(CN)₆] solution, to another KSCN solution.',
      'A Prussian blue colour with K₄[Fe(CN)₆]; a blood-red colour with KSCN.',
      ['\\mathrm{4Fe^{3+} + 3[Fe(CN)_6]^{4-} \\rightarrow Fe_4[Fe(CN)_6]_3}', '\\mathrm{Fe^{3+} + SCN^- \\rightarrow [Fe(SCN)]^{2+}}'],
      'No blue colour, and no red colour.',
    ),
    make(
      'Zn',
      4,
      'NaOH and K₄[Fe(CN)₆]',
      'Dissolved the Group IV precipitate in dilute HCl and boiled off H₂S; added NaOH drop by drop, then in excess; to another part added K₄[Fe(CN)₆] solution.',
      'A white precipitate that dissolves in excess NaOH; a bluish-white precipitate with K₄[Fe(CN)₆].',
      ['\\mathrm{Zn^{2+} + 2OH^- \\rightarrow Zn(OH)_2\\downarrow}', '\\mathrm{Zn(OH)_2 + 2OH^- \\rightarrow [Zn(OH)_4]^{2-}}'],
      'No white precipitate dissolving in excess NaOH.',
    ),
    make(
      'Mn',
      4,
      'NaOH, standing in air',
      'Dissolved the Group IV precipitate in dilute HCl and boiled off H₂S; added NaOH solution and left it to stand.',
      'A white precipitate that turns brown on standing in air.',
      ['\\mathrm{Mn^{2+} + 2OH^- \\rightarrow Mn(OH)_2\\downarrow}', '\\mathrm{2Mn(OH)_2 + O_2 \\rightarrow 2MnO(OH)_2}'],
      'No white precipitate turning brown.',
    ),
    make(
      'Ni',
      4,
      'Dimethylglyoxime',
      'Dissolved the Group IV black precipitate in aqua regia, made the solution alkaline with NH₄OH, and added dimethylglyoxime.',
      'A rosy red precipitate.',
      ['\\mathrm{Ni^{2+} + 2C_4H_8N_2O_2 \\rightarrow Ni(C_4H_7N_2O_2)_2\\downarrow + 2H^+}'],
      'No red precipitate.',
      undefined,
      'Aqua regia is very corrosive: a few drops, in a fume cupboard.',
    ),
    make(
      'Co',
      4,
      'NH₄SCN and amyl alcohol',
      'Dissolved the Group IV black precipitate in aqua regia; added amyl alcohol and solid NH₄SCN, and shook.',
      'The alcohol layer turns blue.',
      ['\\mathrm{Co^{2+} + 4SCN^- \\rightarrow [Co(SCN)_4]^{2-}}'],
      'The alcohol layer stays colourless.',
      undefined,
      'Aqua regia is very corrosive: a few drops, in a fume cupboard.',
    ),
    make(
      'Ba',
      5,
      'K₂CrO₄',
      'Dissolved the Group V precipitate in hot dilute acetic acid and added K₂CrO₄ solution.',
      'A yellow precipitate.',
      ['\\mathrm{BaCO_3 + 2CH_3COOH \\rightarrow (CH_3COO)_2Ba + CO_2 + H_2O}', '\\mathrm{Ba^{2+} + CrO_4^{2-} \\rightarrow BaCrO_4\\downarrow}'],
      'No yellow precipitate.',
    ),
    make('Sr', 5, '(NH₄)₂SO₄', 'Dissolved the Group V precipitate in hot dilute acetic acid and added (NH₄)₂SO₄ solution.', 'A white precipitate.', ['\\mathrm{Sr^{2+} + SO_4^{2-} \\rightarrow SrSO_4\\downarrow}'], 'No precipitate.', (s) =>
      s.cation === 'Ba' ? 'A white precipitate (barium sulphate: test for Ba²⁺ first).' : null,
    ),
    make(
      'Ca',
      5,
      '(NH₄)₂C₂O₄',
      'Dissolved the Group V precipitate in hot dilute acetic acid and added (NH₄)₂C₂O₄ solution.',
      'A white precipitate.',
      ['\\mathrm{Ca^{2+} + C_2O_4^{2-} \\rightarrow CaC_2O_4\\downarrow}'],
      'No precipitate.',
      (s) => (s.cation === 'Ba' || s.cation === 'Sr' ? `A white precipitate (the oxalate of ${s.cation === 'Ba' ? 'barium' : 'strontium'}: test for Ba²⁺ and Sr²⁺ first).` : null),
    ),
    make('Mg', 6, 'Magneson reagent', 'Dissolved the Group VI precipitate in dilute HCl; added magneson reagent and NaOH solution.', 'A blue precipitate.', [], 'No blue precipitate.'),
  ];
}

/** The flame test on the Group V precipitate, which the syllabus accepts as confirmatory. */
EXPERIMENTS.push({
  id: 'c-flame5',
  section: 'cation',
  short: 'Flame test on the Group V precipitate',
  text: 'Made a paste of the Group V precipitate with conc. HCl and held it in the flame.',
  options: ['Ba²⁺ confirmed', 'Sr²⁺ confirmed', 'Ca²⁺ confirmed', 'No Group V precipitate to test'],
  run: (s, b) => {
    const blocked = confirmFrom(5, b);
    if (blocked) return { observation: '', blocked, bench: b };
    return { observation: b.pptGroup === 5 ? FLAME[s.cation]! : 'Group V gave no precipitate, so there is nothing to test.', bench: done(b, 'c-flame5') };
  },
  right: (s, b) => [b.pptGroup === 5 ? `${CATIONS[s.cation].label} confirmed` : 'No Group V precipitate to test'],
  safety: 'Conc. HCl is corrosive: a few drops.',
});

export const expById = (id: string) => EXPERIMENTS.find((e) => e.id === id);

// Order of work and next steps -----------------------------------------------------------------

/** The next experiment the formal procedure calls for, and why: practice mode's hint. */
export function suggestNext(s: Salt, b: Bench, conclusion: { anion: Anion | null; cation: Cation | null } = { anion: null, cation: null }): { id: string; why: string } | null {
  const has = (id: string) => b.done.includes(id);
  for (const id of ['look', 'water', 'flame']) if (!has(id)) return { id, why: 'Preliminary tests come first: they hint at what to look for.' };
  if (!has('dil')) return { id: 'dil', why: 'Anions: the dilute acid group is tested first.' };
  const anionGroup = ANIONS[s.anion].group;
  const confirmId = ({ CO3: 'c-CO3', S: 'c-S', SO3: 'c-SO3', NO2: 'c-NO2', NO3: 'c-NO3', Cl: 'c-halide', Br: 'c-halide', I: 'c-halide', CH3COO: 'c-CH3COO', SO4: 'c-SO4', PO4: 'c-PO4', C2O4: 'c-C2O4' } as Record<Anion, string>)[s.anion];
  if (anionGroup !== 'dilute' && !has('conc')) return { id: 'conc', why: 'No gas with dilute acid, so next the concentrated acid group.' };
  const needsExtract = !['CO3', 'S'].includes(s.anion);
  if (needsExtract && !b.extract) return { id: 'extract', why: 'The wet tests of anions are done on the sodium carbonate extract.' };
  if (anionGroup === 'special' && !has('c-SO4') && s.anion !== 'SO4') return { id: 'c-SO4', why: 'No gas with either acid: test the special group (SO₄²⁻, PO₄³⁻, C₂O₄²⁻).' };
  if (!has(confirmId)) return { id: confirmId, why: 'Confirm the anion.' };
  if (!has('g0')) return { id: 'g0', why: 'Cations: Group 0 (NH₄⁺) is tested on the salt itself.' };
  if (s.cation === 'NH4') return has('c-NH4') ? null : { id: 'c-NH4', why: 'Confirm NH₄⁺ with Nessler’s reagent.' };
  if (!b.os) return { id: s.soluble ? 'os-water' : 'os-acid', why: s.soluble ? 'Prepare the original solution: it dissolves in water.' : 'Prepare the original solution in dilute HCl: the salt is insoluble in water.' };
  const g = CATIONS[s.cation].group;
  const order = ['g1', 'g2', 'g2-boil', 'g3', 'g4', 'g5', 'g6'];
  for (const id of order) {
    const groupNo = id === 'g2-boil' ? 2.5 : Number(id.slice(1));
    if (groupNo > g) break;
    if (!has(id)) return { id, why: id === 'g2-boil' ? 'Before Group III: boil off H₂S, then boil with conc. HNO₃.' : `Test ${GROUP_NAME[Math.floor(groupNo)]}, in order.` };
  }
  const confirm = `c-${s.cation}`;
  if (!has(confirm)) return { id: confirm, why: 'Confirm the cation on its group precipitate.' };
  void conclusion;
  return null;
}

// Marking ------------------------------------------------------------------------------------

export interface QaMarks {
  anion: number;
  cation: number;
  total: number;
  notes: string[];
}

/**
 * Out of 4, as Question 3 carries. The paper asks for how the gases were identified and the
 * confirmatory test (anion), and the preparation of the O.S., the formal group analysis with the
 * reagents and the confirmatory test (cation). The split is ours: ICSE doesn't publish one.
 */
export function markAnalysis(s: Salt, b: Bench, inferences: Record<string, string>, answer: { anion: Anion | null; cation: Cation | null }, warnings: string[]): QaMarks {
  const notes: string[] = [];
  const ok = (id: string) => {
    const e = expById(id)!;
    return b.done.includes(id) && e.right(s, b).includes(inferences[id] ?? '');
  };
  let anion = 0;
  const gasTest = ANIONS[s.anion].group === 'dilute' ? 'dil' : ANIONS[s.anion].group === 'concentrated' ? 'conc' : null;
  if (gasTest === null ? b.done.includes('dil') && b.done.includes('conc') && ok('dil') && ok('conc') : ok(gasTest)) anion += 0.5;
  else notes.push(gasTest ? 'Anion: the gas test (and how the gas was identified) is missing or its inference is wrong.' : 'Anion: show that neither acid gives a gas before the special group.');
  const confirms = [confirmFor(s.anion), ...(s.anion === 'Br' || s.anion === 'I' ? ['c-layer'] : [])];
  if (confirms.some(ok)) anion += 0.5;
  else notes.push('Anion: the confirmatory test is missing, or its inference is wrong.');
  if (answer.anion === s.anion) anion += 1;
  else notes.push(`Anion: it was ${ANIONS[s.anion].label}.`);

  let cation = 0;
  const rightSolvent = s.cation === 'NH4' ? true : s.soluble ? b.os === 'water' : b.os === 'acid';
  if (rightSolvent && (s.cation === 'NH4' || b.os)) cation += 0.5;
  else notes.push(`Cation: the original solution should be made in ${s.soluble ? 'water' : 'dilute HCl'}.`);
  const g = CATIONS[s.cation].group;
  const orderOk = s.cation === 'NH4' ? ok('g0') : b.group >= g && b.buffer !== 'wrong' && (g < 3 || b.removedH2S) && !warnings.some((w) => /in order/.test(w));
  if (orderOk) cation += 0.5;
  else notes.push('Cation: the group analysis must be formal: groups in order, H₂S removed and conc. HNO₃ before Group III, NH₄Cl before NH₄OH.');
  const cConfirm = s.cation === 'NH4' ? 'c-NH4' : `c-${s.cation}`;
  if (ok(cConfirm) || (['Ba', 'Sr', 'Ca'].includes(s.cation) && ok('c-flame5'))) cation += 0.5;
  else notes.push('Cation: the confirmatory test is missing, or its inference is wrong.');
  if (answer.cation === s.cation) cation += 0.5;
  else notes.push(`Cation: it was ${CATIONS[s.cation].label}.`);
  return { anion, cation, total: anion + cation, notes };
}

/** Which confirmatory experiment belongs to an ion. */
export function confirmFor(ion: Anion | Cation): string {
  const anion: Record<Anion, string> = { CO3: 'c-CO3', S: 'c-S', SO3: 'c-SO3', NO2: 'c-NO2', NO3: 'c-NO3', Cl: 'c-halide', Br: 'c-halide', I: 'c-halide', CH3COO: 'c-CH3COO', SO4: 'c-SO4', PO4: 'c-PO4', C2O4: 'c-C2O4' };
  return (anion as Record<string, string>)[ion] ?? `c-${ion}`;
}
