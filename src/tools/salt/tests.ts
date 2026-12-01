// Every experiment of the student's laboratory notes ("Scheme of systematic salt analysis"), in the
// notes' order and under the notes' headings: what each shows for a given salt, in the notes' words
// for the observation and the inference, the reagents and balanced equations ("Show chemistry"), a
// safety note, and the order the notes follow (the original solution in water before the groups,
// the groups one after another on "the above solution", each group's confirmatory tests on its
// precipitate). Where a test is done on a salt it isn't meant for, the observation is the plain
// chemistry of that salt, and the inference is the ion's absence.
import { ANIONS, CATIONS, type Anion, type Cation, type Salt } from './chemistry';

export interface Bench {
  /** Experiments done, in order. */
  done: string[];
  /** The original solution has been prepared. */
  os: boolean;
  /** The last group tested in order, or -1. */
  group: number;
  /** The group whose reagent precipitated the cation. */
  pptGroup: number | null;
}

export const NEW_BENCH: Bench = { done: [], os: false, group: -1, pptGroup: null };

export type Section = 'preliminary' | 'anion' | 'cation';

/** The notes' headings, in their order. */
export type Heading = 'prelim' | 'anions' | 'anion-confirm' | 'zero' | 'os' | 'groups' | 'g1' | 'g3' | 'g4' | 'g5' | 'g6';

export const HEADINGS: { id: Heading; title: string; section: Section }[] = [
  { id: 'prelim', title: 'I. Preliminary examination', section: 'preliminary' },
  { id: 'anions', title: 'Systematic analysis of anions', section: 'anion' },
  { id: 'anion-confirm', title: 'Confirmatory test for anions', section: 'anion' },
  { id: 'zero', title: 'Analysis of zero group cation', section: 'cation' },
  { id: 'os', title: 'Preparation of the original solution', section: 'cation' },
  { id: 'groups', title: 'General group analysis of cations', section: 'cation' },
  { id: 'g1', title: 'Analysis of Group I cations', section: 'cation' },
  { id: 'g3', title: 'Analysis of Group III cations', section: 'cation' },
  { id: 'g4', title: 'Analysis of Group IV cations', section: 'cation' },
  { id: 'g5', title: 'Analysis of Group V cations', section: 'cation' },
  { id: 'g6', title: 'Analysis of Group VI cations', section: 'cation' },
];

/** The heading over the cation headings, as in the notes. */
export const CATIONS_TITLE = 'Analysis of cations';
/** The table's columns, as in the notes. */
export const COLUMNS = ['Experiment', 'Observation', 'Inference'] as const;

/** "Confirmatory test for carbonate (CO₃²⁻)", the notes' sub-heading for each anion. */
export const confirmTitle = (a: Anion) => `Confirmatory test for ${ANIONS[a].name} (${ANIONS[a].label})`;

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
  heading: Heading;
  /** The "Experiment" column, in the notes' words. */
  text: string;
  /** Short name for the list of experiments. */
  short: string;
  /** The inferences offered: the notes' own, and the ion's absence. */
  options: string[];
  run: (s: Salt, b: Bench) => Result;
  /** The right inferences for this salt (any is accepted), given what the experiment showed. */
  right: (s: Salt, b: Bench) => string[];
  chemistry?: (s: Salt, b: Bench) => string[];
  safety?: string;
  /** The ion this test confirms. */
  confirms?: Anion | Cation;
}

const done = (b: Bench, id: string, patch: Partial<Bench> = {}): Bench => ({ ...b, ...patch, done: [...b.done, id] });

const GROUP_NAME = ['Group 0', 'Group I', 'Group II', 'Group III', 'Group IV', 'Group V', 'Group VI'];
const GROUP_TEST: Record<number, string> = { 1: 'g1', 2: 'g2', 3: 'g3', 4: 'g4', 5: 'g5', 6: 'g6' };

/** A group test in order, on "the above solution": blocked until the group before it is done. */
function groupStep(group: number, b: Bench): string | null {
  if (!b.os) return 'Prepare the original solution first.';
  if (group > 1 && !b.done.includes(GROUP_TEST[group - 1])) return `Test the groups in order: ${GROUP_NAME[group - 1]} comes first. This reagent is added to the solution left from it.`;
  return null;
}

/** A confirmatory test on a group's precipitate: blocked until that group has been tested. */
function confirmFrom(group: number, b: Bench): string | null {
  if (!b.done.includes(GROUP_TEST[group])) return `Do the ${GROUP_NAME[group]} test first: this test is done on its precipitate.`;
  return null;
}

const nothing = (group: number) => `${GROUP_NAME[group]} gave no precipitate, so there is nothing to test.`;

/** What the flame shows, in the notes' words. */
const FLAME: Partial<Record<Cation, string>> = { Ba: 'Pale green flame.', Sr: 'Crimson flame.', Ca: 'Brick red flame.' };
const FLAME_INF: Partial<Record<Cation, string>> = { Ba: 'Presence of Barium', Sr: 'Presence of Strontium', Ca: 'Presence of Calcium' };

const ACIDIC = '(Moist blue litmus turns red: acidic gas)';
const WHITE_SALTS = 'May be Pb²⁺, Al³⁺, Zn²⁺, Ca²⁺, Mg²⁺ or NH₄⁺';

