import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectivePlan, isPlanId, isInterestPlan, formatPlanPrice, plans, planIds, subscriptionStatuses, statusLabels, resolveAccess } from '../shared/subscriptions.js';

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
  assert.deepEqual(plans.map(plan => plan.id), ['basic', 'premium', 'pro']);
  for (const plan of plans.filter(plan => !plan.available)) {
    assert.ok(plan.planned.length > 0);
    assert.ok(plan.included.length > 0);
  }
});

test('defined USD prices match the three offers exactly', () => {
  assert.deepEqual(plans.map(({ name, currency, monthlyPriceCents, annualPriceCents }) => ({
    name, currency, monthlyPriceCents, annualPriceCents,
  })), [
    { name: 'Basic / Découverte', currency: 'USD', monthlyPriceCents: 0, annualPriceCents: null },
    { name: 'Créateur Pro', currency: 'USD', monthlyPriceCents: 999, annualPriceCents: 9500 },
    { name: 'Business Studio', currency: 'USD', monthlyPriceCents: 2499, annualPriceCents: 23900 },
  ]);
  assert.equal(formatPlanPrice(999), '9,99 $ USD');
  assert.equal(formatPlanPrice(2499), '24,99 $ USD');
  assert.equal(formatPlanPrice(9500), '95 $ USD');
  assert.equal(formatPlanPrice(23900), '239 $ USD');
});

test('only current paid offers accept interest; retired VIP cannot be selected', () => {
  assert.equal(isInterestPlan('premium'), true);
  assert.equal(isInterestPlan('pro'), true);
  for (const value of ['basic', 'vip', 'admin', null, {}]) assert.equal(isInterestPlan(value), false);
  assert.equal(isPlanId('vip'), true); // Preserve legacy records without offering the retired plan.
});

test('paid benefits match the defined catalog without granting an admin role', () => {
  assert.deepEqual(plans[0].included, ['Visionnage illimité', 'Achats en boutique', 'Profil standard']);
  assert.deepEqual(plans[1].planned, ['Ouverture de boutique vendeur', 'Publication illimitée', 'Agents IA de base', 'Badge vérifié']);
  assert.deepEqual(plans[2].planned, ['Tous les avantages de Créateur Pro', 'Accès complet au Command Center', 'Agents IA avancés', 'Commissions réduites', 'Mise en avant prioritaire']);
});

test('invalid plan values and privilege names are rejected', () => {
  for (const value of ['admin', 'seller', 'enterprise', '', null, 1, {}, ['pro']]) {
    assert.equal(isPlanId(value), false);
  }
  for (const value of planIds) assert.equal(isPlanId(value), true);
});

test('internal test selection applies only in development and never grants administration', () => {
  for (const plan of ['basic', 'premium', 'pro'] as const) {
    assert.equal(effectivePlan('basic', 'none', plan, true), plan);
    assert.equal(effectivePlan('basic', 'none', plan, false), 'basic');
    assert.equal(resolveAccess(plan, 'member').administration, false);
    assert.equal(resolveAccess(plan, 'member').unlimitedPublishing, true);
  }
  const basic = resolveAccess('basic', 'member');
  assert.equal(basic.sellerStudio, false);
  assert.equal(basic.basicAgents, false);
  assert.equal(basic.commandCenter, false);
  const creator = resolveAccess('premium', 'member');
  assert.equal(creator.sellerStudio, true);
  assert.equal(creator.basicAgents, true);
  assert.equal(creator.advancedAgents, false);
  assert.equal(creator.commandCenter, false);
  const business = resolveAccess('pro', 'member');
  assert.equal(business.commandCenter, true);
  assert.equal(business.advancedAgents, true);
  assert.equal(business.verifiedBadge, true);
  assert.equal(effectivePlan('basic', 'none', 'vip', true), 'basic');
});

test('downgrade revokes test rights without revoking independently assigned roles', () => {
  assert.equal(resolveAccess('basic', 'member').commandCenter, false);
  assert.equal(resolveAccess('basic', 'seller').sellerStudio, true);
  assert.equal(resolveAccess('basic', 'seller').administration, false);
  assert.equal(resolveAccess('basic', 'admin').administration, true);
  assert.equal(resolveAccess('basic', 'admin').commandCenter, true);
});
