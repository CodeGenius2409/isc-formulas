# v9 sources

Where every data value, chemical observation and convention in the seven tools comes from. Nothing was filled in where a source is blank. The private syllabus and papers in `papers/` were read for conventions and checked against, and are quoted nowhere in the app.

## Syllabus and papers (private, not shipped)

- **ISC 2028 syllabuses** for Computer Science, Mathematics, Physics and Chemistry (`papers/syllabus/`): the topics each tool covers, what is in and out of the 2028 syllabus, the practical lists (the u–v experiment; the titrations; the salt analysis ions, groups and notes).
- **ISC papers, 2017–2026** (boards, specimens, CFQs) in `papers/`: conventions only. The K-map layout and "octal, quads and pairs"; the matrix questions' forms; the practical paper's wording of Question 1 (titration: procedure, end point, "concordant", molarity to four places, the relative atomic masses K = 39, Mn = 55, Fe = 56, S = 32, N = 14, H = 1, O = 16, C = 12) and of Question 3 (salt analysis: how gases are identified, the confirmatory tests, the original solution, formal group analysis). The papers' K-map minterm lists, matrix systems and titration masses are used as numbers in tests only.

## Periodic table

One source per property. The source files are kept in `scripts/data/elements/`, and `scripts/build-elements.mjs` builds `src/tools/periodic/elements.json` from them.

