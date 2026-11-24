import type { RequestHandler } from 'express';
import { pool } from './db.js';
import { effectivePlan, resolveAccess, type AccountAccess } from '../shared/subscriptions.js';

// This switch is not client-controlled. Stored test grants are ignored in production.
export const internalTestEnabled = process.env.NODE_ENV !== 'production';

export async function getAccountAccess(userId: string) {
  const result = await pool.query(
    `SELECT u.role, s.plan_id, s.status, s.test_plan_id,
       sandbox.plan_id AS sandbox_plan_id
     FROM user_profiles u LEFT JOIN user_subscriptions s ON s.user_id = u.clerk_user_id
     LEFT JOIN LATERAL (
       SELECT plan_id FROM sandbox_subscriptions
       WHERE user_id=u.clerk_user_id AND status='active' AND ends_at>now()
       ORDER BY starts_at DESC LIMIT 1
     ) sandbox ON true
     WHERE u.clerk_user_id = $1`, [userId],
  );
  const row = result.rows[0];
  const sandboxPlan = internalTestEnabled ? row?.sandbox_plan_id : null;
  const plan = effectivePlan(row?.plan_id ?? 'basic', row?.status ?? 'none', sandboxPlan ?? row?.test_plan_id, internalTestEnabled);
  return { role: row?.role ?? 'member', plan, access: resolveAccess(plan, row?.role ?? 'member') };
}

export function requireEntitlement(key: keyof AccountAccess): RequestHandler {
  return async (req, res, next) => {
    if (!req.authUserId) { res.status(401).json({ error: 'Authentification requise.' }); return; }
    try {
      const account = await getAccountAccess(req.authUserId);
      if (!account.access[key]) {
        res.status(403).json({ error: 'Votre palier ne donne pas accès à cette fonction. Sélectionnez un palier de test dans Abonnements.', code: 'plan_required' });
        return;
      }
      next();
    } catch (error) { next(error); }
  };
}
