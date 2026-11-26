import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import socialRouter from './social.js';

test('published Discover posts include the owner’s text/photos, hide drafts/private posts, and keep latest publication first', async () => {
  const owner = `feed-owner-${randomUUID()}`;
  const other = `feed-other-${randomUUID()}`;
  const app = express();
  app.use(express.json());
  // Test-only user identity; production routes stay behind Clerk authentication.
  app.use((req, res, next) => {
    const id = req.header('x-test-user');
    if (id === owner || id === other) req.authUserId = id;
    if (!req.authUserId) { res.sendStatus(401); return; }
    next();
  });
  app.use('/api/social', socialRouter);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Test failure' });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(done => server.once('listening', done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/social`;
  const request = (path: string, user = owner, init: RequestInit = {}) => fetch(`${base}${path}`, {
    ...init, headers: { ...init.headers, 'x-test-user': user },
  });
  const create = async (input: {
    caption: string; type: 'text' | 'image' | 'video'; mediaUrl?: string;
    status?: 'published' | 'draft'; visibility?: 'public' | 'followers' | 'private';
  }, user = owner) => {
    const response = await request('/posts', user, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hashtags: [], ...input }),
    });
    assert.equal(response.status, 201, await response.clone().text());
    return await response.json() as { id: string; status: string; visibility: string };
  };
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Feed owner'),($2,'Feed other')`, [owner, other]);
    const ownText = await create({ caption: 'Public text from feed owner', type: 'text' });
    const ownImage = await create({
      caption: 'Public generated photo from feed owner', type: 'image',
      mediaUrl: 'https://image.pollinations.ai/prompt/test?width=1024&height=1024&nologo=true&seed=1',
    });
    const draft = await create({ caption: 'Draft stays hidden', type: 'text', status: 'draft' });
    const privatePost = await create({ caption: 'Private stays hidden', type: 'image', mediaUrl: 'https://example.com/private.jpg', visibility: 'private' });
    const otherVideo = await create({ caption: 'Public community video', type: 'video', mediaUrl: 'https://example.com/video.mp4' }, other);
    assert.equal(ownText.status, 'published', 'Publish default is persisted as published');
    assert.equal(ownImage.status, 'published');
    assert.equal(draft.status, 'draft', 'draft action must persist draft rather than published');
    assert.equal(privatePost.visibility, 'private');
    const statusRows = await pool.query(
      `SELECT id,type,status,visibility,media_url FROM social_posts WHERE id=ANY($1::uuid[])`,
      [[ownText.id, ownImage.id, draft.id, privatePost.id, otherVideo.id]],
    );
    assert.equal(statusRows.rows.find(row => row.id === ownText.id)?.status, 'published');
    assert.equal(statusRows.rows.find(row => row.id === ownImage.id)?.status, 'published');
    assert.equal(statusRows.rows.find(row => row.id === draft.id)?.status, 'draft');
    assert.equal(
      statusRows.rows.find(row => row.id === ownImage.id)?.media_url,
      'https://image.pollinations.ai/prompt/test?width=1024&height=1024&nologo=true&seed=1',
      'the generated image URL is persisted as text, not as image bytes',
    );

    const base64Response = await request('/posts', owner, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caption: 'Base64 is rejected clearly', type: 'image', hashtags: [],
        mediaUrl: 'data:image/png;base64,AA==',
      }),
    });
    assert.equal(base64Response.status, 400);
    assert.match((await base64Response.json() as { error: string }).error, /Base64.*importez le fichier/i);

    const oversizedUrlResponse = await request('/posts', owner, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caption: 'Long media URL is rejected', type: 'image', hashtags: [],
        mediaUrl: `https://image.pollinations.ai/prompt/${'x'.repeat(2050)}`,
      }),
    });
    assert.equal(oversizedUrlResponse.status, 400);
    assert.match((await oversizedUrlResponse.json() as { error: string }).error, /2 048 caractères/);

    // Ensure the recently published generated image is newer than the seed video.
    await pool.query(`UPDATE social_posts SET created_at=now()-interval '1 minute' WHERE id=$1`, [otherVideo.id]);
    const feedResponse = await request('/posts?feed=discover');
    assert.equal(feedResponse.status, 200);
    const feed = (await feedResponse.json() as { posts: Array<{ id: string; mediaType: string; status: string; userId: string }> }).posts;
    const ids = feed.map(post => post.id);
    assert.ok(ids.includes(ownText.id), 'the owner’s own public text post is not excluded');
    assert.ok(ids.includes(ownImage.id), 'public generated photos are included without a media filter');
    assert.ok(ids.includes(otherVideo.id), 'public videos remain included');
    assert.ok(!ids.includes(draft.id), 'drafts never enter Discover');
    assert.ok(!ids.includes(privatePost.id), 'private posts never enter Discover');
    assert.deepEqual(feed.slice(0, 2).map(post => post.id), [ownImage.id, ownText.id], 'new public posts sort above older featured videos');
    assert.ok(feed.every(post => post.status === 'published'));

    const videoOnly = await request('/posts?feed=discover&mediaType=video');
    const filtered = (await videoOnly.json() as { posts: Array<{ id: string; mediaType: string }> }).posts;
    assert.ok(filtered.length > 0);
    assert.ok(filtered.every(post => post.mediaType === 'video'), 'an explicit media filter still works for other screens');
    assert.ok(!filtered.some(post => post.id === ownImage.id));
  } finally {
    server.closeAllConnections();
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, other]]);
    await pool.end();
  }
});
