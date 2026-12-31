import test from 'node:test';
import assert from 'node:assert/strict';
import { getChapterNeighbors, parseChapterSlug } from '../src/lib/readerUtils.js';

test('finds adjacent chapters with gaps and decimal numbers', () => {
  const chapters = [{ number: 8 }, { number: '3.5' }, { number: 1 }, { number: 5 }];
  assert.equal(getChapterNeighbors(chapters, 3.5).previous.number, 1);
  assert.equal(getChapterNeighbors(chapters, 3.5).next.number, 5);
});
test('handles boundaries and invalid numbers', () => {
  assert.deepEqual(getChapterNeighbors([], 1), { previous: null, next: null });
  assert.equal(getChapterNeighbors([{ number: 1 }, { number: 'bad' }], 1).next, null);
});
test('accepts valid chapter URLs and rejects malformed ones', () => {
  assert.equal(parseChapterSlug('bolum-12.5'), 12.5);
  assert.equal(parseChapterSlug('bolum-0'), 0);
  for (const slug of ['bolum-', '12', 'bolum-1x', 'bolum--1']) assert.equal(parseChapterSlug(slug), null);
});
