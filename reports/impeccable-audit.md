# Audit and polish

## v7: the real `/audit` and `/polish`

**How this was done.** The skills were installed by the owner, and `impeccable`'s own
`/audit` ran this time, with its detector, on a production build. It scanned the source
(675 files, no findings) and every main screen: Today, a unit of the book, find, the
solver, practice, the mock paper, the teacher generator, the projectile and graph
simulators, the Java and Python tracers, the formula editor and Settings, each at 375,
768, 1024 and 1440 px. Each finding was checked against the rendered page before it was
counted. The polish pass then went through the newer screens by eye, in both themes: the
generator, a mock paper with internal choices, Generated marks, figures and the slider.
axe and the keyboard-only test were run again afterwards, in both themes.

### Health score

| # | Dimension | Before | After | Key finding |
|---|-----------|------:|------:|-------------|
| 1 | Accessibility | 3 | 3 | axe passes on every main route in both themes, the generator now included; no AAA work done |
| 2 | Performance | 3 | 3 | First load 289 KB gzipped, everything else lazy; the first screen still carries KaTeX |
| 3 | Theming | 4 | 4 | Tokens only; the one set of literal colours is print's black and white |
| 4 | Responsive design | 3 | 4 | Long reading lines at 768 to 1440 px, and code running into its pane's edge, both fixed |
| 5 | Implementation integrity | 3 | 4 | The remaining detector findings are all checked false positives |
| | **Total** | **16/20, Good** | **18/20, Excellent** | |

### Implementation integrity verdict

**Pass.** The detector found nothing in the source, and on the rendered pages every
finding that remains was checked and is the design working as written in `DESIGN.md`:

- **"Text occlusion" on practice and the solver** at 375 to 1024 px. Below 1280 px the work
  page is a modal sheet over the book, with a scrim, so the page under it is covered on
  purpose.
- **"AI colour palette"** on Today and the graph plotter. It's `#d9abe7`, the Mathematics
  subject colour in Blackboard: flat chalk on slate, no gradient. `DESIGN.md` sets the
  subject colours, and it wins.
- **"Repeating stripes"** on the formula editor. It's the dashed margin rule that marks your
  own formulas, which `DESIGN.md` specifies.

### What was fixed

| Severity | Finding | Where | Fix |
|---|---|---|---|
| P2 | Lines of 90 to 146 characters at 768 to 1440 px | Generator, mock paper, Settings, plotter, formula notes, progress | `65ch` ran to about 90 characters, as Atkinson's digits are wide. A `--measure` token of 36em, about 70 characters, now holds every paragraph in `main`, and replaces each `65ch` and `72ch` |
| P3 | A last word alone on a line | Mock paper's sections | `text-wrap: pretty` on list items, as paragraphs had already |
| P3 | Code ran into the right edge of its pane | Java and Python tracers | Each code line is as wide as its text, with room after it |
| P3 | A two-line label's checkbox sat between its lines | Generator's formats | Checkboxes sit on their label's first line |
| P3 | Icon touching its words, and the second line wrapping under it | "Generate questions" on the mock paper | `gap` on `.text-action`, since flex drops the space |
| P3 | Generated label floating midway across a question's header on a phone | Mock paper, practice | It sits beside the question number, as `DESIGN.md` says; the marks go to the edge |
| P3 | A box for up to three digits running the full width | Settings, days before a fact returns | Now 6rem |
| P3 | axe didn't check the teacher generator | `tests/e2e/a11y.spec.ts` | Added to its routes |

### What holds up

- Selection, the caret, scrollbars and tabular figures are all themed from the palette.
- Generated questions are marked in words and a dotted margin, never colour alone, and the
  Generated label survives black-and-white printing.
- Figures are line drawings in `currentColor` and follow both themes.
- Focus is visible everywhere through `:focus-visible`; touch targets are 44 px on coarse
  pointers.

### Not checked

Real phones, other browsers than Edge, and a screen reader, as before. axe doesn't judge
how a page reads aloud.

---

## Earlier, by hand


**How this was done.** `impeccable` could not be installed, because the permission
system blocked its remote installer. So `/audit`, `/polish` and its detector **did not
run**. I followed the text of `audit.md`, `polish.md` and `craft-floor.md` by hand, wrote
my own checks for what the detector looks for, and reviewed the motion against Emil
Kowalski's `review-animations`. I also scored my own work, so read the scores with that
in mind. To get an independent result, install the tool using the commands in
`DECISIONS.md`.

The brief asked for a pass at the end of the UI phase and one at the very end. Only this
final pass was run.

