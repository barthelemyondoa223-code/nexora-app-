import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AiVideoScript } from './aiVideoScriptsApi.js';
import {
  AI_REEL_DEFAULT_AUDIO_URL,
  AI_REEL_MUSIC_LABEL,
  buildSubtitleTimeline,
  reelDurationSeconds,
  selectReelMimeType,
  wrapSubtitleWords,
} from './aiReelRenderer.js';

const script: AiVideoScript = {
  topic: 'Conseils vidéo',
  platform: 'tiktok',
  duration: '15s',
  tone: 'educational',
  hook: 'Arrêtez de filmer comme ça.',
  scenes: [
    { scene: 1, timing: '3–8s', dialogue: 'Rapprochez-vous de la fenêtre.', screenAction: 'Plan près de la fenêtre.' },
    { scene: 2, timing: '8–15s', dialogue: 'Verrouillez la mise au point.', screenAction: 'Montrer la mise au point.' },
  ],
  visualPrompt: 'Fond abstrait bleu et violet.',
  hashtags: ['video', 'creation', 'nexora', 'conseils', 'mobile'],
};

test('Reel duration maps every supported choice to seconds', () => {
  assert.equal(reelDurationSeconds('15s'), 15);
  assert.equal(reelDurationSeconds('30s'), 30);
  assert.equal(reelDurationSeconds('60s'), 60);
});

test('default Nexora music URL points to the bundled original royalty-free loop', () => {
  const audioPath = resolve(process.cwd(), 'public', AI_REEL_DEFAULT_AUDIO_URL.replace(/^\/+/, ''));
  const audio = readFileSync(audioPath);
  assert.equal(audio.toString('ascii', 0, 4), 'RIFF');
  assert.equal(audio.toString('ascii', 8, 12), 'WAVE');
  assert.ok(audio.length > 100_000);
  assert.match(AI_REEL_MUSIC_LABEL, /libre de droits/);
});

test('subtitle timeline starts with the hook and ends at the selected duration', () => {
  const timeline = buildSubtitleTimeline(script);
  assert.equal(timeline[0].text, script.hook);
  assert.equal(timeline[0].end, 3);
  assert.equal(timeline[0].isHook, true);
  assert.equal(timeline[1].start, timeline[0].end);
  assert.equal(timeline[timeline.length - 1]?.end, 15);
  assert.equal(timeline[1].scene, 1);
  assert.equal(timeline[2].scene, 2);
});

test('subtitle scene time is weighted by the spoken word count', () => {
  const timeline = buildSubtitleTimeline({
    ...script,
    scenes: [
      { scene: 1, timing: '', dialogue: 'Court.', screenAction: '' },
      { scene: 2, timing: '', dialogue: 'Cette scène comporte beaucoup plus de mots.', screenAction: '' },
    ],
  });
  assert.ok(timeline[2].end - timeline[2].start > timeline[1].end - timeline[1].start);
  assert.equal(timeline[timeline.length - 1]?.end, 15);
});

test('mime selection prefers a supported browser format and reports unsupported browsers', () => {
  assert.equal(selectReelMimeType(type => type.startsWith('video/webm')), 'video/webm;codecs=vp9');
  assert.equal(selectReelMimeType(type => type === 'video/webm'), 'video/webm');
  assert.equal(selectReelMimeType(type => type === 'video/mp4'), 'video/mp4');
  assert.equal(selectReelMimeType(() => false), null);
});

test('subtitle words wrap without splitting words and retain their source positions', () => {
  const lines = wrapSubtitleWords(['un', 'deux', 'trois', 'quatre'], 130, text => text.length * 10);
  assert.deepEqual(lines.map(line => line.words.map(word => word.text)), [['un', 'deux', 'trois'], ['quatre']]);
  assert.deepEqual(lines.map(line => line.words.map(word => word.index)), [[0, 1, 2], [3]]);
});
