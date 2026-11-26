import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import { createGenerateImageRouter } from './generateImage.js';
import socialRouter from './social.js';

test('Pollinations URL persists directly as a photo without any local upload or automatic publication', async () => {
  const owner = `generated-image-${randomUUID()}`;
  const app = express();
  app.use(express.json());
  // Test-only identity; the real application mounts Clerk's requireAuthenticatedUser.
  app.use((req, res, next) => {
    if (req.header('x-test-user') === owner) req.authUserId = owner;
    if (!req.authUserId) { res.sendStatus(401); return; }
    next();
  });
  app.use('/api/generate-image', createGenerateImageRouter({ seed: () => 123 }));
  app.use('/api/social', socialRouter);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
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
    const payload = await generated.json() as { imageUrl: string };
    const beforeConfirmation = await pool.query('SELECT count(*)::int AS count FROM social_posts WHERE author_id=$1', [owner]);
    assert.equal(beforeConfirmation.rows[0].count, 0, 'URL generation does not publish a post');
    const published = await post('/api/social/posts', {
      caption: 'Texte conservé', type: 'image', mediaUrl: payload.imageUrl, hashtags: ['nexora'], visibility: 'private',
    });
    assert.equal(published.status, 201, await published.clone().text());
    const id = (await published.json() as { id: string }).id;
    const stored = await pool.query('SELECT author_id,type,media_url,caption,visibility FROM social_posts WHERE id=$1', [id]);
    assert.deepEqual(stored.rows[0], {
      author_id: owner, type: 'image', media_url: payload.imageUrl, caption: 'Texte conservé', visibility: 'private',
    });
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM media_uploads WHERE owner_id=$1', [owner])).rows[0].count, 0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=$1', [owner]);
    await pool.end();
  }
});
