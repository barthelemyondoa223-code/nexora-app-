import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import subscriptionsRouter from './subscriptions.js';
import storesRouter from './stores.js';
import { requireEntitlement } from './entitlements.js';
import { requireRole } from './auth.js';
import type { SubscriptionView } from '../shared/subscriptions.js';

const json = async <T>(response: Response) => await response.json() as T;
type SubscriptionPayload = { subscription: SubscriptionView };
type ProductList = { products: Array<{ id: string }> };

test('test selector, seller ownership, downgrades and admin isolation work end to end on real DB', async () => {
  const first = `subscription_test_${randomUUID()}`;
  const second = `subscription_test_${randomUUID()}`;
  // This isolated test server does not mount or modify the application's Clerk authentication.
  // It accepts only two synthetic DB fixtures; it is closed and fixtures deleted in finally.
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const id = req.headers['x-fixture-user'];
    if (id !== first && id !== second) { res.sendStatus(401); return; }
    req.authUserId = id; next();
  });
  app.use('/subscriptions', subscriptionsRouter);
  app.use('/stores', storesRouter);
  app.get('/command-center-access', requireEntitlement('commandCenter'), (_req, res) => { res.json({ allowed: true }); });
  app.get('/admin-access', requireRole('admin'), (_req, res) => { res.json({ allowed: true }); });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = async (path: string, method = 'GET', body?: unknown, user = first) => fetch(`${base}${path}`, {
    method, headers: { 'x-fixture-user': user, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  try {
    await pool.query(`INSERT INTO user_profiles (clerk_user_id, display_name) VALUES ($1, 'Temporary test'), ($2, 'Temporary test')`, [first, second]);
    assert.equal((await request('/stores/mine')).status, 403);
    assert.equal((await request('/command-center-access')).status, 403);
    for (const body of [{ planId: 'admin' }, { planId: 'vip' }, { planId: 'pro', role: 'admin' }, { planId: 'pro', userId: second }]) {
      assert.equal((await request('/subscriptions/test-plan', 'PATCH', body)).status, 400);
    }
    const upgrade = await request('/subscriptions/test-plan', 'PATCH', { planId: 'premium' });
    assert.equal(upgrade.status, 200);
    assert.equal((await json<SubscriptionPayload>(upgrade)).subscription.access.sellerStudio, true);
    assert.equal((await request('/admin-access')).status, 403);
    assert.equal((await request('/command-center-access')).status, 403);
    assert.equal((await request('/stores/mine', 'PUT', { name: 'Temporary test shop', description: 'Will be removed' })).status, 200);
    const draft = { name: 'Temporary product', description: 'Test only', priceCents: 999, stock: 2, imageUrl: '', published: true };
    const created = await request('/stores/products', 'POST', draft);
    assert.equal(created.status, 201);
    const id = (await json<{ product: { id: string } }>(created)).product.id;
    await request('/subscriptions/test-plan', 'PATCH', { planId: 'premium' }, second);
    assert.equal((await request(`/stores/products/${id}`, 'PUT', draft, second)).status, 404);
    assert.equal((await request(`/stores/products/${id}`, 'DELETE', undefined, second)).status, 404);
    assert.equal((await request('/stores/mine', 'GET', undefined, second)).status, 200);
    assert.equal((await json<ProductList>(await request('/stores/mine', 'GET', undefined, second))).products.length, 0);
    assert.equal((await request(`/stores/products/${id}`, 'PUT', { ...draft, priceCents: -1 })).status, 400);
    assert.equal((await request(`/stores/products/${id}`, 'PUT', { ...draft, name: 'Updated test product' })).status, 200);
    const business = await json<SubscriptionPayload>(await request('/subscriptions/test-plan', 'PATCH', { planId: 'pro' }));
    assert.equal(business.subscription.access.commandCenter, true);
    assert.equal(business.subscription.access.administration, false);
    assert.equal((await request('/command-center-access')).status, 200);
    assert.equal((await request('/admin-access')).status, 403);
    assert.equal((await request('/command-center-access', 'GET', undefined, second)).status, 403);
    const catalog = await json<ProductList>(await request('/stores/catalog'));
    assert.ok(catalog.products.some((product: { id: string }) => product.id === id));
    const audit = await pool.query('SELECT count(*)::int AS count FROM subscription_test_audit WHERE user_id = $1', [first]);
    assert.equal(audit.rows[0].count, 2);
    await request('/subscriptions/test-plan', 'PATCH', { planId: 'basic' });
    assert.equal((await request('/command-center-access')).status, 403);
    assert.equal((await request('/stores/mine')).status, 403);
    const afterDowngrade = await json<ProductList>(await request('/stores/catalog'));
    assert.ok(!afterDowngrade.products.some((product: { id: string }) => product.id === id));
    assert.equal((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id = $1', [first])).rows[0].role, 'member');
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM seller_products WHERE id = $1', [id])).rows[0].count, 1);
    await request('/subscriptions/test-plan', 'PATCH', { planId: 'premium' });
    assert.equal((await request(`/stores/products/${id}`, 'DELETE')).status, 204);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id = ANY($1::text[])', [[first, second]]);
    await pool.end();
  }
});
