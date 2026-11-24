import { Router } from 'express';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';
import { effectivePlan, isInterestPlan, plans, resolveAccess, type SubscriptionView } from '../shared/subscriptions.js';
import { internalTestEnabled } from './entitlements.js';

const router = Router();

async function loadSubscription(userId: string): Promise<SubscriptionView> {
  // Lazy initialization is idempotent; existing memberships are never overwritten.
  const profile = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id = $1', [userId]);
  if (!profile.rowCount) await syncUserProfile(userId);
  await pool.query(
    `INSERT INTO user_subscriptions (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  const result = await pool.query(
    `SELECT s.*, u.role, sandbox.plan_id AS sandbox_plan_id, sandbox.billing_cycle AS sandbox_billing_cycle,
       sandbox.price_cents AS sandbox_price_cents, sandbox.currency AS sandbox_currency,
       sandbox.status AS sandbox_status, sandbox.starts_at AS sandbox_starts_at, sandbox.ends_at AS sandbox_ends_at
     FROM user_subscriptions s JOIN user_profiles u ON u.clerk_user_id = s.user_id
     LEFT JOIN LATERAL (
       SELECT plan_id,billing_cycle,price_cents,currency,status,starts_at,ends_at FROM sandbox_subscriptions
       WHERE user_id=s.user_id
       ORDER BY CASE WHEN status='active' AND ends_at>now() THEN 0 ELSE 1 END, starts_at DESC LIMIT 1
     ) sandbox ON true
     WHERE s.user_id=$1`, [userId],
  );
  const row = result.rows[0];
  const activeSandbox = internalTestEnabled && row.sandbox_status === 'active' && new Date(row.sandbox_ends_at).getTime() > Date.now();
  const effectiveTestPlan = activeSandbox ? row.sandbox_plan_id : row.test_plan_id;
  return {
    planId: row.plan_id,
    status: row.status,
    interestedPlanId: row.interested_plan_id,
    currentPeriodEnd: row.current_period_end ? new Date(row.current_period_end).toISOString() : null,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    effectivePlanId: effectivePlan(row.plan_id, row.status, effectiveTestPlan, internalTestEnabled),
    internalTestEnabled,
    testPlanId: internalTestEnabled ? row.test_plan_id : null,
    access: resolveAccess(effectivePlan(row.plan_id, row.status, row.test_plan_id, internalTestEnabled), row.role),
    billingEnabled: false,
    paidAccessEnabled: false,
    sandboxSubscription: internalTestEnabled && row.sandbox_plan_id ? {
      planId: row.sandbox_plan_id,
      billingCycle: row.sandbox_billing_cycle,
      priceCents: row.sandbox_price_cents,
      currency: row.sandbox_currency,
      status: activeSandbox ? 'active' : row.sandbox_status === 'active' ? 'expired' : row.sandbox_status,
      startsAt: new Date(row.sandbox_starts_at).toISOString(),
      endsAt: new Date(row.sandbox_ends_at).toISOString(),
    } : null,
  };
}

router.get('/', async (req, res, next) => {
  try {
    res.json({ subscription: await loadSubscription(req.authUserId!), plans });
  } catch (error) { next(error); }
});

router.patch('/interest', async (req, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !('planId' in body) ||
      (body.planId !== null && !isInterestPlan(body.planId))) {
      res.status(400).json({ error: 'Choisissez une offre préparatoire valide ou retirez votre intérêt.' });
      return;
    }
    await loadSubscription(req.authUserId!);
    // Only interest is writable by the member. No route changes plan/status/role.
    await pool.query(
      `UPDATE user_subscriptions SET interested_plan_id = $2, updated_at = now() WHERE user_id = $1`,
      [req.authUserId, body.planId],
    );
    res.json({ subscription: await loadSubscription(req.authUserId!), plans });
  } catch (error) { next(error); }
});

router.patch('/test-plan', async (req, res, next) => {
  if (!internalTestEnabled) {
    res.status(404).json({ error: 'Le sélecteur interne est désactivé en production.' });
    return;
  }
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 ||
    !['basic', 'premium', 'pro'].includes(body.planId)) {
    res.status(400).json({ error: 'Choisissez Basic, Créateur Pro ou Business Studio.' }); return;
  }
  try {
    await loadSubscription(req.authUserId!);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const previous = await client.query('SELECT test_plan_id FROM user_subscriptions WHERE user_id = $1 FOR UPDATE', [req.authUserId]);
      await client.query('UPDATE user_subscriptions SET test_plan_id = $2, updated_at = now() WHERE user_id = $1', [req.authUserId, body.planId]);
      await client.query('INSERT INTO subscription_test_audit (user_id, previous_plan, next_plan) VALUES ($1, $2, $3)', [req.authUserId, previous.rows[0].test_plan_id, body.planId]);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
    res.json({ subscription: await loadSubscription(req.authUserId!), plans });
  } catch (error) { next(error); }
});

export default router;
