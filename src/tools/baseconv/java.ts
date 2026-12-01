// "How to do it in Java": a short ISC-style program for the conversion on screen, with the division
// method in a loop (not just the library call), filled in with the number. The tests run every one
// in the Java tracer's own interpreter and compare its output with the converter's.
import { baseName } from './numbers';

const NAMES: Record<number, string> = { 2: 'Binary', 8: 'Octal', 10: 'Decimal', 16: 'Hex' };
const className = (from: number, to: number) => `${NAMES[from] ?? `Base${from}`}To${NAMES[to] ?? `Base${to}`}`;

export interface JavaSource {
  /** The number's digits as typed, without sign. */
  whole: string;
  frac: string | null;
  from: number;
  to: number;
  places: number;
}

/** Whether a whole part fits Java's long, which the programs use. */
export const fitsLong = (whole: string, base: number) => [...whole].reduce((s, c) => s * BigInt(base) + BigInt('0123456789ABCDEF'.indexOf(c)), 0n) <= 9223372036854775807n;

const FROM_DECIMAL = (indent: string) =>
  [
    `static String fromDecimal(long n, int base) {`,
    `    String digits = "0123456789ABCDEF";`,
    `    if (n == 0) return "0";`,
    `    String result = "";`,
    `    while (n > 0) {`,
    `        int r = (int) (n % base);       // the remainder is the next digit`,
    `        result = digits.charAt(r) + result;  // read upwards: put it in front`,
    `        n = n / base;`,
    `    }`,
    `    return result;`,
    `}`,
  ].map((l) => indent + l);

const FRACTION_FROM_DECIMAL = (indent: string) =>
  [
    `static String fractionFromDecimal(double f, int base, int places) {`,
    `    String digits = "0123456789ABCDEF";`,
    `    String result = "";`,
    `    for (int i = 1; i <= places && f > 0; i++) {`,
    `        f = f * base;`,
    `        int d = (int) f;                 // the whole-number part is the next digit`,
    `        result = result + digits.charAt(d);  // read downwards: put it after`,
    `        f = f - d;`,
    `    }`,
    `    return result;`,
    `}`,
  ].map((l) => indent + l);

const TO_DECIMAL = (indent: string) =>
  [
    `static long toDecimal(String s, int base) {`,
    `    String digits = "0123456789ABCDEF";`,
    `    long value = 0;`,
    `    long place = 1;                      // base to the power 0`,
    `    for (int i = s.length() - 1; i >= 0; i--) {`,
    `        int d = digits.indexOf(s.charAt(i));`,
    `        value = value + d * place;       // digit times its place value`,
    `        place = place * base;`,
    `    }`,
    `    return value;`,
    `}`,
  ].map((l) => indent + l);

const FRACTION_TO_DECIMAL = (indent: string) =>
  [
    `static double fractionToDecimal(String s, int base) {`,
    `    String digits = "0123456789ABCDEF";`,
    `    double value = 0;`,
    `    double place = 1.0 / base;           // base to the power -1`,
    `    for (int i = 0; i < s.length(); i++) {`,
    `        int d = digits.indexOf(s.charAt(i));`,
    `        value = value + d * place;`,
    `        place = place / base;`,
    `    }`,
    `    return value;`,
    `}`,
  ].map((l) => indent + l);

/**
 * The program. From decimal: repeated division (and multiplication for a fraction). To decimal:
 * digits times place values. Between two other bases: through decimal, with both methods.
 */
export function javaProgram(src: JavaSource): string {
  const { from, to, places } = src;
  const frac = src.frac && src.frac.replace(/0+$/, '') ? src.frac : null;
  const name = className(from, to);
  const methods: string[][] = [];
  const main: string[] = [];
  if (from === 10) {
    methods.push(FROM_DECIMAL('    '));
    main.push(`long n = ${src.whole};`);
    if (frac) {
      methods.push(FRACTION_FROM_DECIMAL('    '));
      main.push(`double f = 0.${frac};`);
      main.push(`System.out.println(fromDecimal(n, ${to}) + "." + fractionFromDecimal(f, ${to}, ${places}));`);
    } else main.push(`System.out.println(fromDecimal(n, ${to}));`);
  } else if (to === 10) {
    methods.push(TO_DECIMAL('    '));
    main.push(`String s = "${src.whole}";`);
    if (frac) {
      methods.push(FRACTION_TO_DECIMAL('    '));
      main.push(`String f = "${frac}";`);
      main.push(`System.out.println(toDecimal(s, ${from}) + fractionToDecimal(f, ${from}));`);
    } else main.push(`System.out.println(toDecimal(s, ${from}));`);
  } else {
    methods.push(TO_DECIMAL('    '), FROM_DECIMAL('    '));
    main.push(`String s = "${src.whole}";`);
    main.push(`long n = toDecimal(s, ${from});       // first to decimal`);
    if (frac) {
      methods.push(FRACTION_TO_DECIMAL('    '), FRACTION_FROM_DECIMAL('    '));
      main.push(`double f = fractionToDecimal("${frac}", ${from});`);
      main.push(`System.out.println(fromDecimal(n, ${to}) + "." + fractionFromDecimal(f, ${to}, ${places}));`);
    } else main.push(`System.out.println(fromDecimal(n, ${to}));   // then to ${baseName(to)}`);
  }
  return [
    `class ${name} {`,
    ...methods.flatMap((m) => [...m, '']),
    `    public static void main(String[] args) {`,
    ...main.map((l) => `        ${l}`),
    `    }`,
    `}`,
  ].join('\n');
}

export interface Shortcut {
  code: string;
  gives: string;
  note?: string;
}

/** The library calls for a whole number that fits an int: what each one gives for this number. */
export function shortcuts(value: bigint, from: number, digitsInFrom: string): Shortcut[] {
  const fits = value >= 0n && value <= 2147483647n;
  const n = fits ? String(value) : 'n';
  const out: Shortcut[] = [
    { code: `Integer.toBinaryString(${n})`, gives: fits ? value.toString(2) : '' },
    { code: `Integer.toOctalString(${n})`, gives: fits ? value.toString(8) : '' },
    { code: `Integer.toHexString(${n})`, gives: fits ? value.toString(16) : '', note: 'in small letters' },
    { code: `Integer.toString(${n}, 5)`, gives: fits ? value.toString(5) : '', note: 'any base from 2 to 36' },
  ];
  if (from !== 10 && fits) out.push({ code: `Integer.parseInt("${digitsInFrom}", ${from})`, gives: String(value), note: `reads ${baseName(from)} digits` });
  else out.push({ code: `Integer.parseInt("1011", 2)`, gives: '11', note: 'reads digits in any base' });
  return out;
}
