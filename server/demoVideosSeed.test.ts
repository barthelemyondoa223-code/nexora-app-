import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedDemoVideosIfNeeded } from './demoVideosSeed.js';
import { pool } from './db.js';

test('four public demo videos seed additively and remain idempotent',async()=>{
  await seedDemoVideosIfNeeded();
  const first=await pool.query(
    `SELECT d.seed_key,p.id,p.status,p.visibility,p.media_url,p.hashtags,cv.id AS video_id
       FROM demo_video_seeds d JOIN social_posts p ON p.id=d.post_id
       LEFT JOIN creator_videos cv ON cv.post_id=p.id
      WHERE d.seed_key LIKE 'nexora-demo-video-%' ORDER BY d.seed_key`,
  );
  await seedDemoVideosIfNeeded();
  const second=await pool.query(
    `SELECT count(*)::int AS count FROM demo_video_seeds WHERE seed_key LIKE 'nexora-demo-video-%'`,
  );
  assert.equal(first.rowCount,4);
  assert.equal(second.rows[0].count,4);
  for(const row of first.rows){
    assert.equal(row.status,'published');
    assert.equal(row.visibility,'public');
    assert.match(row.media_url,/^https:\/\/.+\.mp4$/);
    assert.ok(Array.isArray(row.hashtags)&&row.hashtags.length>0);
    assert.ok(row.video_id,'each seeded post is attributed to a creator video');
  }
});
