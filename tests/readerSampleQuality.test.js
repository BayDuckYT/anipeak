import test from 'node:test';
import assert from 'node:assert/strict';
import { getOnePieceSampleUrls, normalizeSampleQuality } from '../src/lib/readerSampleQuality.js';

const chapter = {
  id: 4187, number: 1,
  pages: Array.from({ length: 51 }, (_, i) =>
    'https://pub-56389f4fc14f4af4b80a25136a28126e.r2.dev/manga/One%20Piece/ch_1/' +
    String(i + 1).padStart(3, '0') + '.webp'),
};

test('the AI sample is restricted to the processed chapter and pages', () => {
  const urls = getOnePieceSampleUrls('one-piece', chapter);
  assert.equal(urls.length, 51);
  assert.match(urls[0], /one-piece-ai-4k-v1\/ch_1\/001\.webp$/);
  assert.equal(getOnePieceSampleUrls('other', chapter), null);
  assert.equal(getOnePieceSampleUrls('one-piece', { ...chapter, id: 42 }), null);
  assert.equal(getOnePieceSampleUrls('one-piece', { ...chapter, pages: chapter.pages.slice(1) }), null);
  const changed = [...chapter.pages];
  changed[0] = 'https://example.com/001.webp';
  assert.equal(getOnePieceSampleUrls('one-piece', { ...chapter, pages: changed }), null);
});

test('sample quality accepts known modes and defaults to AI for the sample', () => {
  assert.equal(normalizeSampleQuality(null), 'ai4k');
  assert.equal(normalizeSampleQuality('original'), 'original');
  assert.equal(normalizeSampleQuality('invalid'), 'ai4k');
});
