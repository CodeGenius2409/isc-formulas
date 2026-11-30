# Decisions, v3

Newest work last. Each task gets two lines: what was decided, and why.

- **Task 2, intersections.** A toggle button marks every crossing on the graph with its coordinates, remembered in `sessionStorage`. Crossings come from sampling f − g, bisecting each sign change, and checking the two curves really agree at the result, which rejects tan x and 1/x; a separate search finds curves that touch without crossing.
  Labels never overlap each other or a dot, and avoid curves where they can. When a view is too crowded, a label is left out rather than overlapped, and the graph says "zoom in"; every point is still in the readouts.
- **Task 3, reading the graph.** The guide, markers and readout live on their own canvas and in their own component, so following the pointer never redraws the curves, and updates are held to one a frame. Named points snap within 14 px, or 24 on touch, and are worked out only when first needed.
  One finger now reads the graph on touch, as you asked, so moving it takes two fingers. Arrow keys used to pan; they now read, with up and down jumping between named points, and Shift with an arrow pans.
- **Task 4, plotter calculus.** Derivatives and antiderivatives come from a small module on the solver's own expression trees (`src/sims/lib/symbolic.ts`), not from mathjs `derivative` or Algebrite. Those would add a great deal to a page that needs a table of rules; the tests compare my derivatives with real mathjs, and every antiderivative is checked numerically before it is shown, so a wrong rule falls back to a numeric curve.
  Definite integrals use adaptive Simpson, split at roots so the areas above and below the axis are separate, map infinite limits to a finite range, and report "does not converge" rather than a wrong number. Below-axis shading is hatched as well as lighter, so the sign isn't colour alone. `log` stays the natural log, as it already was in this app, and the help text says so.
- **Task 5, structures with lone pairs.** 90-odd structures are JSON in `src/data/lewis/figures.ts`, mostly built from VSEPR templates, and drawn as SVG by `components/Lewis.tsx`, since SMILES renderers don't draw lone pairs well. Every one passes `src/data/lewis/check.ts`: electrons, formal charges, octets, shape against domains, and drawn angles, and a test confirms the checker fails on broken structures. They load lazily, and the practice questions take their answers from the same checked data.
  The syllabus map has no p-block unit, so oxoacids, xenon compounds and interhalogens as a topic are left out, as you asked. ClF₃, BrF₅ and iodine ions appear only as VSEPR examples. Lone pairs are hidden on functional groups, and the pair that matters is in `--accent`.
- **Task 1, your own formulas.** They live in IndexedDB through `idb`, with `u-` and a UUID as ids, and are merged into the book as it renders, so favourites, search, print and the lists needed almost no new paths. MathLive is lazy, about 812 KB raw, and reuses the book's KaTeX fonts rather than bringing its own. SMILES uses SmilesDrawer on the phone, about 197 KB raw and lazy, since RDKit is 7 MB; a test checks its molecular formula against what RDKit verified for every non-salt compound in the book.
  **No sketcher.** The usable ones, such as Ketcher, run to megabytes and bring their own interface, which is too much for a phone and this design. Typed SMILES with a live drawing and a computed formula does the job, and structures with lone pairs are chosen from the checked set, since a hand-described one couldn't be checked. Sections you add aren't stored apart: a section is just a name your formulas share, so an empty one can't linger. Your formulas are recall cards in practice, and only if you turn that on.

---

# Decisions, v2

Newest work last. Each task gets two lines: what was decided, and why.

- **Task 7, syllabus.** Every entry is classified against the official 2028 syllabus; 594 went to `archive/`, 69 uncertain ones stayed in the app for you to decide (`reports/syllabus-review.md`). The book is now 8,736 − 314 merged − 594 archived = 7,828, in official unit order.
  An out-of-syllabus item that appears in an old paper goes to review, not to core or the archive, because papers back to 2017 test topics the 2028 syllabus has dropped. Saved formulas, schedules and mistakes for a removed id are dropped on load, and Saved says how many.
- **Quoting the syllabus.** `src/data/syllabus/` quotes CISCE's wording, as you asked, and the repo is public while the PDFs say all rights reserved. Your call whether to keep this public.
- **Task 5, live location.** The list works out the current section from the scroll offset and the virtualiser's position for every row, so it holds for rows not in the DOM, and the URL follows with `replaceState`. After a click that section stays current until the reader next scrolls, because the last section of a unit often can't reach the top.
  The router now counts real navigations separately, so opening the working area doesn't move the page, and clicking the section you're already in takes you back to its start, which it didn't before.
- **Task 6, search on a tablet.** Nothing was clipped: the panel is a native `<dialog>` in the top layer, and Edge and WebKit lay it out correctly at every iPad size. The cause is the on-screen keyboard, because `dvh` doesn't shrink for it: in landscape 1–2 results showed above the keyboard, and at every size the last results could never be scrolled into view.
  The panel now takes its height from `visualViewport`. This was measured with typical iPad keyboard heights and a simulated keyboard, not on a real tablet, so please check yours.
- **Task 2, Java editor.** CodeMirror 6, loaded only when someone presses Edit code, so tracing a sample costs nothing extra; indentation comes from its Java grammar, and phones get a row of keys for Tab and brackets. A small tokeniser colours code that is only read, and a test holds it to the editor's result on every sample.
  Colours are ink tones and weight only, because `DESIGN.md` says subject colours mark a place in the book and nothing else. `--good` and `--accent` carry a second, code-only meaning here, which is written down in `DESIGN.md`.
- **Task 3, Computer Science as Java.** 845 entries audited; 677 are now written as code, with words where they are descriptions, and 168 keep Boolean, K-map or O(n) notation, as you asked. About 230 were converted by hand, adding notes where integer division or a cast changes the answer, and a test runs the key ones through the Java interpreter to check they give the right result.
  Code travels in the existing display string with a prefix, so rows, search, practice and saved mistakes needed no second path. Python units stay in Python, not Java, and old notes that wrote `^` as a power were rewritten, since in Java it means XOR.
- **Task 4, structures.** RDKit.js runs in the build, not on the phone: it checks each SMILES against its written formula and PubChem's InChIKey, and draws it, and the app ships only the finished paths in `currentColor`. A 7 MB engine for a few hundred fixed drawings would cost a mid-range phone for nothing; the drawings load on first need, cost 123 KB gzipped, and are precached for offline.
  247 of 254 compounds match PubChem exactly, including stereo; the other 7 are listed in `reports/structures-report.md`. Inorganic and coordination compounds are left out, because the syllabus asks about their shapes and SMILES can't draw those truthfully.
- **Task 1, practice from the papers.** 530 original questions in lazy per-class files, with marking points that add up, numericals computed through the solver registry with fresh values, and programs run in a test. A unit's practice now leads with these, and "Build a mock paper" draws the real structure weighted by the syllabus's marks, keeps the clock in storage, and feeds results to mistakes and review under each question's own id.
  Two things to check: Mathematics XII mock papers use the 20, 7, 7, 5 shape because the 2028 syllabus has no optional section, an inference until a 2028 specimen appears. And only 6 scanned pages were read as images, the rest by OCR, so nothing in the bank rests on a scan's figures or equations.
- **Keeping the papers private.** `scripts/check-private.mjs` runs after every build and fails if git tracks a private file or if text from the papers is in `dist/`, and a test checks the bank's wording at a stricter length. Where the papers aren't on the machine, as on GitHub, those two text checks skip and say so.

---

# Decisions

Calls made while building, so you can overrule any of them.

## Tooling: what was and wasn't installed

The Claude Code permission system blocked running remote installers
(`npx skills add ...`, flagged as "code from external"). I did not try to get
around that. So the **skills below were not installed**. I downloaded their text
as plain data and followed it by hand. Nothing from those repos was executed.

| Requested | Status | What actually happened |
|---|---|---|
| `frontend-design` | Not installed, text read | Followed `SKILL.md` from `anthropics/skills`, including its plan-and-review process and its list of generic defaults to avoid. |
| `ui-ux-pro-max` | Not installed, data read | Its search script was not run. I queried its CSV files (`typography`, `colors`, `products`, `motion`) directly. |
| Emil Kowalski's motion skills | Not installed, text read | Followed `emil-design-eng`, `animate`, `review-animations`, `animation-performance` and `mobile-native` from `emilkowalski/skills`. |
| `impeccable` | Not installed, text read | `/audit` and `/polish` cannot be run as commands, and its 62-rule detector binary was not run. I followed `audit.md`, `polish.md` and `craft-floor.md` by hand. See `reports/` for the results. |
| `gsap`, `lucide-react` | Installed | Normal npm dependencies. |
| React Bits | Copied in by hand | `AnimatedContent` only, on the Today page. Details under Design. |

To install the skills properly on your own machine, run these from the project root:

    npx skills@latest add emilkowalski/skills
    npx skills@latest add anthropics/skills --skill frontend-design
    npx impeccable install
    npx -p ui-ux-pro-max-cli uipro init --ai claude

npm dependencies were installed with `--ignore-scripts`, so no package lifecycle
scripts ran. Nothing in the build needs them.

## Git

Work is on a `rebuild` branch. `master` still holds your original files.

## Data and dedupe

- **A merged entry still shows in other units.** You asked for one entry shown in
  both places when two subjects need it. I applied the same rule across classes
  and units: a Class XII reader's table of standard derivatives must not have
  holes because the same rows exist in Class XI. It is stored once, so search,
  favourites and practice each see it once, and each place is tagged with where
  else it appears. Repeats inside the same unit collapse to one row. To change
  this, edit `resolvePlacements` in `scripts/lib/dedupe.mjs`.
- **Your near-duplicate example was kept apart.** `p-xi-1-11` and `p-xi-1-5` are
  the definition and the propagation rule, so they are not repeats. See
  `reports/dedupe-review.md`.
- **Your group counts did not reproduce.** The total of 8,736 and the subject
  split match, but I get 52 identical-LaTeX groups (you measured 65) and 199
  same-name groups (you measured 143). `reports/dedupe-report.md` shows the counts.
- **Conflicting entries were not merged.** Where two entries disagree on a fact,
  such as the d-block configuration or the nitration temperature, merging would
  silently pick one, so they went to the review file.
- **Data stays in per-chunk JSON.** Entries shown in more than one unit live in
  `shared.json`, which loads with any chunk.

## Design

- **Theme names.** Light is "Paper" and dark is "Blackboard". The high-contrast
  option is a separate switch, so it works with either.
- **Hash URLs.** Addresses look like `#/book/physics/XI/1`. They work on GitHub Pages
  and Vercel with no server rewrite rules.
- **Heading font.** `ui-ux-pro-max` proposed Crimson Pro with Atkinson Hyperlegible.
  I kept Atkinson and replaced Crimson Pro with Besley, because Crimson's thin
  strokes break up on the dark theme.
- **React Bits.** Only `AnimatedContent` is used, once, on the Today page. I trimmed
  it to remove ScrollTrigger, blur and tilt. Its default timing (0.8 s, 100 px)
  was far too loud for this design, so I changed it.
- **No ScrollTrigger.** Nothing earned it.
- **Browsers.** Playwright drives the installed Microsoft Edge, because Chrome is not
  installed here and I did not download a browser. Edge uses the same engine.

## Solver

- **468 formulas are in the registry**, more than the 300 you asked for. Adding one
  is a single line in `src/solver/registry/`. A test then fails if the id is not in
  the book or if the dimensions do not balance.
- **Own expression tree.** mathjs parses expressions and handles units. Rearranging,
  evaluating and printing use a small tree in `src/solver/expr.ts`, so each step of
  the working can be shown.
- **How the unknown is found.** If it appears once, each operation is undone in turn.
  If it appears more than once, a polynomial is collected and the linear or quadratic
  formula used. If neither works, a numeric search runs and the step says so.
- **Roots.** Every root is substituted back into the original equation, which removes
  false solutions from squaring. Unphysical roots, such as a negative time, are shown
  as "Rejected" with the reason, because a student should see why.
- **Significant figures.** Results use the fewest significant figures among the values
  you typed, but always between 3 and 5. A strict "5 × 3 → 1 s.f." is correct but
  useless for checking working.
- **Chemistry units.** Mass is in grams and concentration in mol/L, as chemistry states
  them. A few equations only hold in stated units, such as the 1000 in
  `M₂ = 1000·K_b·w₂/(ΔT·w₁)`. These are marked `convention: true`, which skips only the
  unit-factor test. The dimension test still applies to them.
- **Logs of concentrations.** `pH = −log[H⁺]` takes the value in mol/L as a pure number.
  These inputs are labelled that way, since a logarithm of a dimensioned quantity is
  not strictly meaningful.

## Search

- **MiniSearch in a web worker.** The main thread sends documents to the worker rather
  than the worker importing the data, because importing would bundle the 1.4 MB of
  formulas a second time. The index builds the first time find opens. If a worker
  cannot start, the same engine runs on the main thread.
- **Find opens with no animation.** It is used constantly from the keyboard, and Emil
  Kowalski's guidance is explicit that such things should not animate.
- **Quantity search counts constants as known.** "have u, theta want R" is an exact
  match for the range formula even though it also uses g.

## Practice

- **SM-2 for spaced repetition,** with one change: a missed item comes back the same
  day rather than the next. `src/practice/srs.ts` documents the algorithm, and tests
  check it against the published formula.
