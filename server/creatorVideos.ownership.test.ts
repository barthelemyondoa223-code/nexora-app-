import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import videosRouter from './creatorVideos.js';
import { getAccountAccess } from './entitlements.js';

type Video = {
  id: string;
  owner_id: string;
  post_id: string | null;
  title: string;
  caption: string;
  media_url: string;
};

test('creator video mutations require the owner and still allow Basic publishing', async () => {
  const owner = `video_owner_${randomUUID()}`;
  const other = `video_other_${randomUUID()}`;
  const app = express();
  app.use(express.json());
  // Test-only identity injection; requests without a fixture identity stay unauthenticated.
  app.use((req, _res, next) => {
    const fixtureUser = req.headers['x-fixture-user'];
    if (typeof fixtureUser === 'string') req.authUserId = fixtureUser;
    next();
  });
  app.use('/videos', videosRouter);

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const originalFetch = globalThis.fetch;
  let blockedExternalCalls = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith(`${base}/`)) {
      blockedExternalCalls++;
      throw new Error('External requests are forbidden in this ownership test');
    }
    return originalFetch(url, init);
  };
  const request = (path: string, method = 'GET', body?: unknown, user?: string) => originalFetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(user ? { 'x-fixture-user': user } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const form = {
    title: 'Owner video',
    caption: 'Original owner caption',
    mediaUrl: 'https://example.invalid/owner-video.mp4',
    posterUrl: null,
    featured: false,
  };

  try {
    await pool.query(
      `INSERT INTO user_profiles (clerk_user_id, display_name)
       VALUES ($1, 'Temporary video owner'), ($2, 'Temporary video visitor')`,
      [owner, other],
    );
    await pool.query(
      `INSERT INTO user_subscriptions (user_id, test_plan_id) VALUES ($1, 'basic'), ($2, 'basic')`,
      [owner, other],
    );

    const publishedPostId = (await pool.query(
      `INSERT INTO social_posts (author_id, caption, type, media_url, status, visibility)
       VALUES ($1, 'Original owner caption', 'video', $2, 'published', 'public') RETURNING id`,
      [owner, form.mediaUrl],
    )).rows[0].id as string;
    const [publishedVideo, draftVideo] = (await pool.query<Video>(
      `INSERT INTO creator_videos (owner_id, title, caption, media_url, post_id)
       VALUES ($1, 'Owner video', 'Original owner caption', $2, $3),
              ($1, 'Owner draft', 'Private draft caption', 'https://example.invalid/draft.mp4', NULL)
       RETURNING id, owner_id, post_id, title, caption, media_url`,
      [owner, form.mediaUrl, publishedPostId],
    )).rows;

    const videoIds = [publishedVideo.id, draftVideo.id];
    const postsBefore = await pool.query(
      `SELECT id, author_id, caption, type, media_url, status, visibility, updated_at
       FROM social_posts WHERE author_id=ANY($1::text[]) ORDER BY id`,
      [[owner, other]],
    );
    const videosBefore = await pool.query(
      `SELECT id, owner_id, post_id, title, caption, media_url, poster_url, featured, updated_at
       FROM creator_videos WHERE id=ANY($1::uuid[]) ORDER BY id`,
      [videoIds],
    );
    const usageBefore = (await pool.query(
      'SELECT count(*)::int AS count FROM ai_usage WHERE owner_id=ANY($1::text[])',
      [[owner, other]],
    )).rows[0].count;

    assert.equal((await getAccountAccess(owner)).plan, 'basic');
    assert.equal((await getAccountAccess(other)).plan, 'basic');

    // An unauthenticated caller cannot create or mutate a creator video.
    assert.equal((await request('/videos', 'POST', form)).status, 401);
    assert.equal((await request(`/videos/${publishedVideo.id}`, 'PUT', { ...form, caption: 'Unauthenticated edit' })).status, 401);
    assert.equal((await request(`/videos/${draftVideo.id}/publish`, 'POST')).status, 401);
    assert.equal((await request(`/videos/${publishedVideo.id}`, 'DELETE')).status, 401);

    // Another account cannot claim ownership at creation or use the owner’s imported media.
    assert.equal((await request('/videos', 'POST', { ...form, ownerId: owner }, other)).status, 400);
    const uploadName = `${randomUUID()}.mp4`;
    await pool.query(
      `INSERT INTO media_uploads (owner_id, filename, mime_type, size_bytes)
       VALUES ($1, $2, 'video/mp4', 24)`,
      [owner, uploadName],
    );
    assert.equal((await request('/videos', 'POST', {
      ...form,
      mediaUrl: `/uploads/${uploadName}`,
    }, other)).status, 403);

    // Cross-account edit, publish and delete requests are rejected.
    assert.equal((await request(`/videos/${publishedVideo.id}`, 'PUT', {
      ...form,
      title: 'Attacker edit',
      caption: 'Attacker changed the owner’s post',
    }, other)).status, 404);
    assert.equal((await request(`/videos/${draftVideo.id}/publish`, 'POST', undefined, other)).status, 404);
    assert.equal((await request(`/videos/${publishedVideo.id}`, 'DELETE', undefined, other)).status, 404);
    assert.equal((await request(`/videos/${draftVideo.id}`, 'DELETE', undefined, other)).status, 404);

    const videosAfterDenied = await pool.query(
      `SELECT id, owner_id, post_id, title, caption, media_url, poster_url, featured, updated_at
       FROM creator_videos WHERE id=ANY($1::uuid[]) ORDER BY id`,
      [videoIds],
    );
    const postsAfterDenied = await pool.query(
      `SELECT id, author_id, caption, type, media_url, status, visibility, updated_at
       FROM social_posts WHERE author_id=ANY($1::text[]) ORDER BY id`,
      [[owner, other]],
    );
    assert.deepEqual(videosAfterDenied.rows, videosBefore.rows, 'denied requests must not edit or delete owner videos');
    assert.deepEqual(postsAfterDenied.rows, postsBefore.rows, 'denied requests must not publish, edit, or delete social posts');
    assert.equal((await pool.query(
      'SELECT count(*)::int AS count FROM ai_usage WHERE owner_id=ANY($1::text[])',
      [[owner, other]],
    )).rows[0].count, usageBefore, 'denied requests must not consume or record xAI usage');

    // Basic users retain the existing ability to publish their own videos.
    const created = await request('/videos', 'POST', form, other);
    assert.equal(created.status, 201);
    const createdVideo = (await created.json() as { video: Video }).video;
    assert.equal(createdVideo.owner_id, other);
    const published = await request(`/videos/${createdVideo.id}/publish`, 'POST', undefined, other);
    assert.equal(published.status, 200);
    const publishedByBasic = (await published.json() as { video: Video }).video;
    assert.equal(publishedByBasic.owner_id, other);
    assert.ok(publishedByBasic.post_id);

    assert.equal((await pool.query(
      'SELECT count(*)::int AS count FROM ai_usage WHERE owner_id=ANY($1::text[])',
      [[owner, other]],
    )).rows[0].count, usageBefore);
    assert.equal(blockedExternalCalls, 0, 'video ownership and Basic publishing must not call external services');
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, other]]);
    await pool.end();
  }
});
