# v9: seven interactive tools

Seven study tools, each at its own address under Tools, listed first under its subject, linked from the chapters and formula pages they serve, and found by search. Each keeps its state in the address (so a link reproduces it) and on the device (IndexedDB), has a Reset and a Copy link, works offline, and loads only when opened. Decisions are recorded in full in `DECISIONS.md`, under "v9"; sources are in `reports/v9-sources.md`.

## What each tool does

### Boolean algebra toolkit (`#/tools/boolean`, Computer Science)

- Type an expression (A′B + AB′C, with ′, ~, !, ¬ or NOT), Σ or π lists, or pick a ready-made circuit. Mistakes are pointed at in the text.
- **Truth table** with a column for every part of the expression, the canonical SOP and POS, and a check of any two expressions against each other (laws, De Morgan, consensus).
- **K-map** in the ISC layout (first variables down the side, Gray order, literal labels, cell numbers), up to four variables. Groups are drawn as the papers name them (octet, quad, pair), each explained ("B and D change across it, so they drop out"), with every minimal answer when there is more than one, SOP or POS. You can make your own groups by tapping cells, and the toolkit says whether they are prime, essential or redundant.
- **Circuit**: the minimal circuit drawn automatically, or built by hand (drag gates, wire pins, toggle inputs, watch the signals), in basic gates or NAND-only / NOR-only with the conversion shown step by step. Ready-made half and full adders and subtractors, the majority circuit, decoders, encoder and multiplexers.

### Matrix calculator (`#/tools/matrices`, Mathematics)

