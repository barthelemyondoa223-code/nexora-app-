import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import socialRouter from './social.js';
import creatorSubscriptionsRouter from './creatorSubscriptions.js';
import { uploadedMediaRouter } from './uploads.js';
import { ensureCreatorSubscriptionsSchema } from './creatorSubscriptionsSchema.js';

const json = async <T>(response: Response) => await response.json() as T;
const uploadDirectory = resolve(process.cwd(), 'uploads');
const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/oWQAAAAASUVORK5CYII=', 'base64');

test('legacy simulated creator memberships stay archived and never unlock paid posts or revenue', async () => {
  await ensureCreatorSubscriptionsSchema();
  const creator = `creator_membership_${randomUUID()}`;
  const subscriber = `creator_membership_${randomUUID()}`;
  const other = `creator_membership_${randomUUID()}`;
  const paidFilename = `${randomUUID()}.png`;
  const privateFilename = `${randomUUID()}.png`;
  const filenames = [paidFilename, privateFilename];
  await mkdir(uploadDirectory, { recursive: true });
  await Promise.all(filenames.map(filename => writeFile(resolve(uploadDirectory, filename), onePixelPng)));

  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const userId = req.headers['x-fixture-user'];
    if (![creator, subscriber, other].includes(String(userId))) { res.sendStatus(401); return; }
    req.authUserId = String(userId);
    next();
  });
  app.use('/api/social', socialRouter);
  app.use('/api/creator-subscriptions', creatorSubscriptionsRouter);
  app.use('/uploads', uploadedMediaRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolveListening => server.once('listening', resolveListening));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, method = 'GET', body?: unknown, user = subscriber) => fetch(`${base}${path}`, {
    method,
    headers: { 'x-fixture-user': user, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  try {
    await pool.query(
      `INSERT INTO user_profiles (clerk_user_id,display_name)
       VALUES ($1,'Membership creator'),($2,'Membership subscriber'),($3,'Other viewer')`,
      [creator, subscriber, other],
    );
    await pool.query('INSERT INTO social_follows(follower_id,followed_id) VALUES($1,$2)', [subscriber, creator]);
    await pool.query(
      `INSERT INTO media_uploads(owner_id,filename,mime_type,size_bytes)
       VALUES ($1,$2,'image/png',$4),($1,$3,'image/png',$4)`,
      [creator, paidFilename, privateFilename, onePixelPng.length],
    );
    const paidPost = await pool.query(
      `INSERT INTO social_posts(author_id,caption,type,media_url,status,visibility)
       VALUES ($1,'Paid sample','image',$2,'published','subscribers') RETURNING id`,
      [creator, `/uploads/${paidFilename}`],
    );
    const privatePost = await pool.query(
      `INSERT INTO social_posts(author_id,caption,type,media_url,status,visibility)
       VALUES ($1,'Owner-only sample','image',$2,'published','private') RETURNING id`,
      [creator, `/uploads/${privateFilename}`],
    );
    const paidPostId = paidPost.rows[0].id as string;
    const privatePostId = privatePost.rows[0].id as string;
    const oldMembership = await pool.query(
      `INSERT INTO creator_paid_subscriptions
        (creator_id,subscriber_id,status,price_cents,currency,billing_interval,provider,is_simulated)
       VALUES ($1,$2,'active',2900,'USD','month','simulation',true) RETURNING id`,
      [creator, subscriber],
    );

    const before = await json<{ posts: Array<{ id: string }> }>(await request(`/api/social/posts?authorId=${creator}`));
    assert.deepEqual(before.posts, []);
    const beforeFollowing = await json<{ posts: Array<{ id: string }> }>(await request('/api/social/posts?feed=following'));
    assert.deepEqual(beforeFollowing.posts, []);
    assert.equal((await request(`/uploads/${paidFilename}`)).status, 404);
    assert.equal((await request(`/api/social/posts/${paidPostId}/view`, 'POST', {})).status, 404);

    assert.equal((await request(`/api/creator-subscriptions/${creator}/checkout`, 'POST', { priceCents: 1 })).status, 503);
    assert.equal((await request(`/api/creator-subscriptions/${subscriber}/checkout`, 'POST', {})).status, 503);
    const checkout = await request(`/api/creator-subscriptions/${creator}/checkout`, 'POST', {});
    assert.equal(checkout.status, 503);
    assert.match((await json<{ error: string }>(checkout)).error, /aucun fournisseur de paiement réel/i);
    assert.equal((await request(`/api/creator-subscriptions/${creator}/checkout`, 'POST', {}, creator)).status, 503);

    const status = await json<{ enabled: boolean; simulated: boolean; isSubscribed: boolean; message: string }>(
      await request(`/api/creator-subscriptions/${creator}`),
    );
    assert.equal(status.enabled, false);
    assert.equal(status.simulated, false);
    assert.equal(status.isSubscribed, false, 'old simulated membership does not count as paid');
    assert.match(status.message, /fournisseur de paiement/);
    const after = await json<{ posts: Array<{ id: string; visibility: string }> }>(
      await request(`/api/social/posts?authorId=${creator}`),
    );
    assert.deepEqual(after.posts, [], 'the old simulated membership reveals no paid content');
    const afterFollowing = await json<{ posts: Array<{ id: string }> }>(await request('/api/social/posts?feed=following'));
    assert.deepEqual(afterFollowing.posts, []);
    assert.equal((await request(`/api/social/posts/${paidPostId}/view`, 'POST', {})).status, 404);
    assert.equal((await request(`/api/social/posts/${privatePostId}/view`, 'POST', {})).status, 404, 'owner-private post stays hidden after subscribing');
    assert.equal((await request(`/uploads/${paidFilename}`)).status, 404, 'paid media stays hidden from a simulated subscriber');
    assert.equal((await request(`/uploads/${privateFilename}`)).status, 404, 'owner-private media remains hidden');
    const converted = await request(`/api/social/posts/${privatePostId}/publish`, 'POST', { visibility: 'subscribers' }, creator);
    assert.equal(converted.status, 200, 'the owner can explicitly move a private post behind the paid-member visibility');
    const convertedPosts = await json<{ posts: Array<{ id: string; visibility: string }> }>(
      await request(`/api/social/posts?authorId=${creator}`),
    );
    assert.deepEqual(convertedPosts.posts, []);
    const creatorPosts = await json<{ posts: Array<{ id: string; visibility: string }> }>(
      await request(`/api/social/posts?authorId=${creator}`, 'GET', undefined, creator),
    );
    assert.ok(creatorPosts.posts.some(post => post.id === privatePostId && post.visibility === 'subscribers'));
    assert.equal((await request(`/uploads/${privateFilename}`)).status, 404, 'old simulated membership still cannot fetch paid media');
    assert.equal((await request(`/api/social/posts?authorId=${creator}`, 'GET', undefined, other)).status, 200);
    const otherPosts = await json<{ posts: Array<{ id: string }> }>(await request(`/api/social/posts?authorId=${creator}`, 'GET', undefined, other));
    assert.deepEqual(otherPosts.posts, []);
    assert.equal((await request(`/uploads/${privateFilename}`, 'GET', undefined, other)).status, 404, 'paid content remains hidden from non-subscribers');

    const revenue = await json<{ enabled: boolean; simulated: boolean; message: string }>(
      await request('/api/creator-subscriptions/revenue', 'GET', undefined, creator),
    );
    assert.equal(revenue.enabled, false);
    assert.equal(revenue.simulated, false);
    assert.match(revenue.message, /fournisseur de paiement connecté/);
    assert.equal((await pool.query(
      `SELECT count(*)::int AS count FROM creator_paid_subscriptions WHERE id=$1 AND provider='simulation' AND is_simulated=true`,
      [oldMembership.rows[0].id],
    )).rows[0].count, 1, 'old simulated rows remain archived');
    const roles = await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[creator, subscriber]]);
    assert.ok(roles.rows.every(row => row.role === 'member'), 'simulated memberships do not grant roles');
  } finally {
    await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()));
    await pool.query('DELETE FROM media_uploads WHERE filename=ANY($1::text[])', [filenames]);
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[creator, subscriber, other]]);
    await Promise.all(filenames.map(filename => unlink(resolve(uploadDirectory, filename)).catch(() => undefined)));
  }
});
