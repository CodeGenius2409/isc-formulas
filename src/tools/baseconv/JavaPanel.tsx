// "How to do it in Java": the program for the conversion on screen, the library shortcuts, and a
// button that opens the program in the Java tracer, filled in with this number.
import { Copy, Play } from 'lucide-react';
import { href } from '../../lib/router';
// JavaTokens rather than JavaCode: JavaCode isn't otherwise used outside the first load, and using it
// here would add an export to it.
import { JavaTokens } from '../../components/JavaCode';
import { tokenizeJava } from '../../java/tokens';
import { copyText } from '../../state/toast';
import { fitsLong, javaProgram, shortcuts } from './java';
import { baseName, type Parsed } from './numbers';

export function JavaPanel({ parsed, from, to, places }: { parsed: Parsed | null; from: number; to: number; places: number }) {
  if (!parsed) return <p className="tool-note">Type a number above to see its program.</p>;
  if (from === to) return <p className="tool-note">Choose two different bases above.</p>;
  const code = javaProgram({ whole: parsed.whole, frac: parsed.frac, from, to, places: Math.min(places, 12) });
  const big = !fitsLong(parsed.whole, from);
  const cuts = shortcuts(parsed.value.whole, from, parsed.whole);
  return (
    <div className="bc-panel bc-javapanel">
      <p className="tool-note">
        {from === 10
          ? `Repeated division in a loop: each remainder, taken with %, is the next ${baseName(to)} digit, put in front of the ones before it.`
          : to === 10
            ? 'Each digit times its place value, added up, with the place value multiplied by the base each time.'
            : 'Through decimal, as two methods of a class: toDecimal, then fromDecimal.'}{' '}
        {parsed.frac ? (to === 10 ? 'The fraction’s place values, 1/base, 1/base² and so on, are added as a double.' : 'The fraction uses repeated multiplication, with a double.') : ''}
      </p>
      {big && <p className="bc-warn">This number is too big for Java’s long, so the program only works for numbers up to 9 223 372 036 854 775 807.</p>}
      {parsed.value.neg && <p className="bc-note">The program converts the number without its minus sign.</p>}
      <pre className="bc-java" tabIndex={0} aria-label="Java program">
        <code className="java-code">
          <JavaTokens tokens={tokenizeJava(code)} />
        </code>
      </pre>
      <div className="tool-actions">
        <a className="btn btn-solid" href={href('tools/java', { code })}>
          <Play size={16} aria-hidden /> Open in Java tracer
        </a>
        <button type="button" className="btn btn-line" onClick={() => void copyText(code, 'Program copied')}>
          <Copy size={16} aria-hidden /> Copy the program
        </button>
      </div>

      <h3 className="tool-subhead bc-javasub">The library shortcuts</h3>
      <p className="tool-note">Java can do whole numbers in one call. Exam answers usually want the loop above, so learn both.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="The library shortcuts">
        <table className="isc-table">
          <thead>
            <tr>
              <th scope="col">Call</th>
              <th scope="col">Gives</th>
            </tr>
          </thead>
          <tbody>
            {cuts.map((c) => (
              <tr key={c.code}>
                <td>
                  <code>{c.code}</code>
                </td>
                <td>
                  {c.gives ? <code>"{c.gives}"</code> : '—'}
                  {c.note && <span className="tool-note"> {c.note}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {parsed.frac && <p className="tool-note">These calls take whole numbers only; the fraction needs the loop.</p>}
    </div>
  );
}

export default JavaPanel;
