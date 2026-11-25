import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeHashtag } from '../shared/hashtags.js';

test('strips unwanted punctuation from hashtag boundaries', () => {
  assert.equal(normalizeHashtag('mode('), 'mode');
  assert.equal(normalizeHashtag('))#été_2026('), 'été_2026');
  assert.equal(normalizeHashtag('tech!!!'), 'tech');
});

test('rejects empty, overlong, or non-string hashtags', () => {
  assert.equal(normalizeHashtag('('), null);
  assert.equal(normalizeHashtag('x'.repeat(41)), null);
  assert.equal(normalizeHashtag(null), null);
});