export const EXPERIMENTS: Experiment[] = [
  // I. Preliminary examination ----------------------------------------------------------------
  {
    id: 'look',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Colour and appearance',
    text: 'Colour and appearance of the salt.',
    options: [WHITE_SALTS, 'No inference'],
    run: (s, b) => ({ observation: `${s.look[0].toUpperCase()}${s.look.slice(1)}.`, bench: done(b, 'look') }),
    right: () => [WHITE_SALTS],
  },
  {
    id: 'odour-acid',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Odour with dil. H₂SO₄',
    text: 'Odour: a small amount of the salt made into a paste with dil. H₂SO₄ in a watch glass.',
    options: ['May be presence of Acetate', 'Acetate absent'],
    run: (s, b) => ({ observation: s.anion === 'CH3COO' ? 'Smell of vinegar.' : s.anion === 'CO3' ? 'Effervescence, but no smell.' : 'No characteristic smell.', bench: done(b, 'odour-acid') }),
    right: (s) => [s.anion === 'CH3COO' ? 'May be presence of Acetate' : 'Acetate absent'],
    safety: 'Never smell directly: waft the air towards your nose with your hand.',
  },
  {
    id: 'odour-naoh',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Odour on heating with NaOH',
    text: 'Odour: the salt heated with NaOH.',
    options: ['May be presence of Ammonium', 'Ammonium absent'],
    run: (s, b) => ({ observation: s.cation === 'NH4' ? 'Smell of ammonia.' : 'No smell of ammonia.', bench: done(b, 'odour-naoh') }),
    right: (s) => [s.cation === 'NH4' ? 'May be presence of Ammonium' : 'Ammonium absent'],
    chemistry: (s) => (s.cation === 'NH4' ? ['\\mathrm{NH_4^+ + OH^- \\rightarrow NH_3\\uparrow + H_2O}'] : []),
    safety: 'Point the tube away from everyone while heating, and waft, don’t sniff.',
  },
  {
    id: 'sol-water',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Solubility in water',
    text: 'Solubility: a little of the salt dissolved in water.',
    options: ['May be presence of NH₄⁺, Cl⁻ or NO₃⁻', 'Insoluble in water'],
    run: (_s, b) => ({ observation: 'Soluble.', bench: done(b, 'sol-water') }),
    right: () => ['May be presence of NH₄⁺, Cl⁻ or NO₃⁻'],
  },
  {
    id: 'sol-hcl',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Solubility in dil. HCl',
    text: 'Solubility: a little of the salt dissolved in dil. HCl.',
    options: ['Absence of group I cation', 'Presence of group I cation / Pb²⁺'],
    run: (s, b) => ({ observation: s.cation === 'Pb' ? 'Insoluble.' : s.anion === 'CO3' ? 'Soluble, with effervescence.' : 'Soluble.', bench: done(b, 'sol-hcl') }),
    right: (s) => [s.cation === 'Pb' ? 'Presence of group I cation / Pb²⁺' : 'Absence of group I cation'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + 2Cl^- \\rightarrow PbCl_2\\downarrow}'] : []),
  },
  {
    id: 'flame',
    section: 'preliminary',
    heading: 'prelim',
    short: 'Flame test',
    text: 'Flame test: a small amount of the salt made into a paste with conc. HCl in a watch glass, and shown to a flame on a glass rod.',
    options: ['Presence of Barium', 'Presence of Strontium', 'Presence of Calcium', 'Absence of Ba²⁺, Sr²⁺, Ca²⁺'],
    run: (s, b) => ({ observation: FLAME[s.cation] ?? 'No characteristic flame.', bench: done(b, 'flame') }),
    right: (s) => [FLAME_INF[s.cation] ?? 'Absence of Ba²⁺, Sr²⁺, Ca²⁺'],
    safety: 'Conc. HCl is corrosive: a little, and keep your face away from the flame.',
  },

  // Systematic analysis of anions --------------------------------------------------------------
  {
    id: 'dil',
    section: 'anion',
    heading: 'anions',
    short: 'Action with dil. HCl',
    text: 'Action with dil. HCl: to a little of the salt in a test tube added a few drops of dil. HCl. Observed in the cold, and warmed slightly.',
    options: [`Presence of Carbonate ion ${ACIDIC}`, `Presence of Acetate ${ACIDIC}`, 'Carbonate and acetate absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'CO3'
          ? 'Brisk effervescence, with the liberation of a colourless, odourless gas turning lime water milky.'
          : s.anion === 'CH3COO'
            ? 'On warming, a colourless gas with a smell of vinegar.'
            : 'No effervescence, and no smell on warming.',
      bench: done(b, 'dil'),
    }),
    right: (s) => [s.anion === 'CO3' ? `Presence of Carbonate ion ${ACIDIC}` : s.anion === 'CH3COO' ? `Presence of Acetate ${ACIDIC}` : 'Carbonate and acetate absent'],
    chemistry: (s) =>
      s.anion === 'CO3'
        ? ['\\mathrm{CO_3^{2-} + 2H^+ \\rightarrow CO_2\\uparrow + H_2O}', '\\mathrm{CO_2 + Ca(OH)_2 \\rightarrow CaCO_3\\downarrow + H_2O}']
        : s.anion === 'CH3COO'
          ? ['\\mathrm{CH_3COO^- + H^+ \\rightarrow CH_3COOH}']
          : [],
  },
  {
    id: 'conc',
    section: 'anion',
    heading: 'anions',
    short: 'Action with conc. H₂SO₄',
    text: 'Action with conc. H₂SO₄: to a little of the salt in a dry test tube added 1 drop of conc. H₂SO₄. Observed in the cold, then heated.',
    options: [`Presence of Chloride ${ACIDIC}`, `Presence of Nitrate ${ACIDIC}`, 'Chloride and nitrate absent'],
    run: (s, b) => {
      const observation = {
        Cl: 'Colourless gas with a pungent smell; dense white fumes with a glass rod dipped in ammonia solution.',
        NO3: 'Reddish brown fumes after heating (a paper ball is introduced).',
        CO3: 'Brisk effervescence in the cold: a colourless, odourless gas.',
        CH3COO: 'A smell of vinegar on heating.',
        SO4: 'No change in the cold or on heating.',
      }[s.anion];
      const warning = b.done.includes('dil') ? undefined : 'Do the action with dil. HCl first, as the notes do: conc. H₂SO₄ also drives off carbon dioxide and acetic acid, which can mislead.';
      return { observation, warning, bench: done(b, 'conc') };
    },
    right: (s) => [s.anion === 'Cl' ? `Presence of Chloride ${ACIDIC}` : s.anion === 'NO3' ? `Presence of Nitrate ${ACIDIC}` : 'Chloride and nitrate absent'],
    chemistry: (s) =>
      s.anion === 'Cl'
        ? ['\\mathrm{Cl^- + H_2SO_4 \\rightarrow HCl\\uparrow + HSO_4^-}', '\\mathrm{HCl + NH_3 \\rightarrow NH_4Cl}']
        : s.anion === 'NO3'
          ? ['\\mathrm{NO_3^- + H_2SO_4 \\rightarrow HNO_3 + HSO_4^-}', '\\mathrm{4HNO_3 \\rightarrow 4NO_2\\uparrow + O_2 + 2H_2O}']
          : [],
    safety: 'Conc. H₂SO₄ is highly corrosive: a dry tube, gentle heat, pointed away from everyone.',
  },
  {
    id: 'bacl2',
    section: 'anion',
    heading: 'anions',
    short: 'Action with BaCl₂',
    text: 'Action with BaCl₂: to a little of the salt solution in a test tube added BaCl₂.',
    options: ['Presence of Sulphate', 'Sulphate absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'SO4'
          ? 'White precipitate, insoluble in conc. HCl.'
          : s.anion === 'CO3'
            ? 'White precipitate, which dissolves in conc. HCl with effervescence.'
            : s.cation === 'Pb'
              ? 'White precipitate (lead chloride), which dissolves in conc. HCl.'
              : 'No precipitate.',
      bench: done(b, 'bacl2'),
    }),
    right: (s) => [s.anion === 'SO4' ? 'Presence of Sulphate' : 'Sulphate absent'],
    chemistry: (s) =>
      s.anion === 'SO4' ? ['\\mathrm{Ba^{2+} + SO_4^{2-} \\rightarrow BaSO_4\\downarrow}'] : s.anion === 'CO3' ? ['\\mathrm{Ba^{2+} + CO_3^{2-} \\rightarrow BaCO_3\\downarrow}', '\\mathrm{BaCO_3 + 2HCl \\rightarrow BaCl_2 + CO_2\\uparrow + H_2O}'] : [],
    safety: 'Barium salts are poisonous: wash your hands afterwards.',
  },

  // Confirmatory test for anions ---------------------------------------------------------------
  {
    id: 'c-CO3',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'CO3',
    short: 'Dil. HCl and lime water',
    text: 'To a little of the substance, dil. HCl is added.',
    options: ['Presence of Carbonate confirmed', 'Carbonate absent'],
    run: (s, b) => ({ observation: s.anion === 'CO3' ? 'Brisk effervescence; turns lime water milky.' : 'No effervescence.', bench: done(b, 'c-CO3') }),
    right: (s) => [s.anion === 'CO3' ? 'Presence of Carbonate confirmed' : 'Carbonate absent'],
    chemistry: (s) => (s.anion === 'CO3' ? ['\\mathrm{CO_3^{2-} + 2H^+ \\rightarrow CO_2\\uparrow + H_2O}', '\\mathrm{CO_2 + Ca(OH)_2 \\rightarrow CaCO_3\\downarrow + H_2O}'] : []),
  },
  {
    id: 'c-CH3COO',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'CH3COO',
    short: 'Neutral ferric chloride',
    text: 'Warmed the salt solution and added neutral ferric chloride.',
    options: ['Presence of Acetate confirmed', 'Acetate absent'],
    run: (s, b) => ({
      observation: s.anion === 'CH3COO' ? 'Deep red colouration, which changes to a reddish brown precipitate.' : s.anion === 'CO3' ? 'A reddish brown precipitate with effervescence, but no deep red colour.' : 'No deep red colouration.',
      bench: done(b, 'c-CH3COO'),
    }),
    right: (s) => [s.anion === 'CH3COO' ? 'Presence of Acetate confirmed' : 'Acetate absent'],
    chemistry: (s) => (s.anion === 'CH3COO' ? ['\\mathrm{6CH_3COO^- + 3Fe^{3+} + 2H_2O \\rightarrow [Fe_3(OH)_2(CH_3COO)_6]^+ + 2H^+}'] : []),
  },
  {
    id: 'c-CH3COO-ester',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'CH3COO',
    short: 'Conc. H₂SO₄ and ethanol',
    text: 'The salt with conc. H₂SO₄ and ethanol, warmed.',
    options: ['Acetate is confirmed', 'Acetate absent'],
    run: (s, b) => ({
      observation: s.anion === 'CH3COO' ? 'Pleasant fruity smell.' : s.anion === 'Cl' ? 'A pungent gas, but no fruity smell.' : s.anion === 'NO3' ? 'Brown fumes, but no fruity smell.' : s.anion === 'CO3' ? 'Effervescence, but no fruity smell.' : 'No fruity smell.',
      bench: done(b, 'c-CH3COO-ester'),
    }),
    right: (s) => [s.anion === 'CH3COO' ? 'Acetate is confirmed' : 'Acetate absent'],
    chemistry: (s) => (s.anion === 'CH3COO' ? ['\\mathrm{CH_3COOH + C_2H_5OH \\rightarrow CH_3COOC_2H_5 + H_2O}'] : []),
    safety: 'Ethanol catches fire: warm it in a water bath, never over a flame.',
  },
  {
    id: 'c-Cl',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'Cl',
    short: 'Conc. H₂SO₄ and MnO₂',
    text: 'The salt is heated with conc. H₂SO₄ and MnO₂.',
    options: ['Presence of Chloride confirmed', 'Chloride absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'Cl'
          ? 'Greenish yellow gas with a pungent smell evolved.'
          : s.anion === 'NO3'
            ? 'Reddish brown fumes, but no greenish yellow gas.'
            : s.anion === 'CO3'
              ? 'Effervescence: a colourless gas, not greenish yellow.'
              : s.anion === 'CH3COO'
                ? 'A smell of vinegar; no greenish yellow gas.'
                : 'No greenish yellow gas.',
      bench: done(b, 'c-Cl'),
    }),
    right: (s) => [s.anion === 'Cl' ? 'Presence of Chloride confirmed' : 'Chloride absent'],
    chemistry: (s) => (s.anion === 'Cl' ? ['\\mathrm{MnO_2 + 4HCl \\rightarrow MnCl_2 + Cl_2\\uparrow + 2H_2O}'] : []),
    safety: 'Chlorine is poisonous: a small amount, in a fume cupboard.',
  },
  {
    id: 'c-Cl-ag',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'Cl',
    short: 'AgNO₃, then NH₄OH',
    text: 'To the salt solution added a few drops of AgNO₃, then NH₄OH in excess.',
    options: ['Presence of Chloride confirmed', 'Chloride absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'Cl'
          ? 'White curdy precipitate, soluble in excess NH₄OH.'
          : s.anion === 'CO3'
            ? 'A white precipitate that turns yellowish (silver carbonate), soluble in excess NH₄OH; it dissolves in dil. HNO₃ with effervescence.'
            : 'No precipitate.',
      bench: done(b, 'c-Cl-ag'),
    }),
    right: (s) => [s.anion === 'Cl' ? 'Presence of Chloride confirmed' : 'Chloride absent'],
    chemistry: (s) => (s.anion === 'Cl' ? ['\\mathrm{Ag^+ + Cl^- \\rightarrow AgCl\\downarrow}', '\\mathrm{AgCl + 2NH_3 \\rightarrow [Ag(NH_3)_2]^+ + Cl^-}'] : []),
  },
  {
    id: 'c-NO3',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'NO3',
    short: 'Brown ring test',
    text: 'Brown ring test: to a little of the salt solution added freshly prepared FeSO₄ solution, then conc. H₂SO₄ along the sides of the test tube.',
    options: ['Presence of Nitrate confirmed', 'Nitrate absent'],
    run: (s, b) => ({ observation: s.anion === 'NO3' ? 'Brown ring is formed.' : 'No brown ring.', bench: done(b, 'c-NO3') }),
    right: (s) => [s.anion === 'NO3' ? 'Presence of Nitrate confirmed' : 'Nitrate absent'],
    chemistry: (s) => (s.anion === 'NO3' ? ['\\mathrm{NO_3^- + 3Fe^{2+} + 4H^+ \\rightarrow NO + 3Fe^{3+} + 2H_2O}', '\\mathrm{[Fe(H_2O)_6]^{2+} + NO \\rightarrow [Fe(H_2O)_5(NO)]^{2+} + H_2O}'] : []),
    safety: 'Pour the conc. H₂SO₄ slowly down the side: it heats as it meets the water.',
  },
  {
    id: 'c-NO3-cu',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'NO3',
    short: 'Conc. H₂SO₄ and copper turnings',
    text: 'The salt is heated with conc. H₂SO₄ and Cu turnings.',
    options: ['Presence of Nitrate confirmed', 'Nitrate absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'NO3'
          ? 'Reddish brown irritating gas evolved.'
          : s.anion === 'Cl'
            ? 'A colourless pungent gas, but no reddish brown gas.'
            : s.anion === 'CO3'
              ? 'Effervescence, but no reddish brown gas.'
              : s.anion === 'CH3COO'
                ? 'A smell of vinegar, but no reddish brown gas.'
                : 'No reddish brown gas.',
      bench: done(b, 'c-NO3-cu'),
    }),
    right: (s) => [s.anion === 'NO3' ? 'Presence of Nitrate confirmed' : 'Nitrate absent'],
    chemistry: (s) => (s.anion === 'NO3' ? ['\\mathrm{Cu + 4HNO_3 \\rightarrow Cu(NO_3)_2 + 2NO_2\\uparrow + 2H_2O}'] : []),
    safety: 'NO₂ is poisonous: heat gently, in a fume cupboard.',
  },
  {
    id: 'c-SO4',
    section: 'anion',
    heading: 'anion-confirm',
    confirms: 'SO4',
    short: 'Acetic acid and lead acetate',
    text: 'To a little of the salt solution added acetic acid and lead acetate solution, then excess ammonium acetate.',
    options: ['Presence of Sulphate confirmed', 'Sulphate absent'],
    run: (s, b) => ({
      observation:
        s.anion === 'SO4'
          ? 'White precipitate, soluble in excess ammonium acetate.'
          : s.anion === 'Cl'
            ? 'A slight white precipitate (lead chloride), which dissolves on warming.'
            : s.anion === 'CO3'
              ? 'Effervescence with the acetic acid; no precipitate.'
              : 'No precipitate.',
      bench: done(b, 'c-SO4'),
    }),
    right: (s) => [s.anion === 'SO4' ? 'Presence of Sulphate confirmed' : 'Sulphate absent'],
    chemistry: (s) => (s.anion === 'SO4' ? ['\\mathrm{Pb^{2+} + SO_4^{2-} \\rightarrow PbSO_4\\downarrow}', '\\mathrm{PbSO_4 + 2CH_3COO^- \\rightarrow (CH_3COO)_2Pb + SO_4^{2-}}'] : []),
    safety: 'Lead salts are poisonous: wash your hands afterwards.',
  },

  // Analysis of cations: zero group ------------------------------------------------------------
  {
    id: 'g0',
    section: 'cation',
    heading: 'zero',
    short: 'Action of NaOH',
    text: 'Action of NaOH: heated a little of the salt solution with a few drops of NaOH solution in a test tube. (a) Held moist red litmus paper at the mouth; (b) brought a glass rod dipped in conc. HCl near it.',
    options: ['Ammonium salt may be present', 'Ammonium absent'],
    run: (s, b) => ({
      observation:
        s.cation === 'NH4'
          ? 'Colourless pungent smelling gas: (a) turns moist red litmus blue; (b) dense white fumes.'
          : `No gas: the red litmus stays red, and there are no white fumes.${['Pb', 'Al', 'Zn', 'Mg'].includes(s.cation) ? ' A white precipitate forms in the tube.' : ''}`,
      bench: done(b, 'g0'),
    }),
    right: (s) => [s.cation === 'NH4' ? 'Ammonium salt may be present' : 'Ammonium absent'],
    chemistry: (s) => (s.cation === 'NH4' ? ['\\mathrm{NH_4^+ + OH^- \\rightarrow NH_3\\uparrow + H_2O}', '\\mathrm{NH_3 + HCl \\rightarrow NH_4Cl}'] : []),
  },
  {
    id: 'c-NH4',
    section: 'cation',
    heading: 'zero',
    confirms: 'NH4',
    short: 'Nessler’s reagent test',
    text: 'Nessler’s reagent test: to a little of the salt solution added a few drops of Nessler’s reagent, then excess NaOH.',
    options: ['Ammonium is confirmed', 'Ammonium absent'],
    run: (s, b) => ({ observation: s.cation === 'NH4' ? 'A brown precipitate.' : 'No brown precipitate.', bench: done(b, 'c-NH4') }),
    right: (s) => [s.cation === 'NH4' ? 'Ammonium is confirmed' : 'Ammonium absent'],
    safety: 'Nessler’s reagent contains mercury: a few drops, and wash your hands.',
  },

  // Preparation of the original solution ------------------------------------------------------
  {
    id: 'os',
    section: 'cation',
    heading: 'os',
    short: 'Original solution in water',
    text: 'The original solution is prepared by dissolving a little of the salt in water.',
    options: ['Original solution prepared'],
    run: (_s, b) => ({ observation: 'A clear, colourless solution.', bench: done(b, 'os', { os: true }) }),
    right: () => ['Original solution prepared'],
  },

  // General group analysis of cations -----------------------------------------------------------
  {
    id: 'g1',
    section: 'cation',
    heading: 'groups',
    short: 'Group I: dil. HCl',
    text: 'To a little of the original solution added dil. HCl.',
    options: ['Presence of Group I cations: lead may be present', 'Group I absent'],
    run: (s, b) => {
      const blocked = groupStep(1, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const ppt = s.cation === 'Pb';
      return { observation: ppt ? 'White precipitate.' : 'No precipitate.', bench: done(b, 'g1', { group: 1, pptGroup: ppt ? 1 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Pb' ? 'Presence of Group I cations: lead may be present' : 'Group I absent'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + 2Cl^- \\rightarrow PbCl_2\\downarrow}'] : []),
  },
  {
    id: 'g2',
    section: 'cation',
    heading: 'groups',
    short: 'Group II: H₂S',
    text: 'Passed H₂S gas through the above solution.',
    options: ['Absence of Copper ion', 'Lead, left in solution from Group I'],
    run: (s, b) => {
      const blocked = groupStep(2, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: s.cation === 'Pb' ? 'A black precipitate (lead sulphide, from the lead left in solution).' : 'No residue.', bench: done(b, 'g2', { group: 2 }) };
    },
    right: (s) => [s.cation === 'Pb' ? 'Lead, left in solution from Group I' : 'Absence of Copper ion'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + H_2S \\rightarrow PbS\\downarrow + 2H^+}'] : []),
    safety: 'H₂S is poisonous and smells foul: only in a fume cupboard.',
  },
  {
    id: 'g3',
    section: 'cation',
    heading: 'groups',
    short: 'Group III: NH₄Cl, then NH₄OH',
    text: 'Boiled off H₂S and heated. Added 1 spatula of solid NH₄Cl, dissolved it, then added excess NH₄OH (until red litmus turns blue).',
    options: ['Presence of Group III cations: Al³⁺ may be present', 'Group III absent'],
    run: (s, b) => {
      const blocked = groupStep(3, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = s.cation === 'Al';
      return { observation: here ? 'Gelatinous white precipitate.' : 'No precipitate.', bench: done(b, 'g3', { group: 3, pptGroup: here ? 3 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Al' ? 'Presence of Group III cations: Al³⁺ may be present' : 'Group III absent'],
    chemistry: (s) => (s.cation === 'Al' ? ['\\mathrm{Al^{3+} + 3OH^- \\rightarrow Al(OH)_3\\downarrow}'] : []),
  },
  {
    id: 'g4',
    section: 'cation',
    heading: 'groups',
    short: 'Group IV: H₂S',
    text: 'Passed H₂S gas through the above solution.',
    options: ['Presence of Group IV cations: Zn²⁺ may be present', 'Group IV absent'],
    run: (s, b) => {
      const blocked = groupStep(4, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = s.cation === 'Zn';
      return { observation: here ? 'White precipitate.' : 'No precipitate.', bench: done(b, 'g4', { group: 4, pptGroup: here ? 4 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Zn' ? 'Presence of Group IV cations: Zn²⁺ may be present' : 'Group IV absent'],
    chemistry: (s) => (s.cation === 'Zn' ? ['\\mathrm{Zn^{2+} + H_2S \\rightarrow ZnS\\downarrow + 2H^+}'] : []),
    safety: 'H₂S is poisonous: only in a fume cupboard.',
  },
  {
    id: 'g5',
    section: 'cation',
    heading: 'groups',
    short: 'Group V: NH₄OH and (NH₄)₂CO₃',
    text: 'Boiled off H₂S, then added a few drops of NH₄OH and (NH₄)₂CO₃.',
    options: ['Presence of Group V cations: Ca²⁺, Sr²⁺ or Ba²⁺ may be present', 'Group V absent'],
    run: (s, b) => {
      const blocked = groupStep(5, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = ['Ba', 'Sr', 'Ca'].includes(s.cation);
      return { observation: here ? 'White precipitate.' : 'No precipitate.', bench: done(b, 'g5', { group: 5, pptGroup: here ? 5 : b.pptGroup }) };
    },
    right: (s) => [['Ba', 'Sr', 'Ca'].includes(s.cation) ? 'Presence of Group V cations: Ca²⁺, Sr²⁺ or Ba²⁺ may be present' : 'Group V absent'],
    chemistry: (s) => (['Ba', 'Sr', 'Ca'].includes(s.cation) ? [`\\mathrm{${s.cation}^{2+} + CO_3^{2-} \\rightarrow ${s.cation}CO_3\\downarrow}`] : []),
  },

  // Analysis of Group I cations ---------------------------------------------------------------
  {
    id: 'c-Pb',
    section: 'cation',
    heading: 'g1',
    confirms: 'Pb',
    short: 'Potassium chromate',
    text: 'Boiled a little of the white Group I precipitate with 2 ml of water and filtered while hot, dividing the filtrate into two parts. One part acidified with acetic acid, then potassium chromate solution added.',
    options: ['Pb²⁺ confirmed', 'Pb²⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(1, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 1 ? 'Yellow precipitate.' : nothing(1), bench: done(b, 'c-Pb') };
    },
    right: (s) => [s.cation === 'Pb' ? 'Pb²⁺ confirmed' : 'Pb²⁺ absent'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + CrO_4^{2-} \\rightarrow PbCrO_4\\downarrow}'] : []),
    safety: 'Lead and chromate salts are poisonous: wash your hands afterwards.',
  },
  {
    id: 'c-Pb-ki',
    section: 'cation',
    heading: 'g1',
    confirms: 'Pb',
    short: 'Potassium iodide',
    text: 'To the second part of the filtrate added potassium iodide solution.',
    options: ['Pb²⁺ confirmed', 'Pb²⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(1, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 1 ? 'Yellow precipitate.' : nothing(1), bench: done(b, 'c-Pb-ki') };
    },
    right: (s) => [s.cation === 'Pb' ? 'Pb²⁺ confirmed' : 'Pb²⁺ absent'],
    chemistry: (s) => (s.cation === 'Pb' ? ['\\mathrm{Pb^{2+} + 2I^- \\rightarrow PbI_2\\downarrow}'] : []),
  },

  // Analysis of Group III cations -------------------------------------------------------------
  {
    id: 'c-Al',
    section: 'cation',
    heading: 'g3',
    confirms: 'Al',
    short: 'NaOH',
    text: 'To the Group III precipitate added a few drops of dil. HCl and divided it into 2 parts. To the first part added NaOH solution.',
    options: ['Al³⁺ confirmed', 'Al³⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(3, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 3 ? 'White precipitate, dissolved in excess of NaOH.' : nothing(3), bench: done(b, 'c-Al') };
    },
    right: (s) => [s.cation === 'Al' ? 'Al³⁺ confirmed' : 'Al³⁺ absent'],
    chemistry: (s) => (s.cation === 'Al' ? ['\\mathrm{Al^{3+} + 3OH^- \\rightarrow Al(OH)_3\\downarrow}', '\\mathrm{Al(OH)_3 + OH^- \\rightarrow [Al(OH)_4]^-}'] : []),
  },
  {
    id: 'c-Al-lake',
    section: 'cation',
    heading: 'g3',
    confirms: 'Al',
    short: 'Blue lake test',
    text: 'To the second part added two drops of blue litmus solution (or red litmus), then NH₄OH solution in drops.',
    options: ['Al³⁺ confirmed', 'Al³⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(3, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 3 ? 'Blue lake appears.' : nothing(3), bench: done(b, 'c-Al-lake') };
    },
    right: (s) => [s.cation === 'Al' ? 'Al³⁺ confirmed' : 'Al³⁺ absent'],
  },

  // Analysis of Group IV cations ---------------------------------------------------------------
  {
    id: 'c-Zn',
    section: 'cation',
    heading: 'g4',
    confirms: 'Zn',
    short: 'NaOH',
    text: 'Filtered the dirty white Group IV precipitate and dissolved it in dilute HCl, dividing the solution into two parts. To the first part added NaOH solution drop by drop.',
    options: ['Zn²⁺ confirmed', 'Zn²⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(4, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 4 ? 'White precipitate, dissolved in excess NaOH.' : nothing(4), bench: done(b, 'c-Zn') };
    },
    right: (s) => [s.cation === 'Zn' ? 'Zn²⁺ confirmed' : 'Zn²⁺ absent'],
    chemistry: (s) => (s.cation === 'Zn' ? ['\\mathrm{Zn^{2+} + 2OH^- \\rightarrow Zn(OH)_2\\downarrow}', '\\mathrm{Zn(OH)_2 + 2OH^- \\rightarrow [Zn(OH)_4]^{2-}}'] : []),
  },
  {
    id: 'c-Zn-ferro',
    section: 'cation',
    heading: 'g4',
    confirms: 'Zn',
    short: 'Potassium ferrocyanide',
    text: 'To the second part added potassium ferrocyanide solution.',
    options: ['Zn²⁺ confirmed', 'Zn²⁺ absent'],
    run: (_s, b) => {
      const blocked = confirmFrom(4, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup === 4 ? 'Bluish white precipitate.' : nothing(4), bench: done(b, 'c-Zn-ferro') };
    },
    right: (s) => [s.cation === 'Zn' ? 'Zn²⁺ confirmed' : 'Zn²⁺ absent'],
    chemistry: (s) => (s.cation === 'Zn' ? ['\\mathrm{3Zn^{2+} + 2K^+ + 2[Fe(CN)_6]^{4-} \\rightarrow K_2Zn_3[Fe(CN)_6]_2\\downarrow}'] : []),
  },

  // Analysis of Group V cations ----------------------------------------------------------------
  {
    id: 'c-Ba',
    section: 'cation',
    heading: 'g5',
    confirms: 'Ba',
    short: 'Potassium chromate',
    text: 'Dissolved the Group V precipitate in a few drops of hot dil. acetic acid and divided the solution into three parts. To one part added a few drops of potassium chromate solution.',
    options: ['Ba²⁺ confirmed', 'Ba²⁺ absent'],
    run: (s, b) => {
      const blocked = confirmFrom(5, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup !== 5 ? nothing(5) : s.cation === 'Ba' ? 'Yellow precipitate.' : 'No precipitate.', bench: done(b, 'c-Ba') };
    },
    right: (s) => [s.cation === 'Ba' ? 'Ba²⁺ confirmed' : 'Ba²⁺ absent'],
    chemistry: (s) => (s.cation === 'Ba' ? ['\\mathrm{BaCO_3 + 2CH_3COOH \\rightarrow (CH_3COO)_2Ba + CO_2\\uparrow + H_2O}', '\\mathrm{Ba^{2+} + CrO_4^{2-} \\rightarrow BaCrO_4\\downarrow}'] : []),
  },
  {
    id: 'c-Sr',
    section: 'cation',
    heading: 'g5',
    confirms: 'Sr',
    short: 'Ammonium sulphate',
    text: 'To the second part added a few drops of ammonium sulphate solution.',
    options: ['Sr²⁺ confirmed', 'Sr²⁺ absent', 'Not Sr²⁺: barium, found with potassium chromate, also gives this precipitate'],
    run: (s, b) => {
      const blocked = confirmFrom(5, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup !== 5 ? nothing(5) : s.cation === 'Sr' || s.cation === 'Ba' ? 'White precipitate.' : 'No precipitate.', bench: done(b, 'c-Sr') };
    },
    right: (s) => [s.cation === 'Sr' ? 'Sr²⁺ confirmed' : s.cation === 'Ba' ? 'Not Sr²⁺: barium, found with potassium chromate, also gives this precipitate' : 'Sr²⁺ absent'],
    chemistry: (s) => (s.cation === 'Sr' ? ['\\mathrm{Sr^{2+} + SO_4^{2-} \\rightarrow SrSO_4\\downarrow}'] : []),
  },
  {
    id: 'c-Ca',
    section: 'cation',
    heading: 'g5',
    confirms: 'Ca',
    short: 'NH₄OH and ammonium oxalate',
    text: 'To the third part added a few drops of NH₄OH and ammonium oxalate solution.',
    options: ['Ca²⁺ confirmed', 'Ca²⁺ absent', 'Not Ca²⁺: barium or strontium, found already, also gives this precipitate'],
    run: (_s, b) => {
      const blocked = confirmFrom(5, b);
      if (blocked) return { observation: '', blocked, bench: b };
      return { observation: b.pptGroup !== 5 ? nothing(5) : 'White precipitate.', bench: done(b, 'c-Ca') };
    },
    right: (s) => [s.cation === 'Ca' ? 'Ca²⁺ confirmed' : s.cation === 'Ba' || s.cation === 'Sr' ? 'Not Ca²⁺: barium or strontium, found already, also gives this precipitate' : 'Ca²⁺ absent'],
    chemistry: (s) => (s.cation === 'Ca' ? ['\\mathrm{Ca^{2+} + C_2O_4^{2-} \\rightarrow CaC_2O_4\\downarrow}'] : []),
  },

  // Analysis of Group VI cations ---------------------------------------------------------------
  {
    id: 'g6',
    section: 'cation',
    heading: 'g6',
    confirms: 'Mg',
    short: 'Ammonium hydrogen phosphate',
    text: 'Concentrated the filtrate for Group VI to half its volume by boiling. Added a pinch of solid NH₄Cl and a few drops of NH₄OH, then excess ammonium hydrogen phosphate solution, and scratched the inside of the test tube with a glass rod.',
    options: ['Mg²⁺ confirmed', 'Mg²⁺ absent'],
    run: (s, b) => {
      const blocked = groupStep(6, b);
      if (blocked) return { observation: '', blocked, bench: b };
      const here = s.cation === 'Mg';
      return { observation: here ? 'White crystalline precipitate.' : 'No precipitate.', bench: done(b, 'g6', { group: 6, pptGroup: here ? 6 : b.pptGroup }) };
    },
    right: (s) => [s.cation === 'Mg' ? 'Mg²⁺ confirmed' : 'Mg²⁺ absent'],
    chemistry: (s) => (s.cation === 'Mg' ? ['\\mathrm{Mg^{2+} + HPO_4^{2-} + NH_3 \\rightarrow Mg(NH_4)PO_4\\downarrow}'] : []),
  },
];

export const expById = (id: string) => EXPERIMENTS.find((e) => e.id === id);

/** The confirmatory tests for an ion, in the notes' order. */
export function confirmsFor(ion: Anion | Cation): string[] {
  return EXPERIMENTS.filter((e) => e.confirms === ion).map((e) => e.id);
}

/** The first confirmatory test for an ion. */
export function confirmFor(ion: Anion | Cation): string {
  return confirmsFor(ion)[0];
}

// Order of work and next steps -----------------------------------------------------------------

/** The next experiment the notes' procedure calls for, and why: practice mode's hint. */
export function suggestNext(s: Salt, b: Bench): { id: string; why: string } | null {
  const has = (id: string) => b.done.includes(id);
  for (const id of ['look', 'odour-acid', 'odour-naoh', 'sol-water', 'sol-hcl', 'flame']) if (!has(id)) return { id, why: 'I. Preliminary examination comes first: it hints at what to look for.' };
  if (!has('dil')) return { id: 'dil', why: 'Anions: the action with dil. HCl comes first.' };
  const test = ANIONS[s.anion].test;
  if (test !== 'dil' && !has('conc')) return { id: 'conc', why: 'No gas with dil. HCl, so next the action with conc. H₂SO₄.' };
  if (test === 'bacl2' && !has('bacl2')) return { id: 'bacl2', why: 'No gas with either acid, so next the action with BaCl₂.' };
  for (const id of confirmsFor(s.anion)) if (!has(id)) return { id, why: `${confirmTitle(s.anion)}.` };
  if (!has('g0')) return { id: 'g0', why: 'Cations: the zero group (ammonium) comes first, on the salt solution.' };
  if (s.cation === 'NH4') return has('c-NH4') ? null : { id: 'c-NH4', why: 'Confirm ammonium with Nessler’s reagent.' };
  if (!b.os) return { id: 'os', why: 'Prepare the original solution in water for the group analysis.' };
  const g = CATIONS[s.cation].group;
  for (const [n, id] of [[1, 'g1'], [2, 'g2'], [3, 'g3'], [4, 'g4'], [5, 'g5'], [6, 'g6']] as const) {
    if (n > g) break;
    if (!has(id)) return { id, why: n === 6 ? 'Groups I to V gave nothing: test the filtrate for Group VI.' : `${GROUP_NAME[n]}, on ${n === 1 ? 'the original solution' : 'the solution from the group before'}.` };
    if (n === g && n !== 6) break;
  }
  for (const id of confirmsFor(s.cation)) if (!has(id)) return { id, why: `Analysis of ${GROUP_NAME[g]} cations: confirm on its precipitate.` };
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
 * Out of 4, as Question 3 carries: for the anion, the systematic test that found it and a
 * confirmatory test; for the cation, the original solution, the group analysis in order, and a
 * confirmatory test. The split is ours: ICSE doesn't publish one.
 */
export function markAnalysis(s: Salt, b: Bench, inferences: Record<string, string>, answer: { anion: Anion | null; cation: Cation | null }, warnings: string[]): QaMarks {
  const notes: string[] = [];
  const ok = (id: string) => {
    const e = expById(id)!;
    return b.done.includes(id) && e.right(s, b).includes(inferences[id] ?? '');
  };
  let anion = 0;
  const found = ANIONS[s.anion].test;
  if (ok(found) && (found === 'dil' || ok('dil')) && (found !== 'bacl2' || ok('conc'))) anion += 0.5;
  else notes.push('Anion: the systematic tests (dil. HCl, then conc. H₂SO₄, then BaCl₂, as far as needed) are missing, or an inference is wrong.');
  if (confirmsFor(s.anion).some(ok)) anion += 0.5;
  else notes.push('Anion: the confirmatory test is missing, or its inference is wrong.');
  if (answer.anion === s.anion) anion += 1;
  else notes.push(`Anion: it was ${ANIONS[s.anion].label}.`);

  let cation = 0;
  const g = CATIONS[s.cation].group;
  if (s.cation === 'NH4' ? ok('g0') : b.os) cation += 0.5;
  else notes.push(s.cation === 'NH4' ? 'Cation: the action of NaOH (zero group) is missing.' : 'Cation: the original solution must be prepared, in water, before the group analysis.');
  const orderOk = s.cation === 'NH4' ? true : b.group >= g && !warnings.some((w) => /in order/.test(w));
  if (orderOk) cation += 0.5;
  else notes.push('Cation: the group analysis must go group by group, each on the solution left by the one before.');
  if (confirmsFor(s.cation).some(ok)) cation += 0.5;
  else notes.push('Cation: the confirmatory test is missing, or its inference is wrong.');
  if (answer.cation === s.cation) cation += 0.5;
  else notes.push(`Cation: it was ${CATIONS[s.cation].label}.`);
  return { anion, cation, total: anion + cation, notes };
}

/** The result, in the notes' words. */
export function resultSentence(cation: string, anion: string): string {
  return `The given salt contains ${cation} as the cation and ${anion} as the anion.`;
}
