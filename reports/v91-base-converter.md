# v9.1: the number base converter

The converter at `#/tools/baseconv` was four boxes and one line of place values written as "1×2^7". It is now a study tool like the v9 ones: its state is in the address and saved on the device, it has Copy link and Reset, and every conversion is worked out as an ISC answer is written, with a check at the end.

## What was built

**The number.** Five boxes that update together: decimal, binary, octal, hexadecimal, and "Any base" from 2 to 16 (marked beyond the syllabus).

- **Fractions:** 10.625 and 1010.101 are accepted. "Places after the point" (6 by default, up to 20) sets where a fraction that doesn't end is cut off. Each box whose fraction is cut off says so. When the digits repeat, it shows them overlined: 0.1 in binary is 0.00̅0̅1̅1̅…
- **What can be typed:** letters in either case, a leading 0b, 0o or 0x, the base written after the number as (1011)₂ or (1011)2, and spaces or thin spaces between digit groups.
- **A wrong character** is shown under a dotted red line, with the reason: "8 isn’t a binary digit: binary uses only 0 and 1."
- **Grouping:** binary digits are spaced in 4s, or 3s when octal is involved. A switch turns this off.

**From and To.** Choosing two bases shows the method for that conversion, as a student writes it. Swap reverses it. Eight examples sit under "Try".

**The working**, typeset with KaTeX, for each kind of conversion:

| Conversion | Method shown |
| --- | --- |
| Decimal to any base, whole part | The division ladder: the base on the left, each quotient under a line, the remainder at the right. An arrow labelled "read the remainders upwards". Remainders above 9 are shown as letters ("15 → F"). |
| Decimal to any base, fraction | Repeated multiplication, a row per step ("0.625 × 2 = 1.25 → 1"), with the carried digit in red pen and an arrow reading down. It says whether it stopped because the fraction became 0 or because the places ran out, and shows any repeat. |
| Any base to decimal | Each digit under its position and its place value (2⁷ … 2⁰, 2⁻¹), then digit × place value, then the sum and the total. Hexadecimal letters are given their values. |
| Binary to octal or hexadecimal | The bits in groups of 3 or 4 from the point (the whole part leftwards, the fraction rightwards), with the padding zeros pale and a note on why they were added. Each group's digit sits under it. |
| Octal or hexadecimal to binary | Each digit over its 3 or 4 bits. |
| Octal and hexadecimal | Through binary ("Convert to binary first, then regroup"), with both stages shown, or through decimal as a second method to compare. |
| Anything else | Through decimal, with both stages shown (beyond the syllabus). |

Every working ends with a check, converting the answer back. A cut-off answer is checked as "just under" the number, never with a tick. The steps are written out one after another as they arrive (a fade under reduced motion, and nothing from the keyboard). "Step through" shows one step per press of Next step, or of an arrow key, with Back and Show all. Copy working copies the whole working as plain text. "Show working" can be closed, so a student can try first and then look.

**Below the converter:**

- **Common mistakes:** reading the remainders the wrong way, forgetting to pad groups, treating hexadecimal letters wrongly, and stopping fraction multiplication too early.
- **Quick reference:** 0 to 15 in all four bases, and powers of 2 up to 2¹⁶. "Print the table" prints only the table.
- **Place values:** a row of 4, 8, 12 or 16 bit switches, with an option for ½, ¼ and ⅛. Each switch shows its place value above it. Tapping one flips it and every box updates. From the keyboard, the arrow keys, Home and End move between switches, and Space flips one.
- **Arithmetic:** addition, subtraction and multiplication in binary, octal or hexadecimal.
  - Carries are written above the columns. A borrow shows the crossed-out digit with its new value above it. Multiplication shows the shifted partial products, then their sum.
  - Each column says what happened in it ("1 + 1 = 10: write 0, carry 1").
  - The answer is checked in decimal.
