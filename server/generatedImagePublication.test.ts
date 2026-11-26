import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import { createGenerateImageRouter } from './generateImage.js';
import { uploadApiRouter, uploadedMediaRouter } from './uploads.js';
import socialRouter from './social.js';

test('generated image is uploaded only on confirmation and persists as an owned photo publication', async () => {
  const owner = `generated-image-${randomUUID()}`, other = `generated-other-${randomUUID()}`;
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=', 'base64');
  const app = express();
  app.use(express.json());
  // Test-only identity; the real app mounts Clerk's requireAuthenticatedUser.
  app.use((req, res, next) => {
    const user = req.header('x-test-user');
    if (user === owner || user === other) req.authUserId = user;
    if (req.path.startsWith('/api/') && !req.authUserId) { res.sendStatus(401); return; }
    next();
  });
  app.use('/api/generate-image', createGenerateImageRouter({
    isConfigured: () => true,
    generate: async () => ({ imageBase64: bytes.toString('base64'), mimeType: 'image/png' }),
  }));
  app.use('/api/upload', uploadApiRouter);
  app.use('/uploads', uploadedMediaRouter);
  app.use('/api/social', socialRouter);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Test failure' });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(done => server.once('listening', done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let filename: string | undefined;
  const request = (path: string, user: string | null, options: RequestInit = {}) => fetch(`${base}${path}`, {
    ...options, headers: { ...options.headers, ...(user ? { 'x-test-user': user } : {}) },
  });
  const post = (path: string, body: unknown, user = owner) => request(path, user, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Image owner'),($2,'Other account')`, [owner, other]);
    const generated = await post('/api/generate-image', { prompt: 'Test fixture image' });
    assert.equal(generated.status, 200);
    const payload = await generated.json() as { imageBase64: string; mimeType: string };
    const beforeConfirmation = await pool.query('SELECT count(*)::int AS count FROM media_uploads WHERE owner_id=$1', [owner]);
    assert.equal(beforeConfirmation.rows[0].count, 0, 'preview generation does not upload automatically');
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(payload.imageBase64, 'base64')], { type: payload.mimeType }), 'generated.png');
    const upload = await request('/api/upload', owner, { method: 'POST', body: form });
    assert.equal(upload.status, 201);
    const media = await upload.json() as { url: string };
    filename = media.url.slice('/uploads/'.length);
    assert.equal((await request(media.url, owner)).status, 200);
    assert.equal((await request(media.url, other)).status, 404);
    assert.equal((await request(media.url, null)).status, 404);
    const postBody = { caption: 'Texte conservé', type: 'image', mediaUrl: media.url, hashtags: ['nexora'], visibility: 'public' };
    assert.equal((await post('/api/social/posts', postBody, other)).status, 403, 'another account cannot publish the image');
    const published = await post('/api/social/posts', postBody);
    assert.equal(published.status, 201, await published.clone().text());
    const id = (await published.json() as { id: string }).id;
    const stored = await pool.query('SELECT author_id,type,media_url,caption FROM social_posts WHERE id=$1', [id]);
    assert.deepEqual(stored.rows[0], { author_id: owner, type: 'image', media_url: media.url, caption: 'Texte conservé' });
    const publicImage = await request(media.url, null);
    assert.equal(publicImage.status, 200);
    assert.deepEqual(Buffer.from(await publicImage.arrayBuffer()), bytes);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, other]]);
    if (filename) await unlink(resolve(process.cwd(), 'uploads', filename)).catch(() => undefined);
    await pool.end();
  }
});
