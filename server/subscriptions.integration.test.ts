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

test('test plans cannot grant paid access; seller roles and interest requests remain separate', async () => {
  const first = `subscription_test_${randomUUID()}`;
  const second = `subscription_test_${randomUUID()}`;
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
    await pool.query(`INSERT INTO user_subscriptions (user_id,test_plan_id) VALUES ($1,'premium'),($2,'pro')`, [first, second]);
    assert.equal((await request('/stores/mine')).status, 403);
    assert.equal((await request('/command-center-access')).status, 403);
    for (const body of [{ planId: 'admin' }, { planId: 'vip' }, { planId: 'pro', role: 'admin' }, { planId: 'pro', userId: second }]) {
      assert.equal((await request('/subscriptions/test-plan', 'PATCH', body)).status, 410);
    }
    const current = await json<SubscriptionPayload>(await request('/subscriptions'));
    assert.equal(current.subscription.effectivePlanId, 'basic');
    assert.equal(current.subscription.internalTestEnabled, false);
    assert.equal(current.subscription.testPlanId, null);
    assert.equal(current.subscription.access.sellerStudio, false);
    assert.equal((await request('/admin-access')).status, 403);
    assert.equal((await request('/command-center-access')).status, 403);

    const interest = await json<SubscriptionPayload>(await request('/subscriptions/interest', 'PATCH', { planId: 'pro' }));
    assert.equal(interest.subscription.interestedPlanId, 'pro');
    assert.equal(interest.subscription.effectivePlanId, 'basic');
    assert.equal(interest.subscription.access.commandCenter, false);
    assert.equal((await request('/subscriptions/interest', 'PATCH', { planId: 'premium', status: 'active' })).status, 400,
      'interest endpoint does not accept plan, role, or payment status writes');

    await pool.query(`UPDATE user_profiles SET role='seller' WHERE clerk_user_id=$1`, [first]);
    assert.equal((await request('/stores/mine', 'PUT', { name: 'Temporary test shop', description: 'Will be removed' })).status, 200);
    const draft = { name: 'Temporary product', description: 'Test only', priceCents: 999, stock: 2, imageUrl: '', published: true };
    const created = await request('/stores/products', 'POST', draft);
    assert.equal(created.status, 201);
    const id = (await json<{ product: { id: string } }>(created)).product.id;
    assert.equal((await request(`/stores/products/${id}`, 'PUT', draft, second)).status, 404);
    assert.equal((await request(`/stores/products/${id}`, 'DELETE', undefined, second)).status, 404);
    assert.equal((await request('/stores/mine', 'GET', undefined, second)).status, 200);
    assert.equal((await json<ProductList>(await request('/stores/mine', 'GET', undefined, second))).products.length, 0);
    assert.equal((await request(`/stores/products/${id}`, 'PUT', { ...draft, priceCents: -1 })).status, 400);
    assert.equal((await request(`/stores/products/${id}`, 'PUT', { ...draft, name: 'Updated test product' })).status, 200);
    assert.equal((await request('/command-center-access')).status, 403, 'seller role does not grant Command Center or admin rights');
    assert.equal((await request('/admin-access')).status, 403);

    const catalog = await json<ProductList>(await request('/stores/catalog'));
    assert.ok(catalog.products.some(product => product.id === id));
    await pool.query(`UPDATE user_profiles SET role='member' WHERE clerk_user_id=$1`, [first]);
    const hiddenCatalog = await json<ProductList>(await request('/stores/catalog'));
    assert.ok(!hiddenCatalog.products.some(product => product.id === id), 'historical premium test-plan does not expose a member store');
    assert.equal((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id=$1', [first])).rows[0].role, 'member');
    assert.equal((await pool.query('SELECT test_plan_id FROM user_subscriptions WHERE user_id=$1', [first])).rows[0].test_plan_id, 'premium',
      'old test-plan record is preserved but has no effect');
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM subscription_test_audit WHERE user_id=ANY($1::text[])', [[first, second]])).rows[0].count, 0);
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM seller_products WHERE id=$1', [id])).rows[0].count, 1);
    await pool.query('DELETE FROM seller_products WHERE id=$1', [id]);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id = ANY($1::text[])', [[first, second]]);
    await pool.end();
  }
});
