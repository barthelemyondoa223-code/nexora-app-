import { Router, type NextFunction, type Request, type Response } from 'express';
import { pool } from './db.js';
import { internalTestEnabled } from './entitlements.js';

const router = Router();
const monthlyPriceCents = 2900;
type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;
const wrap = (handler: AsyncHandler) => (req: Request, res: Response, next: NextFunction) => {
  void handler(req, res, next).catch(next);
};
const currentUserId = (req: Request) => req.authUserId!;
const creatorIdOf = (req: Request) => typeof req.params.creatorId === 'string' ? req.params.creatorId : '';

router.get('/revenue', wrap(async (req, res) => {
  if (!internalTestEnabled) {
    res.json({ enabled: false, simulated: true, currency: 'USD' });
    return;
  }
  const result = await pool.query(
    `SELECT count(*)::int AS active_subscribers,
            COALESCE(sum(price_cents), 0)::int AS mrr_cents
       FROM creator_paid_subscriptions
      WHERE creator_id=$1 AND status='active' AND provider='simulation' AND is_simulated=true`,
    [currentUserId(req)],
  );
  res.set('Cache-Control', 'private, no-store');
  res.json({
    enabled: true,
    simulated: true,
    currency: 'USD',
    priceCents: monthlyPriceCents,
    activeSubscribers: Number(result.rows[0].active_subscribers),
    mrrCents: Number(result.rows[0].mrr_cents),
  });
}));

router.get('/:creatorId', wrap(async (req, res) => {
  const creatorId = creatorIdOf(req);
  if (!creatorId || creatorId.length > 255) { res.status(400).json({ error: 'Profil créateur invalide.' }); return; }
  if (!internalTestEnabled) {
    res.set('Cache-Control', 'private, no-store');
    res.json({ enabled: false, simulated: true, isSubscribed: false, priceCents: monthlyPriceCents, currency: 'USD' });
    return;
  }
  const profile = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id=$1', [creatorId]);
  if (!profile.rowCount) { res.status(404).json({ error: 'Profil créateur introuvable.' }); return; }
  const membership = creatorId === currentUserId(req) ? false : Boolean((await pool.query(
    `SELECT 1 FROM creator_paid_subscriptions
      WHERE creator_id=$1 AND subscriber_id=$2 AND status='active'
        AND provider='simulation' AND is_simulated=true`,
    [creatorId, currentUserId(req)],
  )).rowCount);
  res.set('Cache-Control', 'private, no-store');
  res.json({ enabled: true, simulated: true, isSubscribed: membership, priceCents: monthlyPriceCents, currency: 'USD' });
}));

router.post('/:creatorId/checkout', wrap(async (req, res) => {
  if (!internalTestEnabled) { res.status(404).json({ error: 'Le paiement simulé est désactivé hors développement.' }); return; }
  const creatorId = creatorIdOf(req);
  if (!creatorId || creatorId.length > 255) { res.status(400).json({ error: 'Profil créateur invalide.' }); return; }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length !== 0) {
    res.status(400).json({ error: 'Cette simulation ne reçoit aucun détail de paiement.' }); return;
  }
  if (creatorId === currentUserId(req)) { res.status(400).json({ error: 'Vous ne pouvez pas vous abonner à votre propre profil.' }); return; }
  const profile = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id=$1', [creatorId]);
  if (!profile.rowCount) { res.status(404).json({ error: 'Profil créateur introuvable.' }); return; }
  const result = await pool.query(
    `INSERT INTO creator_paid_subscriptions
      (creator_id,subscriber_id,status,price_cents,currency,billing_interval,provider,is_simulated)
     VALUES ($1,$2,'active',$3,'USD','month','simulation',true)
     ON CONFLICT (creator_id,subscriber_id) DO UPDATE
       SET status='active',price_cents=EXCLUDED.price_cents,currency='USD',
           billing_interval='month',provider='simulation',is_simulated=true,updated_at=now()
     RETURNING id,creator_id,subscriber_id,status,price_cents,currency,billing_interval,provider,is_simulated`,
    [creatorId, currentUserId(req), monthlyPriceCents],
  );
  res.set('Cache-Control', 'private, no-store');
  res.status(201).json({
    subscription: {
      id: result.rows[0].id,
      creatorId: result.rows[0].creator_id,
      status: result.rows[0].status,
      priceCents: result.rows[0].price_cents,
      currency: result.rows[0].currency,
      billingInterval: result.rows[0].billing_interval,
      simulated: result.rows[0].is_simulated,
    },
    message: 'Abonnement de test activé. Aucun paiement réel n’a été effectué.',
  });
}));

export default router;
