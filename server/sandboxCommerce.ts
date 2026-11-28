import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { internalTestEnabled } from './entitlements.js';

const router = Router();
const wrap = (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };

router.use((_req, res, next) => {
  if (!internalTestEnabled) {
    res.status(404).json({ error: 'L’archive des tests de paiement est réservée au développement.' });
    return;
  }
  next();
});

router.get('/wallet', wrap(async (req, res) => {
  const [wallet, ledger, orders] = await Promise.all([
    pool.query('SELECT balance_cents FROM sandbox_wallets WHERE user_id=$1', [req.authUserId]),
    pool.query(
      'SELECT id,kind,amount_cents,balance_after_cents,note,created_at FROM sandbox_wallet_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50',
      [req.authUserId],
    ),
    pool.query(
      `SELECT o.id,o.total_cents,o.currency,o.status,o.created_at,
        COALESCE(json_agg(json_build_object('source',l.source,'productId',l.product_ref,'variantId',l.variant_ref,
          'name',l.name,'quantity',l.quantity,'unitPriceCents',l.unit_price_cents,'currency',l.currency,
          'imageUrl',l.image_url)) FILTER(WHERE l.id IS NOT NULL),'[]') AS lines
       FROM sandbox_orders o LEFT JOIN sandbox_order_lines l ON l.order_id=o.id
       WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 30`,
      [req.authUserId],
    ),
  ]);
  res.set('Cache-Control', 'private, no-store');
  res.json({
    mode: 'archived',
    currency: 'USD',
    balanceCents: Number(wallet.rows[0]?.balance_cents ?? 0),
    ledger: ledger.rows,
    orders: orders.rows,
  });
}));

router.use((_req, res) => {
  res.status(410).json({ error: 'Les opérations Sandbox sont désactivées. Aucun crédit, achat ou abonnement fictif ne sera créé.' });
});

export default router;