### Health score

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 of 4 | axe finds nothing and the keyboard run passes, but no screen reader was tried |
| 2 | Performance | 4 of 4 | 92 KB gzip of first-load JavaScript, and Lighthouse 89 to 99 on the mobile preset |
| 3 | Theming | 4 of 4 | All interface colour comes from tokens, in both themes and high contrast |
| 4 | Responsive design | 3 of 4 | Clean from 320 to 1920 px and at double text size, but only emulated, not on real phones |
| 5 | Implementation integrity | 3 of 4 | Coherent and specific to this app, but the detector itself was not run |
| | **Total** | **17 of 20** | **Good** |

### Implementation integrity verdict

**Pass, with my own checks standing in for the detector.** The app looks and behaves like
one thing: a ruled exercise book crossed with a handbook. A search of the source finds no
gradients, glass, Inter, eyebrow labels, `transition: all`, or icons from outside lucide.
Corners are 4 px or less on ordinary controls. The only 10 px and 6 px values round the
edges of the phone sheet and the thumb tabs.

### What was found

18 findings: 0 P0, 7 P1, 9 P2 and 2 P3. All of the P1 and P2 findings are fixed. The P3s
were left on purpose.

### P1: fixed

| Finding | Where | Effect | Fix | Now checked by |
|---|---|---|---|---|
| No error boundary | `App.tsx`, `main.tsx` | If a page's code failed to load, the whole app went blank, with no message | `ErrorBoundary` explains and offers Reload | `resilience.spec.ts` |
| Content clipped at 320 px | Unit page, previous and next links | Part of the row was cut off (WCAG 1.4.10) | The links now shrink and truncate | `resilience.spec.ts` |
| Touch targets under 44 px | 8 kinds, such as sliders, breadcrumb, radio rows, formula names | Hard to tap, and the brief requires 44 px | Sized on coarse pointers. Formula names use a larger hit area with no change to layout | `resilience.spec.ts` |
| Breakpoints ignored text size | All stylesheets | With a larger browser font, columns stayed put and squeezed the page | Breakpoints in `em`, shell sizes in `rem` | Checked by hand at 32 px root font, up to 1920 px |
| Close button inside `role="tablist"` | `WorkArea.tsx` | A critical ARIA error for screen readers | Moved outside the tablist | `a11y.spec.ts` |
| `aria-label` on a plain `div` | `FormulaView.tsx` | The label was ignored | Added `role="group"` | `a11y.spec.ts` |
| Visible text missing from the accessible name | Rail tabs, solver symbols | Voice control couldn't match "Ph" (WCAG 2.5.3) | Rail says "Ph: Physics". Solver symbols use real text | `a11y.spec.ts` |

### P2: fixed

| Finding | Where | Fix |
|---|---|---|
| Formula names started at different positions | Desktop rows, 19 px off in rows with no Solve button | The actions column has one fixed width |
| Keyboard users had to tab a long way after choosing a formula | `SolvePane.tsx` | Focus moves to the first box, for keyboard users only |
| Scroll regions not reachable by keyboard | Circuits and Titration tables | Focusable, with labels |
| Plot labels clipped or crossed by curves | `plot.tsx` | Labels choose the side that fits, and have a halo |
| Long headings overflowed at large text | `base.css` | Headings may break within a word |
| Coloured bars down the side of selected items | Find palette, tracer | Background and weight instead, and a wavy underline for an error line |
| `prefers-reduced-motion` killed every transition | `base.css` | Colour and opacity still fade, and nothing moves |
| Three files had grown too large | `interp.ts` (1,074 lines), `parser.ts` (683), `maths.tsx` (538) | Split into focused files |
| Smaller landmark and heading issues | Contents title, search and saved headings, duplicate region name, two ungated hover rules, a repeated scrim colour, "Start practising" squeezed into a sentence | All fixed |

### P3: left on purpose

- **Titration indicator colours are hard-coded.** They describe real chemistry, not the
  theme: phenolphthalein is pink in every theme.
- **Long formula names wrap to three lines at 1440 px.** The contents and work columns
  share that screen, and the formula itself keeps the room.

### Checks that found nothing

- **Storage blocked:** every route works with `localStorage` throwing on every use. No
  storage access exists outside the guarded module.
- **Offline:** every route, all 41 simulators and all 8,422 formulas work with no network,
  and every formula typesets with no KaTeX error.
- **Off-site requests:** none, on any route.
- **High contrast:** clean in both themes.
- **Print:** a unit prints all its formulas, with none of the interface.
- **Debug leftovers:** no `console.log`, `TODO` or `debugger`. The one `console.error` is
  in the error boundary, on purpose.

