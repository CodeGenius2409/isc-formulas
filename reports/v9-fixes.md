# v9 fixes

What was found and fixed after v9, part by part. Every bug below has a Playwright test that failed before the fix and passes now; they stay in the suite.

## 1. The subject sidebar lists every tool

**Bug.** The Tools group at the foot of a subject's contents listed only the seven v9 tools (Physics showed only "Optics bench"), while the Tools page listed all of them.

**Fix.** One list for all three places: `simsForSubject()` in `src/sims/registry.ts` is read by the Tools page, the subject's own page and the sidebar, in the same order and with the same names. Tools belong to a subject, not a class, so Class XI and Class XII show the same group. More than six fold to the first five, with "Show all N tools" (remembered on the device); the open tool is always shown and marked; on a tool's page the contents show that tool's subject.

**Tests.** `tests/e2e/contents-tools.spec.ts`: every subject and both classes match the Tools page; every tool in the registry appears; the fold, remembered; the keyboard; the open tool marked on a phone; scrolling with the chapters on a short screen.

## 2. The titration can be finished

**Bugs.**
- "One drop" added titrant, but the drop's temporary colour was wiped at once: an effect that re-synced the run whenever the saved volume changed also reset the colour.
- The cold-oxalic slowing never happened: it read the set-up's "warmed" (always true), not the run's.
- "End point reached" before the end point closed the tap and put its "not yet" note where it was easy to miss; "Record" needed the readings typed first but said so only in a hint. So a run seemed impossible to finish.
- "Mark" in practice mode checked an exam clock that practice never starts.

**Fix.** The run is now `src/tools/titration/bench.ts`, plain functions the page and the tests share:
- `addTitrant`: one path for a single drop, a slow drip and a fast run. The volume, the burette level and the colour all change there.
- `settle`: swirling fades the colour where drops land, quickly far from the end point and slowly near it, hardly at all in cold oxalic acid; with swirling off, the colour stays until the student swirls (a "Swirl" button does one).
- `claimEndpoint`: at the permanent end-point colour it accepts and closes the tap, then asks for the final reading and the record; before it, "Not yet: the colour still disappears on swirling. Add more, drop by drop, swirling after each." and nothing changes; past it (dark pink), "Overshot", recorded as overshot, with a suggestion to repeat. In the exam the student's word is taken, as in a real exam.
- `blocks`: what each button needs first. A button that can't be used yet is marked unavailable and, pressed, says why.
- "Record this run and refill" saves the run, refills the burette (funnel off), washes the flask and starts the next run at a new initial reading.

