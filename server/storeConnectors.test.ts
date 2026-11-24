import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import storesRouter from './stores.js';
import { ensureStoreConnectorsSchema } from './storeConnectorsSchema.js';
import { decryptConnectorCredentials, encryptConnectorCredentials } from './storeConnectorCrypto.js';
import { signAwsRequest } from './storeConnectorProviders.js';

process.env.NEXORA_CONNECTOR_ENCRYPTION_KEY = 'unit-test-encryption-key-not-for-production';

test('seller connector credentials are encrypted, masked and owner-scoped', async () => {
  const owner = `connector-owner-${Date.now()}`;
  const other = `connector-other-${Date.now()}`;
  const member = `connector-member-${Date.now()}`;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const user = req.headers['x-test-user'];
    if (typeof user === 'string') req.authUserId = user;
    next();
  });
  app.use('/api/stores', storesRouter);
  app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    void next;
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unexpected failure' });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolveListen => server.once('listening', resolveListen));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, user: string, init?: RequestInit) => fetch(`${base}${path}`, {
    ...init,
    headers: { ...(init?.headers as Record<string, string> | undefined), 'x-test-user': user },
  });

  try {
    await ensureStoreConnectorsSchema();
    await pool.query(
      `INSERT INTO user_profiles(clerk_user_id,display_name,username,role) VALUES
       ($1,'Connector owner','connector_owner_test','seller'),
       ($2,'Connector other','connector_other_test','seller'),
       ($3,'Connector member','connector_member_test','member')`,
      [owner, other, member],
    );
    const secret = 'top-secret-aliexpress-app-secret';
    const accessToken = 'aliexpress-access-token-private';
    const savedResponse = await request(`/api/stores/connectors/aliexpress`, owner, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ appKey: 'seller-app-key-1234', appSecret: secret, accessToken, storeUrl: 'https://shop.example.test' }),
    });
    assert.equal(savedResponse.status, 200);
    const savedText = await savedResponse.text();
    assert.equal(savedText.includes(secret), false);
    assert.equal(savedText.includes(accessToken), false);
    const saved = JSON.parse(savedText) as { connector: { status: string; maskedCredentials: Record<string, string> } };
    assert.equal(saved.connector.status, 'configured');
    assert.equal(saved.connector.maskedCredentials.appSecret, '••••cret');

    const stored = await pool.query<{ credentials_ciphertext: string }>(
      `SELECT credentials_ciphertext FROM seller_connectors WHERE owner_id=$1 AND provider='aliexpress'`,
      [owner],
    );
    assert.equal(stored.rowCount, 1);
    assert.equal(stored.rows[0].credentials_ciphertext.includes(secret), false);
    assert.equal(stored.rows[0].credentials_ciphertext.includes(accessToken), false);
    assert.deepEqual(decryptConnectorCredentials(stored.rows[0].credentials_ciphertext), {
      appKey: 'seller-app-key-1234', appSecret: secret, accessToken,
    });

    const update = await request(`/api/stores/connectors/aliexpress`, owner, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ appKey: 'seller-app-key-updated', appSecret: '', accessToken: '', storeUrl: '' }),
    });
    assert.equal(update.status, 200);
    const updated = await pool.query<{ credentials_ciphertext: string }>(
      `SELECT credentials_ciphertext FROM seller_connectors WHERE owner_id=$1 AND provider='aliexpress'`,
      [owner],
    );
    assert.equal(decryptConnectorCredentials(updated.rows[0].credentials_ciphertext).appSecret, secret);

    const storeResponse = await request('/api/stores/mine', owner, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Connector shop', description: 'Test sync' }),
    });
    assert.equal(storeResponse.status, 200);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith(base)) return originalFetch(input, init);
      return new Response(JSON.stringify({
        aliexpress_solution_product_list_get_response: {
          result: {
            aeop_a_e_product_display_d_t_o_list: [{
              product_id: 'ali-test-001', subject: 'Real seller listing', product_min_price: '14.95',
              currency_code: 'USD', product_stock: 3, product_image_urls: 'https://cdn.example.test/real.jpg',
            }],
            total_page: 1,
          },
        },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    try {
      const firstSync = await request('/api/stores/connectors/aliexpress/sync', owner, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      });
      assert.equal(firstSync.status, 200);
      const firstResult = await firstSync.json() as { imported: number; updated: number; skipped: number };
      assert.deepEqual({ imported: firstResult.imported, updated: firstResult.updated, skipped: firstResult.skipped }, { imported: 1, updated: 0, skipped: 0 });
      const secondSync = await request('/api/stores/connectors/aliexpress/sync', owner, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      });
      assert.equal(secondSync.status, 200);
      const secondResult = await secondSync.json() as { imported: number; updated: number; skipped: number };
      assert.deepEqual({ imported: secondResult.imported, updated: secondResult.updated, skipped: secondResult.skipped }, { imported: 0, updated: 1, skipped: 0 });
      const products = await pool.query<{ name: string; price_cents: number; stock: number; published: boolean }>(
        `SELECT p.name,p.price_cents,p.stock,p.published FROM seller_products p JOIN seller_stores s ON s.id=p.store_id WHERE s.owner_id=$1`,
        [owner],
      );
      assert.deepEqual(products.rows, [{ name: 'Real seller listing', price_cents: 1495, stock: 3, published: true }]);
    } finally {
      globalThis.fetch = originalFetch;
    }

    const otherResponse = await request('/api/stores/connectors', other);
    assert.equal(otherResponse.status, 200);
    assert.deepEqual((await otherResponse.json() as { connectors: unknown[] }).connectors, []);
    assert.equal((await request('/api/stores/connectors', member)).status, 403);
  } finally {
    await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[owner, other, member]]);
    await pool.end();
  }
});

test('connector encryption is authenticated and Amazon request signatures are deterministic', () => {
  const ciphertext = encryptConnectorCredentials({ secret: 'not-for-storage-in-plaintext' });
  assert.equal(ciphertext.includes('not-for-storage-in-plaintext'), false);
  assert.deepEqual(decryptConnectorCredentials(ciphertext), { secret: 'not-for-storage-in-plaintext' });
  const parts = ciphertext.split('.');
  parts[3] = `${parts[3].slice(0, -2)}AA`;
  assert.throws(() => decryptConnectorCredentials(parts.join('.')), /ne peuvent pas être déchiffrés/i);

  const url = new URL('https://sellingpartnerapi-na.amazon.com/listings/2021-08-01/items/seller?marketplaceIds=ATVPDKIKX0DER');
  const signature = signAwsRequest({
    method: 'GET', url, accessKeyId: 'AKIAEXAMPLE', secretAccessKey: 'example-secret',
    region: 'us-east-1', service: 'execute-api', amzDate: '20261124T120000Z',
    headers: { 'x-amz-access-token': 'example-access-token' },
  });
  assert.match(signature.signature, /^[a-f0-9]{64}$/);
  assert.match(signature.authorization, /SignedHeaders=host;x-amz-access-token;x-amz-date/);
  assert.match(signature.canonicalRequest, /marketplaceIds=ATVPDKIKX0DER/);
});