### Motion review

Against Emil Kowalski's ten standards.

| Before | After | Why |
|---|---|---|
| `transition-duration: 1ms` on everything under reduced motion | `transition-property: color, background-color, border-color, opacity` | "Gentler, not zero": a state change stays noticeable, and only the movement goes |
| GSAP loaded with the first screen | Loaded after first paint, and not at all under reduced motion | Decoration never holds up content, which saves 27 KB gzip |

**Verdict: approve.** Every duration is 240 ms or less. Entrances use ease-out or
`expo.out`, and there is no `ease-in` or `scale(0)`. Only `transform` and `opacity`
animate. Nothing animates after a keyboard action, and the find palette opens instantly.
Hover motion is gated to devices that can hover. Toasts use CSS transitions, so they can
be interrupted.

**One knowing exception.** List reveals run on a screen students see constantly, which
the guidance would normally cut. The brief asks for them by name, so they stay, limited to
the first 10 rows at 180 ms, and never after a keyboard action.

### Polish pass

I walked the main path at 375, 768 and 1440 px in both themes, looking at the screenshots
rather than relying on the tests. That turned up the misaligned names, the clipped plot
labels and the awkward "Start practising" link, all of which automated checks had passed.

## v9: the seven tools

**How this was done.** `impeccable`'s detector ran on the tools' source (`src/tools`, 55 files) and on each tool rendered from a production build at 1280 × 800 and 390 × 844. Every finding was checked against the page. axe ran on twelve tool states in both themes at 375 and 1280 px (`tests/e2e/tools.spec.ts`), keyboard and reduced-motion checks ran there too, and drags were timed with the CPU slowed four times. Then every tool was screenshotted in Paper and Blackboard at 390, 820 and 1280 px and read against `DESIGN.md`.

### Health score

| # | Dimension | Score | Key finding |
|---|-----------|------:|-------------|
| 1 | Accessibility | 3 | axe passes on every tool in both themes. Fixed in the audit: periodic and K-map cells named by an `aria-label` that their visible digits didn't match (now named by hidden text, with the visible text hidden from readers); five scrolling tables and the equations box not focusable; skipped heading levels in the Matrix and 3D tools. No AAA work. |
| 2 | Performance | 4 | Each tool is its own lazy chunk (largest 19 KB gzipped of its own code). With the CPU slowed four times, dragging on the bench and turning the 3D view run at a median of 16.7 ms a frame, after the bench's KaTeX working was made to wait for the drag to pause. The first load is 0.3 KB smaller than v8's. |
| 3 | Theming | 3 | Tokens throughout, plus colours the tools need and the tokens don't have: the pencils and the periodic scale, each contrast-checked in both themes and documented in `DESIGN.md`, and the liquids' real colours, always named in words too. |
| 4 | Responsive design | 3 | Every tool stacks its controls under its drawing on a phone. Fixed in the audit: the periodic legend now leaves the table's gap wherever the table has to scroll sideways (below about 1056 px), and salt analysis's long list of experiments now stays beside the record and scrolls within itself on wide screens. The Matrix calculator's working wraps long lines on a tablet; it reads, but a single column there would be calmer. |
| 5 | Implementation integrity | 4 | The remaining detector findings are checked false positives (below). |
| | **Total** | **17/20, Good** | |

### Detector findings, checked

- **"Side tab" on the truth table's output column** (source): the 2 px rule before the output column of a truth table, as textbooks draw it; a table column divider, not a card's edge.
- **"Purple/violet text on a heading"** (rendered, Matrix and 3D): the Mathematics subject colour the whole app has used since v1, in the Blackboard theme.
- **"Repeating-gradient stripes"** (advisory, periodic table): the hatching that marks "no reliable value", so a missing value can't be read as the lightest step of the scale. It carries meaning.
- **"First-viewport column overflow"** (salt analysis): fixed, as above.
- **"Cramped padding"** (titration table on a phone): fixed, the cells now have 8 px either side.

### By eye, against `DESIGN.md`

The tools keep the book's language: ruled tables for every ISC answer format (truth tables, the observation tables, Experiment–Observation–Inference), hairlines instead of cards, the red pen (yellow chalk on the board) only for what must be noticed (groups being explained, anomalies, the end point, warnings), Besley for the big symbols and Atkinson for the rest. Fixed by eye: the burette showed liquid before it was filled.

## v9 fixes: the audit again

