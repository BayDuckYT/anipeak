import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeReaderQuality, readerQualityFilter, READER_QUALITY_OPTIONS } from '../src/lib/readerImageQuality.js';

test('reader quality defaults safely and accepts all supported settings', () => {
  assert.equal(normalizeReaderQuality(null), 'balanced');
  assert.equal(normalizeReaderQuality('invalid'), 'balanced');
  for (const { value } of READER_QUALITY_OPTIONS) assert.equal(normalizeReaderQuality(value), value);
});

test('original quality bypasses filtering', () => {
  assert.equal(readerQualityFilter('original'), undefined);
  assert.equal(readerQualityFilter('balanced'), 'url(#mahora-reader-balanced)');
  assert.equal(readerQualityFilter('sharp'), 'url(#mahora-reader-sharp)');
});