- **Complements**, in 4, 8 or 16 bits:
  - Negative numbers: the bits flipped for the 1's complement, then 1 added, with its carries, for the 2's complement.
  - Subtraction by complement, in the ISC style: 1's complement with the end-around carry, or 2's complement with the carry discarded. The width defaults to "as written", as the papers do.
  - Signed addition, with overflow warnings explained by the signs.
  - A table of the ranges each width can hold.
- **Character codes:**
  - Characters to their ASCII or Unicode codes in decimal, binary and hexadecimal, and codes back to characters.
  - ASCII, ISCII and Unicode explained in four lines.
  - BCD, marked beyond the syllabus.
- **Practice:**
  - "Give me a question" asks one of 16 kinds of conversion the papers set, some with fractions.
  - The answer is checked at once, and the score is kept for the session.
  - A wrong answer shows the working and, where it can be told, which step went wrong: remainders read downwards, digits added without their place values, groups taken from the wrong end, hexadecimal letters written as numbers, a letter read as 1, a fraction stopped too early, the whole or fraction part wrong, the answer in another base, or one digit too many or too few.
- **In Java:**
  - An ISC-style program for the conversion on screen, filled in with the number. It uses the division method in a loop (`fromDecimal` and `toDecimal` methods, with `%` and `/`) and repeated multiplication for a fraction.
  - The library shortcuts (`Integer.toBinaryString`, `toOctalString`, `toHexString`, `toString(n, base)` and `parseInt(s, base)`), with what each gives for this number.
  - "Open in Java tracer" opens the program in the Java tracer, listed there as "From the number base converter". It never replaces the student's own program.

**Practice, mock papers and the teacher generator.** There are four new Class XI blueprints: conversions, conversions with fractions, arithmetic in a base, and subtraction by 1's or 2's complement. Their answers are the converter's own working, and "Open in tool" opens the converter on the exact question.

**Layout.** On a desktop, the number and the choices are on the left and the working on the right; below them come the mistakes and the reference, then tabs for the rest. On a phone, everything is in one column, the number first, with no sideways scrolling. Wide ladders, tables, bit rows and code scroll inside their own boxes, which take keyboard focus. Touch targets are 44 px. Screen readers get the ladder, the groups, the place values and the multiplication table read out as sentences.

## The syllabus

From the 2028 Class XI syllabus, unit 1 "System of Numeration" and unit 2 "Encodings", and the Class XI papers (the 2019 and 2027 specimens and the 2026 item bank):

| Topic | Where the syllabus or papers ask it | In the tool |
| --- | --- | --- |
| Positional notation, the idea of a base | Unit 1; item bank (which base a numeral can't be in; 33 in base b = 27) | Place-value chart; the place-value working; the digit check |
| Conversions between binary, octal, decimal and hexadecimal | Unit 1; every paper | All the methods above |
| Fractional parts | 2019 specimen (10110.101)₂ → octal, (111011.11)₂ → hexadecimal; 2027 "align the binary points" | Fractions in every conversion, in addition and in subtraction |
| Addition, subtraction, multiplication in different bases | Unit 1 (multiplication "without decimals"); 2027 hexadecimal subtraction and octal multiplication; 2019 and item bank binary multiplication | Arithmetic tab; multiplication of whole numbers only |
| 1's and 2's complement | Unit 1 ("for addition and subtraction"); 2019 and 2027 "using 1's complement" | Complements tab |
| Conversion algorithms in pseudo code, as methods of a class | Unit 1; Class XII recursion for "conversion between bases" | In Java tab |
| ASCII, ISCII, Unicode, and Java's use of Unicode | Unit 2; item bank (7-bit ASCII's 128 codes; Unicode for mixed scripts) | Character codes tab |

## Beyond the syllabus

These are marked so in the tool:

- Bases other than 2, 8, 10 and 16, in the Any base box and the From and To lists.
- BCD.