| Property | Source | Notes |
| --- | --- | --- |
| Standard atomic weight | IUPAC CIAAW, *Abridged Standard Atomic Weights* (2024 table, ciaaw.org, retrieved 2026-11-29) | 84 elements. For the 34 with no standard atomic weight, the mass number of the longest-lived isotope in brackets, rounded from PubChem's mass (below). |
| Ground-state configuration | PubChem Periodic Table (pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/CSV, retrieved 2026-11-29) | Superheavy elements' configurations are marked "predicted". |
| First ionisation energy | NIST Atomic Spectra Database, via PubChem | Converted from eV at 96.48533212 kJ mol⁻¹ per eV (CODATA 2018) and rounded. |
| Electronegativity | Pauling scale, via PubChem | Blank where PubChem has none (He, Ne, Ar, several lanthanoids, superheavies). |
| Electron gain enthalpy | Measured electron affinities, as tabulated in Wikipedia's "Electron affinity (data page)" (retrieved 2026-11-29), each row citing its primary measurement (e.g. F: Blondel et al., *Phys. Rev. A* 40 (1989) 3698) | ΔegH = −(electron affinity), in kJ mol⁻¹ as given there. The page's estimates (Bratsch's, for unstable anions) are left out. PubChem's older values (F 3.339 eV) were not used. |
| Atomic radius | Single-bond covalent radii, P. Pyykkö and M. Atsumi, *Chem. Eur. J.* 15 (2009) 186–197, as tabulated in Wikipedia's "Covalent radius" | One kind of radius for every element, named wherever it shows. |
| Oxidation states, standard state, metal / metalloid / non-metal | PubChem Periodic Table | PubChem's "common" oxidation states. |
| Names | PubChem, with "Aluminium" and "Caesium" as IUPAC and the syllabus write them | |

Twenty values are checked against these sources in `tests/unit/v9-periodic.test.ts`, and every anomaly the app explains is checked against the data.

**Conventions.** The long-form table with La and Ac in group 3 and Ce–Lu, Th–Lr as the f-block, as in the NCERT and ISC tables. Configurations written in order of n, then l. The Aufbau order by the n + l rule. The explanations of the trends and anomalies are the standard textbook ones (NCERT Chemistry Part I, Class XI, Unit 3).

## Titration simulator

- **Procedure, end points and table**: the ISC 2028 syllabus (practical) and the papers' Question 1, as above.
- **Equations**: the papers' own for KMnO₄ with ammonium iron(II) sulphate and with oxalic acid; the standard neutralisations for the Class XI titrations. Every equation is checked for atoms and charge by `tests/unit/v9-titration.test.ts`.
- **Formula masses**: from the papers' relative atomic masses: KMnO₄ 158, (NH₄)₂SO₄·FeSO₄ 284 (·6H₂O 392), H₂C₂O₄·2H₂O 126, Na₂CO₃ 106 (·10H₂O 286), NaOH 40, KOH 56, HCl 36.5, H₂SO₄ 98.
- **Colours**: KMnO₄ is its own indicator, its first permanent pale pink marking the end point (the papers); methyl orange is yellow in alkali and turns orange-red at the end point (NCERT Laboratory Manual, Chemistry, Class XI); phenolphthalein is pink in alkali and colourless in acid, and with carbonate changes at the hydrogencarbonate stage, half way (standard). Cold oxalic acid reacts slowly with permanganate until Mn²⁺ catalyses it, which is why the papers say to warm it to 60–70 °C (standard; autocatalysis is in the Class XII kinetics syllabus).
- **Reading the meniscus**: the bottom of the meniscus for clear solutions and the upper meniscus for KMnO₄ (NCERT Laboratory Manual; school practice).

## Salt analysis

- **Ions, groups, rules**: the ISC 2028 syllabus (practical): the twelve anions and thirteen cations, the dilute acid, concentrated acid and special groups, Groups 0–VI, the sodium carbonate extract for wet anion tests, no chromyl chloride test, no insoluble sulphates, H₂S removed and conc. HNO₃ before Group III, NH₄Cl before NH₄OH, the flame test on the Group V precipitate accepted as confirmatory.
- **Observations, reagents and equations**: the standard ones of school qualitative analysis, as set out in the NCERT *Laboratory Manual, Chemistry, Class XII*, Unit 7 ("Systematic qualitative analysis"), and A. I. Vogel, *Vogel's Qualitative Inorganic Analysis* (7th ed., revised by G. Svehla). They include: the gases and how each is identified (lime water, lead acetate paper, acidified dichromate paper, starch-iodide paper, the rod dipped in NH₄OH or conc. HCl); the silver halides' colours and solubility in NH₄OH; the brown ring; neutral FeCl₃ with acetate; ammonium molybdate with phosphate; CaCl₂ and KMnO₄ with oxalate; BaCl₂ with sulphate and sulphite; Nessler's reagent; PbCl₂, PbI₂ and PbCrO₄; CuS, [Cu(NH₃)₄]²⁺ and copper ferrocyanide; Al(OH)₃ and the blue lake; Fe(OH)₃, Prussian blue and thiocyanate; ZnS, MnS, NiS and CoS colours; zincate; dimethylglyoxime; the cobalt thiocyanate complex in amyl alcohol; BaCrO₄, SrSO₄, CaC₂O₄; Mg(NH₄)PO₄ and magneson; the flame colours of Ba, Sr, Ca and Cu.
- **Interferences and traps**: Fe³⁺ oxidising H₂S to sulphur in Group II; Group IV sulphides precipitating in Group III when H₂S isn't removed; Mg(OH)₂ and Mn(OH)₂ precipitating without NH₄Cl (the common-ion effect, in the Class XI ionic equilibrium syllabus); nitrite spoiling the brown ring; Ba²⁺ and Sr²⁺ also precipitating as oxalates; ZnS not being converted by sodium carbonate (sulphides of low solubility). Standard, from the same sources.
- **Salt appearances**: the usual colours of the hydrated salts (blue CuSO₄·5H₂O, green nickel salts, pink cobalt salts, pale pink manganese(II) salts, yellowish-brown FeCl₃, green basic copper carbonate; the others white).
- Every equation is checked for atoms and charge by `tests/unit/v9-salt.test.ts`. Where an observation couldn't be stood behind for every salt (the dry heating test), the test isn't offered.

## Optics bench

- **Sign convention**: New Cartesian, as the book and the solver already use: 1/v − 1/u = 1/f and m = v/u for a lens; 1/v + 1/u = 1/f and m = −v/u for a mirror; f negative for concave mirrors and lenses (NCERT Physics Part II, Class XII, Chapter 9). The syllabus allows any consistent convention.
- **Power** P = 1/f with f in metres; **lenses in contact** 1/F = 1/f₁ + 1/f₂; **separated** 1/F = 1/f₁ + 1/f₂ − d/(f₁f₂).
- **Prism**: Snell's law at each face, A = r₁ + r₂, δ = i + e − A, n = sin((A + δm)/2)/sin(A/2).
- **u–v practical**: the syllabus's first experiment and the 2019 paper's procedure (object pin at 0.0 cm, u = 70.0 to 20.0 cm, readings to 0.1 cm, x = 100/u and y = 100/v to two decimal places, f from the intercepts).

## Matrix calculator and 3D lines and planes

- Standard results of the Class XII syllabus: the adjoint inverse A⁻¹ = (1/|A|) adj A; the matrix method X = A⁻¹B and its consistency test with (adj A)B; Cayley–Hamilton for 2 × 2 (A² − (tr A)A + (det A)I = O); the shortest distance between skew lines |(a₂ − a₁)·(b₁ × b₂)| / |b₁ × b₂|; between parallel lines |b × (a₂ − a₁)| / |b|; the distance from a point to a plane |ax₁ + by₁ + cz₁ − d| / √(a² + b² + c²); the foot and image by the normal through the point (NCERT Mathematics, Class XII, Chapters 3, 4, 10 and 11).
- Exact arithmetic: `fraction.js` v5, the library behind mathjs's `Fraction`.

## Boolean algebra toolkit

- Quine–McCluskey and Petrick's method (standard), checked against brute force on all 65,536 four-variable functions.
- Gate symbols: the distinctive-shape (ANSI/IEEE 91) symbols, as the ISC papers draw them.
- The ISC K-map layout and wording: from the papers, as above.

## Colours

- The pencils: the Okabe–Ito colour-blind-safe palette (M. Okabe and K. Ito, "Color Universal Design", 2002), darkened and lightened per theme until each passes 4.5:1.
- The periodic scale: ColorBrewer's single-hue Blues (C. Brewer, colorbrewer2.org), resampled by luminance so every step's text passes 4.7:1 in both themes.
