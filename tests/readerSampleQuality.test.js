import test from 'node:test';
import assert from 'node:assert/strict';
import { getReaderAi4kUrls, normalizeSampleQuality } from '../src/lib/readerSampleQuality.js';

const chapter = {
  id: 4187,
  number: 1,
  pages: Array.from({ length: 51 }, (_, i) =>
    'https://pub-56389f4fc14f4af4b80a25136a28126e.r2.dev/manga/One%20Piece/ch_1/' +
    String(i + 1).padStart(3, '0') + '.webp'),
};

test('the AI 4K reader is restricted to manifest-covered chapters and valid R2 pages', () => {
  const urls = getReaderAi4kUrls('one-piece', chapter);
  assert.equal(urls.length, 51);
  assert.match(urls[0], /one-piece-ai-4k-v1\/ch_1\/001\.webp$/);
  assert.equal(getReaderAi4kUrls('other', chapter), null);
  assert.equal(getReaderAi4kUrls('one-piece', { ...chapter, number: 99999 }), null);
  assert.equal(getReaderAi4kUrls('one-piece', { ...chapter, pages: chapter.pages.slice(1) }), null);
  const changed = [...chapter.pages];
  changed[0] = 'https://example.com/001.webp';
  assert.equal(getReaderAi4kUrls('one-piece', { ...chapter, pages: changed }), null);
});

test('sample quality accepts known modes and defaults to AI for the sample', () => {
  assert.equal(normalizeSampleQuality(null), 'ai4k');
  assert.equal(normalizeSampleQuality('original'), 'original');
  assert.equal(normalizeSampleQuality('invalid'), 'ai4k');
});