Two things are extras, not syllabus topics: signed addition with overflow, which goes a step past "addition and subtraction by complement", and the library shortcuts in Java. Neither needs marking: the first uses only what the syllabus teaches, and the second is ordinary Java.

## Decisions

All of them are in `DECISIONS.md` under "v9.1 base converter". The main ones:

- **1's and 2's complement are in the syllabus**, which settles the open question from v9. Fractions are in too, and BCD is beyond the syllabus.
- **Two mistakes in the 2027 specimen's answer key:** (5B3C)₁₆ − (2F19)₁₆ is (2C23)₁₆, not (583A7)₁₆, and (5273)₈ × (23)₈ is (145741)₈, not (145025)₈. Its MCQ for (34975)₁₀ in hexadecimal has no right option: the answer is (889F)₁₆. The tests use the correct answers.
- **Numbers are exact:** a whole part and a fraction as a ratio of big integers, so 0.1 stays one tenth. Fractions are cut off, not rounded, as the papers' working is, and the working says so.
- **The ladder divides until the quotient is 0**, so the last remainder is written like the others.
- **Typing in a box makes it "From"**, and choosing "From" rewrites the number in that base, so nothing is lost.
- **The first load is unchanged.** The converter is its own chunk, reached through the Computer Science simulators' chunk. index.html and everything it loads are the same code as v9's, byte for byte (1,036,335 bytes raw).

## Tests

- **Unit** (`tests/unit/baseconv.test.ts`, 59 tests):
  - every conversion pair, with and without fractions, against hand-worked answers;
  - 1,000 random numbers to bases 2, 4, 8, 10 and 16 and back;
  - repeat detection, and padding when grouping;
  - addition, subtraction and multiplication against decimal, 300 random pairs in three bases;
  - 2's complement for every value at 4 and 8 bits, and every subtraction at 4 bits by both methods;
  - the generated Java programs, run in the Java tracer's interpreter, giving the converter's answers.
- **Past papers** (`tests/unit/baseconv-papers.test.ts`): 16 number-system questions from the papers, stored as numbers only, in 17 checks.
- **Blueprints** (`tests/unit/v9-tool-blueprints.test.ts`): each new blueprint generated 60 times, every answer checked another way, and every link checked to open that question.
- **Playwright** (`tests/e2e/baseconv.spec.ts`):
  - typing, errors, each method, step-through, practice and its slip, the printable reference, "Open in Java tracer" and the keyboard on the bit chart;
  - axe on every panel in both themes at 375 and 1280 px, with no sideways scrolling.
- **Shared suites:** the tool is in the control sweep (mouse, touch and keyboard), the reload, Copy link and Reset tests, and the offline test.

Results of the full runs are at the end of this report.

## Results

- **Vitest:** 8,566 passed and 11 skipped (the same 11 as v9). The new and changed files are `baseconv.test.ts`, `baseconv-papers.test.ts` and `v9-tool-blueprints.test.ts`.
- **Playwright:** 458 tests. The full run had 457 passed and 1 failed: the offline "every tool answers its controls" test, which turned out to be flaky in the test itself (see `DECISIONS.md`). After the fix it passed four runs in a row, and the whole offline file passed.
- **Privacy and build:** `npm run build` passes, and check-private passes: no run of 15 words from the 118 private texts is in the 687 shipped files, and `papers/` and `data-private/` are untracked.
- **Sizes:** `reports/bundle-sizes.md` is regenerated. The first load is the same code as v9's, byte for byte (1,036,335 bytes raw). The converter's own chunk is 20 KB gzipped, plus 17 KB of modules shared with other tools, loaded only when it opens and saved for offline use.
- **Screenshots** were taken in both themes at 390 and 1280 px, and of each panel at 360 px, and checked against DESIGN.md: hairlines and the margin rule, no cards, shadows or gradients, the red pen or yellow chalk only on what to notice, and the mono face only for digits and code. Two layout faults they showed were fixed: the arrow beside a one-row ladder stretched its row, and the rule in a multiplication sat below the carries.
