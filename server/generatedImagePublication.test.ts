import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import { createGenerateImageRouter } from './generateImage.js';
import { uploadApiRouter } from './uploads.js';
import socialRouter from './social.js';

test('generated images stay in the preview until confirmed, then upload locally before publication', async () => {
  const owner = `generated-image-${randomUUID()}`;
  const imageBytes = Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001', 'hex');
  let uploadedFilename = '';
  const app = express();
  app.use(express.json());
  // Test-only identity; the real application mounts Clerk's requireAuthenticatedUser.
  app.use((req, res, next) => {
    if (req.header('x-test-user') === owner) req.authUserId = owner;
    if (!req.authUserId) { res.sendStatus(401); return; }
    next();
  });
  app.use('/api/generate-image', createGenerateImageRouter({
    getApiKey: () => 'test-key',
    generateImage: async () => ({ imageBase64: imageBytes.toString('base64'), mimeType: 'image/png' }),
  }));
  app.use('/api/upload', uploadApiRouter);
  app.use('/api/social', socialRouter);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(500).json({ error: error instanceof Error ? error.message : 'Test failure' });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(done => server.once('listening', done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-test-user': owner }, body: JSON.stringify(body),
  });
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Image owner')`, [owner]);
    const generated = await post('/api/generate-image', { prompt: 'Un paysage futuriste' });
    assert.equal(generated.status, 200);
    const payload = await generated.json() as { imageDataUrl: string; provider: string };
    assert.equal(payload.provider, 'gemini-image');
    assert.ok(payload.imageDataUrl.startsWith('data:image/png;base64,'));
    const beforeConfirmation = await pool.query('SELECT count(*)::int AS count FROM social_posts WHERE author_id=$1', [owner]);
    assert.equal(beforeConfirmation.rows[0].count, 0, 'generation alone does not publish a post');
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM media_uploads WHERE owner_id=$1', [owner])).rows[0].count, 0,
      'generation alone does not persist an orphaned media file');

    const form = new FormData();
    form.append('file', new Blob([imageBytes], { type: 'image/png' }), 'generated.png');
    const uploaded = await fetch(`${base}/api/upload`, { method: 'POST', headers: { 'x-test-user': owner }, body: form });
    assert.equal(uploaded.status, 201, await uploaded.clone().text());
    const media = await uploaded.json() as { url: string; mimeType: string; sizeBytes: number };
    assert.match(media.url, /^\/uploads\/[0-9a-f-]{36}\.png$/i);
    uploadedFilename = media.url.slice('/uploads/'.length);
    assert.equal(media.mimeType, 'image/png');

    const published = await post('/api/social/posts', {
      caption: 'Texte conservé', type: 'image', mediaUrl: media.url, hashtags: ['nexora'], visibility: 'private',
    });
    assert.equal(published.status, 201, await published.clone().text());
    const id = (await published.json() as { id: string }).id;
    const stored = await pool.query('SELECT author_id,type,media_url,caption,visibility FROM social_posts WHERE id=$1', [id]);
    assert.deepEqual(stored.rows[0], {
      author_id: owner, type: 'image', media_url: media.url, caption: 'Texte conservé', visibility: 'private',
    });
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM media_uploads WHERE owner_id=$1', [owner])).rows[0].count, 1);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    if (uploadedFilename) await unlink(resolve(process.cwd(), 'uploads', uploadedFilename)).catch(() => undefined);
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=$1', [owner]);
    await pool.end();
  }
});
