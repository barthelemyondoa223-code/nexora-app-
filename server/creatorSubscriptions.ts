import { Router, type NextFunction, type Request, type Response } from 'express';
import { pool } from './db.js';

const router = Router();
const monthlyPriceCents = 2900;
type AsyncHandler = (req: Request, res: Response) => Promise<void>;
const wrap = (handler: AsyncHandler) => (req: Request, res: Response, next: NextFunction) => {
  void handler(req, res).catch(next);
};
const currentUserId = (req: Request) => req.authUserId!;
const creatorIdOf = (req: Request) => typeof req.params.creatorId === 'string' ? req.params.creatorId : '';

router.get('/revenue', wrap(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json({
    enabled: false,
    simulated: false,
    currency: 'USD',
    message: 'Les revenus ne sont affichés qu’après confirmation par un fournisseur de paiement connecté.',
  });
}));

router.get('/:creatorId', wrap(async (req, res) => {
  const creatorId = creatorIdOf(req);
  if (!creatorId || creatorId.length > 255) { res.status(400).json({ error: 'Profil créateur invalide.' }); return; }
  const profile = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id=$1', [creatorId]);
  if (!profile.rowCount) { res.status(404).json({ error: 'Profil créateur introuvable.' }); return; }
  const membership = creatorId !== currentUserId(req) && Boolean((await pool.query(
    `SELECT 1 FROM creator_paid_subscriptions
      WHERE creator_id=$1 AND subscriber_id=$2 AND status='active'
        AND provider='stripe' AND is_simulated=false`,
    [creatorId, currentUserId(req)],
  )).rowCount);
  res.set('Cache-Control', 'private, no-store');
  res.json({
    enabled: false,
    simulated: false,
    isSubscribed: membership,
    priceCents: monthlyPriceCents,
    currency: 'USD',
    message: 'Les nouveaux abonnements sont indisponibles tant qu’un fournisseur de paiement n’est pas connecté.',
  });
}));

router.post('/:creatorId/checkout', (_req, res) => {
  res.status(503).json({
    error: 'Les abonnements créateurs sont temporairement indisponibles : aucun fournisseur de paiement réel n’est connecté. Aucun paiement ni accès fictif n’a été créé.',
  });
});

export default router;
