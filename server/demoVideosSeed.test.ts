import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('application startup does not automatically create demo content', async () => {
  const entrypoint = await readFile(new URL('./index.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(entrypoint, /demoVideosSeed|seedDemoVideos/);
});

test('the package exposes no command that writes sample videos to the app database', async () => {
  const packageText = await readFile(new URL('../package.json', import.meta.url), 'utf8');
  const packageJson = JSON.parse(packageText) as { scripts?: Record<string, string> };
  assert.equal(packageJson.scripts?.['seed:videos'], undefined);
});
