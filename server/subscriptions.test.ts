import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectivePlan, isPlanId, plans, planIds, subscriptionStatuses, statusLabels } from '../shared/subscriptions.js';

test('all plans and lifecycle states keep free access during preparation', () => {
  for (const plan of planIds) {
    for (const status of subscriptionStatuses) {
      assert.equal(effectivePlan(plan, status), 'basic');
      assert.ok(statusLabels[status]);
    }
  }
});

test('only Basic is available; paid benefits are clearly preparatory', () => {
  assert.deepEqual(plans.filter(plan => plan.available).map(plan => plan.id), ['basic']);
  assert.deepEqual(plans.map(plan => plan.id), [...planIds]);
  for (const plan of plans.filter(plan => !plan.available)) {
    assert.ok(plan.planned.length > 0);
    assert.ok(plan.included.length > 0);
  }
});

test('invalid plan values and privilege names are rejected', () => {
  for (const value of ['admin', 'seller', 'enterprise', '', null, 1, {}, ['pro']]) {
    assert.equal(isPlanId(value), false);
  }
  for (const value of planIds) assert.equal(isPlanId(value), true);
});
