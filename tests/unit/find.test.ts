// v11 part 3: the empty Find page's recent searches, and the help when a search finds nothing.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Chunk, Manifest, SharedEntry } from '../../src/data/types';
import { distance, nearMatches } from '../../src/search/near';
import { clearSearches, forgetSearch, noteSearch, SEARCH_LIMIT, searchesStore } from '../../src/state/searches';

const generated = path.resolve('src/data/generated');
const read = <T,>(name: string): T => JSON.parse(fs.readFileSync(path.join(generated, name), 'utf8')) as T;
const manifest = read<Manifest>('manifest.json');
const shared = read<Record<string, SharedEntry>>('shared.json');
const book: { id: string; name: string }[] = [];
for (const s of manifest.subjects) {
  for (const c of s.classes) {
    for (const u of read<Chunk>(c.chunk).units) for (const sub of u.subtopics) for (const it of sub.items) book.push('ref' in it ? { id: it.ref, name: shared[it.ref].name } : { id: it.id, name: it.name });
  }
}

describe('recent searches', () => {
  beforeEach(() => clearSearches());

  it('keep the newest first, once each, and at most eight', () => {
    for (let i = 1; i <= 10; i++) noteSearch(`query ${i}`);
    expect(searchesStore.get()).toHaveLength(SEARCH_LIMIT);
    expect(SEARCH_LIMIT).toBe(8);
    expect(searchesStore.get()[0]).toBe('query 10');
    noteSearch('  Query   5 ');
    expect(searchesStore.get()[0]).toBe('Query 5');
    expect(searchesStore.get().filter((q) => q.toLowerCase() === 'query 5')).toHaveLength(1);
  });

  it('ignore empty and one-letter searches', () => {
    noteSearch('   ');
    noteSearch('a');
    expect(searchesStore.get()).toEqual([]);
  });

  it('remove one, or all', () => {
    noteSearch('molarity');
    noteSearch('lens formula');
    forgetSearch('molarity');
    expect(searchesStore.get()).toEqual(['lens formula']);
    clearSearches();
    expect(searchesStore.get()).toEqual([]);
  });
});

describe('when nothing matches', () => {
  it('counts a swap of two letters as one slip', () => {
    expect(distance('lnes', 'lens')).toBe(1);
    expect(distance('molarty', 'molarity')).toBe(1);
    expect(distance('', 'abc')).toBe(3);
  });

  it('respells the query with the book’s words and offers the nearest names', () => {
    const near = nearMatches('lnes formla', book);
    expect(near.respelt).toBe('lens formula');
    expect(near.closest.map((f) => f.name)).toContain('Lens formula');
    const molar = nearMatches('molaritty', book);
    expect(molar.respelt).toBe('molarity');
    expect(molar.closest.some((f) => /molarity/i.test(f.name))).toBe(true);
  });

  it('says nothing when there is nothing near', () => {
    const near = nearMatches('zzzzqqqq', book);
    expect(near.respelt).toBeNull();
    expect(near.closest).toEqual([]);
  });
});
