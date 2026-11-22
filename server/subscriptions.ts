import { Router } from 'express';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';
import { effectivePlan, isPlanId, plans, type SubscriptionView } from '../shared/subscriptions.js';

const router = Router();

async function loadSubscription(userId: string): Promise<SubscriptionView> {
  // Lazy initialization is idempotent; existing memberships are never overwritten.
  await syncUserProfile(userId);
  await pool.query(
    `INSERT INTO user_subscriptions (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  const result = await pool.query(
    `SELECT plan_id, status, interested_plan_id, current_period_end, cancel_at_period_end
       FROM user_subscriptions WHERE user_id = $1`, [userId],
  );
  const row = result.rows[0];
  return {
    planId: row.plan_id,
    status: row.status,
    interestedPlanId: row.interested_plan_id,
    currentPeriodEnd: row.current_period_end ? new Date(row.current_period_end).toISOString() : null,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    effectivePlanId: effectivePlan(row.plan_id, row.status),
    billingEnabled: false,
    paidAccessEnabled: false,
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
      (body.planId !== null && (!isPlanId(body.planId) || body.planId === 'basic'))) {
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

export default router;
