import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { seedDemoVideos, seedDemoVideosIfNeeded, type DemoVideoStyle } from './demoVideosSeed.js';
import { pool } from './db.js';
import socialRouter from './social.js';
import { sellerIsVisibleSql } from './storeVisibility.js';

test('eleven public demo videos seed additively with varied themes and remain idempotent',async()=>{
  await seedDemoVideosIfNeeded();
  const first=await pool.query(
    `SELECT d.seed_key,p.id,p.status,p.visibility,p.media_url,p.hashtags,p.caption,cv.id AS video_id
       FROM demo_video_seeds d JOIN social_posts p ON p.id=d.post_id
       LEFT JOIN creator_videos cv ON cv.post_id=p.id
      WHERE d.seed_key LIKE 'nexora-demo-%' ORDER BY d.seed_key`,
  );
  await seedDemoVideosIfNeeded();
  const second=await pool.query(
    `SELECT count(*)::int AS count FROM demo_video_seeds WHERE seed_key LIKE 'nexora-demo-%'`,
  );
  const productLinks=await pool.query(
    `SELECT count(*)::int AS count
       FROM creator_video_products l JOIN creator_videos cv ON cv.id=l.video_id
       JOIN demo_video_seeds d ON d.post_id=cv.post_id
      WHERE d.seed_key LIKE 'nexora-demo-%'`,
  );
  const productAvailable=await pool.query(
    `SELECT EXISTS(
       SELECT 1 FROM seller_products p JOIN seller_stores s ON s.id=p.store_id
       JOIN user_profiles u ON u.clerk_user_id=s.owner_id
       LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
       WHERE p.published=true AND ${sellerIsVisibleSql}
     ) AS available`,
  );
  const unrelatedProducts=await pool.query(
    `SELECT count(*)::int AS count FROM creator_video_products l
       JOIN creator_videos cv ON cv.id=l.video_id
       JOIN demo_video_seeds d ON d.post_id=cv.post_id
      WHERE d.seed_key LIKE 'nexora-demo-%' AND d.seed_key<>'nexora-demo-video-studio-shop'`,
  );
  assert.equal(first.rowCount,11);
  assert.equal(second.rows[0].count,11);
  assert.equal(productLinks.rows[0].count,productAvailable.rows[0].available?1:0);
  assert.equal(unrelatedProducts.rows[0].count,0);
  for(const row of first.rows){
    assert.equal(row.status,'published');
    assert.equal(row.visibility,'public');
    assert.match(row.media_url,/^https:\/\/.+\.mp4$/);
    assert.ok(Array.isArray(row.hashtags)&&row.hashtags.length>0);
    assert.ok(row.video_id,'each seeded post is attributed to a creator video');
  }
  const history=first.rows.filter(row=>row.seed_key.includes('history'));
  const origins=first.rows.filter(row=>row.seed_key.includes('origin'));
  const studio=first.rows.filter(row=>row.seed_key.includes('studio'));
  assert.equal(history.length,3);
  assert.ok(history.every(row=>['histoire','anecdote','nexora'].every(tag=>row.hashtags.includes(tag))));
  assert.equal(origins.length,2);
  assert.ok(origins.every(row=>['origine','culture','decouverte','nexora'].every(tag=>row.hashtags.includes(tag))));
  assert.equal(studio.length,2);
  assert.ok(studio.every(row=>row.hashtags.includes('coulisses')&&row.hashtags.includes('createur')&&row.hashtags.includes('nexora')));
  assert.match(first.rows.find(row=>row.seed_key.endsWith('studio-shop'))?.caption||'',/boutique/i);
});

test('the video seed can ensure each style independently without duplicates',async()=>{
  const styles:Array<[DemoVideoStyle,number]>=[
    ['history',3],
    ['origins-culture',4],
    ['behind-scenes',3],
    ['product-shop',1],
  ];
  for(const [style,count] of styles){
    assert.equal(await seedDemoVideos([style]),count);
    assert.equal(await seedDemoVideos([style]),count);
  }
  const rows=await pool.query(
    `SELECT count(*)::int AS count FROM demo_video_seeds WHERE seed_key LIKE 'nexora-demo-%'`,
  );
  assert.equal(rows.rows[0].count,11);
});

test('discovery returns all public seeded videos to a new account',async()=>{
  await seedDemoVideosIfNeeded();
  const viewer=`demo_feed_${randomUUID()}`;
  const app=express();
  app.use((req,_res,next)=>{req.authUserId=viewer;next();});
  app.use('/social',socialRouter);
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try{
    await pool.query(
      `INSERT INTO user_profiles(clerk_user_id,username,display_name) VALUES($1,$2,$3)`,
      [viewer,`feed_${randomUUID().replace(/-/g,'').slice(0,16)}`,'Demo feed test'],
    );
    const response=await fetch(`${base}/social/posts?feed=discover&mediaType=video`);
    assert.equal(response.status,200);
    const body=await response.json() as {posts:Array<{id:string}>};
    const expected=await pool.query(
      `SELECT p.id FROM social_posts p JOIN demo_video_seeds d ON d.post_id=p.id
       WHERE d.seed_key LIKE 'nexora-demo-%' AND p.status='published' AND p.visibility='public'`,
    );
    assert.equal(expected.rowCount,11);
    for(const row of expected.rows)assert.ok(body.posts.some(post=>post.id===row.id));
  }finally{
    await new Promise<void>(resolve=>server.close(()=>resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=$1',[viewer]);
  }
});