- Matrices up to 3 × 3 (4 × 4 behind a toggle) typed as integers, fractions or decimals; everything is worked in exact fractions.
- Determinants (along any row or column, or by properties), minors, cofactors and the adjoint, the inverse by the adjoint (and, beyond the syllabus, by row operations), A + B, kA, AB, the transpose, symmetric + skew-symmetric parts, powers, identities like A² − 5A + 7I = O with A⁻¹ from them, and expressions in A, B and C.
- Simultaneous equations by the matrix method (Cramer's rule as a second method, beyond the syllabus), with the consistency test when |A| = 0, and a graph for two unknowns.
- "Show working" sets out each answer as the ISC answer is written; "Copy working" gives it as plain text.

### 3D lines and planes (`#/tools/lines-planes`, Mathematics)

- Lines, planes, points and vectors typed in vector or Cartesian form, drawn in a 3D view you can turn, zoom and pan (mouse, touch, keyboard), with eased preset views.
- Shortest distance between two lines (with the common perpendicular drawn and its feet), coplanarity, angles, a point and a plane (distance, foot, image), a point and a line, a line meeting a plane, two planes meeting in a line, direction cosines, and the dot and cross products with area and projection. Answers are exact surds (3/√2, 2√3), with decimals.
- A line passing behind a plane is drawn faint and dotted there, so depth reads even in a still picture.

### Optics bench (`#/tools/optics`, Physics)

- Convex and concave lenses and mirrors, and a plane mirror, on a centimetre bench. Drag the object, the element or the object's tip (or use the arrow keys, or type exact values) and the principal rays, the image and the readouts (u, v, m, nature, power) follow every frame. A second lens can be added, in contact or apart.
- The working is in the New Cartesian sign convention, in exact fractions.
- **u–v practical**: the syllabus's convex-lens experiment with a hidden focal length, a parallax view to find the image, the ISC observation table, the graph of y = 100/v against x = 100/u with its intercepts, and a check of your f.
- **Prism**: the ray drawn through a prism, the deviation, the i–δ graph and minimum deviation.
- **Challenges**: "make a real image twice the size of the object" and others.

### Periodic table (`#/tools/periodic`, Chemistry)

- All 118 elements, in the NCERT/ISC long form (La and Ac in group 3, the lanthanoids and actinoids below). Coloured by block, atomic radius, first ionisation enthalpy, electronegativity, electron gain enthalpy or metallic character on a one-hue scale that reads without colour too (Show values, hatched cells for "no reliable value").
- The trend arrows with their reasons, and the anomalies the syllabus names marked and explained (N above O, Be above B, F less negative than Cl, the noble gases' positive ΔegH, Ga and Al, the lanthanoid contraction).
- Each element in full: every value, the configuration both ways, orbital boxes by Hund's rule, why Cr and Cu (and others) don't follow the Aufbau order, and the formula pages that mention it.
- A graph of any property along a period or group, a comparison of two to four elements, a list view with search, and a quiz whose every answer and reason comes from the same data.

### Titration simulator (`#/tools/titration-lab`, Chemistry practical)

- The syllabus's titrations: KMnO₄ against ammonium iron(II) sulphate and against oxalic acid (Class XII), and sodium carbonate, NaOH or KOH against HCl or H₂SO₄ with methyl orange (Class XI).
- The question as the paper sets it, then the bench: rinse, fill, read the meniscus (upper for KMnO₄), pipette, add acid or indicator, warm oxalic acid, titrate fast, drop by drop or one drop at a time while swirling, watch the colour flash and fade, stop at the end point.
- The syllabus's observation table, the concordance rule (two consecutive identical titres, never an average), and the calculations checked against your own titre with common slips named.
- Exam mode: no hints, a clock, and marks out of 7.

### Salt analysis (`#/tools/salt-analysis`, Chemistry practical)

- An unknown salt from fifty realistic ones made of the syllabus's ions. You choose each experiment of the formal procedure (preliminary tests, dilute and concentrated acid, sodium carbonate extract, confirmatory tests, Group 0, the original solution, Groups I–VI in order, confirmatory tests); the bench says only what you would see, and you write the inference.
- The record is the ISC table of Experiment, Observation and Inference, with "Show chemistry" (reagents and balanced equations) and safety notes.
- The real consequences of doing things in the wrong order (Group IV sulphides in Group III when H₂S isn't removed, Mg(OH)₂ without NH₄Cl first, Fe³⁺'s milky sulphur in Group II).
- Practice mode checks inferences and suggests the next step; exam mode is timed and marked out of 4; "One ion" prints a revision sheet for any ion.

## Syllabus topics covered

| Tool | 2028 syllabus |
| --- | --- |
| Boolean algebra | CS XII 1 (Boolean algebra, K-maps), XII 2 (logic gates, applications), XI 3 (propositional logic and hardware) |
| Matrix calculator | Maths XII 2 (matrices and determinants, the matrix method, consistency) |
| 3D lines and planes | Maths XII 4 (vector algebra) and XII 5 (three-dimensional geometry) |
| Optics bench | Physics XII 6 (ray optics: mirrors, lenses, power, combinations, the prism) and the practical's u–v experiment |
| Periodic table | Chemistry XI 3 (periodic trends) and XI 2 (electronic configuration) |
| Titration simulator | Chemistry practical: XI acid–base titrations, XII redox titrations (Paper II Question 1) |
| Salt analysis | Chemistry practical: qualitative analysis of a single salt, XI and XII (Paper II Question 3) |

## What was reused

- The app's design system, Tabs, buttons, fields, the plotter's `Plot` (u–v graph, i–δ graph, periodic graphs, two-unknown equations), KaTeX, the motion helpers, the router and the simulator registry.
- mathjs's own `Fraction` for exact arithmetic (matrices, 3D, optics working), imported alone; `idb` for the saved state; `lucide-react` icons. No new dependency was added. three.js wasn't needed: the 3D view is its own small renderer.
- The existing Lens and mirror simulator, and the 2 × 2 matrix and 3 × 3 determinant simulators, were replaced by the new tools; their old addresses (and the bank questions that open them) now open the tools.
- The practice generator, mock papers, teacher generator and Word export: twelve tool-based blueprints reuse the tools' solvers, with "Open in tool" links (see `DECISIONS.md`).

## Decisions made

All in `DECISIONS.md` under "v9". The main ones: the tools live as lazy simulators with a "Tools" group in each subject's contents; four colour-blind-safe "pencils" and a one-hue sequential scale live only in the tools' stylesheets; reduced motion snaps; the ISC conventions taken from the papers (K-map layout, "octal, quads and pairs", the practical's observation tables and concordance rule, New Cartesian signs); one source per chemical property; marking splits that ICSE doesn't publish are ours and labelled so.

## Left out, and why

- **Scalar triple product** and the volume of a parallelepiped: not in the 2028 syllabus.
- **A plane through the intersection of two planes**, and **a plane containing a line and a point**: not in the 2028 list.
- **Glass slab**: not in the 2028 syllabus.
- **Cramer's rule** and **inverse by row operations**: not in the 2028 syllabus; offered as second methods, marked "beyond the syllabus".
- **Don't-care conditions** in K-maps: in no paper and not in the syllabus; they work, marked "beyond the syllabus".
- **8 : 1 multiplexer**: eleven inputs is too many for a phone screen.
- **Chromyl chloride test**: excluded by the syllabus.
- **Insoluble sulphates** (Pb, Ba, Ca, Sr): excluded by the syllabus. Phosphates and oxalates of Group III–VI cations: they interfere with the group analysis.
- **Dry heating test** in salt analysis: many salt-specific observations I couldn't verify one by one, so it isn't offered rather than risk a wrong one.
- **Electron affinity estimates** (noble gases, Be, N, Mg and others): left blank, with the reason, rather than show estimates as values.
- Class XI practical papers aren't in `papers/`, so the Class XI titration questions follow the Class XII papers' form.

## Known issues

- **First load +1.6 KB gzipped** (0.55%) against v8. None of it is tool code: the bundler now puts four modules the tools share with the app in files of their own. See `reports/bundle-sizes.md`.
- **A pre-existing generator defect, now visible in a test.** `tests/unit/filter-stress.test.ts` builds every 97th filter combination. v9's new blueprints shifted which combinations are sampled, and one now sampled (Chemistry XI 9b, MCQ, difficulty 2, 100% generated, 10 questions) shows that capacity promises 11 exact matches while every build finds 9 and fills the tenth from a related subtopic. The same request gives the same result on `master` (checked in a separate worktree), so it isn't from v9: capacity probes fixed seeds per blueprint, while a build samples them randomly and can miss a rarely produced fact. It needs the build to try the probed seeds; left for a later version.
- The salt list is fixed at fifty salts; a teacher can't add one.
- The periodic table's oxidation states are PubChem's "common" ones, which are fewer than some textbooks list.

## Ideas for later

- A teacher mode for the titration and salt tools that sets the same unknown for a whole class from one link, and collects the marks.
- Five-variable K-maps (two 4-variable maps side by side), if a future syllabus asks for them.
- A second-lens and mirror combination on the bench as a full system with rays through both.
- Element cards printable from the periodic table, like the one-ion sheet.
- More salts, and mixtures, if the syllabus grows.
