import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import videosRouter from './creatorVideos.js';
import socialRouter from './social.js';
import { decideMissionApproval } from './aiApprovals.js';
import { ensureProfileExperienceSchema } from './profileExperienceSchema.js';

type Video = { id: string; owner_id: string; post_id: string | null; featured: boolean; is_reel: boolean; effective_featured?: boolean };
const payload = async <T>(response: Response) => await response.json() as T;

test('creator videos persist, publish once, respect owners/tiers and support offline linked missions', async () => {
  const first = `video_test_${randomUUID()}`, second = `video_test_${randomUUID()}`;
  const app = express();
  app.use(express.json());
  // Isolated harness accepts only synthetic fixtures, never changes app authentication.
  app.use((req, res, next) => {
    const owner = req.headers['x-fixture-user'];
    if (owner !== first && owner !== second) { res.sendStatus(401); return; }
    req.authUserId = owner; next();
  });
  app.use('/videos', videosRouter);
  app.use('/social', socialRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const originalFetch = globalThis.fetch;
  let externalCalls = 0;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith(`${base}/`)) { externalCalls++; throw new Error('Provider and media requests are forbidden in local video flows'); }
    return originalFetch(url, init);
  };
  const request = (path: string, method = 'GET', body?: unknown, owner = first) => fetch(`${base}${path}`, {
    method, headers: { 'Content-Type': 'application/json', 'x-fixture-user': owner },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const form = { title: 'Temporary clip', caption: 'Une légende de test', mediaUrl: 'https://example.invalid/video.mp4', posterUrl: null, featured: false, isReel: true };
  const mine = async (owner = first) => payload<{ videos: Video[]; canFeature: boolean; canSimulate: boolean }>(await request('/videos/mine', 'GET', undefined, owner));
  const catalog = async () => payload<{ videos: Video[] }>(await request('/videos/catalog'));
  try {
    await ensureProfileExperienceSchema();
    await pool.query(`INSERT INTO user_profiles (clerk_user_id,display_name) VALUES ($1,'Temporary creator'),($2,'Temporary creator')`, [first, second]);
    assert.equal((await request('/videos', 'POST', { ...form, ownerId: second })).status, 400);
    assert.equal((await request('/videos', 'POST', { ...form, mediaUrl: 'javascript:alert(1)' })).status, 400);
    assert.equal((await request('/videos', 'POST', { ...form, mediaUrl: 'https://name:pass@example.invalid/video.mp4' })).status, 400);
    assert.equal((await request('/videos', 'POST', { ...form, featured: true })).status, 403);
    const localVideo=`${randomUUID()}.mp4`,localPoster=`${randomUUID()}.png`;
    await pool.query(
      `INSERT INTO media_uploads(owner_id,filename,mime_type,size_bytes) VALUES
       ($1,$2,'video/mp4',24),($1,$3,'image/png',24)`,[first,localVideo,localPoster],
    );
    const localDraft=await request('/videos','POST',{...form,mediaUrl:`/uploads/${localVideo}`,posterUrl:`/uploads/${localPoster}`});
    assert.equal(localDraft.status,201);
    const localVideoId=(await payload<{video:Video}>(localDraft)).video.id;
    assert.equal((await request('/videos','POST',{...form,mediaUrl:`/uploads/${localVideo}`,posterUrl:`/uploads/${localPoster}`},second)).status,403);
    assert.equal((await request(`/videos/${localVideoId}`,'DELETE')).status,204);
    const created = await request('/videos', 'POST', form);
    assert.equal(created.status, 201);
    const video = (await payload<{ video: Video }>(created)).video;
    assert.equal(video.owner_id, first);
    assert.equal(video.post_id, null);
    assert.equal(video.is_reel, true);
    assert.equal((await mine()).videos.length, 1);
    assert.equal((await mine(second)).videos.length, 0);
    assert.ok(!(await catalog()).videos.some(item => item.id === video.id));
    for (const [suffix, method, body] of [['', 'PUT', form], ['', 'DELETE', undefined], ['/publish', 'POST', undefined]] as const) {
      assert.equal((await request(`/videos/${video.id}${suffix}`, method, body, second)).status, 404);
    }
    assert.equal((await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'creator' })).status, 403);
    const published = await Promise.all([request(`/videos/${video.id}/publish`, 'POST'), request(`/videos/${video.id}/publish`, 'POST')]);
    assert.ok(published.every(response => response.status === 200));
    const postIds = await Promise.all(published.map(async response => (await payload<{ video: Video }>(response)).video.post_id));
    assert.ok(postIds[0]);
    assert.equal(postIds[0], postIds[1]);
    const updated = await request(`/videos/${video.id}`, 'PUT', { ...form, caption: 'Nouvelle légende', posterUrl: 'https://example.invalid/poster.jpg' });
    assert.equal(updated.status, 200);
    assert.equal((await pool.query('SELECT caption FROM social_posts WHERE id=$1', [postIds[0]])).rows[0].caption, 'Nouvelle légende');
    const feed = await payload<{ posts: { id: string; userId: string; posterUrl: string; isReel: boolean }[] }>(await request(`/social/posts?postId=${postIds[0]}`));
    assert.equal(feed.posts[0].userId, first);
    assert.equal(feed.posts[0].posterUrl, 'https://example.invalid/poster.jpg');
    assert.equal(feed.posts[0].isReel, true);
    const normalPost = await request('/social/posts', 'POST', { caption: 'Autre vidéo', type: 'video', mediaUrl: form.mediaUrl });
    assert.equal(normalPost.status, 201);
    const normalId = (await payload<{ id: string }>(normalPost)).id;
    assert.ok((await mine()).videos.some(item => item.post_id === normalId));
    // Existing posts are adopted without changing author or duplicating the post.
    const legacy = (await pool.query(`INSERT INTO social_posts(author_id,caption,type,media_url) VALUES ($1,'Vidéo existante','video',$2) RETURNING id`, [first, form.mediaUrl])).rows[0].id;
    assert.ok((await mine()).videos.some(item => item.post_id === legacy));
    assert.equal((await mine()).videos.filter(item => item.post_id === legacy).length, 1);
    await pool.query(`INSERT INTO user_subscriptions (user_id,test_plan_id) VALUES ($1,'premium')`, [first]);
    assert.equal((await mine()).canFeature, false);
    assert.equal((await mine()).canSimulate, false);
    await pool.query(`UPDATE user_subscriptions SET test_plan_id='pro' WHERE user_id=$1`, [first]);
    assert.equal((await mine()).canFeature, true);
    assert.equal((await mine()).canSimulate, true);
    assert.equal((await request(`/videos/${video.id}`, 'PUT', { ...form, featured: true })).status, 200);
    const showcase = (await catalog()).videos;
    assert.equal(showcase[0].id, video.id);
    assert.equal(showcase[0].effective_featured, true);
    const direct = await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'creator', requireApproval: false });
    assert.equal(direct.status, 201);
    const mission = (await payload<{ mission: { id: string; status: string; execution_mode: string; creator_video_id: string; prompt_tokens: number; description: string } }>(direct)).mission;
    assert.equal(mission.status, 'done');
    assert.equal(mission.execution_mode, 'local_test');
    assert.equal(mission.creator_video_id, video.id);
    assert.match(mission.description, /Temporary clip/);
    assert.equal(mission.prompt_tokens, 0);
    assert.equal((await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'creator' }, second)).status, 403);
    await pool.query(`INSERT INTO user_subscriptions (user_id,test_plan_id) VALUES ($1,'pro')`, [second]);
    assert.equal((await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'creator' }, second)).status, 404);
    const reviewResponse = await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'executive', requireApproval: true });
    assert.equal(reviewResponse.status, 201);
    const review = await payload<{ mission: { id: string; status: string }; approval: { id: string } }>(reviewResponse);
    assert.equal(review.mission.status, 'review');
    assert.equal(await decideMissionApproval(second, review.approval.id, 'approved'), null);
    await decideMissionApproval(first, review.approval.id, 'approved');
    const afterApproval = (await pool.query('SELECT status,result FROM ai_missions WHERE id=$1', [review.mission.id])).rows[0];
    assert.equal(afterApproval.status, 'done');
    assert.match(afterApproval.result, /SIMULATION LOCALE/);
    // No automatic publication by simulation: the original post is unchanged.
    assert.equal((await pool.query('SELECT caption FROM social_posts WHERE id=$1', [postIds[0]])).rows[0].caption, form.caption);
    await pool.query(`UPDATE user_subscriptions SET test_plan_id='basic' WHERE user_id=$1`, [first]);
    assert.equal((await catalog()).videos.find(item => item.id === video.id)?.effective_featured, false);
    assert.equal((await request(`/videos/${video.id}/simulate`, 'POST', { agentId: 'creator' })).status, 403);
    assert.equal((await request(`/videos/${video.id}`, 'PUT', { ...form, featured: true })).status, 403);
    assert.equal((await request(`/videos/${video.id}`, 'PUT', form)).status, 200);
    await pool.query(`INSERT INTO social_comments (post_id,author_id,content) VALUES ($1,$2,'Temporary comment')`, [postIds[0], second]);
    assert.equal((await request(`/videos/${video.id}`, 'DELETE')).status, 204);
    assert.equal((await pool.query('SELECT 1 FROM social_posts WHERE id=$1', [postIds[0]])).rowCount, 0);
    assert.equal((await pool.query('SELECT 1 FROM social_comments WHERE post_id=$1', [postIds[0]])).rowCount, 0);
    const retained = (await pool.query('SELECT creator_video_id,description FROM ai_missions WHERE id=$1', [mission.id])).rows[0];
    assert.equal(retained.creator_video_id, null);
    assert.match(retained.description, /Temporary clip/);
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM ai_usage WHERE owner_id=ANY($1::text[])', [[first, second]])).rows[0].count, 0);
    assert.ok((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[first, second]])).rows.every(row => row.role === 'member'));
    assert.equal(externalCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[first, second]]);
    await pool.end();
  }
});
