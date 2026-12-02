# v10: every older tool upgraded

The 36 older simulators are now learning tools: a better diagram, the working written out as an ISC answer would write it, a graph or animation where it teaches something, two to five set-ups to try with a line on what to notice, and links both ways between each tool and the book. The tools v10 was told to leave alone (Boolean algebra, matrices, 3D lines and planes, the optics bench, the periodic table, the titration simulator, salt analysis, the Java and Python tracers, the number base converter) are unchanged.

Decisions, with the reasons, are in `DECISIONS.md` under "v10: upgrading the older tools".

## Part A: what every upgraded tool now has

All of it lives in `src/sims/kit/`, so the tools share one way of doing each thing.

- **State in the address.** Every setting is in the link (`useSimState`, built on the v9 `useToolState`), so a reload or a copied link brings back exactly what was on screen, and the device remembers the last visit. Copy link and Reset sit at the top of every tool. This fixes the v9 report's "Not fixed yet" item: open Projectile motion, set the angle to 60°, reload, and it stays at 60° with `?angle=60` in the address. Inside a practice question a simulator still starts from the question's numbers and leaves the address alone.
- **Show working**, in ISC style: KaTeX, numbers as `1.00 × 10⁻¹²` (never `1e-12` or `10^-12`), a true minus sign, three significant figures unless a value needs more, results marked, and one Copy working button. The numbers in the working come from the same functions as the drawing and the readouts.
- **Free-body diagrams** (`FreeBody`): arrows to scale with a minimum length, every arrow labelled with its value, colour and label both, components dashed, axes, and the acceleration as a double-shafted arrow.
- **Animation controls** (`SimClock`, `AnimControls`): Play/Pause, Restart, speeds 0.25×, 0.5× and 1×, and a time readout. With reduced motion nothing plays by itself: Step, Step back and a time slider instead. The clock stops when the scene is off screen or the tab is hidden.
- **Small graphs** (`Graph`): axes with units, the current point, shading, and values read by pointing, tapping or the arrow keys. Where it teaches (a tangent, an angle) pressing and dragging on the graph moves the point.
- **Try this**: three to five set-ups per tool, each with one line on what to notice.
- **A number box beside every slider**, with its own limits (wider than the slider's) and plain messages ("Use a value from 0.01 to 100", "Type a number, such as 2.5"); it also takes `2.5 × 10^-3` and `2.5e-3`.
- **Links.** Each tool ends with "In the book": its units and sections, and "Practise this" for each. Formula pages show every tool that covers them, and 214 formulas open their tool already set up for that formula (`SIM_PREFILL` in `src/tools/catalog-sims.ts`).

## Part B: tool by tool

"Beyond the syllabus" means beyond the ISC 2028 syllabus, labelled so in the tool.

### Physics

| Tool | Added | Syllabus | Beyond, labelled |
| --- | --- | --- | --- |
| Atwood machine | Pulley with boxes sized by mass and spinning spokes; hanging and table (rough or smooth) set-ups; both free-body diagrams on one scale; v–t graph; motion from rest; working with a check by Newton's law on each body; g = 9.8 or 10. | XI Connected bodies and pulleys | |
| Inclined plane | Slope with the angle marked, a block that slides, stays or is pushed up; free-body diagram with the dashed mg sin θ and mg cos θ; a pull at any angle; angle of repose marked on the slider; "does it move?" worked; time and distance to stop. | XI Friction | |
| Collisions | Two blocks on a track sized by mass, moving at u₁ and u₂ then v₁ and v₂; the impact free-body diagram; momentum and kinetic-energy bars before and after; a wall; working with the momentum check and the KE lost. | XI Collisions in one dimension | Coefficient of restitution |
| Projectile motion | Velocity arrows on the path with constant uₓ and changing v_y; H and R marked on the drawing; compare θ with 90° − θ; from a height with the quadratic for the flight time; air drag kept. | XI Projectile motion | |
| Spring | Spring that stretches and squashes with the force arrow; force–extension graph with the energy shaded; series and parallel springs with the effective k. | XI Work and energy; oscillations | |
| SHM | Reference circle beside a mass on a spring (or a pendulum); x, v and a graphed on one clock with quarter-period marks; KE, PE and total as bars; starting phase; seconds pendulum. | XI Oscillations | |
| Waves | Two waves and their sum stacked, with the beat envelope dashed and the beat period marked; a loudness bar; the beats to hear (off until asked); standing waves on strings, open and closed pipes with nodes, antinodes, harmonics and overtones. | XI Waves | |
| DC circuits | Moving current arrows (speed ∝ current); V and I on each part; ammeter and voltmeter; Kirchhoff working (junction and loop laws, with checks) for any circuit; Wheatstone bridge, metre bridge and potentiometer (comparing emfs, internal resistance) with a galvanometer needle; internal resistance and terminal p.d. | XII Current electricity | |
| Capacitors | Plates with charges and field lines; a dielectric slab pushed in, any thickness; two or three capacitors in series or parallel with each one's charge and p.d.; energy as the area under Q–V. | XII Electrostatics | |
| Series LCR | Phasor diagram with φ; impedance triangle; resonance curve with f₀, the supply frequency and the bandwidth shaded; inductive, capacitive or resistive said; working for Z, I, φ, f₀, Q and the power factor. | XII Alternating currents | |
| Snell's law | Named media; i and r marked with arcs; arrows on every ray; the normal; the partly reflected ray; total internal reflection ("TIR: i > i_c") and the grazing ray at exactly i_c; i_c marked; speeds; real and apparent depth. | XII Refraction at plane surfaces | |
| Young's double slit | Slits and screen; the fringes in the light's colour with β, the central maximum and the nth bright and dark fringes marked; the intensity graph. | XII Interference | |
| Bohr model | Orbits with the electron falling and the photon in its colour (or marked UV/IR); energy-level diagram with each series as a group of arrows; Rydberg working; nm, not Å. | XII Atoms | Hydrogen-like ions (left out) |
| Photoelectric effect | Photons striking a plate and electrons leaving (or not); metals with real work functions; Kₘₐₓ–ν with ν₀ and slope h; current–voltage with the stopping potential, at two intensities. | XII Dual nature | |
| Radioactive decay | A grid of 400 nuclei decaying at random, with the count; N–t with half-lives marked; activity; real isotopes; mean life. | | The whole topic (kept for reference) |

### Chemistry

| Tool | Added | Syllabus | Beyond, labelled |
| --- | --- | --- | --- |
| pH and buffers | A beaker in universal indicator's colour; the 0–14 scale with everyday substances; methyl orange and phenolphthalein at this pH; strong and weak acids and bases, acidic and basic buffers, three kinds of salt hydrolysis, dilution; the log steps written out; 10⁻⁸ M HCl correct (6.98). | XI Ionic equilibrium | |
| Solution concentrations | Beaker with its level at the volume, colour by concentration, solute particles and a balance; molarity, molality, normality, mole fraction, mass % and ppm; dilution with two beakers; how to make it, step by step. | XI Mole concept; XII Solutions | |
| Titration curves | The flask in the chosen indicator's colour; methyl orange's and phenolphthalein's ranges shaded on the curve; which indicator suits which titration; equivalence and half-equivalence worked; a link to the titration simulator. | XI Indicators and titrations | |
| Gas laws | A cylinder and piston with particles moving faster when hotter and hitting the walls more often when squeezed; Boyle, Charles, Gay-Lussac, combined and PV = nRT; the matching graph; °C → K and pressure units worked. | XI Physics: perfect gases | |
| Chemical equilibrium | Concentration–time as a reaction settles, then a disturbance (add, remove, squeeze, heat, cool) and the new equilibrium; Le Chatelier for each; Q against K; the ICE table; Kc and Kp. | XI Equilibrium | |
| Rate laws | Zero, first and second order; [A]–t, ln[A]–t and 1/[A]–t, the straight one marked; half-lives; working for [A], t½ and the units of k. | XII Chemical kinetics | Second order |
| Arrhenius equation | Energy profile with Ea, ΔH and a catalyst that lowers the peak; ln k against 1/T with slope −Ea/R; the two-temperature form worked. | XII Chemical kinetics | |
| Electrochemical cells | A cell with the anode and cathode named, electrons moving in the wire and ions in the salt bridge, and a voltmeter; electrodes from a table of reduction potentials; cell notation; E°, the Nernst equation and ΔG = −nFE. | XII Electrochemistry | |

### Mathematics

| Tool | Added | Syllabus | Beyond, labelled |
| --- | --- | --- | --- |
| Binomial expansion | Pascal's triangle with row n lit and each coefficient tied to its term; (p·xᵃ + q·xᵇ)ⁿ; the general term for any r; the middle term(s), the coefficient of xᵏ and the term free of x, each worked. | XI Binomial theorem | |
| Binomial distribution | Bars with the region (=, ≤, ≥, between) shaded; the mean and one standard deviation marked; working with ⁿCₖ pᵏ qⁿ⁻ᵏ and the complement. | XII Probability (distributions and mean) | The binomial distribution |
| Quadratic equations | The parabola with roots, vertex, axis and y-intercept; the discriminant and the nature of the roots; formula, factorisation and completing the square; sum and product; complex roots on an Argand diagram. | XI Quadratic equations | |
| Complex numbers | Argand diagram with z draggable, |z|, arg z and the conjugate; polar and Euler forms; + − × ÷ with the result drawn; square roots worked. | XI Complex numbers | |
| Trigonometric functions | Unit circle with the angle dragged; sin, cos and tan as lengths; ASTC; allied angles on the circle; degrees and radians; graphs of sin, cos, tan and, if wanted, sec, cosec or cot. | XI Trigonometry | |
| Permutations and combinations | ⁿPᵣ and ⁿCᵣ cancelled step by step; every arrangement or selection listed when there are few; circular arrangements (and necklaces); letters of a word with repeats; "at least" selections. | XI Permutations and combinations | |
| Derivatives | The tangent moved by dragging on the graph; f′ below, shaded where f increases; turning points marked; first principles; product, quotient and chain rules. | XI Limits and derivatives; XII Applications | |
| Definite integrals | Signed area (solid above, hatched below) and total area; Riemann rectangles with a table of sums as n grows; area between two curves; antiderivative and limits worked. | XII Integrals; area under curves | |
| Limits | The function near the point with x closing in from both sides; a table from the left and the right; one-sided limits and "the limit does not exist"; 0/0 and standard limits worked. | XI Limits | |
| Vectors | Two vectors dragged by their tips; components; resultant by the triangle or parallelogram law; dot product with the angle; cross product's size as the shaded area; unit vectors and projection; a link to 3D lines and planes. | XII Vectors | |
| Graph plotter | Already had a trace cursor, intersections, labelled functions and zoom/pan with Reset view; v10 adds only its state in the address, with Copy link and Reset. | | |

### Computer Science

| Tool | Added | Syllabus | Beyond, labelled |
| --- | --- | --- | --- |
| Logic gates | Each gate's symbol with lit wires and its expression; a truth table to step through or play; "build this in the Boolean toolkit". | XI/XII Logic gates | |
| Half and full adder | Bit switches; the circuits built from gates with every wire lit; sum and carry; truth tables with the current row marked; a 4-bit ripple-carry adder with the carry passing along. | XII Adders | 4-bit ripple-carry adder |

## Part C: review

Every upgraded tool was screenshotted in both themes at phone (375 px) and desktop (1280 px) widths and looked at (`test-screens/v10/`, not committed). Fixed on the way:

- Labels colliding: the SHM pendulum caption ran off its figure; the LCR phasor labels sat on each other; the impedance triangle's labels left the frame on a phone; the pH scale's substances overlapped; Snell's angle labels sat on the rays; the quadratic's vertex and y-intercept labels collided; the YDSE heading sat on the screen label; the ripple adder's heading sat on the bit labels.
- Wording and units: E written to two decimal places (1.10 V, not 1.1 V); hyphens replaced by true minus signs in the electrode table and Δn; "K_max", "X_L" and "i_c" written with real subscripts, not underscores; given values past three figures no longer show trailing zeros (1.00 × 10⁻⁵, not 1.000 × 10⁻⁵).
- Diagrams: a "−2.8e-17" tick on a graph axis now reads 0; the spring stays on its drawing for typed extensions beyond the slider; the cubic's graph range was narrowed so its turning points can be seen; the Arrhenius profile is scaled so its peak always fits; the radioactive tool's beyond-the-syllabus note moved to the top.
- Truth-table captions rendered between the header and the rows; they are now labels.
- A second pass over all 144 screenshots found labels still meeting on a phone: the YDSE graph's "2nd dark", "centre" and "2nd bright", the limit tool's "from the left" and "from the right", and the quadratic's vertex and roots. The simulators' shared graph drawing now keeps labels clear of each other and of the dots (a row lower, or the other side, or left out where the readout says it already); where there is room it draws exactly as before. The trigonometry tool's P(cos θ, sin θ) label stays inside its drawing and the sin label moved inside the triangle, clear of tan; the capacitor's "d = 2 mm" no longer runs off a phone screen.
- Motion: the segmented choices and Try this buttons had the site's 160 ms colour fade, which ran when a slider or key made a preset match; inside the tools they now change at once. With reduced motion the working (open from the start) no longer fades in.
- The graph plotter's link lost a removed second line (an empty value drops out of the address); it is now written f2=-.
- From the full browser run: typing fast in the graph plotter could set its rows and its state chasing each other (fixed: the rows pass over the echoes of their own writes); the new "In the book" links and the chapter page's tool links were under 44 px tall on a phone (fixed with a taller invisible hit area on touch screens, and the "In the book" lines now wrap as text).
- First load: three Tailwind utilities used only by new tool code were going into the first-load stylesheet, a lucide icon shared with the practice pane was adding a chunk name to the first-load script, and an icon from the first screen was being exported to the tools; all three changed (see Part D).

## Part D: tests and checks

- **Unit tests** with hand-checked values for every new calculation: `tests/unit/v10-physics.test.ts` (51), `v10-chemistry.test.ts` (26), `v10-maths.test.ts` (24), `v10-cs.test.ts` (7). Edge cases the brief names are in them: equal masses in the Atwood machine, μ big enough that nothing moves, total internal reflection at exactly the critical angle, the pH of 10⁻⁸ M acid, n = 0 in the binomial expansion, a zero discriminant.
- **Past-paper numericals**, stored as numbers only: Physics, ISC 2020 (YDSE fringe width and 10th bright fringe), 2018 (potentiometer balance length) and 2018 (shortest Balmer wavelength); Chemistry, 2018 (first-order time for 80%), 2020 and 2024 (activation energy from two temperatures); Maths, 2018 (scalar projection), 2019 and 2017 (areas between curves); Computer Science, 2017 (XNOR), 2019 (half adder SOP) and 2020 (full adder minterms).
- **Whole unit suite:** 8,674 passed, 11 skipped.
- **Browser tests:** `tests/e2e/v10-tools.spec.ts` checks every upgraded tool (and fourteen more set-ups) with axe in both themes at 375 and 1280 px, that nothing moves under reduced motion until stepped, that keyboard changes never animate, and that dragging stays smooth at 4× CPU slowdown. `tool-state.spec.ts` now runs reload, Copy link and Reset on all 36 upgraded tools as well as the study tools. The control sweep and the offline test already cover every simulator. **Final full run: 500 of 501 passed** (46 min). The one failure was the tour's axe check catching the next step mid-fade (its colours a blend of the two); the tour is untouched by v10, the test now waits for the fade, and it passed ten times out of ten. On the way, the first full run found real problems, fixed and re-run: the graph plotter's rows and state chasing each other when typed into quickly; links under 44 px tall on a phone; the working being written out again with the pen on every slider tick (so drags lagged with the CPU slowed); and gaps in the tests themselves (a closed <details> still giving its contents a box, a run of presets ending on the first-visit set-up, the playback time counted as part of a set-up). Dragging with the CPU slowed four times, median and 90th-percentile frame: projectile 16.7 and 33.4 ms, SHM 16.7 and 16.8, metre bridge 16.7 and 16.7, derivative 16.7 and 16.8, and dragging the shapes in the complex numbers, vectors and trigonometry tools 16.7 and 16.8 to 16.9. (On battery, with Windows slowing the processor as well, the projectile's median was 50 ms, down from 150 ms before the working stopped re-typesetting mid-drag.)
- **`scripts/check-private.mjs`**: passed (no run of 15 words from 118 private texts in the 736 shipped files). `papers/` and `data-private/` are untracked and not in the build.
- **`npm run build`** and **`npm run sizes`**: pass.
- **First load:** index.html and every file it loads come to 1,036,306 bytes raw, 29 bytes fewer than master's 1,036,335: the stylesheet lost three utility classes the old simulators used (59 bytes), and the script's list of lazy files has one more entry (30 bytes), the chapter page's touch-target stylesheet. Method in `reports/bundle-sizes.md`.

### Chunk sizes

Each tool is its own chunk, loaded when the tool opens, reached through its group's chunk so the registry on the first load doesn't list it.

| Chunk | Raw | Gzip |
| --- | ---: | ---: |
| Atwood.js | 12.1 KB | 4.1 KB |
| Inclined.js | 11.0 KB | 4.5 KB |
| Collision.js | 11.8 KB | 4.2 KB |
| Projectile.js | 10.9 KB | 4.4 KB |
| Spring.js | 6.6 KB | 2.6 KB |
| Shm.js | 10.8 KB | 4.0 KB |
| Wave.js | 10.6 KB | 4.2 KB |
| Circuits.js | 36.7 KB | 11.5 KB |
| Capacitor.js | 11.9 KB | 4.1 KB |
| Lcr.js | 8.7 KB | 3.1 KB |
| Snell.js | 10.5 KB | 3.7 KB |
| Ydse.js | 7.6 KB | 2.9 KB |
| Bohr.js | 6.0 KB | 2.6 KB |
| Photoelectric.js | 6.9 KB | 3.0 KB |
| Radioactive.js | 4.8 KB | 2.2 KB |
| Ph.js | 11.1 KB | 3.9 KB |
| Molality.js | 8.0 KB | 3.1 KB |
| Titration.js | 11.1 KB | 4.2 KB |
| GasLaw.js | 8.3 KB | 3.3 KB |
| Equilibrium.js | 6.6 KB | 2.9 KB |
| Kinetics.js | 5.3 KB | 2.1 KB |
| Arrhenius.js | 6.1 KB | 2.6 KB |
| Nernst.js | 7.5 KB | 3.0 KB |
| Binomial.js | 5.6 KB | 2.4 KB |
| BinomialProb.js | 4.7 KB | 2.2 KB |
| Quadratic.js | 6.0 KB | 2.6 KB |
| Complex.js | 8.1 KB | 3.3 KB |
| Trig.js | 8.5 KB | 3.2 KB |
| Combinatorics.js | 7.6 KB | 3.2 KB |
| Derivative.js | 4.3 KB | 2.0 KB |
| Integral.js | 7.1 KB | 2.9 KB |
| Limits.js | 4.5 KB | 2.0 KB |
| Vectors.js | 7.9 KB | 2.9 KB |
| Plotter.js | 35.2 KB | 13.1 KB |
| LogicGates.js | 4.4 KB | 1.9 KB |
| Adder.js | 9.5 KB | 3.3 KB |
| kit.css (shared) | 4.7 KB | 1.5 KB |
| Frame.js (shared kit) | 8.3 KB | 3.2 KB |
| Graph.js (shared) | 2.2 KB | 1.2 KB |
| Fbd.js (shared) | 5.2 KB | 2.4 KB |
| gates.js (shared) | 1.7 KB | 0.8 KB |
| Flow.js (shared) | 1.0 KB | 0.7 KB |
| Bars.js (shared) | 0.9 KB | 0.5 KB |

## Not done, and why

- **Hydrogen-like ions (Z) in the Bohr tool**, **general solutions of trigonometric equations** and **complex loci**: not in the 2028 syllabus.
- **Glass slab lateral shift** in Snell's law: not in the syllabus (as v9 decided).
- **The Maxwell–Boltzmann curve** (optional): with real activation energies the tail beyond Ea is too thin to see; the fraction e^(−Ea/RT) is given as a number instead.
- **An animated Riemann sum**: a table of sums for n = 4 to 128 shows the approach more clearly than an animation would.
- **Typing any function into the calculus tools**: they use a fixed list with the derivatives and antiderivatives written out, so the working is exact; typing any function stays the graph plotter's job.
