import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import sandboxRouter from './sandboxCommerce.js';

test('Sandbox history is read-only and every new fake payment operation is rejected', async () => {
  const buyer = `sandbox_archive_${randomUUID()}`;
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    if (req.headers['x-fixture-user'] !== buyer) { res.sendStatus(401); return; }
    req.authUserId = buyer;
    next();
  });
  app.use('/sandbox', sandboxRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, method = 'GET', body?: unknown) => fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-fixture-user': buyer },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Temporary archive viewer')`, [buyer]);

    const archiveResponse = await request('/sandbox/wallet');
    assert.equal(archiveResponse.status, 200);
    const archive = await archiveResponse.json() as { mode: string; balanceCents: number; ledger: unknown[]; orders: unknown[] };
    assert.deepEqual(archive, { mode: 'archived', currency: 'USD', balanceCents: 0, ledger: [], orders: [] });
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM sandbox_wallets WHERE user_id=$1', [buyer])).rows[0].n, 0,
      'reading an empty archive must not create a wallet');

    const rejected = await Promise.all([
      request('/sandbox/wallet/topups', 'POST', { amountCents: 1000, requestId: randomUUID() }),
      request('/sandbox/orders', 'POST', { requestId: randomUUID(), lines: [{ source: 'local', productId: randomUUID(), quantity: 1 }] }),
      request('/sandbox/subscriptions', 'POST', { planId: 'pro', billingCycle: 'monthly', requestId: randomUUID() }),
      request('/sandbox/subscriptions/cancel', 'POST', {}),
    ]);
    assert.ok(rejected.every(response => response.status === 410));
    for (const response of rejected) {
      const body = await response.json() as { error: string };
      assert.match(body.error, /désactivées/i);
    }
    const counts = await pool.query(
      `SELECT
        (SELECT count(*)::int FROM sandbox_wallet_ledger WHERE user_id=$1) AS ledger,
        (SELECT count(*)::int FROM sandbox_orders WHERE user_id=$1) AS orders,
        (SELECT count(*)::int FROM sandbox_subscriptions WHERE user_id=$1) AS subscriptions`,
      [buyer],
    );
    assert.deepEqual(counts.rows[0], { ledger: 0, orders: 0, subscriptions: 0 });
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=$1', [buyer]);
    await pool.end();
  }
});
