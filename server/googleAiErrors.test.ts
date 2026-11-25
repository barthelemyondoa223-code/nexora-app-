import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@google/genai';
import { googleAiFailure } from './googleAiErrors.js';

test('explains temporary Google AI overload with a retry suggestion', () => {
  const failure = googleAiFailure(new ApiError({ status: 503, message: 'overloaded' }));
  assert.equal(failure.status, 503);
  assert.match(failure.message, /très demandé/i);
  assert.match(failure.message, /réessayer dans quelques instants/i);
});

test('distinguishes Google AI quota limits from temporary overload', () => {
  const failure = googleAiFailure(new ApiError({ status: 429, message: 'rate limited' }));
  assert.equal(failure.status, 429);
  assert.match(failure.message, /limite de requêtes/i);
  assert.match(failure.message, /quotas et la facturation/i);
});

test('does not expose raw provider errors for unknown failures', () => {
  const failure = googleAiFailure(new Error('private provider detail'));
  assert.equal(failure.status, 503);
  assert.doesNotMatch(failure.message, /private provider detail/);
});
