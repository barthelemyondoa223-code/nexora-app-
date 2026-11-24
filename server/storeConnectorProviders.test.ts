import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncAliExpressProducts, syncAmazonProducts, testAliExpressConnector, testAmazonConnector } from './storeConnectorProviders.js';

const aliPayload = {
  aliexpress_solution_product_list_get_response: {
    result: {
      aeop_a_e_product_display_d_t_o_list: [
        { product_id: 1001, subject: 'Nexora lamp', product_min_price: '19.99', currency_code: 'USD', product_stock: 4, product_image_urls: 'https://cdn.example.test/lamp.jpg' },
        { product_id: 1002, subject: 'Non-USD listing', product_min_price: '21.50', currency_code: 'EUR' },
      ],
      total_page: 1,
    },
  },
};

test('AliExpress connector signs requests and imports USD listings only', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fakeFetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return new Response(JSON.stringify(aliPayload), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const credentials = { appKey: 'app-key', appSecret: 'app-secret', accessToken: 'access-token' };

  const tested = await testAliExpressConnector(credentials, fakeFetch);
  assert.equal(tested.productCount, 2);
  const synced = await syncAliExpressProducts(credentials, fakeFetch);
  assert.equal(synced.products.length, 1);
  assert.equal(synced.skipped, 1);
  assert.deepEqual(synced.products[0], {
    externalId: '1001', name: 'Nexora lamp', description: '', priceCents: 1999,
    stock: 4, imageUrl: 'https://cdn.example.test/lamp.jpg',
  });
  assert.equal(calls.length, 2);
  const body = calls[0].init?.body as URLSearchParams;
  assert.equal(body.get('method'), 'aliexpress.solution.product.list.get');
  assert.equal(body.get('sign_method'), 'sha256');
  assert.match(body.get('sign') || '', /^[A-F0-9]{64}$/);
});

test('Amazon connector exchanges seller credentials and imports actual listings', async () => {
  const calls: Array<{ url: URL; init?: RequestInit }> = [];
  const fakeFetch = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    if (url.hostname === 'api.amazon.com') {
      return new Response(JSON.stringify({ access_token: 'lwa-access-token' }), { status: 200 });
    }
    if (url.hostname === 'sts.amazonaws.com') {
      return new Response(
        '<AssumeRoleResponse><Credentials><AccessKeyId>TEMPACCESS</AccessKeyId><SecretAccessKey>TEMPSECRET</SecretAccessKey><SessionToken>TEMPSESSION</SessionToken></Credentials></AssumeRoleResponse>',
        { status: 200 },
      );
    }
    if (url.pathname === '/sellers/v1/marketplaceParticipations') {
      return new Response(JSON.stringify({ payload: { marketplaces: [{ id: 'ATVPDKIKX0DER' }] } }), { status: 200 });
    }
    return new Response(JSON.stringify({
      items: [{
        sku: 'NEXORA-LAMP-01',
        summaries: [{ itemName: 'Nexora lamp', mainImage: { link: 'https://images.example.test/lamp.jpg' } }],
        offers: [{ price: { amount: 12.99, currency: 'USD' } }],
        fulfillmentAvailability: [{ quantity: 7 }],
      }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const credentials = {
    lwaClientId: 'client-id', lwaClientSecret: 'client-secret', refreshToken: 'refresh-token',
    awsAccessKeyId: 'access-key', awsSecretAccessKey: 'secret-key',
    roleArn: 'arn:aws:iam::123456789012:role/NexoraCatalogRole',
  };
  const config = { sellerId: 'seller-1', marketplaceId: 'ATVPDKIKX0DER', region: 'na' as const };

  const tested = await testAmazonConnector(credentials, config, fakeFetch);
  assert.equal(tested.message, 'Amazon SP-API connecté.');
  assert.equal(calls.length, 3);
  calls.length = 0;
  const result = await syncAmazonProducts(credentials, config, fakeFetch);
  assert.equal(result.skipped, 0);
  assert.equal(result.products.length, 1);
  assert.deepEqual(result.products[0], {
    externalId: 'NEXORA-LAMP-01', name: 'Nexora lamp', description: '',
    priceCents: 1299, stock: 7, imageUrl: 'https://images.example.test/lamp.jpg',
  });
  assert.equal(calls.length, 3);
  assert.match(String(calls[2].init?.headers && (calls[2].init?.headers as Record<string, string>).Authorization), /^AWS4-HMAC-SHA256 /);
});
