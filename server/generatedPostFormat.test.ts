import assert from 'node:assert/strict';
import { test } from 'node:test';
import { separateGeneratedHashtags } from './generatedPostFormat.js';

test('separates generated hashtags from the caption and removes duplicates', () => {
  const result = separateGeneratedHashtags('Une nouvelle collection arrive bientôt !\n#Mode #Création #mode');
  assert.equal(result.caption, 'Une nouvelle collection arrive bientôt !');
  assert.deepEqual(result.hashtags, ['Mode', 'Création']);
});

test('supports accented and underscored hashtag names', () => {
  const result = separateGeneratedHashtags('Découvrez #été_2026 et #Créateurs');
  assert.equal(result.caption, 'Découvrez et');
  assert.deepEqual(result.hashtags, ['été_2026', 'Créateurs']);
});

test('limits generated hashtag count and tag length', () => {
  const result = separateGeneratedHashtags(
    `${Array.from({ length: 14 }, (_, index) => `#tag${index}`).join(' ')} #${'x'.repeat(41)}`,
  );
  assert.equal(result.hashtags.length, 12);
  assert.equal(result.hashtags[0], 'tag0');
  assert.equal(result.hashtags[11], 'tag11');
});
