// When a search finds nothing: the closest formula names, and the query with each word spelled as the book
// spells it. The search itself already forgives small slips; this reaches further, for the help text only.

/** Edit distance with swaps of neighbouring letters (so "lnes" is one step from "lens"). */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev2: number[] = [];
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const row = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
    }
    prev2 = prev;
    prev = row;
  }
  return prev[n];
}

const wordsOf = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** How far a word may be from the book's word and still be offered. */
const reach = (w: string) => (w.length <= 3 ? 1 : w.length <= 6 ? 2 : 3);

/** The book's word nearest to w, if one is near enough; of equally near words, the one the book uses most. */
function nearestWord(w: string, vocabulary: Map<string, number>): string | null {
  let best: string | null = null;
  let bestD = reach(w) + 1;
  for (const [v, count] of vocabulary) {
    if (Math.abs(v.length - w.length) > bestD) continue;
    const d = distance(w, v);
    if (d < bestD || (d === bestD && best !== null && count > vocabulary.get(best)!)) {
      best = v;
      bestD = d;
    }
  }
  return best;
}

export interface NearMatches<T> {
  /** The query respelt with the book's words, when that changes it. */
  respelt: string | null;
  /** Up to `limit` entries whose names come closest to the query's words. */
  closest: T[];
}

export function nearMatches<T extends { name: string }>(query: string, entries: T[], limit = 5): NearMatches<T> {
  const words = wordsOf(query).filter((w) => w.length > 1);
  if (!words.length) return { respelt: null, closest: [] };
  const vocabulary = new Map<string, number>();
  for (const e of entries) for (const w of wordsOf(e.name)) if (w.length > 1) vocabulary.set(w, (vocabulary.get(w) ?? 0) + 1);
  const scored: { e: T; score: number }[] = [];
  for (const e of entries) {
    const name = wordsOf(e.name);
    let score = 0;
    let found = 0;
    for (const w of words) {
      let d = Infinity;
      for (const n of name) d = Math.min(d, n.startsWith(w) ? 0 : distance(w, n));
      if (d <= reach(w)) {
        found++;
        score += d;
      }
    }
    if (found) scored.push({ e, score: (words.length - found) * 10 + score + name.length * 0.1 });
  }
  scored.sort((a, b) => a.score - b.score);

  // Respell each word as the best-matching name spells it ("lnes" is one slip from both "lens" and "lines";
  // "lnes formla" means the lens formula), or else as the book's nearest word.
  const top = scored[0] ? wordsOf(scored[0].e.name) : [];
  const fixed = words.map((w) => {
    if (vocabulary.has(w)) return w;
    const inTop = top.filter((n) => distance(w, n) <= reach(w)).sort((x, y) => distance(w, x) - distance(w, y))[0];
    return inTop ?? nearestWord(w, vocabulary) ?? w;
  });
  const respelt = fixed.join(' ') !== words.join(' ') ? fixed.join(' ') : null;
  return { respelt, closest: scored.slice(0, limit).map((s) => s.e) };
}
