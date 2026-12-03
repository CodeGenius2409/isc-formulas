# v11 sources

What the facts added in v11 were checked against, and what was left out because it could not be checked.

## Part 1: Where and When it applies

### Primary sources

- **ISC 2028 syllabi** (CISCE, regulations and syllabuses for the ISC Examination Year 2028): Physics, Chemistry, Mathematics and Computer Science. Used for every "Beyond the syllabus" mark, for the chapter each formula belongs to, and for the wording of conditions the syllabus states itself (for example "PS = e·PL", "for v → c, m is not constant", the list of practical-work titrations, the anions and cations of salt analysis, and the Java and Python topics). The PDFs are kept in `papers/`, which is not tracked.
- **ISC question papers and marking schemes** in `papers/`, for the conventions a student is marked on: ISC's units (kg m s⁻¹ style), "molarity to at least 4 decimal places", "concordant reading, never an average", and the paper value of each constant.
- **The book's own entries**: every When line was written against the formula it belongs to, and the unit test checks that both sides of each Physics and Chemistry equation agree in units with the Where list.

### Values and constants

- Constants linked from Where to the Data page (R, F, h, c, e, Nₐ, k and the rest) carry the ISC paper value, with the CODATA 2018 value beside it on the Data page.
- Standard values quoted in When lines are textbook values that ISC also uses: 298 K for standard conditions, 0.0591 V for 2.303RT/F at 298 K, 22.4 L for the molar volume at STP (with the note that it is the older STP), D ≈ 25 cm for the near point, and the sign conventions ISC prints (New Cartesian for optics).

### Chemistry reaction conditions

Conditions in When lines are the ones in the NCERT Chemistry textbooks for Classes XI and XII, which the ISC syllabus follows in these chapters: for example the Bosch process (ZnO–Cr₂O₃, 573–673 K, 200–300 atm), the Mond process (330–350 K to form, 450–470 K to decompose), fermentation by zymase at 298–303 K, the Dow process (623 K, 300 atm), Kolbe's reaction (400 K, 4–7 atm), the sulphonation of phenol and aniline (373 K; 453–473 K), diazotisation at 273–278 K, and the colours of the salt-analysis tests.

### Left out because they could not be checked

- Conditions for making sodium formate from carbon monoxide and sodium hydroxide: sources disagree on the temperature and pressure, so the When line says only "under pressure" (c-xii-8-106).
- Exact capacity growth of Java's StringBuffer: the line says the rule belongs to the Java library rather than stating it as fixed (cs-xii-4-17).
- Band edges of the electromagnetic spectrum: given as approximate, with a note that books differ (p-xii-5-30 and its neighbours).

## Worth a hand-check

These are correct to the best of the sources above, but a teacher's eye on them would be welcome:

- c-xii-6-162: [Ti(H₂O)₆]³⁺ absorbs near 500 nm and looks violet.
- c-xii-9-146: the list of essential amino acids (Arg and His counted, as in NCERT).
- c-xii-9-173: vitamin E deficiency given as fragile red blood cells and muscular weakness (NCERT's wording).
- c-xii-11-118 and c-xii-11-126: borax bead colours for Mn²⁺ and Co²⁺.
- cs-xi-1-73: ISCII as IS 13194:1991.