- **localStorage rather than IndexedDB.** Progress is small (about 60 bytes per
  formula, so under 1 MB if you review every formula) and simple keys are easy to back
  up and inspect. Every read and write is guarded, so it still works with storage blocked.
- **Backups merge rather than replace.** Importing can only add, and the more recently
  reviewed schedule wins for each formula. That removes the risk of wiping progress by
  importing an old file, and it means importing needs no confirmation step.
- **2% tolerance on numeric answers,** to allow for rounding in intermediate steps.
- **The unit list includes wrong kinds of unit on purpose,** since picking the right
  unit is part of the question. A wrong kind is marked wrong with an explanation.
- **The working area keeps its tab, and any practice session, while you move around
  the book.**

## Simulators

- **The old app has 41 simulators, not 44.** I counted the `tool*` functions in
  `legacy/`. There are 41, plus one alias (`phscale`, which opened the pH tool). The
  number 44 did not reproduce.
- **Merged, because they did the same job:**
  - `projectile2` into Projectile, whose comparison feature replaces it.
  - `truth` and `truthtable` into Logic gates and truth tables.
  - `vector` and `vectoradd` into Vectors.
  - `ohms` into the DC circuit builder, since one resistor and one cell is Ohm's law.

  LCR stayed separate, because AC behaviour is a different lesson from DC circuits. Old
  links still work: `src/sims/registry.ts` maps each old id to its new home.
- **Added:** DC circuit builder, Titration curves, Graph plotter and Java program
  tracer. Projectile was rebuilt with RK4 air drag and comparison. Those merges and
  additions happen to bring the total back to 41.
- **Simulator pages hide the contents and the working area on desktop.** A plot beside
  its controls is worth more than the book beside it, and the rail is still there.
- **On a phone the result comes above the controls,** and a lone plot stays on screen
  while you scroll, so moving a slider shows what it does.

### Java tracer

- **It runs the whole program first and records it,** so Back works the same as Step,
  and a program using `Math.random` shows the same numbers when you step back.
- **Limits:** 500,000 steps before it reports a likely infinite loop, the first 20,000
  of those can be stepped through, and 5,000 nested calls before `StackOverflowError`.
  Method calls run on an explicit stack, so deep recursion cannot crash the page.
- **Type errors appear when the line is reached,** not before the program starts. A
  real compiler would reject `int x = 3.5;` even on a line that never runs. The message
  uses javac's wording, but a mistake on an unreached line goes unnoticed here. This is
  the biggest difference from running `javac`.
- **Outside the subset,** each with a message naming the construct: inheritance,
  interfaces, abstract classes, enums, generics and collections such as `ArrayList`,
  try/catch, lambdas and nested classes. **The ISC Class XII syllabus does cover
  inheritance,** though the brief's subset did not ask for it. Tell me if you want it
  added.
- **Checked against a real JDK.** `tests/unit/java-jdk.test.ts` runs every sample and
  about 50 more programs through both the tracer and `javac` and `java`, and requires
  identical output, including how crashes end. It used Java 26 here, and it skips itself
  on a machine without Java 19 or newer. My hand-written tests had all passed, yet this
  found 9 bugs, now fixed. `"a" == "a"` was false, `true ? 1 : 2.0` printed `1`,
  `println(object)` ignored its `toString`, `%.2f` rounded 1.005 down, and overloads
  skipped the closest type.
- **`StringTokenizer` is included,** though the brief didn't list it, because ISC string
  programs use it so often.
- **One known difference from Java remains:** strings built from `final` variables aren't
  shared, so `final String a = "x"; (a + "y") == "xy"` gives false where Java gives true.
- **Your own program is kept.** Typing into a sample turns it into "My program", which
  is saved in this browser. Picking a sample never overwrites it.

## The structure section going missing (v4, Task 0)