**Tests.** `tests/e2e/titration-flow.spec.ts` finishes whole practicals to the marks screen: three runs to concordant readings by "One drop" only (practice and exam, KMnO₄ against oxalic acid; practice with methyl orange), and "Drop by drop" then single drops (practice, KMnO₄ against Mohr's salt; exam, HCl against NaOH with phenolphthalein). Others check "not yet", "says why" and the overshoot. `tests/unit/v9-fixes-titration-bench.test.ts`: one drop equals one drip; swirling; the end point; every titration and indicator reaching a permanent end point by single drops, with words that match the colour.

## 3. The titration apparatus, redrawn

A scientific illustration in the handbook's ink (`src/tools/titration/Apparatus.tsx`):
- **Stand and glassware.** A retort stand with a heavy base, an upright rod and a boss-head clamp gripping the burette above its zero. The burette has two-line glass with highlights, a 0–50 ml scale with rings every 0.1 ml, longer every 0.5 and 1 ml, and numbers every 5. Its stopcock key turns: flat when shut, a third open for drops, upright for a stream. Below it, a tapered jet sits inside the neck of an Erlenmeyer flask on a white tile.
- **Liquids.** Each is its real colour, with a curved meniscus: KMnO₄ is nearly opaque; a colourless liquid is a faint tint with visible edges.
- **Drops and swirling.** Drops form at the jet, grow and fall, with a ripple where they land; "Run fast" is a thin stream. The flask swirls about its neck, and its surface tilts. A cloud of colour forms where the drops land and spreads as it fades.
- **The steps, shown happening.** The funnel sits in the burette while it fills, and is lifted out after. A pipette with its rubber filler drains into the flask at the side bench. A measuring cylinder is tipped to pour the acid, and a dropper adds the indicator. The flask is warmed on a tripod and gauze over a burner, with a thermometer climbing to 65 °C and steam rising. Then the flask is carried under the burette.
- **Reading lens.** A close view of the same scale, with the glass, the meniscus and the eye's level. The eye can be dragged, moved with the arrow keys, or set with Higher / Level / Lower. Off level, it shows the parallax misreading in the red pen and in words. A small diagram shows which edge of the meniscus to read: the bottom for a clear solution, the top for KMnO₄.
- **Controls.** The tap can be dragged on the drawing or turned with the arrow keys, and Space adds a drop. In practice mode a line reads "Step 6 of 9: Warm the flask to 60–70 °C"; the exam has none. Sound is off by default (drip and swirl).
- **Layout.** On a desktop or tablet the bench is large, with the controls beside it. On a phone the bench is full width, with the lens and the meniscus diagram under it, and there is no sideways scrolling.
- **Motion and screen readers.** Only transform and opacity move. Nothing moves after a key or under reduced motion; then a short line says what happened. The animations pause off screen. A screen reader hears the whole state, for example "Burette at 18.40 ml, tap closed. Flask pale pink, and it stays."

**Tests.** `tests/e2e/titration-bench.spec.ts`: snapshots at filled, mid-titration, end point and overshoot in both themes (with axe); the keyboard tap and Space; the screen-reader label; reduced motion; the lens's parallax; and smoothness with the CPU slowed 4× (median frame 16.7 ms).

## 4. Salt analysis vs lab notes

The tool now follows the laboratory notes ("Scheme of systematic salt analysis"). Where the notes and v9 differed, the notes won. Every change:

1. **Ions.** v9 had the syllabus's 12 anions and 13 cations. The notes test 5 anions (carbonate, acetate, chloride, nitrate, sulphate) and 8 cations (ammonium, lead, aluminium, zinc, barium, strontium, calcium, magnesium); copper appears only as "absent" in Group II. Only those are offered now, in the conclusion too.
2. **Salts.** 50 became 23. Removed: every salt of copper, iron, manganese, nickel and cobalt (no tests in the notes); nitrites, sulphides, sulphites, bromides, iodides, oxalates and phosphates (no tests in the notes); and the carbonates of zinc, barium, strontium, calcium and magnesium, which don't dissolve in water, while the notes make the original solution in water only. Every salt left is colourless, as the notes' first test expects.
3. **Headings.** v9's "Preliminary tests / Anion / Cation" are now the notes' own headings, in the notes' order:
   - I. Preliminary examination
   - Systematic analysis of anions
   - Confirmatory test for anions, with one sub-heading per anion, as "Confirmatory test for carbonate (CO₃²⁻)"
   - Analysis of cations, containing: Analysis of zero group cation; Preparation of the original solution; General group analysis of cations; and Analysis of Group I, III, IV, V and VI cations.

   Both the record table and the list of experiments are set out this way.
4. **Preliminary examination.**
   - **v9:** colour, smell, solubility in water, and a flame test on a platinum wire.
   - **Now (the notes):** colour and appearance; odour of a paste with dil. H₂SO₄ in a watch glass; odour on heating with NaOH; solubility in water; solubility in dil. HCl; a flame test with a paste in conc. HCl on a glass rod.
   - The notes' inferences, such as "May be Pb²⁺, Al³⁺, Zn²⁺, Ca²⁺, Mg²⁺ or NH₄⁺" and "Presence of group I cation / Pb²⁺".
5. **Systematic analysis of anions.**
   - **v9:** dilute H₂SO₄, conc. H₂SO₄ (with copper), then the sodium carbonate extract for the wet tests.
   - **Now (the notes):** action with dil. HCl; then 1 drop of conc. H₂SO₄ in a dry tube, with a paper ball for nitrate; then BaCl₂ on the salt solution.
   - The notes use no sodium carbonate extract, so it is gone.
   - The inferences carry the notes' "(Moist blue litmus turns red: acidic gas)".
6. **Confirmatory tests for anions.** Now as in the notes, on the salt or its solution:
   - Carbonate: dil. HCl, effervescence that turns lime water milky.
   - Acetate: neutral ferric chloride ("Deep red colouration, which changes to a reddish brown precipitate") and the ester test ("Pleasant fruity smell").
   - Chloride: conc. H₂SO₄ and MnO₂ ("Greenish yellow gas with a pungent smell evolved"), and AgNO₃ ("White curdy precipitate, soluble in excess NH₄OH").
   - Nitrate: the brown ring, and copper turnings ("Reddish brown irritating gas evolved").
   - Sulphate: acetic acid and lead acetate ("White precipitate, soluble in excess ammonium acetate").
7. **Zero group.** The action of NaOH now has the notes' two parts: moist red litmus turns blue, and dense white fumes with a rod dipped in conc. HCl. Then Nessler's reagent followed by excess NaOH ("A brown precipitate", "Ammonium is confirmed").
8. **Original solution.** v9 let it be made in dil. HCl for insoluble salts. The notes make it in water only, and so does the tool now.
9. **General group analysis.**
   - **Steps removed:** v9's separate "boil off H₂S and boil with conc. HNO₃" step, its "NH₄OH without NH₄Cl" variant, and their warnings. None of them is in the notes.
   - **Now, as in the notes:**
     - Group I: dil. HCl.
     - Group II: H₂S; "No residue" means "Absence of Copper ion".
     - Group III: boil off H₂S and heat; 1 spatula of solid NH₄Cl, then excess NH₄OH until red litmus turns blue.
     - Group IV: H₂S, giving a white precipitate.
     - Group V: boil off H₂S, then NH₄OH and (NH₄)₂CO₃.
   - Each group is tested on "the above solution", in order.
10. **Confirmatory tests for cations.**
    - **Group I:** boil the precipitate with 2 ml of water and filter while hot; then acetic acid and K₂CrO₄, and KI.
    - **Group III:** dissolve in dil. HCl; NaOH, and the blue lake test (with blue or red litmus, as the notes say).
    - **Group IV:** the dirty white precipitate in dil. HCl; NaOH, and potassium ferrocyanide.
    - **Group V:** dissolve in hot dil. acetic acid, in three parts: K₂CrO₄ for Ba²⁺, ammonium sulphate for Sr²⁺, NH₄OH with ammonium oxalate for Ca²⁺. Barium and strontium also precipitate in the later tests, as they really do; the right inference then says so.
    - **Group VI:** concentrate, add NH₄Cl and NH₄OH, then ammonium hydrogen phosphate, and scratch. This is the confirmatory test for Mg²⁺, as in the notes; v9's magneson test and its flame test on the Group V precipitate are gone.
11. **Wording.** Observations and inferences are the notes' own, for example "Pale green flame" (v9 said "apple-green") and "Presence of Chloride confirmed". The only edits: "Con." became "conc.", and a few slips of grammar were mended.
12. **Result.** The conclusion is headed "Result" and reads as the notes do: "The given salt contains … as the cation and … as the anion."
13. **Dry heating test.** The notes have none, so it stays out.
14. **Kept from v9, though not in the notes:**
    - "Show chemistry" with balanced equations, and the safety notes.
    - What a test shows when done on a salt it isn't meant for (the notes give only the positive result); for example, silver carbonate with AgNO₃.
    - The marks out of 4, now counting the notes' tests.

**Tests.** In `tests/unit/v9-salt.test.ts`:
- every salt gives a result for every test in the notes;
- every salt is identified from the notes' tests alone, and no two salts give the same observations;
- the headings and columns match the notes word for word (in capitals, as the notes print them);
- the result sentence; no dry heating test; the order rules; the marking; balanced equations.

In `tests/e2e/salt-notes.spec.ts`:
- following "Next" fills the notes' table, in the notes' order;
- the one-ion sheet;
- only the notes' ions are offered.

### Titration: what I took from the notes, and what I kept

The notes were used as a reference only, as you asked.

| Point | The notes | The simulator now | Why |
| --- | --- | --- | --- |
| Indicator, strong alkalis | Phenolphthalein, acid in the burette, until "the pink colour just disappears" | Adopted for HCl against NaOH and H₂SO₄ against KOH | The notes' practice, and right for a strong acid and a strong base |
| Indicator, carbonates | Phenolphthalein for Na₂CO₃ against H₂SO₄, with the full equation | Kept methyl orange | Phenolphthalein loses its pink at the hydrogencarbonate stage, half way, so with the full equation it gives half the titre. The simulator still lets you choose phenolphthalein and explains what it does. **Worth checking with your teacher.** |
| Warming oxalic acid | "Heat … to about 60 °C" | Kept "60–70 °C" | The ISC papers' wording; it agrees with the notes |
| End-point colours | KMnO₄: "permanent pale pink" (Mohr's salt), "permanent pink" (oxalic acid) | Already the same: permanent pale pink | |
| Dilute acid | About 20 ml (1 test tube full) of dil. H₂SO₄ | Already 20 ml | |
| Pipette | Always 20 ml | 20 ml by default; 25 ml still offered | The papers allow either |
| Concordance | "At least two concordant readings" | Kept: two consecutive runs with exactly the same titre | The syllabus's definition, and the same rule |
| Reading precision, decimal places | Not given | Kept: readings to 0.1 ml (0.05 between marks), molarity to 4 places | The papers' convention |
| Table layout | Not shown | Kept: S. No., (A), (B), (B − A) | The papers' table |
| Calculation steps | Molarity of each solution, strength in g/litre, percentage purity or water of crystallisation; state the pipette and the titre | Already the same parts, and "State" is already asked | |
| Relative atomic masses | Na 23, O 16, C 12, H 1, S 32, K 39, Mn 55, N 14, Fe 56 | Already the same | |

**Not added.** The notes have titrations the simulator doesn't: KMnO₄'s percentage purity against Mohr's salt (4 g per litre), the water of crystallisation of oxalic acid (against NaOH, and against KMnO₄ at 3.2 g per litre), and the percentage purity of Na₂CO₃. Adding them is easy now that the bench is separate; I left them out because the brief said not to rebuild the titration to the notes.

## 5. 3D lines and planes

**Already there, and kept:** shortest distance between skew or parallel lines, coplanarity, angles, a point and a plane (distance, foot, image), a point and a line (foot, distance), where a line meets a plane, the line where two planes meet, direction cosines, and dot and cross products.

**New.** Each has ISC-style working (exact surds and fractions, then decimals), is drawn in the view, and is in the Work out menu, now grouped:
- **Intersections.**
  - The point where two lines meet: equate the coordinates, solve two equations for λ and μ, then check the third. If they don't meet, it says "skew" or "parallel".
  - The point where three planes meet, by Cramer's rule, or a statement that they share a line or have no common point.
  - The line where two planes meet is now drawn.
- **Distances.** Between two parallel planes, after writing them with the same normal. The foot of the perpendicular from O to a plane.
- **Images and projections.** The image of a point in a line. The projection of a line on a plane, which is a single point when the line is perpendicular to the plane. The image of a line in a plane, marked "beyond the syllabus".
- **Making planes.**
  - Through three points, or "collinear" when they are.
  - Through a point and a line.
  - Containing two lines that meet or are parallel; for skew lines it says no plane exists.
  - Through the line where two planes meet and a point (π₁ + kπ₂ = 0).
  - Through a point, parallel to a plane.
  - Through a point, perpendicular to two planes.
- **Making lines.** Through two points; through a point parallel to a line; through a point perpendicular to two lines (b₁ × b₂); through a point perpendicular to a plane.
- **Intercepts and crossings.** Where a plane cuts the axes, and where a line crosses the coordinate planes, both marked on the view.
- **Relationship summary.** Under the objects, one line for each pair: "L₁ and L₂ are skew", "L₁ and L₂ intersect at (−1, −1, −1)", "L lies in π", "π₁ and π₂ are perpendicular", and so on.
- **Moving point.** A λ slider (keyboard too) moves a point along a chosen line, with its coordinates live.
- **Labels on hover or tap.** Any object or marked point shows its equation or coordinates.
- **Visibility and style.** Each object can be shown or hidden, and given a colour and a line style. "Show labels" and "Show grid" switches.
- **Measure mode.** Tap two objects to get their distance and angle at once.
- **Fit view, reset and download.** Fit view; double-click to reset; "Download picture" saves a PNG in the current theme.
- **Examples.** 28 of them, covering every feature and the common ISC question types.

**Fixed from your screenshot.**
- **Crowded x-axis numbers** near the origin in the isometric view: a number is now left out when it would crowd the one before it, or any label.
- **Broken coloured labels and dashes along the bottom edge**: these were the lines' names, placed at the far end of each drawn line (often off the canvas), and the edge of the long dashed L₂. A name now goes on the last part of its line that is on screen.
- **Overlaps**: no label overlaps another or leaves the canvas, in any preset view or while turning. A unit test checks the four preset views and nine turned ones at two sizes.
- **Themes**: the dashed L₂ and the axes were checked in both themes.

**Tests.**
- `tests/unit/v9-fixes-space.test.ts` covers every new calculation, with hand-checked textbook examples and the edge cases: parallel and coincident lines, a line in a plane, a point on a line and on a plane, and three planes through one line.
- `tests/unit/v9-fixes-space-labels.test.ts` covers the labels.
- `tests/e2e/space-more.spec.ts` covers the relationship summary, the λ slider, hover, measure, Fit view, the switches, the download, hiding, and every example reaching an answer.

## 6. Boolean algebra toolkit: buttons that did nothing

**Bug.** On the Expression tab, "Letters for a bare list" and "Variables in a list" applied only to a list with no variables named. With F(A,B,C,D) = Σ(…) entered, every one of their buttons did nothing. A row too big for a chosen count (15 with 3 variables) was ignored without a word.

**Fix.**
- Each group now says, under it, what it affects.
- **A list that names its variables:** a letter set renames them; a count rewrites the list with that many variables. The truth table, K-map and circuit follow.
- **A row too big for the count:** a warning ("Row 15 is too big for 3 variables, which have rows 0 to 7. Remove it from the list first, or choose more variables.") that changes nothing.
- **An expression:** both groups are disabled, with the reason ("An expression uses its own letters…").
- **XYZW:** kept, because it is the ISC papers' order (the 2025 paper reduces F(X, Y, Z, W)). WXYZ, the textbooks' order, is added beside it.
- **"Cardinal form":** this was ISC's correct name for the Σ list. It is now typeset with KaTeX in both Σ and π, with two new rows: "Canonical SOP" and "Canonical POS", the full minterm and maxterm forms, also typeset.

**Tests.** `tests/e2e/boolean-options.spec.ts`: 3, 4 and 5 rewrite a named list, and the truth table follows (32 rows for 5 variables); the too-big warning; the letter sets; the disabled state for an expression; the typeset forms. Every button on every tab is also covered by mouse, touch and keyboard in the control sweep (part 7).

## 7. The whole app, tested

**How it was tested.**
- **A "click every control" sweep** (`tests/e2e/sweep.spec.ts`). It opens every tool, all 46, and uses every button, tab, switch, slider, drop-down and disclosure in turn, as new ones appear. Each must change something (text, a value, a drawing, the address) or be disabled. It runs with a mouse for every tool, and by touch on a phone and from the keyboard for the seven study tools. No console errors or failed requests are allowed.
- **State tests** (`tests/e2e/tool-state.spec.ts`). For each study tool: change a few things, then check that a reload, Copy link opened on a fresh device, and Reset each bring back exactly what they should.
- **A scan of every page and tool**: at 360, 768 and 1280 px, in both themes, with reduced motion on and off. It looked for sideways scrolling, things running off the page, clipped text, tap targets under 44 px on a phone, console errors and warnings, and American spellings.
- **Maths spot checks** by hand: the older simulators' formulas (Bohr radii and energies, Atwood, Young's slits, series LCR, the Nernst equation at 0.0591, the equilibrium shift, the gas law, Arrhenius, molality). All were right. The seven study tools have their own hand-worked unit tests.
- **The 4× slowed CPU test** now covers turning the titration tap by dragging, as well as the optics bench and the 3D view.

**Found and fixed.**

| Where | What was wrong | Fix |
| --- | --- | --- |
| 3D lines and planes | "Isometric" did nothing visible when the view was already isometric, and no button showed which view was current. | The preset view buttons show the current view as chosen. |
| 3D lines and planes | The Examples menu went back to "Examples" after a reload or a link, though the example was still on screen. | The menu reads the example from the objects on screen. |
| All tools | A line button that is a choice (NAND/NOR, the optics practical's lens, the 3D views) looked the same chosen or not. | Chosen line buttons look chosen, as segmented controls do. Done salt experiments are greyed instead. |
| Titration | Pressing a blocked button could show nothing new, when another button had just given the same reason. | The reply names the button: "“End point reached”: Fill the burette first." |
| Titration | The 25 ml pipette wasn't kept in the link, so Copy link gave 20 ml. | It is kept. |
| All study tools | A reload in the middle of a titration (or any tool opened from a link) lost the work in progress, such as the runs recorded. | When the saved work is for the same set-up as the link, it is kept. |
| Matrix calculator | "Nice inverse" wasn't kept in the link, and Reset didn't reset it. | It is part of the tool's state. |
| Projectile motion | With reduced motion, Replay did nothing (the ball rests at its landing point). | Replay isn't shown with reduced motion. |
| Java and Python tracers | Play/Pause said it was pressed and also changed its name, so screen readers heard both. | It only changes its name. |
| Phone layout | Tap targets under 44 px: the titration's reading boxes, its eye-height handle and "The question"; the salt experiment buttons; the periodic table's lanthanoid row (34 px tall, squeezed by the gap above it) and its colour menu; the 3D "Other forms". | All are 44 px on a touch screen. |
| Design | Thick coloured side stripes on notes and boxes (titration and salt clocks, salt notes, titration notes, periodic exceptions), which DESIGN.md's quiet style rules out. | Hairline boxes, or the book's 1 px margin rule. |
| Titration (speed) | The burner's flame flickered all the time, hidden, so the browser repainted the whole bench every frame. On a phone slowed four times, frames took 67–117 ms, enough to make the tap lag behind a finger. | The flame and steam move only while the burner is lit. Frames are back to 16.7 ms. |
| 3D lines and planes | Once the Examples menu showed the example on screen, its "Examples" heading could be chosen and did nothing. | The heading is a label that can't be chosen. |
| Wording | The periodic table said "Sulfur"; the rest of the app and the ISC papers say sulphur. | "Sulphur"; search still finds "sulfur". |
| Salt analysis | What the tool leaves out because your notes don't test it was written down but never shown. | It is listed under "Not in your notes" on the one-ion sheet. |
| Sources | `reports/v9-sources.md` still cited textbooks for the salt analysis. | It cites your lab notes. |
| Boolean circuit (axe) | The palette's Switch and Lamp buttons, and the gates placed on the circuit, had spoken names that didn't contain the letters and numbers drawn on them (a switch shows "A 0", a gate its number and expression), so speech control couldn't find them by what they show. | The names now start with what is drawn: "Add switch (an input)", "Switch A 0 (A is 0)", "Gate 1 AB: AND gate with 2 inputs…", "Lamp F 1". The palette icons no longer draw sample letters. |
| Salt one-ion sheet (axe) | On a phone, a long equation scrolled sideways but couldn't be reached from the keyboard. | An equation wider than its space can take focus and be scrolled with the arrow keys; others stay plain text. |

**Checked and fine.** No page scrolls sideways at 360 px, in either theme. Nothing runs off a page. There are no console errors or warnings on any page. No American spellings in what the app shows: "program" is the British spelling for software.

## 8. Final checks

- **Tests.**
  - Vitest: 8,479 tests pass (11 skipped, as before).
  - Playwright, with axe: all 444 tests pass.
  - The first full run failed two tests, and both were fixed properly:
    - **"Reduced motion: the tools snap"** was flaky. It counted every running animation, including the rail's colour change when a tool's subject colour arrives, which DESIGN.md keeps under reduced motion. It now fails only on an animation that moves or resizes something.
    - **"The titration tap stays smooth on a slowed CPU"** found a real fault: the hidden flame (part 7, "Titration (speed)").
  - The second full run passed 441 and failed 3, all from one fault caused by a part 7 change. Once the 3D Examples menu showed the example on screen, choosing its "Examples" heading did nothing. The heading is now a label that can't be chosen, and those 3 tests and every other 3D test pass.
- **Privacy.** `check-private` passes: no run of 15 words from 118 private texts is in the 682 shipped files. `papers/` and `data-private/` are not tracked.
- **Bundle sizes** (`reports/bundle-sizes.md`). The first load is smaller than v9's: 293,322 bytes gzipped against 293,425 (raw 1,036,335 against 1,037,376). The v9 fixes added about 150 bytes, for the sidebar's tool list and the router; moving the code editor's styles out of the first load, and removing three unused rules, took off more than that.
- **Offline.** Built, served, and taken offline with nothing opened first. Every page, unit and formula opens, and every tool answers its controls (`tests/e2e/offline.spec.ts`). The one exception is the Python tracer: it says it needs Python saved for offline use first, which is the designed behaviour, and one tap in Settings does it.
- **Audit and screenshots.**
  - The impeccable audit was re-run (`reports/impeccable-audit.md`, "v9 fixes"), scoring 18/20.
  - Every tool was screenshotted in both themes at 390 and 1280 px, and the titration bench part-way through a titration, and all were looked at. Nothing was out of line with `DESIGN.md`.

## Not fixed yet

- **Fixed in v10 (see `reports/v10-tools.md`).** **The older simulators don't keep their settings in the address.** Only the seven study tools have Copy link and Reset, and keep their state in the link and on the device. The 39 older simulators (projectile, circuits, the chemistry calculators and so on) keep their sliders only while the page is open. This is a missing feature rather than a fault, and adding it means changing each simulator's state, so it is left for a later version.
  - **To see it:** open Tools → Projectile motion, move "Launch angle" to 60°, and reload. It is back at 45°, and the address has no `?angle=`.