**How this was done.** The detector ran on the tools' source and styles (59 files) and on each study tool rendered from the production build. axe ran on twelve tool states in both themes at 375 and 1280 px. Every tool was screenshotted in Paper and Blackboard at 390 and 1280 px, and the titration bench part-way through a titration in both themes at both widths, and all of them were read against `DESIGN.md`. A scan at 360, 768 and 1280 px, in both themes and with reduced motion on and off, checked sideways scrolling, clipping, tap targets and console errors (see `reports/v9-fixes.md`, part 7).

### Health score

| # | Dimension | Score | Key finding |
|---|-----------|------:|-------------|
| 1 | Accessibility | 3 | axe passes everywhere. Fixed: the Boolean circuit's spoken names didn't contain the letters drawn on its gates (label in name); a long salt equation scrolled but couldn't take focus; tap targets under 44 px in four tools; Play/Pause signalled its state twice. |
| 2 | Performance | 4 | A hidden flame animation repainted the titration bench every frame (67–117 ms frames at 4× slowdown); now 16.7 ms. The first load is 103 bytes (gzipped) smaller than v9's, after the code editor's styles moved to the editor and three unused rules went. |
| 3 | Theming | 3 | Tokens throughout. A chosen line button now looks chosen in both themes, as a segmented control does. |
| 4 | Responsive design | 4 | No sideways scrolling or clipping on any page at 360 px, in either theme. |
| 5 | Implementation integrity | 4 | No thick side stripes left (six were replaced by hairlines or the book's 1 px margin rule). The remaining detector findings are the two false positives checked in v9. |
| | **Total** | **18/20, Excellent** | |

### Detector findings, checked

- **"Side tab" on the truth table's output column** (source): the textbook column divider, as in v9.
- **"Purple/violet text on a heading"** (rendered, Matrix and 3D): the Mathematics subject colour in Blackboard, as in v9.

### By eye

The titration bench reads as a laboratory drawing in both themes: a clamp with lined jaws on a retort stand, the burette graduated every 0.1 ml with its numbers to the right, a red (Paper) or yellow (Blackboard) stopcock key, the conical flask on a white tile, and the reading lens at eye level with the upper meniscus for KMnO₄. Permanganate is a deep purple that stays distinct from the Blackboard ground. Across the other 45 tools, headings, rules, segmented controls and readouts are the same everywhere; nothing uses a card, a shadow at rest or a gradient.

## v10: the upgraded simulators

**How this was done.** `impeccable`'s `/audit`: the detector on the source of every new file (`src/sims/kit`, `physics`, `chem`, `maths`, `cs`, the circuit and titration tools; 46 files, no findings), then on every one of the 36 tools rendered by the dev server, and every finding checked on the page. axe ran on all 36 (and fourteen more set-ups) in both themes at 375 and 1280 px in `tests/e2e/v10-tools.spec.ts`, and every tool was screenshotted at both widths in both themes and looked at.

### Health score

| # | Dimension | Score | Key finding |
|---|-----------|------:|-------------|
| 1 | Accessibility | 3 | Every diagram has a text description and every slider a labelled number box; the working's headings skipped from h1 to h3 (fixed) |
| 2 | Performance | 4 | Each tool its own 2 to 13 KB gzipped chunk; first load 59 bytes smaller than master; motion on its own clock, paused off screen; current arrows move by `transform` only |
| 3 | Theming | 4 | Tokens throughout; the literal colours are content: indicator colours, light's colour by wavelength, the dark screen behind YDSE fringes |
| 4 | Responsive design | 3 | Diagrams drawn to a 340–380 unit width so labels stay readable on a phone; draggable shapes set `touch-action: none`; a graph is moved by tap on a phone (dragging there scrolls the page, on purpose) |
| 5 | Implementation integrity | 4 | One kit for state, working, diagrams, clock and graphs; the flags left are checked false positives |
| | **Total** | **18/20, Excellent** | |

### Findings, checked

- **Skipped heading level** (30 tools): the page's h1 was followed by the working's h3 headings. **Fixed**: "Show working" is now an h2, set as the summary text, so the outline runs h1, h2, h3.
- **"AI colour palette"** (the maths tools): `#d9abe7` is the Mathematics subject colour in Blackboard, set by `DESIGN.md`, as v7 found. False positive.
- **"Repeating stripes"** (collisions, SHM, equilibrium): the hatched bar is the "after" or "total" bar beside a solid one, so the two differ by more than colour. It carries meaning; false positive.
- **"Shape-assembled illustration"** (gas laws): the cylinder, piston and particles are the scientific diagram the brief asks for. False positive.

