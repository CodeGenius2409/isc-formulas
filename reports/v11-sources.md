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

## Part 4: My exams

- **Paper names and lengths**: the ISC 2028 syllabus PDFs in `papers/syllabus` (CISCE, Examination Year 2028), read for both Class XI and Class XII. Physics (861): "Paper I: Theory - 3 hours … 70 marks; Paper II: Practical - 3 hours … 15 marks", plus project work and practical file. Chemistry (862): the same, "Paper II: Practical: 3 hours … 15 marks". Mathematics (860): "Paper I: Theory (3 hours) … 80 marks; Paper II: Project Work … 20 marks", with no length for Paper II. Computer Science (868): "Paper I: Theory … 3 hours … 70 marks; Paper II: Practical … 3 hours … 30 marks". So the form offers Paper I (Theory) and Paper II (Practical), or (Project Work) for Mathematics, at 180 minutes wherever 3 hours is given. (The summary in `src/data/syllabus/*.json` leaves out the practical paper's 3 hours; the PDFs were read for this.)
- **Class XII by default**: the same syllabi set out Class XI and Class XII separately, each with its own papers on that class's units, so an exam with no chapters chosen is read as all of Class XII, the board examination's class.
- **The calendar file format**: RFC 5545 (iCalendar). It sets CRLF line ends, folding at 75 octets, the escaping of `\`, `;`, `,` and newlines in text, UTC times ending in Z, `VALUE=DATE` all-day events whose end is the next day, and `VALARM` with `TRIGGER:-P1D`.
- **Dubai's time zone**: UTC+4 with no daylight saving (IANA time zone database, `Asia/Dubai`). The unit test checks the offset is −240 minutes in January and July.

### Left out because they could not be checked

- **2028 exam dates.** CISCE has not published the 2028 timetable, so no date is filled in or suggested.
- **The length of Mathematics' Paper II.** It is project work, and the syllabus gives marks but no duration, so no length is suggested.
- **Exam-day rules** (reading time, what may be taken in): not stated in the syllabi, so the exam-day note gives only general advice and makes no claim about the rules.

## Part 5: the Data page

### Primary sources

- **Constants:** CODATA 2022 recommended values, from NIST's complete listing (physics.nist.gov/cuu/Constants/Table/allascii.txt, headed "2022 CODATA adjustment"). Values quoted to the digits shown there, with their uncertainties in brackets: c, G, gₙ, h, ħ, e, mₑ, mₚ, mₙ (also in u), ε₀, μ₀, k_B, N_A, R, σ, Wien's b, R∞, the Bohr radius, R∞hc in eV, u (in kg and MeV), the electronvolt, the standard atmosphere, F, and the molar volume of an ideal gas at 273.15 K and 101.325 kPa and at 100 kPa. The Coulomb constant is not in the listing, so it is worked out as 1/4πε₀ from the CODATA ε₀ (8.987 551 79 × 10⁹ N m² C⁻²).
- **What ISC prints:** the "useful constants" on the ISC Physics papers and the data line on the ISC Chemistry papers in `papers/` (board 2018–2020 and 2023–2026, specimen 2018, 2019 and 2022–2027, and the 2024 competency-focused questions), read from their text and, for scanned papers, from the OCR text in `data-private/`. Each row names the papers and years.
  - Physics: h = 6.6 × 10⁻³⁴ J s; c = 3 × 10⁸ m s⁻¹; e = 1.6 × 10⁻¹⁹ C; mₑ = 9.1 × 10⁻³¹ kg; 1 eV = 1.6 × 10⁻¹⁹ J; 1 u = 931.5 MeV and 1.66 × 10⁻²⁷ kg; ε₀ = 8.85 × 10⁻¹² F m⁻¹; 1/4πε₀ = 9 × 10⁹ m F⁻¹; μ₀/4π = 10⁻⁷ H m⁻¹; g = 9.8 m s⁻²; R = 1.097 × 10⁷ m⁻¹; the Bohr radius 5.3 × 10⁻¹¹ m; the ionisation energy of hydrogen 13.6 eV; mₚ = 1.0073 u; mₙ = 1.0087 u; ln 2 = 0.693.
  - Chemistry: R = 1.987 cal deg⁻¹ mol⁻¹ = 8.314 J K⁻¹ mol⁻¹ = 0.0821 dm³ atm K⁻¹ mol⁻¹; 1 L atm = 1 dm³ atm = 101.3 J; 1 Faraday = 96500 coulombs; Avogadro's number = 6.023 × 10²³; 2.303RT/F = 0.059 V and log 2 = 0.3010 in the specimen answers.
- **Atomic masses:** CIAAW abridged standard atomic weights, 2024 (ciaaw.org/abridged-atomic-weights.htm). ISC's values are those printed in the Chemistry papers, with the papers named on each row: H 1, C 12, N 14, O 16, Na 23, Al 27, S 32, Cl 35.5, K 39, Ca 40, Cr 52, Mn 55, Fe 56, Cu 63.5, Zn 65.3 (65 in board 2026), Br 80, Ag 108, Ba 137 and Au 197.
- **Electrode potentials:** Wikipedia, "Standard electrode potential (data page)", read from its source text. That page cites Vanýsek in the CRC Handbook of Chemistry and Physics (92nd and 93rd editions), Atkins' Physical Chemistry, Bard, Parsons and Jordan (1985), Greenwood and Earnshaw, and others. ISC's values are from the Chemistry papers: Zn −0.76, Ag +0.80 (and 0.799), Cu +0.337, Sn −0.14, Cd −0.40, Cr −0.74, Fe²⁺/Fe −0.44, Al −1.66 and Pb −0.13 V.
- **Kw:** Wikipedia, "Self-ionization of water", whose table of pKw for liquid water (citing Bandura and Lvov, J. Phys. Chem. Ref. Data 35, 15 (2006)) gives 13.99 at 25 °C and 0.10 MPa.
- **SI prefixes:** BIPM, The International System of Units (SI Brochure), 9th edition, 2019.
- **Conversions:**
  - From CODATA 2022: 1 atm = 101 325 Pa, and 1 eV = 1.602 176 634 × 10⁻¹⁹ J.
  - From NIST Special Publication 811:
    - 1 cal (thermochemical) = 4.184 J.
    - 1 Å = 10⁻¹⁰ m.
    - 1 bar = 10⁵ Pa.
    - 1 torr = 101 325/760 Pa.
    - 1 erg = 10⁻⁷ J.
    - 1 kWh = 3.6 × 10⁶ J.
  - From the SI Brochure: 1 L = 1 dm³ = 10⁻³ m³, and 0 °C = 273.15 K.
- **Worked out from the above, and recomputed by the unit tests:** R in L atm, cal, L bar and erg; 2.303RT/F at 298 K (0.059 13 V) and 298.15 K (0.059 16 V); RT/F; R_H for hydrogen, R∞/(1 + mₑ/mₚ) = 1.096 78 × 10⁷ m⁻¹; the logarithms, π and e.
- **Maths:** the trigonometric values, the standard limits and the standard derivatives are the standard results of the ISC Mathematics syllabus. Each is checked numerically in `tests/unit/data-page.test.ts`.

### Left out because they could not be checked

- **The speed of sound.** No ISC paper checked gives a value, and it depends on the medium and temperature, so there is no ISC value to show.
- **Au³⁺/Au (+1.52 V) and Hg²⁺/Hg (+0.85 V).** The data page gives them without a reference, and other tables differ.
- **ISC values for G, k_B, σ, Wien's b, ħ, V_m and K_w.** No ISC paper checked prints them. Their rows say so and give the precise value rounded, labelled "Use", not "ISC".
- **Cu in board 2026.** The scan reads "636", which may be 63.5 or 63.6, so that paper is not cited for copper.
- **The density of water** (10³ kg m⁻³ in the 2019 specimen): no precise value was checked for the temperatures ISC means, so it is not on the page.

## Part 6: the vernier caliper and screw gauge

- **What ISC expects:** the ISC 2028 Physics syllabus (`papers/syllabus/ISC-2028-Physics.pdf`).
  - Class XI Paper II experiments:
    - 1: the diameter of a spherical body with vernier callipers, and its volume to appropriate significant figures.
    - 2: the diameter of a wire with a micrometer screw gauge, and the percentage error in its cross-sectional area.
    - 3: the radius of curvature of a watch glass with a spherometer.
  - The Paper II notes:
    - observations in tabular form, with correct units;
    - every observation consistent with the least count of the instrument;
    - calculations rounded to the places or significant figures the paper asks for.
- **Table wording:** the ISC Physics Paper 2 papers in `papers/` (board 2018–2020, specimen 2018), for example "Tabulate all six sets of values of u, v, y and x with their units" and "Record the value of S, rounded upto three significant figures". None of them has a vernier or screw gauge question: they are Class XII optics and electricity.
- **Least count and reading:** Wikipedia, "Vernier scale" (read from its source text): "the length of (n − 1) main-scale divisions is equal to n vernier-scale divisions", "(n − 1)S = nV", "Least count (S − V) = S/n", and the correction "actual reading = main scale + vernier scale − (zero error)", with a positive error subtracted and a negative one added.
- **The screw gauge:** Wikipedia, "Micrometer (device)":
  - One revolution of an ordinary metric micrometer moves the spindle 0.5 mm, and its 50 thimble graduations are 0.01 mm each.
  - The reading is the sleeve's millimetre divisions plus the thimble division on the axial line.
  - The ratchet stop "limits applied pressure by slipping at a calibrated torque".
- **The zero-error sign conventions:** the book's own formulas.
  - Vernier: +n × LC with the vernier zero right of the main zero, and −(N − n) × LC with it left (p-xi-1-163, p-xi-1-165).
  - Screw gauge: +n × LC with the circular zero below the reference line, and −(N − n) × LC with it above (p-xi-1-170).
  - Wikipedia gives the sign and the correction but not the −(N − n) form. That form follows from the geometry, and the unit tests check it against the drawn scale for every division of every instrument.
- **Results:** V = πd³/6 for a sphere, and ΔA/A = 2Δd/d for a wire's cross-section (the book's p-xi-1-174 and p-xi-1-150), with Δd the least count.

### Left out, or not checked against an outside source

- **Backlash:** none of the pages read describes it. The tool's one line (the thread's play lets the thimble turn before the spindle moves, so always close onto the object in one direction) is the prompt's own requirement, described in general terms. The 3-division play is a teaching choice, not a measured value.
- **Real instrument dimensions** (beam length, jaw shapes, a 20-division vernier's actual span on any given make): not modelled. The drawing is schematic and to scale only along the measuring direction.
- **NCERT's Physics Laboratory Manual:** not read. Its site refused the connection earlier in this version.

## Worth a hand-check

These are correct to the best of the sources above, but a teacher's eye on them would be welcome:

- Data page: Sn²⁺/Sn, given as −0.14 V by ISC and −0.13 V by the data page. Tables differ in the second decimal place.
- Data page: Zn, 65.3 in board 2024 and specimen 2027 but 65 in board 2026.
- Vernier and screw gauge: the screw gauge's sign convention as drawn (circular zero below the reference line = positive), and a few readings in each mode against a real instrument.

- c-xii-6-162: [Ti(H₂O)₆]³⁺ absorbs near 500 nm and looks violet.
- c-xii-9-146: the list of essential amino acids (Arg and His counted, as in NCERT).
- c-xii-9-173: vitamin E deficiency given as fragile red blood cells and muscular weakness (NCERT's wording).
- c-xii-11-118 and c-xii-11-126: borax bead colours for Mn²⁺ and Co²⁺.
- cs-xi-1-73: ISCII as IS 13194:1991.