- **The cause.** `tests/e2e/editor-structure.spec.ts` reproduced it on the old build. The section was shown only when `subject === 'chemistry'`, and `subject` was read once, when the editor opened, from the address or from the last unit read. The choice of subject itself is on the second step. So the section vanished, with no way back on that screen, in three cases that a reload cures: another tab had moved to Chemistry (this tab's memory of the last subject was stale), the address changed while the editor was open (the same `key` meant no fresh start), and any arrival from outside a unit, such as the Chemistry contents page, where nothing recorded the subject at all. That last case isn't cured by a reload, which is why it looked intermittent.
- **A second, separate cause of "a reload fixes it".** `React.lazy` and a remembered promise both keep a failed import for good. One dropped request for the drawing engine meant every later SMILES said it couldn't be read, until a reload, and a failed lone-pair chunk took the whole editor down with it. The likely suspect, a stale service worker, was tested and is not what removed the section: its only effect is this failed import.
- **The fix.** Chemistry always shows the section. Every other subject has an "Add a structure" button, and a structure can now be saved on any subject. The subject follows the address and the book, across tabs. Loads go through `src/lib/retry-import.tsx`, which retries, forgets failures, and looks for an update when a file has gone. `RetryBoundary` keeps a failure inside the section, with a Retry that needs no reload.
- **A half-written formula now survives a reload** in `sessionStorage`, including one that installs an update. Cancel throws it away, and moving elsewhere in the app leaves it behind.
- **Old and new code can't mix.** File names carry hashes, so old code can only ask for old files. After another tab presses Update now, a tab that has noticed the waiting version reloads onto the new one, which comes from the PWA library and is why a draft has to survive it. A tab that hadn't noticed is told in words. **This can still end an unsaved practice session in a second tab,** because that is in-memory state. Mock papers and drafts are stored, so they survive. `tests/e2e/update-flow.spec.ts` publishes a real renamed build to check both paths.

## SMILES help in the editor (v4, Task 3)

- **A small SMILES reader of our own, `src/custom/smiles-read.ts`,** rather than the drawing library's parser. That library can't report which character is which atom, and its errors are parser jargon. A test holds the reader to RDKit's formula for every compound in the book. It is deliberately stricter than the library, and refuses a neutral nitrogen with four bonds.
- **"Same compound" compares atoms, charges, hydrogen counts and connections, ignoring bond orders.** So every Kekulé form of benzene matches, and `N(=O)=O` matches `[N+](=O)[O-]`. **Stereochemistry is ignored,** so cis and trans count as the same answer. None of the guide's exercises depend on it.
- **"Pick by name" offers all 254 compounds that passed the PubChem and RDKit check,** used in the book or not, which fits the 200 to 300 asked for. No new compounds were added, so no new names needed checking.
- **The builder overwrites the box each time.** It keeps its own description rather than trying to edit whatever was typed, which is what keeps its output correct.

## The question generator (v4, Task 1)

- **Step A, the analysis:** `scripts/private/question-analysis.mjs` splits and classifies each paper by rules, not by reading all 4,699 parts by hand. Rules were checked against 12 page images and samples, and that found real bugs: a tag match sent every "Application of Derivatives" question to Integrals, and assertion options were counted as questions.
- **Step B, what "covered" means:** the same subject, class and topic, and the same kind of question. That's strict, as a question with no matching topic can't count. 88.2% of all parts are covered, and 97.1% of those with a topic.
- **Blueprints carry no paper text.** They're typed code in `src/data/blueprints/`, one file per subject and class, loaded when needed. The novelty check and `check-private` both enforce this, and each caught real phrases along the way.
- **A numerical is solved by the same registry as the solver,** so dimensions and steps come free, and a wrong formula would break both places. Where no entry applies, as in Maths, the question is built backwards from a clean answer, in exact fractions.
- **A distractor must name its mistake.** `mcqNumber` takes `[slip, value]` pairs and prints the slip in the working, so an arbitrary number has nowhere to hide. Reading the output caught several that were arbitrary all the same.
- **Generated ids hold their own recipe:** `g-<blueprint>-<seed>`. The mistakes log and review queue need no copy of the question, and a link can reopen one exactly. Only the id is stored, so a fixed blueprint fixes its past questions, and a removed blueprint drops out of review quietly.
- **Default mix:** about a third generated in unit practice, half on the teacher's screen and in mock papers when switched on, and 30% of a mock paper's generated questions are CBQ-style, from the share in recent papers. Each side remembers its own slider.
- **When the bank runs short, the share goes up and says so,** instead of quietly giving fewer questions. That's `planShare`, and a test holds it to within one question of what the slider says.
- **The teacher's paper is kept whole in the saved file,** not rebuilt from the seed, so editing the wording of a question or reordering it survives. The seed is for regenerating, and for linking a student's mock paper.
- **Word comes from `docx`, as a lazy chunk,** with figures as PNGs. Maths becomes readable text rather than Word equations: it survives editing and doesn't need Word's equation editor, though it's plainer than the screen.
- **Stacks and queues are left out,** though papers up to 2025 have them. The 2028 syllabus doesn't. The first version of the blueprints had them, and reading against the syllabus removed them.

## Physics figures and simulators (v4, Task 2)

- **A figure first, a simulator second.** A figure is light, prints, and suits a mock paper. A simulator is closed by default even where it's safe, under "Try this set-up in the simulator", because it's a second thing to load and to read while answering.
- **Only some simulators can open before answering.** Projectile, Atwood, inclined plane and spring don't show the answer once their readouts are hidden. A lens simulator draws the image, and the double slit draws the fringes to scale, so they wait. `reports/physics-visuals.md` has the reason for each.
- **Question mode is a context, not a prop.** `SimQuestionContext` holds a question's values, and `Readouts` goes quiet by itself. A simulator only swaps `useState` for `usePreset`. It also means a link can open a simulator at those values.
- **One drawing file, `BankDiagram.tsx`, draws from a typed spec,** and a question's spec is built from its own values. A test reads each number off the figure and insists it's in the question's words, which is the point of one source of truth. It found that level energies were adding information, so they came off.
- **A fixed figure is the same code with letters for values.** A derivation's figure is a spec with `d` and `D` rather than numbers. So there's no second set of drawings.
- **A figure is its own lazy chunk,** so a question with none costs nothing.

## PWA and performance

- **What v4 cost:** first load went from 119 KB to 121 KB gzipped, and everything saved for offline from 1,854 KB to 2,198 KB. Blueprints, figures, the teacher's screen and Word export are each their own chunks, so the first screen pays almost nothing for them.

- **The service worker precaches everything,** including every data chunk, simulator
  and font: about 3.3 MB, or 1.2 MB compressed. After one visit the whole app works
  offline, which the offline test checks by opening every formula with the network off.
- **Updates ask first.** A new version waits until "Update now" is pressed, because
  reloading in the middle of a practice session would lose it.
- **GSAP loads after first paint.** Motion is decoration, so the first screen never
  waits for it. Until it arrives things just appear. This removed about 27 KB (gzip)
  from the first load.
- **MiniSearch loads only inside the search worker,** and the palette's own code loads
  when the browser is idle. Together with GSAP, first-load JavaScript went from about
  126 KB to about 92 KB gzip, and React DOM is most of what remains.
  `reports/bundle-sizes.md` has the full table.
- **iPhone splash screens are light only.** Dark versions would double the 10 images
  for a screen shown for a moment. They aren't precached, since iOS reads them once at
  install time.
- **Status bar style is `default`.** The alternative, `black-translucent`, uses white
  text, which would vanish against the paper theme.
- **Lighthouse has no PWA category any more** (removed in version 12), so the
  "installable" check uses the browser's own `Page.getInstallabilityErrors` in a real
  profile. It was run in Edge. **I could not test on a real Android phone or iPhone,**
  so Add to Home Screen itself is checked only by those signals and the tags.
- **Performance is measured with compression on.** `vite preview` sends files
  uncompressed, which a real host would not, so `scripts/lib/static-server.mjs` gzips
  them for Lighthouse. Vercel and GitHub Pages compress by default, though GitHub
  Pages uses a shorter cache lifetime than this server does.

## Audit and polish

- **The audit and polish were done by hand, once.** `impeccable` couldn't be installed,
  so its `/audit` and `/polish` commands and its detector never ran. I followed its
  written instructions and wrote my own checks for what the detector looks for. You
  asked for a pass at the end of the UI phase and another at the very end. **Only the
  final pass happened.** During the UI phase I only followed its design rules while
  building. `reports/impeccable-audit.md` has the findings and scores. I scored my own
  work, so install the real tool (commands above) if you want an independent check.
- **List reveals stayed, against one motion guideline.** Emil Kowalski's guidance says
  not to animate what you see constantly, and I briefly removed them on that basis.
  Your brief asks for them by name, so they're back: first 10 rows only, and never
  after a keyboard action.
- **The interpreter and parser are split across files.** `interp.ts` had reached 1,074
  lines. A few files are still just over 400 lines, such as the Java standard library
  and the sample programs. Each does one job, so I left them.
- **Long formula names wrap to three lines at 1440 px.** The contents and work columns
  share that screen. I kept the room for the formulas, since they are the content.

## What could not be tested

- **Word files in Word itself.** Tests open the .docx as a zip and read its XML. Whether Word lays it out well hasn't been seen.

- **Real phones.** Android and iPhone behaviour was checked by emulating touch and
  screen size in Edge, plus the install signals and iOS tags. Nobody has actually
  tapped Add to Home Screen on a device.
- **Other browsers.** Everything ran in Edge, which shares Chrome's engine. Safari and
  Firefox were not run.
- **A screen reader.** axe and the keyboard run pass, but no one has listened to it with
  VoiceOver or NVDA.
- **The GitHub Pages workflow.** It can only run on GitHub. I tested what it does, from
  a fresh clone on this machine: install, test, build, and serving that build from a
  sub-path. The workflow file itself hasn't run.

## v5 fixes

- **Task 1, stacks and queues:** confirmed not in the 2028 syllabus. The 6 formulas left in the book moved to `archive/removed-formulas.json`, with the reason. Papers' questions on them now count as out of syllabus, not as uncovered.
  A test scans the formula book, bank, blueprints, samples and syllabus map for them. A call stack is fine, as that's how a program runs.

- **Task 4, the tracer now does inheritance and interfaces:** `extends`, `super`, `this(...)`, overriding, abstract classes, `interface`, `instanceof` and class casts. `src/java/classes.ts` holds the class relations, and the checks javac makes.
  It follows Java on the subtle points: overloads and fields go by the type as written, overrides by the runtime class, field initializers run after `super()`. The test programs give identical output on a real JDK, and 27 of the 29 refused programs are refused by javac too: one is a run-time ClassCastException, and javac 26 has relaxed the rule on code before `super()`, which the tracer keeps, as ISC teaches it.

- **Task 3, assertion and reason:** a pair is now built from one concept node: a statement and its false version, why it's true and a false explanation, and something else true of it that doesn't explain it. So all four outcomes stay correct, and a true reason that doesn't explain is still about the same thing.
  452 nodes were written fresh, replacing random pairs of facts. The old way could pair a statement about double bonds with one about water's dipole. A test generates 1,000 per blueprint.

- **Task 5, figures in papers:** an "Include diagrams" switch on both screens, on by default and remembered apart. Figures are numbered across the paper, and the question refers to its number. With the switch off, a question that points at its figure keeps it, with a note: it would make no sense without it.
  Answer keys can have their own figure, such as a completed ray diagram, which never appears in the question. Word files get them as PNGs at three times their size, with alt text. In a paper, a simulator's button only appears after marking.

- **Task 7, fewer questions than asked: the cause.** A test of 11,358 narrow filter choices found 8,421 fell short. Three reasons: every "Which of these statements is correct?" counted as the same question, as only the words were compared, so one was allowed per paper. A subtopic with few facts simply ran out, and nothing looked further. And nothing said so until after generating.
  Now the order is: more instances, then the other source if the slider allows, then related subtopics in the chosen chapters, labelled. What can't be met is said before generating, and an option that gives nothing is greyed out with the reason. A mock paper and a practice session are never short.
- **"Never the same fact twice" wins over "the same fact in another format".** Task 7's second step and Task 6's rule pull against each other. A repeated fact is worse than a question from a related subtopic, so facts stay unique, and each question knows which facts it tests. A count that truly can't be met is refused before generating.

- **Task 8, derivations:** a library in `src/data/derivations/`, written from the syllabus's "derive" lines. Each has its assumptions, steps with marks, a result, and where it helps, a figure, a mistake to find, and fresh values for "hence calculate". A bank question asks each one, so they're there at 0%, and blueprints ask it the other ways.
  Most results are checked by mathjs at random values, and with units. What can't be is listed in `reports/derivations.md`. Mock papers give derivations the share they have in the real papers at each mark value. A step left unticked comes back alone in review, as "write the missing step".

- **Task 6, fresher facts:** 2,453 facts became 6,724, written from the syllabus wording, not the papers, with links (same, cause, contrast) that make linked assertion–reason and "distinguish" questions. A history in IndexedDB keeps each fact away for 7 days (a setting), unless spaced repetition has it due; numericals without facts are remembered by blueprint.
  When everything's resting, the least recently seen come back, with a note, so a paper is never short. Linked teacher papers stay reproducible, so they ignore the history. The history isn't in the progress backup: it's per device. New facts count as reviewed only once Task 2 checks their blueprint.

- **Task 2, labelling:** each class has a review file, `src/data/blueprints/reviews/`, with each blueprint's date and note, applied when the class loads. A flagged one counts as not reviewed and stays in use. A generated question from an unreviewed blueprint says "Not yet reviewed" beside "Generated", on screen, in print and in Word.
  "Only reviewed questions" is off by default on both screens. A mock paper is never short, so if nothing reviewed fits a place, an unreviewed one fills it, marked, and the paper says so. For a teacher, it narrows the counts shown before generating, as any filter does. There are 2,211 blueprints now, not 1,484.
- **Review batch 1** (CS XII Boolean algebra, Chemistry XII solutions; 41 blueprints, 11 fixed): every fact, and two samples of each blueprint, read. Arithmetic, K-maps and truth tables were right; the problems were repeats, "also true" reasons that in fact explained the assertion, and an unrealistic drip.
  Kept as is: azeotropes, though not named in the syllabus, as non-ideal solutions are, and they're what a teacher would teach with them.
- **Review batch 2** (Maths XII applications of derivatives, Physics XII moving charges; 46 blueprints, 14 fixed). The main find was general: 38 of the 51 "long answer" facts repeat a derivation in the library, as a different fact, so a paper could ask the same derivation twice. They now share the library's fact, matched by the derivation's own pattern, in the same topic.
  Kept: the solenoid derivation by Ampère's law. The syllabus summary says "only qualitative", but its detailed list says to apply the law to a solenoid, and the papers ask it.
- **Review batch 3** (Maths XII probability, CS XII methods, Physics XII a.c.; 58 blueprints, 13 fixed). Binomial distribution isn't in the 2028 Maths syllabus, which stops at a random variable's mean, so its recall and assertion–reason items went; "exactly r successes" stays, worked from independent trials and counting. Q factor, Curie temperature and the B–H loop are in the detailed Physics syllabus, though not its summary, so they stay.
  General: a "distinguish" pair made from two definitions now shares the fact of a written comparison of the same pair, matched by name, so a paper doesn't ask it twice.
- **Review batch 4** (Chemistry XII kinetics, Physics XII ray optics; 49 blueprints, 14 fixed). Scattering of light isn't in the 2028 Physics syllabus, so the blue sky and red sunset went. Two general bugs: a choice of three numbers, like `T: [30, 45, 60]`, is read as a range with a step, so eight blueprints always used one value, and the DSL now refuses such a range; and answers were rounded from binary floating point, so 0.001155 showed as 0.00115. Rounding is now half up, from the decimal digits.
  The lens magnification used the mirror's m = −v/u, so the solver has the book's m = v/u for lenses.
- **Review batch 5** (Maths XI trigonometry, Maths XII integrals, Physics XII cells and bridges; 47 blueprints, 6 fixed). These topics were sound: every standard integral, identity and value checks out. Kept: heights and distances in one Class XI CBQ, as it applies the definition of tan, which is in the syllabus.
  Fixed: near-repeats, an 8 V car battery, and working printed as "+ 0x² + 1x".
- **Review batch 6** (Chemistry XII coordination compounds, haloalkanes, alcohols; 58 blueprints, 12 fixed). All three are in the syllabus as written, including Swarts, Finkelstein and Wurtz. The alcohols' chemistry is "of primary alcohols only", but telling primary, secondary and tertiary apart is listed, so oxidation and the Lucas test stay as tests.
  The naming MCQ's distractors are now built from slips a student makes, not other complexes' names.
- **Review batch 7** (Maths XII vectors, Physics XII potential and capacitance; 42 blueprints, 11 fixed). A wrong formula: the dielectric numerical used the n-plate capacitor formula with n = K, so its answers were too small. The solver now has C = Kε₀A/d from the book.
  The syllabus says the parallel plate capacitance and energy stored are "No derivation, formulae only", though its detailed list says "obtain". The explicit note wins, as in Task 8, so those two derivations were replaced.
- **Review batch 8** (Physics XII conduction, semiconductor diodes; 42 blueprints, 12 fixed, 1 flagged). Logic gates aren't in the 2028 Physics syllabus, so their facts went, and `p12-9b-gates` is flagged for you rather than deleted: it stays in use, marked "Not yet reviewed". Flags have their own table in the report.
  Also: no bridge rectifier, which the syllabus leaves out; mains supplies of 220 to 240 V.
- **Review batch 9** (Physics XII wave optics, dual nature; 44 blueprints, 14 fixed, 1 flagged). Polarisation isn't in the 2028 Wave Optics syllabus, only named under Dual Nature as evidence of waves, so its facts went, and `p12-6c-malus` is flagged.
  The fringe width in water was worked by applying λ/n to a width; it now gives the slits and screen and uses β = λD/d with the wavelength in water.
- **Review batch 10** (Chemistry XII transition elements, Physics XII charges and fields; 42 blueprints, 7 fixed). A wrong answer: "two equal charges" was worked with a second charge the question didn't give. It now states that charge. The transition elements were sound throughout.
  Repeats were the rest: the same fact twice in a topic, which a paper could ask twice.
- **Review batch 11** (Physics XII nuclei, Maths XII 3-D geometry, CS XII binary trees; 46 blueprints, 18 fixed, 9 flagged). Radioactivity isn't in the 2028 syllabus, and an earlier version already asked you whether to keep it (`reports/syllabus-review.md`, item 1). So nothing is deleted: its facts left the shared pools, and its 9 blueprints are flagged, including 7 that Task 8 counted as reviewed.
  CS binary trees: the syllabus lists the terms and three traversals only, so search trees and full and complete trees went.
- **Review batch 12** (Chemistry XII conductance, Maths XII relations and functions, Physics XII atoms; 51 blueprints, 12 fixed). One question was wrong as worded: a single hydrogen atom gives at most n − 1 lines; the n(n − 1)/2 answer is for a sample. Electroplating now pairs each metal with its real ion.
  Open syllabus questions in `reports/syllabus-review.md` (radioactivity, polarisation, binomial): questions follow the 2028 syllabus, and blueprints wholly on such topics are flagged, not deleted. The formula book is left for you.
- **Review batch 13** (Chemistry XII cells, Maths XII determinants and differential equations; 50 blueprints, 11 fixed). No errors of fact; every worked answer checks by hand. The fixes were presentation ("1x²", "(dy/dx)¹"), a repeated CBQ, and repeated or arguable facts.
  Coefficients of 1 and terms of 0 are a recurring kind of slip, now fixed wherever a batch has met them.
- **Review batch 14** (Chemistry XII aldehydes and ketones, CS XI statements and scope, Maths XII inverse trigonometry; 48 blueprints, 9 fixed). Chemistry keeps to the syllabus's named reactions, so Gattermann–Koch, Friedel–Crafts acylation and acetals went. A Java line had a Unicode minus that wouldn't compile; a scan found no others.
  The programs' outputs, every inverse-trig value, and the iodoform and aldol equations all check out.
- **Review batch 15** (Chemistry XII phenols, Maths XII matrices and continuity; 41 blueprints, 7 fixed). Rolle's theorem and the mean value theorem aren't in the 2028 Calculus unit, so they left the shared pools, as with the other open questions in `reports/syllabus-review.md`. No blueprint was wholly about them.
  Matrices and differentiation were right throughout; Phenols had facts said twice.
- **Review batch 16** (Physics XII optical instruments, CS XII logic gates and arrays; 43 blueprints, 10 fixed). The eye's accommodation isn't in the Optical Instruments syllabus. Repeats were the main problem in Physics.
  CS was sound: every gate count, address and program output checks. "A AND gate" now reads "an AND gate", in Class XI too.
- **Review batch 17** (Physics XII EM waves, Chemistry XII K₂Cr₂O₇/KMnO₄ and amines; 46 blueprints, 10 fixed). Name-it answers now say "Kolbe's reaction", "esterification" and "the Sandmeyer reaction", and keep the capital in N-phenylethanamide.
  Most problems were facts said twice across a topic's blueprints; the chemistry itself was right.
- **Review batch 18** (CS XII propositional logic, Maths XI relations and functions, Maths XII areas and linear programming; 43 blueprints, 21 fixed, 1 flagged). LP corner sets are now always convex, and the word problem has realistic profits.
  One-one proofs are Class XII syllabus, so the Class XI one is flagged, not removed. Repeats across a topic's recall, truths and AR were the main problem.
- **Review batch 19** (Physics XII semiconductors, CS XI variables and expressions, Chemistry XII proteins; 43 blueprints, 15 fixed). Two topics had pairs of AR nodes asking the same thing. A recall with a 2024 board MCQ's exact options was reworded.
  Java expressions in prose now use the ASCII minus, as in code. The physics, chemistry and Java facts themselves were right.
- **Review batch 20** (Physics XII magnetism and EMI, Chemistry XII haloarenes; 49 blueprints, 21 fixed). The most repetitive topics so far, so many pool entries were removed, not replaced. Haloarenes got two directive-influence facts to stay at its 42.
  Wurtz–Fittig stays as a pool fact: the 2023 paper asked it, and the 2028 wording ("basic idea") doesn't clearly drop it.
- **Review batch 21** (CS XII adders and complexity, Chemistry XI ionic equilibrium, Chemistry XII diazonium salts; 48 blueprints, 19 fixed). Generated values are now cleaned to 12 figures before the solver reads them, so float noise no longer sets an answer's precision. The solver also brackets a value in standard form before a power.
  Both fixes are shared code, so they apply to every numerical, the solver screen included; tests/unit/solver-display.test.ts covers them.
- **Review batch 22** (CS XI numbers, objects and methods, Chemistry XII nucleic acids; 46 blueprints, 19 fixed). 2's complement stays in CS XI 1a: the 2028 wording names subtraction in other bases, and complements are how it is taught.
  Bisection stays in Methods, which names "finding roots of algebraic equations". The CS answers themselves (conversions, sums, outputs) all checked.
- **Review batch 23** (Chemistry XII ethers and carbohydrates, CS XI types and casting; 40 blueprints, 18 fixed). The casting MCQ now uses a negative value, so truncation and Math.floor give different answers.
  Duplicate AR nodes were again the main problem, with three pairs removed.
- **Review batch 24** (Maths XI sets and conics, CS XII inheritance; 46 blueprints, 13 fixed). AR statements were repeated word for word as truths in all three topics. Every conic, set and Java answer checked.
  Interfaces aren't in the Inheritance syllabus, so an "also true" line about them was replaced.
- **Review batch 25** (CS XII strings, recursion and interfaces, CS XI propositional logic; 47 blueprints, 21 fixed). The Class XI lift question asked about gates, which are 3b, so it now asks which connective; its id is unchanged.
  Interfaces' new facts follow the syllabus's one stated emphasis: the construct interface against a class's interface in the wider sense.
- **Review batch 26** (Physics XI waves, Chemistry XI volumetric analysis and isomerism, Chemistry XII carboxylic acids; 45 blueprints, 17 fixed). The Doppler effect left the Waves pool: the 2028 unit ends at beats, and no blueprint was wholly about it.
  The dilution numerical now asks for the volume to dilute to, which is what its answer gives.
- **Review batch 27** (Chemistry XII kinetics, cyanides and vitamins, Maths XI lines and probability; 40 blueprints, 20 fixed). Small topics often had AR nodes that repeated their only reasons. Several had just three truths, giving three-option MCQs, so facts were added.
  Coordinates in Maths questions are now in maths mode, so negative values show a proper minus sign.
- **Review batch 28** (Chemistry corrosion and moles, Maths XI P&C and circles, CS XI encodings; 43 blueprints, 17 fixed, 1 flagged). This corrects batch 22: the 2028 XI Encodings wording dropped integer encodings, so 2's complement is probably out. The complements question is flagged, and section A now subtracts in binary.
  The complement facts in the 2a pool stay until the user decides. The moles numerical now rounds its derived amount to 3 figures before use.
- **Review batch 29** (Physics XI work and energy, Chemistry XI quantum numbers, Maths XI sequences, CS XI files; 42 blueprints, 11 fixed). The second savings question became seats in a hall, so two of the same story can't share a paper.
  Thin topics got the definitions and truths they lacked.
- **Review batch 30** (six small Class XI topics; 47 blueprints, 21 fixed). The Class XI gate MCQ had only the options 0 and 1. It now asks for a whole output column, with four options.
  In small topics, AR nodes were again often a reason word for word, so new facts were written in their place.
- **Review batch 31** (Physics XI motion, Chemistry XI bonding and thermodynamics, Chemistry XII tests; 40 blueprints, 15 fixed). Four shared generator fixes: a carried value is rounded to 3 figures, a part can keep only its positive root, a count can be shown exactly, and question numbers use a true minus (not in CS, where values are what Java prints).
  A conics pair removed in batch 24 left a ten-question paper short, which check.sh didn't run; it now runs the paper-size test too. Covered in tests/unit/solver-display.test.ts.
- **Review batch 32** (Physics XI Newton's laws, Chemistry XI redox, CS XI arrays, Python and ethics; 48 blueprints, 8 fixed). A gun's recoil used the embedded-bullet formula; a new registry entry works it from conservation of momentum.
  Four topics had three-option truth MCQs, so each gained a fourth truth, and AR nodes that copied reasons were rewritten.
- **Review batch 33** (Maths XI complex numbers, 3D and statistics, Chemistry XI atoms and periodic trends, Chemistry XII titrations; 45 blueprints, 17 fixed). Complex answers printed “+ −4/13 i” and “1i”, 3D points printed “(2,-2,-3)”, and a variance printed 16 digits; all three now read as a teacher would write them.
  Argon was dropped as a “smaller than Cl⁻” option, since its radius is a van der Waals radius and the comparison isn’t safe.
- **Review batch 34** (Maths XI binomial, Physics XI projectiles, solids, surface tension and thermodynamics; 45 blueprints, 11 fixed). Stress now has its own σ = F/A entry rather than borrowing pressure’s P, and binomial questions no longer print x¹ or (1x).
  Entropy left the truths as it isn’t safely in the syllabus; silly distractors and copied AR nodes were replaced.
- **Review batch 35** (Physics XI measurement, dimensions, centre of mass and gravity, Chemistry XI laws and equilibrium, CS XI input; 40 blueprints, 10 fixed). g at a height of hundreds of kilometres now uses the exact formula, as h is not small against R; a new registry entry holds it.
  Silly distractors (a ring’s “one end”) and AR nodes that named a law as its own reason were replaced.
- **Review batch 36** (Physics XI oscillations, Chemistry XI organic basics and titration, Chemistry XII polyhalogens, CS XII strings; 40 blueprints, 12 fixed). A spring’s greatest speed no longer leans on an unexplained ω; a new registry entry works it from A, k and m.
  An output question’s explanation now matches its code in every form, and truths that repeated AR nodes were replaced.
- **Review batch 37** (Physics XI rotation, satellites, fluids, heat and kinetic theory; 47 blueprints, 14 fixed). A thin ring used a disc’s formula, so every answer was half what it should be; it now uses I = MR².
  Mixing water is answered in °C, an ideal gas’s pressure in pascals, and a one-step rms speed is worth 2 marks.
- **Review batch 38** (Practical chemistry, Chemistry XI first law, alkynes and aromatics; 41 blueprints, 10 fixed). A formula now prints −PΔV rather than (−P)ΔV, and a term starting with a minus sign gets brackets after + or −.
  This batch’s practical chemistry was mostly right; three-option MCQs and copied AR nodes were the main faults.
- **Review batch 39** (Physics XI friction, circular motion, collisions and instruments, CS lists, tuples and OOP; 46 blueprints, 14 fixed). A collision question asked for the reduced mass, out of syllabus and off the story; it now asks for the kinetic energy lost.
  Method names keep their small letter in “distinguish” answers, and copied AR nodes were replaced.
- **Review batch 40** (Physics XI torque, Physics XII ray optics practicals; 16 blueprints, 4 fixed). The last batch: AR nodes and a truth that repeated a recall or reason were rewritten, and the numericals were right.
  All blueprints have now been read; the common mistakes are listed in reports/question-quality.md.
- **Three browser tests corrected at the end of the review.** They depended on chance or timing: a random paper’s line count, a figure still loading, and a seed that happened to have a simulator question.
  The app didn’t change for these. Each now checks the same behaviour without relying on luck, and the complete run passes.
- **Printed rows use a float, not a two-column grid.** A long formula ran over its name and note, because a grid column can't widen for one row. Now the name and note drop below it when there's too little room.
  This uses CSS only, so it adapts to any paper size. A scan of all 8,030 rows at A4 width found no overlap and nothing past the row's edge; 1,441 rows have the description underneath.

## v6: a bigger, more varied supply

- **Task 0, what the targets add up to.** `tests/unit/supply-report.test.ts` measures every subtopic. 152 subtopics and 704 bank questions: the 40 and 80 target is 7,600 questions, but "at least 10 for each subtopic, format and difficulty" is 33,780, and the stress test's 40 at 0% is 135,120. Hand-written and read one by one, that isn't possible in a run, so the bank has three layers, and every report counts them apart (see Task 3B).
- **Task 1, a variety engine.** `src/data/blueprints/variety/engine.ts` asks up to 15 different things of each numerical situation: each unknown in turn, other units, a table, a trend, which graph, a factor, a ratio, a percentage, a gradient, the largest of three, a ranking, a unit mistake to find, an order of magnitude, standard form, a maximum error, a case set and a chain. Every answer comes from the solver.
  The first version drew from the solver's generic ranges, and reading it showed correct arithmetic in absurd questions: a 12 kg body carrying a charge in a "scrapyard electromagnet", with a path 10⁷ m across. So values now come from the numericals v5 reviewed, through `NUM_SOURCES`, keeping their units and limits. Maths keeps the registry's ranges, as it has no physical sizes.
- **Settings are matched to what they suit.** Each setting has a pattern tested against the entry's quantities, so an MRI coil only reaches formulas with turns or a coil. It's still a sentence put in front of a formula, not a story written for it, so the deepest real-world questions are the hand-written ones.
- **Rotation.** `pickGenerated` now takes the format furthest behind its share in the papers, then the way of asking used least, and rejects a structure seen in the last 10 questions or a setting seen in the last 3. `FORMAT_SHARE` comes from the counts in `reports/question-analysis.md`. Without that share, the engine's many blueprints would have turned every mixed set into numericals.
- **Task 2, new formats from the same facts.** Which statement is true or incorrect, a student's false statement to correct, complete the statement, complete the table, match the columns in all four subjects, and new kinds of fact for arranging in order, odd one out, and predict and explain. In Computer Science, output after a change, tracing, counting, a missing line, and expression, table and circuit conversions, all from running the code or an exact truth table.

- **Task 3B, the bank's three layers.** `written` is new questions written by hand, in `src/practice/bank/written/`. `facts` is each reviewed fact in its own words as a fixed question, in `from-facts.ts`, with the generator's fact names so a paper can't ask one twice either way. `compiled` is instances frozen from reviewed blueprints by `tests/unit/bank-compile.test.ts`, for what facts can't give. A frozen numerical keeps its route through the solver, so the solver still answers it. Every item has an `origin`, and reports count them apart.
  **This is a call you may want to overrule.** You asked for a bank "written as an experienced examiner would". The compiled layer is frozen template output, checked by machine. It meets "not produced by templates at runtime" and your definition of reviewed for numericals, but a template wrote it. I used it because filling the filters at 0% otherwise needs tens of thousands of questions written by hand. To drop it, filter `origin === 'compiled'` in `chapterFiles`' results.
- **Data is one file per chapter,** lazy-loaded through `loadBankUnits`. A choice narrowed to some chapters only fetches those. A mock paper still fetches its whole class.
- **Stems, not options, make a compiled MCQ distinct.** A trend question with new wrong options is the same question to a student. And where a table holds the data, the table counts: "Use the table" with other numbers is a new question.
- **Two bugs from before v6, found this way.** A hand-worked answer with a unit, such as 12.09 eV, was marked wrong even when right, because the marker looked for a solver entry to get the unit's dimension. It now reads the unit itself. And a mock paper worked out its bank pool before the generated questions were picked, so a fact could appear twice.
- **Vitest's file cache is off.** It kept a glob's old file list, which hid the whole compiled bank from the tests with no error.

- **Mathematics doesn't use the engine.** It was built and then switched off after reading its output. 236 hand-written blueprints with exact arithmetic take its place in `variety/maths.ts`.
- **Settings have no meaning for many topics.** Integration by parts has no sport version, so Mathematics and Computer Science aren't held to the "8 kinds of setting" target. Physics and Chemistry are, and some topics still miss it: see `reports/supply-after.md`.
- **A question names its situation.** "Situation: Half-life, zero order." is a little artificial, and gives some help. Without it, a bare quantity can be truly ambiguous, and a correct answer can't be told from a wrong one.
- **A format and difficulty that don't go together aren't a combination.** A hard one-line answer or an easy long answer isn't asked for by the stress test. `FITS` in `tests/unit/filter-stress.test.ts` lists them.
- **The stress test ratchets.** It can't pass as written, since most theory combinations don't have 10 questions. So capacity for every combination is measured each run, a sample of real requests is built, and `stress-allowed.json` holds the shortfalls, which may only fall. Rerunning with `STRESS_REPORT=1` resets that file, so treat a rise in it as a regression.
- **Theory is limited by "never the same fact twice".** A fact can be asked five ways, but it fills one place in a set. So a request for 40 reasons on one subtopic needs 40 reason facts, and only writing more can give that.
- **Tests got a little lighter per engine blueprint.** Each gets 30 instances rather than 1,000 in `blueprints.test.ts` and 12 in `physics-visuals.test.ts`, since they share one code path. `BLUEPRINT_INSTANCES=1000` still asks for them all. The full unit run stays near 90 seconds.
- **What v6 costs:** first load from 276 KB to 280 KB gzipped, and everything saved for offline from 2.4 MB to 4.0 MB gzipped.
- **Batch 4 closes the 40 and 80 target by count, but mostly not by hand.** Counting all layers, 152 of 152 subtopics now reach it. Counting only hand-written questions, 7 do, since Batch 4 aimed at the 23 subtopics that were furthest behind, not at the top of the hand-written count.
- **A mock paper's picks follow the papers' mix of formats.** `draw` ordered the pool by format, then picked unit by unit, which lost that order. Section A of one Physics XII paper fell under three choice questions. Each pick now takes the format furthest behind its share, and `tests/unit/freshness.test.ts` holds the floor.
- **Not merged, because v6 isn't done.** The prompt says to merge when the targets are met. These still aren't: 10 questions in every subtopic × format × difficulty, 34 shortfalls in Task 1, and the stress test's full requests. See `reports/supply-after.md`. It's all on `v6-question-supply`, tested, and resumes from the batch table in `reports/question-quality.md`.
- **Compiled bank questions are marked Generated.** They're frozen from blueprints and weren't read one by one, so they carry the label, the margin and the "may contain mistakes" note, on screen, in print, in Word and in the mistakes list. Only hand-written and fact-based bank questions stay unmarked. This replaces Task 3B's "bank questions aren't marked", at the owner's request. The rule is `isMarkedGenerated`.
- **Compiled questions count as generated for the slider, everywhere.** In unit practice, mock papers and the teacher generator, 0% uses only hand-written and fact-based questions, so "Every question will come from the bank" is true, and the percentage above 0% counts compiled questions. On the generated side, a fresh blueprint pick comes first and compiled questions make up what's short, since each is a frozen copy of a blueprint's output. This replaces the three layers all being "the bank" for the 40 and 80 target's purposes at 0%: `reports/supply-after.md` now counts what 0% has separately.
- **0% stays 0%.** The fallbacks that kept a paper from ever being short could add generated questions whatever the slider said. At 0%, a mock paper or teacher paper that can't be filled now says so beforehand and suggests raising the slider. Questions due for review or retried from the mistakes list still come back whatever the slider says, as they've already been seen.
- **The stress test's allowance was reset for this.** Moving compiled questions off the 0% side lowered what 0% can fill by definition, so `stress-allowed.json` rose once, in this commit, and it can only fall from here.
- **Hand-worked Mathematics numericals are written as marked answers, and computed twice.** They're self-marked against marking points, as a written paper is, with `format: 'numerical'` so the filter finds them. `tests/unit/written-answers.test.ts` works each answer out separately, and fails if a hand-written Mathematics numerical has no check. About 10 per subtopic fills a request by subtopic at 0%, but not by subtopic and difficulty together, which would take about three times as many.
- **A solver's answer isn't proof of a right question.** It computes whatever a question feeds it, so a question wired to the wrong quantities gives a confident wrong answer. Written Physics numericals are therefore worked out a second time from the physics, in `tests/unit/written-answers.test.ts`, which fails on any new one without a check.

## v6, continued: balanced types, real papers, different papers

- **The balanced-supply target is much larger than a run can write.** Measured at the start: 1,438 subtopic × type cells fit, 21 met 15 questions with 5 hand-written, and reaching it needs 6,405 more hand-written questions and 17,616 more different questions in all. So the work goes most-asked topics first, and `reports/type-matrix-after.md` says what's left. Which types fit which subtopics is a judgement, written in `tests/unit/lib/type-fit.ts`.
- **Hand-written is counted strictly.** A fact-based question doesn't count towards the 5, and a compiled one doesn't either. "Total" counts each fact once, as a paper would.
- **Mock and teacher papers now share one builder,** `src/practice/bank/compose.ts`. It takes each section's mix of types, figures and competency questions from the real papers, gives marks to units as the syllabus does across the whole paper, and picks topics in proportion to how often they're asked. A teacher's paper used to take none of this into account.
- **The targets come from recent papers only,** 2025 to 2027, by `scripts/private/paper-structure.mjs`, which writes counts to `paper-targets.json` and no wording. An older paper has a different shape.
- **A rare type is drawn, not rounded.** A section gets each type's whole share, and leftover places are drawn in proportion. A type worth 0.45 of a question turns up in some papers and not others, so its share over many papers comes out right, where rounding would never set it.
- **The Class XII Mathematics shape is no longer a guess.** The 2027 specimen prints no class, but its calculus, vectors and linear programming make it the Class XII paper, and it has the 20, 7, 7, 5 shape.
- **Internal choices are in.** Two each in B, C and D for Physics and Chemistry, three each for Mathematics, and one in Part II Section A for Computer Science, from the 2027 specimens. Only the one answered is marked. Choosing none means the first is marked, as a blank. A teacher can remove a choice, and Regenerate replaces a question with its alternative. An alternative stays in its question's unit where it can, and its marks count once.
- **"Competency" means what the specimens tag as apply, analyse or evaluate.** The app has no such tag, so it's worked out: the formats that can't be answered from memory, or anything tagged CBQ-style, or difficulty 3. That's a stand-in, and the report says so. Board papers print no tags, so the real figure comes from the specimens.
- **A real 5-mark question with short parts is a long answer here,** as the app files by the whole question. The 10-mark Boolean question is too.
- **Questions use their real structure for variety first.** The picker looks for a structure not yet in the paper in every format before it repeats one in the wanted format. A paper's mix gives way before a repeated question does. This is why Chemistry XI's mix at 100% is low: it has few long blueprints.
- **The 35% for Mathematics XII at 0%.** That figure was measured at Batch 4, when compiled questions still counted at 0%. Moving them to the generated side, and Batch 5's numericals, had already brought it to 0%. But a structure for a hand-written question is its own id, so that measure can't see two questions asking the same thing of different functions. `tests/unit/freshness.test.ts` now measures that too, as the same wording with numbers and formulas removed, along with a student's fifth paper in a row, and two papers with no history at all. For Mathematics XII at 0% the first two are 0%. With no history it's about 21%, as the seeds only shuffle one pool. `tests/unit/overlap-allowed.json` stops any of these rising.
- **Internal choices need more long questions.** Each OR takes a second question from the same pool, so Chemistry XI and Computer Science started to repeat at 0%. Batch 7 went first for that reason, out of the order of the rest.
- **`structures.spec.ts:74`.** It failed in 14 of 48 runs under load and never when run alone. The drawing library loads on first need, which can take over the 5 seconds a browser test waits by default, so it was the test and not the app. The whole file now waits 30 seconds, and it also read two rows in two steps, while the list could be replacing them, so it now reads one row at one moment. 48 of 48 pass under the same load.
- **The filter stress ratchet rises when a format arrives.** A subtopic's first long answer adds that format's combinations, all of them short at first. So the number can rise while the supply only grows, and `stress-allowed.json` is reset by batches that add a format to a subtopic.
- **New figures: a general sketch.** The figures so far were mostly Physics. A `sketch` is a list of lines, boxes, curves and labels, with its own text alternative, so Chemistry apparatus, Mathematics graphs and Computer Science circuits can be drawn, printed and exported to Word in the same way.
- **The slider holds over the whole paper, not section by section.** Rounding each section's share on its own let halves pile up, and a place that wanted a generated question but found none took a bank one with no way to catch up. Now each place is drawn against what the paper still needs, aimed at the number the slider's message gives. Between 0% and 100% the sections of longest questions fill first, as they have the fewest generated questions, so Section A makes up any shortfall. At 0% and 100% the order is the paper's own, as there's nothing to make up. The 50-paper test checks every paper lands within one question of the message. This was the full browser run's one failure: a Physics XII paper at 50% had 14 or 19 generated, against about 17.
- **"Same asks" counts a program and a choice's options.** A stem such as "Write the output of the following program." or "Which of these statements is correct?" heads many different questions, so two papers looked as if they repeated a question when they didn't. The teacher's set test already counted options for this reason. The true-statement stem also now varies, as the reason and define stems do. The overlap allowances were not re-recorded for this: every class passes against the old ones.
- **Hand-written questions are needed only in the 38 most-asked subtopics.** As asked, the target of 5 hand-written per type now applies to the top quarter of the 152 subtopics by how often the papers ask them, the same "most asked" rule the supply report uses. Every other subtopic needs 15 in all, which generated and fact-based questions can make up. Two subtopics tie at 39 for the 38th place, Physics XII 6b and Chemistry XII 7b; the first in syllabus order is taken. The type matrix marks the 38 with ★, and its "before" figures are worked out again under this rule so the two compare fairly.
- **"Most asked" had stopped working.** The report it reads from now has Windows line endings, and the stray `\r` stopped the subject headings matching, so every subtopic read as asked 0 times and "most asked" became the first quarter in syllabus order. It splits on `\r?\n` now.
- **The filter ratchet compares what can be filled.** It counted the combinations that can't be filled, and that rises whenever a subtopic gets its first question of a new type and difficulty, which is short at first. Now the number that can be filled, per subject, share and count, must not fall below the saved report.
- **Figures are checked by eye as well as by test.** `tests/unit/written-figures.test.tsx` draws every hand-written figure and answer figure, and fails on a broken coordinate, a missing description, or a mark or label outside its frame. It can't see two labels on top of each other or a ray that misses its image, so every new figure was also rendered to a page and looked at. Ray diagrams are worked from real lens distances, which the file notes beside them.
- **A graph's axis can start away from zero.** The graph figure always included zero, so atomic numbers from 21 to 30, or an emf between 1.04 and 1.16 V, sat squashed against one edge. A graph can now give `xFrom` or `yFrom`, and the axis is then drawn along the edge. Existing figures are unchanged.
- **Figure helpers live outside `written/`.** The bank loads every file in `written/` as questions, so `plot`, `graph`, `sketch` and `table` are in `src/practice/bank/figures.ts`.
- **A set's retries start clean, and the last one takes the bank first.** When a teacher's set came up short, the retry kept the blueprints the first try had used, so it had less to choose from than it should. Each retry now starts from where the request began. If it is still short, a last try takes everything the bank can give before any generated question, as the capacity count does; the set then leans on the bank more than the slider asked, but has the number the teacher asked for. Batch 10's new Physics XII distinguish questions showed it: a set of 10 the capacity check allowed came out at 8.
- **Programs don't fit binary trees.** The syllabus marks Computer Science XII 8a "[Conceptual]", so the type matrix no longer counts a program as fitting it.
- **The diode has nothing to derive.** Physics XII 9b's wording lists characteristics, rectifiers and special diodes, all qualitative, so the type matrix no longer counts a derivation as fitting it.
- **Questions found outside the syllabus are reported, not removed, when other parts depend on them.** Physics XII 8b holds written derivations of the radioactive decay law and the half-life, and the derivation library's test names both; Mathematics XII 4a holds one on the scalar triple product. The 2028 syllabus lists neither. Taking them out touches the derivation library and its test, so it is left for a decision.
- **Three hand-written questions per type everywhere else, and no total target.** As asked, the 114 subtopics outside the 38 most-asked now need 3 hand-written questions of every type that fits them; the 38 keep their 5. The target of 15 different questions per type, bank and generator together, is dropped, so the type matrix no longer measures what the generator can add, and runs in seconds. It counts hand-written questions only, compares with `reports/type-matrix-rest-start.json`, the matrix after Batch 11, and lists the work in order of how often the papers ask each subtopic. Within a subtopic, the emptiest kinds are written first: figures, predict, odd one out, long answers, distinguish, match, reason, short answers, then the rest. Each subtopic's new questions are in one file, `written/<subject>-<level>-<unit><topic>-fill.ts`.
- **Logic-gate outlines are shared figure helpers.** AND, OR and NOT were drawn by a helper inside one file; with NAND, NOR, XOR and XNOR added they are in `src/practice/bank/figures.ts`, so every circuit draws its gates the same way.
- **A set's last try takes questions in the order the capacity count does.** A Physics XII 3a set of 10 distinguish questions, all from the bank, came out at 9 although the capacity check counted exactly 10. The earlier tries take questions at random and can use up a fact that a later question needed. If every try is still short, a last one now goes through the bank and then the blueprints in the same order the capacity count does, single-fact questions first, so any count the check allows can be met. The set keeps whichever try came out longest.
- **The tracer test skips model programs that use try … catch.** The interpreter has no parser for try, catch or finally, as it already has none for extends, interfaces, file classes and throws, which the test skips. The errors-and-exceptions programs of Computer Science XI 5b need try … catch, so `tests/unit/bank.test.ts` now skips them too, and they were traced by hand, as the file-handling and inheritance programs were.

## v7: a Python tracer, a real design audit, and a first-time tour

- **Task 1, the Python engine.** Pyodide 314.0.8, pinned exactly, is CPython 3.14.2 in WebAssembly. `src/python/tracer.py` runs a program under `sys.settrace` and records every line, call, return and exception with each frame's variables; the worker and the tests load the same file. Output goes to C-level buffers, and the tracer enforces the program's recursion limit itself, so its own frames never count and `RecursionError` strikes at the same call as in `python file.py`.
  `tests/unit/python-real.test.ts` runs the 23 samples and 86 more programs through the tracer and Python 3.14.6 on this machine, and requires the same output and the same last line of every error. All 109 match.
- **Only the standard library Python needs.** Pyodide's own startup imports about 130 library files, including asyncio; nothing the syllabus uses goes beyond them. The zip is cut to those plus math's and random's neighbours by copying entries unchanged, from 2,419 KB to 888 KB, and the lock file lists no packages, so nothing more can be downloaded.
  A program importing something left out, such as `statistics`, gets Python's own `ModuleNotFoundError`. That's the cost of a download 1.5 MB smaller; `tests/unit/python-stdlib.test.ts` fails if Python ever needs a file that was cut.
- **Task 1, how Python loads.** The page downloads Pyodide's four files itself, once a visit, so the progress bar counts real bytes, and hands them to a module worker as bytes. Before Python starts, the worker loses its network, storage and script-loading APIs, and its fetch hands back only those files; `import js` and `import pyodide` are refused in Python too. Stop ends the worker, and the next run starts a new one from the bytes already downloaded.
  A determined program could still find the worker's JavaScript through the garbage collector's list of objects. It would find no page, network or storage there: the walls that matter are the worker's own.
- **Keep Python for offline use.** The service worker's precache is fixed when the app is built, so it can't hold something a person switches on. The page saves Pyodide in a cache of its own when the setting is on, and deletes it when it's off. The tracer's own page, editor and worker go with it, since they're no use without Python: the service worker serves them from that cache, and refreshes them there after an update.
  So the first load is unchanged: the same 13 files, 75 bytes smaller raw. The default offline download grew by 11 KB gzipped, or 0.2%: the setting and the note shown offline, code the two tracers now share, and the generator's recorded Python runs. Pyodide adds 11.2 MB raw, 4.5 MB gzipped, on first use only. `reports/bundle-sizes.md` has the files.
- **Two small copies, to keep the first load as it was.** `src/python/state.ts` copies the 20-line store helper, and the Python editor its list of type names, because importing the originals made the bundler split them out of the first screen's files. A test holds the type names to the tokeniser's.
- **Task 1, the bank's Python answers.** Every hand-written Python question with an answer Python can check now runs in the tracer, in `tests/unit/python-bank.test.ts`: output questions as they stand, each "expression, value" pair of a match question, each "… gives:" option, the model programs, and 95 programs written for the rest, whose printed lines must appear in the question's own answer. None of the hand-traced answers was wrong, so none changed, and the "traced by hand" notes are gone.
  The Java ones went too. The tracer has run inheritance and interfaces since v5, so the bank test's skip for them was stale, and their 22 model programs now run in it; the 6 with exceptions or files compile and run on a real JDK, where there is one.
- **Task 1, generated Python answers.** A practice page can't run Python without loading Pyodide, so each Python "write the output" blueprint has 100 fixed programs, built from a variant number, and the answers are what the tracer printed for them, recorded in `python-runs.json`. A test runs all 600 again and fails if the record is out of date; the old JavaScript imitations of slicing and list printing are gone.
  The compiled bank's frozen Python questions weren't recompiled: their answers were already right, and the tracer now checks every one.
- **The real-Python comparison skips on another version of Python.** Error messages change between versions, and GitHub's runners have Python 3.12, so `tests/unit/python-real.test.ts` runs only where the local Python is Pyodide's minor version, 3.14, and says so in its title. The deploy's `npm test` would otherwise fail on wording.
- **Task 2, paused for the owner.** The permission system blocked the first remote installer, `npx skills@latest add emilkowalski/skills`, as it did before. As asked, nothing was tried around it, and the other three, being the same kind of command, weren't tried. Task 2 resumes once the four commands in "Tooling" above have been run by hand; Task 3 waits behind it, as the order asks.
- **Task 1, checked.** All 8,027 unit tests pass, with 11 skipped as before, and the build and privacy check pass. The full browser run passed 288 of 289: `lewis.spec.ts:106` failed once and passed 5 times out of 5 when run again. It practises a Chemistry unit until a structure question turns up, and gives up a session at its first question that isn't multiple choice, so it depends on chance; Task 1 changed nothing it touches, and it's left for Task 2's full run to watch.
- **Task 2, the real audit.** With the skills installed by hand, `impeccable`'s `/audit` and its detector ran on a production build, at 375, 768, 1024 and 1440 px, then `/polish` by eye in both themes. 16/20 before and 18/20 after; every finding left is the design working as `DESIGN.md` says: the modal work sheet over the book, the Mathematics chalk colour, and the dashed margin of your own formulas.
  The main fix was the reading measure: `65ch` ran to about 90 characters in Atkinson, so a `--measure` token of 36em now holds every paragraph. The rest were small: checkboxes on a label's first line, the Generated label beside its question number, an icon's lost space, code clear of its pane's edge. `reports/impeccable-audit.md` lists them; `PRODUCT.md` was written by `/impeccable init` first.
- **Task 3, the tour.** A note beside the page, not a layer over it: nothing is dimmed, the app works under it, and Skip tour is always there. It asks for a role first, then 7 steps for a student or 6 for a teacher, who starts at the generator with its sets and Word export. Steps that need a page open it, wait for it to settle, and the tour returns to where it began when it ends.
  Each step points at the real control, the rail's on a laptop and the dock's on a phone, and circles it in the red pen. Focus moves to each step's heading; Escape skips; a step reached from the keyboard appears without fading. It loads when the browser is idle after the first screen, so the first load grew by 456 bytes gzipped, for its mount and the `?` on Today.
- **The tour doesn't open under automation** unless `isc-tour-test` is `on`, because it would sit over every page the other browser tests check. Its own tests turn it on. Lighthouse runs under automation too, so it measures the app without the tour.
- **Tips and empty states.** One-time tips in the solver, the graph plotter and the generator, each brought back from Settings. The empty states already said what to do, such as "Nothing saved yet. Press the star on any formula to keep it here.", so they weren't rewritten.
- **v7, checked.** The build and privacy check pass, all 8,036 unit tests pass with 11 skipped, and the full browser run passed 300 of 301. `update-flow.spec.ts:27` timed out once, at 45 seconds near the end of an 18-minute run, and passed 3 times out of 3 alone at 13 seconds; it waits on a second tab's service worker, so it is timing under load. `lewis.spec.ts:106`, which failed once after Task 1, passed this time.

## v8: transitions everywhere

- **Beyond the old limits, on purpose.** v7's motion was nearly invisible: 200 ms fades, nothing after a key, nothing on a list after its first ten rows. v8 is asked to be noticed, so a page change is now a page turn of 460 ms, sheets ride a spring of 440 ms, and the theme is drawn down over 620 ms, all longer than Emil Kowalski's 300 ms for interface motion. They are the documented exceptions his rule allows (pages, sheets, modals), each seen a handful of times a session, and none delays anything: the page under a turn already takes clicks, and a key skips the motion entirely.
  The identity held: nothing bounces but a star, a slider's thumb and the toast; the page turn is a sheet laid over another, not a slide show; and every movement starts from something the reader did. `DESIGN.md`'s Motion section is rewritten to match.
- **Shadows, only on something lifted.** `DESIGN.md` said no shadows. An open sheet now has one, and the page on top in a phone's page turn has one along its edge while it moves; nothing at rest does. Without them a sheet over a dimmed page reads as a flat panel, and the page turn as two pictures sliding.
- **The Web Animations API, not GSAP, for element motion.** GSAP runs on the main thread, and the moments that need motion most (a page arriving, a sheet opening) are exactly when the main thread is busy drawing. WAAPI and CSS run on the compositor, cost nothing to download, and can be interrupted. GSAP stays for what the brief named it for: the page change where View Transitions are missing, as before, after first paint.
- **Springs as `linear()` curves.** A spring sampled into a CSS `linear()` easing runs on the compositor like any other, with no spring library. Two are enough: one for sheets and the sliding fills (0.1% overshoot, which reads as none) and one that may bounce, for small controls only.
- **View Transitions for pages, with the overlay letting clicks through.** `::view-transition { pointer-events: none }` sends input straight to the new page mid-turn; a test clicks a row while a turn is slowed twenty times. A new page change skips the old turn where it is. Direction comes from numbering history entries, so Back really is back, and going up a level (a breadcrumb) reads as back too.
- **A keyboard action has no page turn, no sheet slide and no staggered working.** The brief says keyboard actions never wait; Emil's rule is stronger, that they never animate. The stricter one is used, with one exception: a right answer's tick is still written on after Enter, since it takes nothing away and is the answer.
- **One entrance per container.** When the page turns, its list rides in with it rather than staggering as well, which would make the reader wait through two entrances. The staggered reveal is kept for lists that arrive on their own (a search, a filter, data that comes after the turn) and for Today's first sight.
- **Sheets open where they rest, then are drawn in.** The first version started them off-screen with `@starting-style`. `showModal()` then focused a dialog below the screen and the browser scrolled the whole document 776 px to reach it, so the page behind jumped. Now the sheet opens in place, which scrolls nothing, and its entrance is a WAAPI animation from its edge. Its content also arrives a frame after the slide starts, so drawing it never delays the slide's first frame.
- **Collapsible sections unroll with `clip-path`.** The brief allows grid rows or `clip-path` for height. A `<details>` can hold several children, which grid rows can't collapse together without new wrappers in six places, so its content unrolls from the top edge and the page below moves at once. Closing is immediate: the browser hides the content before any exit could play.
- **Tooltips stay the browser's.** The app's tooltips are `title` attributes, which can't be styled or animated. Building custom ones only to animate them would add code and a second way of naming a control.
- **The first load: +1.74 KB gzipped.** v7's first load, built byte for byte, is 291,994 bytes gzipped; v8's is 293,774, so +1,780 bytes, within the 2 KB allowed, with the same 13 files. That took three changes: page turns and their stylesheet load just after first paint, like GSAP and Find (a page change before then simply happens); the motion for later pages loads with them (`motion-later.css`, `motion-kit.tsx`); and the motion core travels in the stores' chunk rather than as a fourteenth file (`advancedChunks` in `vite.config.ts`). A browser test now holds the budget. No dependency was added.
- **Tailwind now scans `src/` only.** It had been scanning the whole folder, including the skill folders installed for this work, and generating classes from their text: the first-load CSS had grown by 5 KB gzipped without a line of the app changing. `source('../')` on its import fixes that. The v7 baseline above is measured with the same fix, so the saving isn't counted against the budget.
- **Find opens instantly, and closes with a fade.** As the brief asks. Closing a dialog hands focus back at once, so the fade delays nothing. Its first opening took 390 ms in v7, because Find was only built then; it's now built, closed, once the browser is idle after first paint, so the first opening is about 90 ms and the rest about 8.
- **The sheet's opening stall is left.** At 4× CPU a sheet drops about ten frames as it starts, because opening a native modal `<dialog>` makes the page inert and the browser restyles all of it. v7 dropped twice as many. Removing it means a sheet that isn't a native modal, with its focus trap, Escape and inert page rebuilt by hand, which is more than this brief and a risk to its accessibility. `reports/motion-review.md` has the traces.
- **The palette's results don't animate.** They change with every key typed; a reveal there would be motion after every keystroke.
- **A page turns when the reader turned it.** A press or tap in the last second, or a move through history (Back, Forward, a swipe). A change made by code, such as the tour moving to its next page or a test setting the address, is simply there. A turn holds the old picture for a frame or two while the new page draws, and code that changes the page expects the new one at once; a browser test found that out.
- **A lazy page is waited for, briefly.** When a page's code or data isn't loaded yet, the turn holds the old page for up to 320 ms rather than turning to "Opening". Past that it turns anyway. Once a page has been visited, nothing is waited for.
- **The browser tests run slower: about 25 minutes rather than 18.** Playwright waits for an element to stop moving before it clicks, and rows, questions and sheets now arrive moving. Nothing was turned off for the tests; they exercise the motion as a reader gets it.
- **v8, checked.** The build and privacy check pass, and all 8,036 unit tests pass with 11 skipped, as before. The full browser run passed 310 of 313, including the 13 new motion tests. The three that failed passed twice each when run again, in seconds: two `pwa.spec.ts` tests ran for 40 minutes and 2.4 hours while the machine slept, and `location.spec.ts:162` failed once under the run's load, as it had passed in the run before and 5 times out of 5 alone. The first load is 293,770 bytes gzipped against v7's 291,994, +1.74 KB; everything saved for offline grew by 12 KB gzipped, or 0.25%.

## Python libraries, Part 1: the everyday standard library

- **Eight files, found by importing each module.** Of the twelve modules asked for, seven were already in the cut-down library or built into Pyodide: collections, itertools, string, time, copy, functools and json. The other five need their Python halves: `statistics.py`, `fractions.py`, `decimal.py`, `datetime.py` and `csv.py`, and what those import, `numbers.py`. Their C halves (`_decimal`, `_datetime`, `_csv`, `_statistics`) are compiled into Pyodide, so `_pydecimal` and `_pydatetime` aren't needed. `_strptime.py` and `calendar.py` are there too, for `datetime.strptime`, which a program reading dates will use. They are `EVERYDAY_FILES` in `scripts/lib/pyodide-files.mjs`.
- **56 KB on Python's download, raw or compressed.** The zip went from 893,740 bytes to 950,780, +57,040, or +56,696 gzipped: each file is stored deflated already, so compression can't shrink it further. `statistics.py` is the largest, at 18 KB. They are saved with Python itself, so "Keep Python for offline use" includes them. The first load and the default offline download are byte for byte the same size as master's raw (+2 and −125 bytes gzipped, from hashed names). The tracer's own code grew by 7.2 KB raw, 2.2 KB gzipped: four samples and the display below.
- **No note for them.** They join math and random in the tracer's list of imports a school program uses freely, so a program importing them gets no "beyond the syllabus" note. email, unittest, xml, http, tkinter and sqlite3 are still left out, and the test that says so still passes.
- **Their values read as a student writes them.** On its own a `Fraction` shows `3/4`, a `Decimal` `0.3`, a date `2028-02-14` and a `timedelta` `79 days, 0:00:00`, with the type beside it; inside a list they keep their reprs, as `print()` shows them there. `Counter`, `deque`, `defaultdict`, `OrderedDict` and named tuples are written as their reprs would be, by the tracer itself, so a subclass with a `__repr__` of the program's own is never called. A deque or Counter shared by two names is marked like a list.
- **Each run starts with decimal's usual context.** Pyodide keeps one interpreter for every run, so a program that set `getcontext().prec = 10` changed the next program's decimals. The tracer now puts back the default context before each run, as a new `python` process would have it.
- **Checked against real Python.** `tests/unit/python-stdlib-programs.ts` has an example for each of the twelve modules and one that imports all of them; each runs in the tracer, with no note, and prints exactly what Python 3.14.6 on this machine prints. Four samples use them: class marks with `statistics`, exact fractions, counting letters with `Counter`, and permutations and combinations for a P&C problem.

## Python libraries, Part 2: NumPy, pandas and Matplotlib

- **Pyodide's own builds, fetched when the app is built, never when it runs.** The npm package has no wheels, so `scripts/lib/pyodide-packages.mjs` downloads them from `cdn.jsdelivr.net/pyodide/v314.0.8/full/`, the release address Pyodide's own loader uses; its lock file there is byte for byte the npm package's. Each wheel must match the SHA-256 in that lock file or nothing is saved and the build stops, and each is hashed again whenever the build reads it. They're kept in `node_modules/.cache/pyodide-packages/314.0.8/`, so later builds don't download them, and `npm run packages` fetches them on its own. The app serves them from `pyodide/314.0.8/` like Python's own files.
  The thirteen packages are what Pyodide's lock file says the three need: numpy, pandas, python-dateutil, pytz, six, matplotlib, contourpy, cycler, fonttools, kiwisolver, packaging, pillow and pyparsing. The lock file the worker starts with lists exactly these, with Pyodide's own entries unchanged.
- **Their part of the standard library ships with them, not with Python.** They import 23 modules and 10 packages that the cut-down library leaves out. pyparsing, which Matplotlib reads its settings with, imports `unittest`; Matplotlib's font manager imports `plistlib`, which needs `xml`; `importlib.metadata` needs `email`; NumPy imports `pickle`, `ctypes` and `platform`; pandas imports `zoneinfo`, `urllib.parse` and `uuid`. Putting them in Python's own zip would have grown it for everyone, and broken the promise that a plain program can't import `email` or `unittest`. So they're a zip of their own, 444 KB, that the worker unpacks before the first library. Parts no import reaches are left out: the network half of `urllib`, XML's DOM and SAX, `unittest.mock`, email's writing side, the HTML parser.
  `tests/unit/python-libraries.test.ts` imports every module of the three libraries and their dependencies, 1,167 of them, and fails if one needs a standard library module that isn't there. Only fontTools' command-line tools (`multiprocessing`, `getopt`, `graphlib`), Sphinx's helpers and Matplotlib's Pyodide backend, which needs the blocked `pyodide`, are allowed to fail.
- **Three surprises in installing them, each found by a test.** `zipfile` needs the `cp437` codec to read any wheel's file names, and the core library hasn't got it. Rather than add it there, the extra zip marks its own entries' names as UTF-8, which needs no codec, and brings `cp437` with it. Second, `importlib.metadata` and `encodings.cp437` are submodules of packages in the core zip, where Python looks for them only, so the tracer adds the matching folders of site-packages to those packages' `__path__` once the zip is unpacked. Third, Pyodide calls `importlib.invalidate_caches()` after every install, which needs `importlib.metadata`, so the extra zip has to be unpacked before the first wheel, not alongside it; it isn't a Pyodide package and isn't in the lock file.
- **Only what a program imports, read before it runs.** The worker reads the program's imports from its syntax tree and answers with the packages they need that it hasn't installed. Pyodide's `loadPackagesFromImports` would fetch them itself, and the worker has no network, so the page fetches the bytes, from this visit's memory, the offline copy or the server, with progress, and checks each SHA-256 with Web Crypto. The worker's `fetch` hands those bytes, and nothing else, to Pyodide's `loadPackage`. A library imported by `__import__` or `importlib` isn't seen, and gets Python's own `ModuleNotFoundError`.
  After installing, the worker imports the libraries itself, so pandas' four seconds or so of importing show as "Starting pandas" and don't count against the program's time limit. A Stop or a crash starts a new worker, and the next run installs again from memory, without downloading.
- **"Also keep NumPy, pandas and Matplotlib" sits under Keep Python, and goes with it.** It saves the fourteen files in a cache of their own, `python-libraries-…`, written last with a note that the save finished, so a save cut short isn't taken for a whole one. Turning it off deletes them; turning Keep Python off deletes both. The everyday modules of Part 1 are in Python's own zip, so they're always saved with Python.
  The option's code is in `python-libraries.tsx`, a tracer chunk saved with Python rather than precached, so Settings loads it only while Keep Python is on, when it is saved too. Settings carries only a lazy import of it, and Vite's preload list for that import, 600 bytes of chunk names already loaded by then, is dropped in `vite.config.ts`.
- **Charts are SVG pictures in the console, at the step that drew them.** Matplotlib draws off screen (Agg). `plt.show()`, `fig.show()` and `savefig()` each also draw the figure as an SVG, whose text is drawn as paths, so it's crisp at any size and needs no fonts; it's shown in an `<img>`, which never runs anything inside an SVG. One larger than 1.5 MB, such as a scatter of 60,000 points, is a PNG at 144 dots to the inch instead. Its alt text is made from the figure: its kind, title, axis labels and key, such as "Chart 1: A line graph with 2 lines titled “Highest temperature in a week”, with x axis Day and y axis Temperature (°C), key: Delhi, Shimla." `plt.show()` closes the figures afterwards, as closing a window would, and a figure shown again unchanged after `savefig()` isn't shown twice; the pictures themselves are compared, as Matplotlib marks a figure changed after any save. A run shows up to 20 charts, and says how many more it drew.
- **Charts take the theme they were drawn in.** The page reads the theme's colours when the program runs: the paper and ink for the background and text, and on the blackboard the coloured chalks for lines and bars. On paper the lines keep Matplotlib's own colours, as a student sees them on any computer. A chart stays in the theme it was drawn in until the program is traced again, because Matplotlib fixes a line's colour when the line is made.
- **Arrays and tables read as tables.** An array shows its shape and dtype, and its values as a small grid: up to 10 values of a row, or 8 rows by 8 columns, with the middle left out of a larger one, and the first plane of an array with more dimensions. A DataFrame shows its shape and its first five rows of up to eight columns when it has more than six; a Series shows its index and values. A NumPy or pandas number reads as written, `3.5` rather than `np.float64(3.5)`. Two names for one array or DataFrame are marked as for a list, and an array that shares its data with another, as a slice or a reshape does, says "Shares its data with a, so changing one changes the other". NumPy's functions, such as `sqrt` after `from numpy import sqrt`, are left out like Python's. Other library objects show their own repr without memory addresses, and anything they print is thrown away; cells holding the program's own objects are written by the tracer, so a program's `__repr__` is never run.
  Names and types now stay on one line and a wide table scrolls in its own cell. A long value used to squeeze the name to a letter a line on a phone; that was there before, but tables made it common.
- **Only the program's own lines are stepped.** NumPy and pandas run inside a step, however much work they do: a program doing a 300 by 300 matrix product and `describe()` has six steps. A function of the program's own that pandas calls, through `apply`, is stepped into. Python's clock is now read every 100 steps rather than 1,000, as one step can take a while, so a loop of NumPy work stops near 20 seconds. A single call that runs longer, such as multiplying two 3,000 by 3,000 matrices, can't be interrupted from Python: Stop, or the page's 25-second watchdog, ends the worker, as for any built-in that never returns. Drawing a chart runs untraced.
- **Each run starts as a new Python would.** One interpreter serves every run, so before each the tracer puts back NumPy's print options, any pandas option a program changed, Matplotlib's settings with the theme, and closes figures left open. pandas' `reset_option('all')` was the first choice, and a browser test found it imports Matplotlib through one option's callback, which fails for a program that uses pandas alone; `tests/unit/python-libraries-alone.test.ts` installs one library at a time, as the worker does, so that can't come back.
- **The note is warmer than for other imports.** "NumPy isn’t in the ISC syllabus, but it’s useful to learn.", or "NumPy and Matplotlib aren’t …, but they’re …" for more than one. Other imports keep the old note.
- **One real difference from NumPy on a PC: whole numbers are 32-bit.** Pyodide is 32-bit WebAssembly, so NumPy's default integer is `int32`, where a 64-bit PC's is `int64`. `np.arange(100000).sum()` gives 704,982,704 here and 4,999,950,000 there, and `np.arange(1, 21).prod()` is negative, with no error. The tracer can't change NumPy's build; the variables table shows `int32`, and `dtype=np.int64` gives the PC's answers. A test pins it, so a Pyodide that changes it is noticed. No sample sums that far.
- **So the tracer says so, and warns when it sees a number wrap.** Every program that imports NumPy gets a note: "In this browser, NumPy’s whole numbers are 32-bit, so very large results can wrap around without an error. Use dtype=np.int64 for big numbers." During a run, `np.sum`, `np.prod`, `np.cumsum`, `np.cumprod` and an array's `sum()` and `prod()` (through `numpy._core._methods.umr_sum` and `umr_prod`, which those methods call) work a 32-bit-or-smaller whole-number answer out again in 64 bits; a different answer is a warning in the console, just after what its line printed, with the right answer when it is one number. NumPy's own warning for a whole-number scalar (`overflow encountered in scalar add`, which in WebAssembly only whole numbers raise, as floats can't be flagged) stays as Python prints it, and the same plain warning follows it. One warning for each line and kind, ten at most in a run. The program's output never changes: it is NumPy's, wrong answers and all. What can't be seen: arithmetic on whole arrays, such as `a * b` or `a ** 10`, and `a.cumsum()` as a method, happen inside NumPy's C code with nothing to hook, so the note is shown whether or not a warning is. NumPy's `OverflowError` for a Python number too big for an `int32` array is explained in plain words too. Every library sample is tested to wrap nothing, so none needed `dtype=np.int64`.
- **Samples, checked against the same versions.** Eight: marks as a NumPy array, a slice that shares its data, a DataFrame with a new column and filtering, `groupby`, a line graph, a bar chart, a scatter plot with a best-fit line, and projectiles at three angles worked out with NumPy. Their expected output came from Python 3.14.6 with NumPy 2.4.6, pandas 3.0.2 and Matplotlib 3.10.8, Pyodide's own versions, in a virtual environment outside the project; `ISC_REAL_PYTHON` points the tests at it. This machine's own Python has NumPy 2.5.3 and Matplotlib 3.11.2 and no pandas: it agrees on the NumPy and Matplotlib samples, and the pandas ones skip with a message. The projectile sample builds its label without an f-string, because the code pane's tokeniser colours an f-string's `{…}` differently from the editor; that was there before, and no sample had used one.
- **What it weighs, measured byte for byte against master's build.** A program importing NumPy downloads 3.3 MB the first time in a visit: NumPy's wheel and the libraries' standard library. pandas, with NumPy, dateutil, pytz and six, is 8.0 MB; Matplotlib, with NumPy and its eleven dependencies, 13.1 MB; all three, 17.1 MB, or 16.7 MB gzipped, since wheels are compressed already. Python's own download is byte for byte Part 1's. The first load is the same 13 files, 3 bytes larger raw and 18 bytes smaller gzipped, from hashed names. The default offline download is the same 667 files, 563 bytes larger raw and 579 gzipped, or 0.012%: Settings' lazy entry to the new option, the tracer's list of files, and names that changed with them. The tracer's own code, downloaded when it opens and saved only with Python, grew from 41.6 KB gzipped after Part 1 to 57.1 KB, for the chunk that loads the libraries, the charts, the tables and the larger `tracer.py`. `reports/bundle-sizes.md` lists every file.
- **Checked.** The build and privacy check pass. All 8,134 unit tests pass with the same 11 skipped as before; the nine Python test files, 358 tests, also pass with `ISC_REAL_PYTHON` set to the matching versions, nothing skipped. The full browser run passed 324 of 325, including the 10 new library tests and the everyday-library ones. `generator.spec.ts:325` failed once, and 1 time in 5 when run alone: it counts the compounds drawn as soon as the first question appears, before the drawing engine has necessarily drawn them, in code this work doesn't touch. It's left for a fix of its own.

## v9: seven interactive tools

**Progress.** Done: the shared tool layer, the Boolean algebra toolkit (batch 1), the Matrix calculator (batch 2), the 3D viewer (batch 3), the Optics bench (batch 4) and the Periodic table (batch 5). Next: the Titration simulator, Salt analysis, then the practice blueprints and the final checks. Work is on `v9-tools`.

- **Where the tools live.** Each is a simulator like the others: a lazy chunk in `src/sims/registry.ts`, at `#/tools/<id>`, listed first under its subject on the Tools page. There was no "Tools" entry inside a subject's own navigation, so I designed one: a "Tools" group at the foot of each subject's contents (`ContentsTools.tsx`, loaded after the contents so the first screen pays nothing), a "Tools" section on the subject's contents page, a "Tools for this chapter" line under each linked chapter's title, and a button on each formula page in a linked section ("Try it on the Optics bench"). `src/tools/catalog.ts` holds only names, words and chapters, so none of those places loads a tool.
- **State.** A tool's state is written into the address a moment after it stops changing (`writeToolQuery`, which replaces the history entry and tells no one, so a drag never redraws the app), and saved in IndexedDB (`isc-tools`) for the next visit. A link always wins over the saved state. Storage failing only loses the memory between visits.
- **Search.** Tools are documents in the same MiniSearch index as formulas, with ids starting `tool:`, and Find shows up to three above the formulas. Their words are in the catalog, so "K-map", "karnaugh", "burette", "skew lines", "Cramer" and the rest find them.
- **New colours, kept to the tools.** DESIGN.md says not to add colours. The tools need several things told apart (K-map groups, objects in 3D) and a sequential scale (the periodic table), which no token gives. So `src/tools/shared/tools.css` defines four "pencils" from the Okabe–Ito colour-blind-safe set, darkened for Paper and lightened for Blackboard until each is at least 4.9:1 on its page, with high-contrast versions. They are never the only sign: each group or object also has a dash style and a label. They live in the tools' stylesheet, not `tokens.css`, so the first load doesn't grow.
- **Reduced motion snaps.** DESIGN.md's reduced motion keeps fades. The v9 brief says everything snaps to its final state, so the tools' own reveals (K-map groups drawing on, and the rest) are skipped entirely under reduced motion, and after a key.
- **Boolean: syllabus.** Class XII 1 (Boolean Algebra) and 2 (Computer Hardware), and Class XI 3 (propositional logic and gates). All seven gates are in the 2028 syllabus, so none hide under "More"; only the constants 0 and 1 do. K-maps up to four variables, as the syllabus says; the truth table and circuit take five, with a note.
- **Boolean: the papers' conventions.** Every K-map question in the papers is four-variable, with the first two variables down the side and the last two across (the 2025 specimen key labels them E′R′, E′R, ER, ER′ and S′C′ …), cell numbers in the corners, and groups called "octal, quads and pairs". The 2- and 3-variable maps follow the same rule (first variable down the side). The papers write "octal"; the table says "Octet", the usual word, and the copy of the working names the cells as m0 + m1 …, as the key does. A and B, C, D are the papers' most common letters (P, Q, R, S next), so they are the default, with P–S and X–W a click away.
- **Boolean: don't cares** appear in no paper and not in the syllabus, so they work but are labelled "beyond the syllabus" wherever they show.
- **Boolean: precedence.** NOT, then AND, then XOR and XNOR, then OR. ISC doesn't say where XOR sits; this is the usual convention, and brackets settle any doubt.
- **Boolean: exact minimisation.** Quine–McCluskey, the essential groups, then Petrick's method, keeping every answer with the fewest groups and then the fewest literals. A test checks all 256 three-variable and all 65,536 four-variable functions, SOP and POS, against a brute-force reference written only for the test (every cube, which are prime, every subset of primes), and requires the same cost and the same number of minimal answers; it runs in about 22 seconds. 17 K-map questions from the papers (2017–2026 boards, specimens and the 2024 CFQ; minterm lists and answers only) are regression tests; two have two equally minimal answers. The answers were worked by hand and the two in the 2025 specimen key match it. Three paper questions whose Σ or π sign was lost in the scanned text were left out rather than guessed.
- **Boolean: NAND and NOR only** use the standard substitutions with the complement carried down, so a sum of products comes out as two levels of NAND, and XOR and XNOR use their four-gate forms. The steps start from the expression that was converted, not from the converted circuit.
- **Boolean: ready-made circuits** are the ones the syllabus names and the papers ask: half and full adder, half and full subtractor, the majority circuit, 2-to-4 and 3-to-8 decoders, the octal to binary encoder, and 2 : 1 and 4 : 1 multiplexers. The 8 : 1 multiplexer (one paper) is left out: eleven inputs is too many for a phone screen. Variables must be single letters, as in the expressions, so the 4 : 1 multiplexer's S₁, S₀, I₀–I₃ are S, T, A–D and the encoder's inputs A–I (F is skipped, as it names the function), each with a key.
- **Boolean: what was reused.** The old Quine–McCluskey in `src/practice/gen/boolean.ts` returns one cover and doesn't search for all minimal ones, so the toolkit has its own; the generator's questions keep theirs, which the new tests now check against. The small Logic gates and Half and full adder simulators stay as quick explorers.
- **Matrices: syllabus.** Class XII Algebra, Matrices and Determinants: orders up to 3 × 3, the adjoint inverse, and "Martin's rule (i.e. using matrices)", which is the matrix method X = A⁻¹B, with the conditions for consistency. Neither Cramer's rule nor inverses by elementary row operations are in the 2028 syllabus (the 2018 paper asked for row operations; nothing since has), so both are offered as second methods marked "beyond the syllabus". 4 × 4 is behind a "Larger matrices" toggle, marked the same way.
- **Matrices: consistency.** When |A| = 0, the ISC test is (adj A)B: not O means inconsistent. When it is O, the textbooks' wording is that the system "may be consistent or inconsistent", which is true (three parallel planes give (adj A)B = O with no solution). The working says exactly that, then decides by elimination, and a test holds both cases.
- **Matrices: what was reused.** The 2×2 matrix and 3×3 determinant simulators did a subset of this; they are gone, and their old addresses open the calculator. Exact arithmetic is mathjs's own `Fraction`, imported alone, as asked; the generator's `Frac` stays where it is. The two-unknown graph is the plotter's `Plot`.
- **Matrices: from the papers.** Ten questions as numbers only: eight systems (2017–2020 boards, the 2021, 2022, 2024 and 2025 specimens, and the 2024 CFQ), the 2018 inverse, and the 2025 key's |A| = −2 and adj A, which match it. The 2019 system is in 1/x, 1/y and 1/z, so it is stored in u, v, w, as a student would substitute. A² − 5A + 7I = O is a textbook example, not from a paper.
- **3D: a renderer of its own, not three.js.** A projected wireframe on a canvas is about 600 lines and draws everything the brief lists: axes with ticks, the xy grid, translucent plane patches with their normals, lines with direction arrows, vectors, points, and the calculation's own marks in the red pen. It turns, zooms, pans, eases between preset views, and passes the quality bar: two skew lines are plainly apart once turned, the common perpendicular is drawn with its ends, and a line passing behind a plane is drawn faint and dotted there. three.js wasn't needed, so no dependency was added. The camera lives in a ref and a drag redraws the canvas without React.
- **3D: exact answers.** Inputs are rational, so feet, images and intersections are rational, and every distance, cosine and length is a rational times a square root. They print as a teacher writes them: 3/√2 and 7/√6 where the formula gives a numerator over a root, 2√3 for a whole multiple, √293/7 otherwise, each with a decimal in brackets.
- **3D: syllabus.** Class XII 4 (Vector Algebra) and 5 (Three-dimensional Geometry). The scalar triple product and the volume of a parallelepiped are not in the 2028 syllabus (only the dot and cross products, with areas, and projections are), so they are left out; this settles the question left open in earlier versions, as the book itself already noted for a derivation. "A plane containing a line and a point" and "a plane through the intersection of two planes" aren't in the 2028 list either, so they aren't offered; the line where two planes meet is, as an intersection. The image of a point in a plane isn't named in the syllabus but is asked in the papers (2018 board), so it is included with the foot of the perpendicular.
- **3D: the angle in the view.** An angle is drawn as the two directions (or normals) from O with an arc between them, labelled θ, or 90° − θ for a line and a plane, since that is the angle between the line and the normal.
- **Optics: sign convention.** The syllabus allows any convention; the book and the solver already use the New Cartesian one (1/v − 1/u = 1/f with m = v/u for a lens, 1/v + 1/u = 1/f with m = −v/u for a mirror, concave f negative), so the bench does too, and says so in the working. The u–v experiment records distances as positive numbers, as the practical papers do, and says that too.
- **Optics: syllabus.** Class XII 6 (Optics): mirrors, thin lenses, power, lenses in contact (and separated, which the syllabus's "combination of thin lenses and mirrors" covers), and the prism with minimum deviation, which the 2028 syllabus names. The glass slab's lateral shift isn't in it, so there is no slab. The practical list's first experiment is the convex lens by the u–v method, plotting y = 100/v against x = 100/u and finding f from the intercepts; the bench follows the 2019 paper's procedure (object pin at 0.0 cm, u = 70.0 to 20.0 cm, readings to 0.1 cm, x and y to two decimal places). Its "sharpness" is shown as parallax, as the paper's method has no screen: a view through the lens puts the pin's tip beside the image's, apart and blurred in proportion to the error.
- **Optics: what was reused and replaced.** The Lens and mirror formula simulator is replaced by the bench; its address and the bank questions that open it ('lens', with f and u) open the bench, which honours a question's preset values and hides its readouts until the question is answered, as the old one did. Bank questions now look simulators up through `SIM_ALIASES`. Snell's law and Young's double slit stay.
- **Optics: smooth dragging.** A drag writes to a small store and redraws the canvas once a frame; the readouts listen to the store, the working follows a moment behind (`useDeferredValue`, since KaTeX is slow to lay out), and the tool's state and URL change once, on release. Each draggable thing is also a real slider (role="slider") over the canvas, so the arrow keys move it 1 cm and Shift and an arrow 5 cm, and a number box takes exact values.
- **Optics: tested.** Every object position (beyond 2F, at 2F, between F and 2F, at F, inside F) for every element, against a table worked by hand; and every ray the bench draws, for seven set-ups, passes through the image the readouts report, so the drawing and the numbers can't disagree.
- **Periodic table: one source per property.** Atomic masses: IUPAC CIAAW's Abridged Standard Atomic Weights 2024; for the 34 elements with no standard atomic weight, the mass number of the longest-lived isotope in brackets, as textbooks print it ([97] for Tc, from PubChem). PubChem's own masses are the middles of CIAAW's intervals (Li 7.0, S 32.07), not the values students use (6.94, 32.06), so they aren't used. Configurations, first ionisation energies (NIST ASD, converted at 96.485 kJ mol⁻¹ per eV), Pauling electronegativities, common oxidation states, standard state and metal/metalloid/non-metal: PubChem's periodic table. Radius: Pyykkö and Atsumi's single-bond covalent radii (2009), one kind for every element, which the app names wherever a radius shows. Electron gain enthalpy: measured electron affinities as Wikipedia's data page tabulates them, each with its primary measurement (F −328, Cl −349 kJ mol⁻¹); PubChem's are older (it gives F as 3.339 eV, so −322) and weren't used. The page's estimates (Bratsch's, for anions that aren't stable: the noble gases, Be, N, Mg, Mn, Zn and others) are left out, so those cells are blank and the app says why. The source files are in `scripts/data/elements`, and `scripts/build-elements.mjs` makes the data the app reads.
- **Periodic table: layout.** La and Ac in group 3, with Ce–Lu and Th–Lr as the two f-block rows, labelled "Lanthanoids 58–71" and "Actinoids 90–103", as the NCERT and ISC tables draw them. The names are IUPAC's (aluminium, caesium, sulfur); search also finds "sulphur", the papers' spelling. The legend sits in the gap above the d-block, as printed charts put a key; on a narrow screen the table scrolls sideways with cells kept at 44 px, the legend moves above it, and a List layout with search is one tap away.
- **Periodic table: the scale.** One hue (blue), changing only in lightness, which every kind of colour vision can order. Seven steps holding equal numbers of elements, not equal widths, because the values bunch (most first ionisation enthalpies lie between 500 and 1000 kJ mol⁻¹) and equal widths would hide the trends; the legend prints every edge. On Paper "more" is darker, on the Blackboard lighter, so "more" always stands out from the page. Each step's text colour was chosen against its fill (every pair at least 4.7:1). Cells with no reliable value are hatched, never the lightest step, and Show values prints the numbers, so colour is never the only sign. ΔegH darkens as it gets more negative.
- **Periodic table: anomalies** are the ones the syllabus names, each checked against the data by a test: N above O and Be above B in ionisation enthalpy (with P, S and Mg, Al), F less negative than Cl (and O than S), the noble gases' positive ΔegH, Ga no larger than Al, and the lanthanoid contraction (Zr/Hf, Nb/Ta, Mo/W within 3 pm). A seventh note explains why the noble gases look small here: these are covalent radii, and the large values in some textbooks are van der Waals radii, which can't be compared.
- **Periodic table: configurations** are written in order of n (1s² 2s² 2p⁶ … 3d⁶ 4s²), as textbooks write them, and the shorthand with the noble-gas core. Where the real configuration differs from the Aufbau prediction, the panel says so; Cr and Mo (half-filled d⁵), Cu, Ag and Au (full d¹⁰) and Pd are explained, and the others (La, Ce, Gd, Pt and actinoids) are said to be found by experiment, since only Cr and Cu are asked.
- **Periodic table: the quiz** asks which of two neighbours (across a period or down a group, s and p blocks, periods 2–5) has the larger radius, higher ionisation enthalpy or electronegativity, or more negative ΔegH. The answer comes from the data. A pair that goes against the simple trend is asked only when it is a named anomaly, so the reason given is always the right one; a test checks every question.
- **Periodic table: "In the book".** The detail panel lists chemistry formula pages that name the element or write it inside a chemical formula (KMnO₄ counts for Mn; "In" as a word doesn't count for indium). The formulas load only when an element is opened.
