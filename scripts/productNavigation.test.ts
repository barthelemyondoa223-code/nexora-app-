import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productDetailPath, productHandleFromPath } from '../src/lib/productRoutes.js';
import { formatPrice } from '../src/data.js';

test('product detail links are stable and readable after reload', () => {
  const path = productDetailPath('test-nexora-free');
  assert.equal(path, '/user-portal/boutique/test-nexora-free');
  assert.equal(productHandleFromPath(path), 'test-nexora-free');
  assert.equal(productHandleFromPath(`${path}/`), 'test-nexora-free');
  assert.equal(productHandleFromPath('/user-portal'), null);
  assert.equal(productHandleFromPath('/user-portal/boutique/%bad'), null);
});

test('product handles round-trip safely through URL encoding', () => {
  assert.equal(productHandleFromPath(productDetailPath('été')), 'été');
  assert.equal(productHandleFromPath('/user-portal/boutique/a/b'), null);
});

test('FCFA formatting preserves Shopify amounts without conversion', () => {
  assert.equal(formatPrice(2000, 'XAF').replace(/[\u00a0\u202f]/g, ' '), '2 000 FCFA');
  assert.equal(formatPrice(2000, 'XOF').replace(/[\u00a0\u202f]/g, ' '), '2 000 FCFA');
  assert.match(formatPrice(25, 'USD'), /25/);
  assert.doesNotMatch(formatPrice(25, 'USD'), /FCFA/);
});
