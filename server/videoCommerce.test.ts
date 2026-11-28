import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import videosRouter from './creatorVideos.js';
import socialRouter from './social.js';
import storesRouter from './stores.js';
import { createVideoProductsRouter } from './videoProducts.js';
import { previewCheckoutGuard } from './previewCheckout.js';

test('short-video interactions, creator attribution and validated shop links persist without payment or xAI', async () => {
  const author = `video_shop_test_${randomUUID()}`;
  const viewer = `video_shop_test_${randomUUID()}`;
  const seller = `video_shop_test_${randomUUID()}`;
  let catalogCalls = 0, externalCalls = 0;
  const catalogReader = async () => {
    catalogCalls++;
    // Isolated test-only fixture; no product is seeded into the actual shop.
    return { products: [{ handle: 'test-item', name: 'Temporary Shopify fixture', price: 19.99, currency: 'USD', images: [], shopName: 'Test only' }] };
  };
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const id = req.headers['x-fixture-user'];
    if (![author,viewer,seller].includes(String(id))) { res.sendStatus(401); return; }
    req.authUserId = String(id); next();
  });
  app.use('/videos', createVideoProductsRouter(catalogReader));
  app.use('/videos', videosRouter);
  app.use('/social', socialRouter);
  app.use('/stores', storesRouter);
  app.post('/checkout', previewCheckoutGuard, (_req, res) => { externalCalls++; res.sendStatus(200); });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (!String(url).startsWith(`${base}/`)) { externalCalls++; throw new Error('No provider calls permitted in these local video tests'); }
    return originalFetch(url, init);
  };
  const request = (path: string, method = 'GET', body?: unknown, owner = author) => fetch(`${base}${path}`, {
    method, headers: { 'Content-Type': 'application/json', 'x-fixture-user': owner },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = async <T>(response: Response) => await response.json() as T;
  type Video = { id: string; post_id: string; product: { id: string; source: string; price: number } | null };
  type FeedPost = { id: string; userId: string; liked: boolean; likes: number; commentsCount: number; shares: number; isFollowing: boolean; products: { id: string; name: string; source: string; price: number }[] };
  const feed = async () => json<{ posts: FeedPost[] }>(await request('/social/posts?mediaType=video', 'GET', undefined, viewer));
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES ($1,'Temporary creator'),($2,'Temporary viewer'),($3,'Temporary seller')`, [author, viewer, seller]);
    await pool.query(`UPDATE user_profiles SET role='seller' WHERE clerk_user_id=$1`, [seller]);
    await pool.query(`INSERT INTO user_subscriptions(user_id,test_plan_id) VALUES($1,'premium')`, [seller]);
    const storeId = (await pool.query(`INSERT INTO seller_stores(owner_id,name) VALUES($1,'Temporary shop') RETURNING id`, [seller])).rows[0].id;
    const productId = (await pool.query(
      `INSERT INTO seller_products(store_id,name,price_cents,published) VALUES($1,'Temporary actual database product',1234,true) RETURNING id`, [storeId],
    )).rows[0].id;
    const hiddenProduct = (await pool.query(
      `INSERT INTO seller_products(store_id,name,price_cents,published) VALUES($1,'Temporary hidden product',2000,false) RETURNING id`, [storeId],
    )).rows[0].id;
    const video = (await json<{ video: Video }>(await request('/videos', 'POST', {
      title:'Temporary video',caption:'Temporary caption',mediaUrl:'https://example.invalid/video.mp4',posterUrl:null,featured:false,
    }))).video;
    const published = (await json<{ video: Video }>(await request(`/videos/${video.id}/publish`, 'POST'))).video;
    const postId = published.post_id;
    await request('/social/posts', 'POST', { type:'text',caption:'Temporary text must not enter video feed',hashtags:[] });
    assert.ok((await feed()).posts.every(post => post.id !== undefined));
    assert.equal((await feed()).posts.filter(post => post.userId === author).length, 1);
    assert.equal((await request('/social/posts?mediaType=unsupported')).status, 400);
    const options = await json<{ products:{id:string}[] }>(await request('/videos/product-options?source=local'));
    assert.ok(options.products.some(product => product.id === productId));
    assert.ok(!options.products.some(product => product.id === hiddenProduct));
    const link = { source:'local',productId };
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', link, viewer)).status, 404);
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', { ...link,price:0 })).status, 400);
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', { ...link,productId:hiddenProduct })).status, 404);
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', link)).status, 200);
    let linked = (await feed()).posts.find(post => post.id === postId)!;
    assert.equal(linked.products[0].id, productId);
    assert.equal(linked.products[0].source, 'local');
    assert.equal(linked.products[0].price, 12.34);
    // Product details are accessible to a viewer, not restricted to seller accounts.
    assert.equal((await request(`/stores/products/${productId}`, 'GET', undefined, viewer)).status, 200);
    await pool.query('UPDATE seller_products SET price_cents=1550 WHERE id=$1', [productId]);
    assert.equal((await feed()).posts.find(post => post.id === postId)!.products[0].price, 15.5);
    for (let i = 0; i < 2; i++) assert.equal((await request(`/social/posts/${postId}/like`, 'PUT', { liked:true }, viewer)).status, 200);
    assert.equal((await request(`/social/posts/${postId}/comments`, 'POST', { content:'Temporary real comment' }, viewer)).status, 201);
    assert.equal((await request(`/social/users/${author}/follow`, 'PUT', { following:true }, viewer)).status, 200);
    for (let i = 0; i < 2; i++) assert.equal((await request(`/social/posts/${postId}/share`, 'POST', undefined, viewer)).status, 200);
    linked = (await feed()).posts.find(post => post.id === postId)!;
    assert.equal(linked.likes, 1);
    assert.equal(linked.liked, true);
    assert.equal(linked.commentsCount, 1);
    assert.equal(linked.shares, 1);
    assert.equal(linked.isFollowing, true);
    const profile = await json<{user:{isCreator:boolean;videosCount:number;isAdmin:boolean}}>(await request(`/social/users/${author}`));
    assert.equal(profile.user.isCreator, true);
    assert.equal(profile.user.videosCount, 1);
    assert.equal(profile.user.isAdmin, false);
    assert.equal((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id=$1', [author])).rows[0].role, 'member');
    await pool.query('UPDATE seller_products SET published=false WHERE id=$1', [productId]);
    assert.deepEqual((await feed()).posts.find(post => post.id === postId)!.products, []);
    assert.equal((await request(`/stores/products/${productId}`, 'GET', undefined, viewer)).status, 404);
    await pool.query('UPDATE seller_products SET published=true WHERE id=$1', [productId]);
    await pool.query(`UPDATE user_subscriptions SET test_plan_id='basic' WHERE user_id=$1`, [seller]);
    assert.equal((await request(`/stores/products/${productId}`, 'GET', undefined, viewer)).status, 200,
      'real seller role is independent from the historical test-plan value');
    await pool.query(`UPDATE user_subscriptions SET test_plan_id='premium' WHERE user_id=$1`, [seller]);
    await pool.query(`UPDATE user_profiles SET role='member' WHERE clerk_user_id=$1`, [seller]);
    assert.deepEqual((await feed()).posts.find(post => post.id === postId)!.products, [],
      'historical test-plan value alone does not expose the seller product');
    assert.equal((await request(`/stores/products/${productId}`, 'GET', undefined, viewer)).status, 404);
    // Shopify handles are validated by the injected catalogue, never client labels.
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', { source:'shopify',productId:'test-item' }, viewer)).status, 404);
    assert.equal(catalogCalls, 0);
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', { source:'shopify',productId:'missing-item' })).status, 404);
    assert.equal((await request(`/videos/${video.id}/product`, 'PUT', { source:'shopify',productId:'test-item' })).status, 200);
    assert.equal((await feed()).posts.find(post => post.id === postId)!.products[0].source, 'shopify');
    const mine = await json<{videos:Video[]}>(await request('/videos/mine'));
    assert.equal(mine.videos.find(item => item.id === video.id)?.product?.id, 'test-item');
    const beforeReading = catalogCalls;
    await feed();
    assert.equal(catalogCalls, beforeReading, 'reading feed never probes provider or regenerates metadata');
    assert.equal((await request(`/videos/${video.id}/product`, 'DELETE', undefined, viewer)).status, 404);
    assert.equal((await request(`/videos/${video.id}/product`, 'DELETE')).status, 204);
    assert.deepEqual((await feed()).posts.find(post => post.id === postId)!.products, []);
    assert.equal((await request('/checkout', 'POST', { lines:[] }, viewer)).status, 403);
    assert.equal((await request(`/social/posts/${randomUUID()}/share`, 'POST')).status, 404);
    assert.equal(externalCalls, 0);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM ai_usage WHERE owner_id=ANY($1::text[])', [[author,viewer,seller]])).rows[0].n, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve,reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[author,viewer,seller]]);
    await pool.end();
  }
});
