import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { getCatalog } from './shopify.js';
import { plans } from '../shared/subscriptions.js';
import { internalTestEnabled } from './entitlements.js';
import { sellerIsVisibleSql } from './storeVisibility.js';

const router = Router();
const wrap = (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const owner = (req: Request) => req.authUserId!;
const MAX_DAILY_CREDITS_CENTS = 20_000;
const TOPUP_OPTIONS = new Set([1_000, 2_500, 5_000]);

function devOnly(_req: Request, res: Response, next: NextFunction) {
  if (!internalTestEnabled) { res.status(404).json({ error: 'Le commerce sandbox est désactivé en production.' }); return; }
  next();
}
function validRequestId(value: unknown): value is string { return typeof value === 'string' && uuid.test(value); }
async function ensureWallet(userId: string) {
  await pool.query('INSERT INTO sandbox_wallets(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING', [userId]);
}
async function orderResponse(client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }, orderId: string) {
  const result = await client.query(
    `SELECT o.id,o.total_cents,o.currency,o.status,o.created_at,
       COALESCE(json_agg(json_build_object('source',l.source,'productId',l.product_ref,'variantId',l.variant_ref,
         'name',l.name,'quantity',l.quantity,'unitPriceCents',l.unit_price_cents,'currency',l.currency,
         'imageUrl',l.image_url)) FILTER(WHERE l.id IS NOT NULL),'[]') AS lines
     FROM sandbox_orders o LEFT JOIN sandbox_order_lines l ON l.order_id=o.id WHERE o.id=$1
     GROUP BY o.id`, [orderId],
  );
  return result.rows[0];
}

router.use(devOnly);
router.get('/wallet', wrap(async (req, res) => {
  await ensureWallet(owner(req));
  const [wallet, ledger, orders] = await Promise.all([
    pool.query('SELECT balance_cents,updated_at FROM sandbox_wallets WHERE user_id=$1', [owner(req)]),
    pool.query('SELECT id,kind,amount_cents,balance_after_cents,note,created_at FROM sandbox_wallet_ledger WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [owner(req)]),
    pool.query(
      `SELECT o.id,o.total_cents,o.currency,o.status,o.created_at,
       COALESCE(json_agg(json_build_object('source',l.source,'productId',l.product_ref,'variantId',l.variant_ref,
         'name',l.name,'quantity',l.quantity,'unitPriceCents',l.unit_price_cents,'currency',l.currency,
         'imageUrl',l.image_url)) FILTER(WHERE l.id IS NOT NULL),'[]') AS lines
       FROM sandbox_orders o LEFT JOIN sandbox_order_lines l ON l.order_id=o.id WHERE o.user_id=$1
       GROUP BY o.id ORDER BY o.created_at DESC LIMIT 30`, [owner(req)],
    ),
  ]);
  res.json({ mode: 'sandbox', currency: 'USD', balanceCents: wallet.rows[0].balance_cents, ledger: ledger.rows, orders: orders.rows,
    topUpOptionsCents: [...TOPUP_OPTIONS], dailyTopUpLimitCents: MAX_DAILY_CREDITS_CENTS });
}));

router.post('/wallet/topups', wrap(async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) { res.status(400).json({ error:'Recharge Sandbox invalide.' }); return; }
  const { amountCents, requestId } = req.body ?? {};
  if (Object.keys(req.body ?? {}).some(key => !['amountCents','requestId'].includes(key)) ||
      !Number.isSafeInteger(amountCents) || !TOPUP_OPTIONS.has(amountCents) || !validRequestId(requestId)) {
    res.status(400).json({ error: 'Montant sandbox prédéfini (10, 25 ou 50 USD) et identifiant de requête requis.' }); return;
  }
  await ensureWallet(owner(req));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const previous = await client.query(`SELECT amount_cents,balance_after_cents FROM sandbox_wallet_ledger WHERE user_id=$1 AND kind='test_topup' AND request_id=$2`, [owner(req), requestId]);
    if (previous.rowCount) {
      if (previous.rows[0].amount_cents !== amountCents) {
        await client.query('ROLLBACK'); res.status(409).json({ error:'Cet identifiant de requête a déjà servi avec un autre montant.' }); return;
      }
      await client.query('COMMIT');
      res.json({ balanceCents: previous.rows[0].balance_after_cents, creditedCents: amountCents, idempotent: true }); return;
    }
    const wallet = await client.query('SELECT balance_cents FROM sandbox_wallets WHERE user_id=$1 FOR UPDATE', [owner(req)]);
    const raced = await client.query(`SELECT amount_cents,balance_after_cents FROM sandbox_wallet_ledger WHERE user_id=$1 AND kind='test_topup' AND request_id=$2`, [owner(req),requestId]);
    if (raced.rowCount) {
      if (raced.rows[0].amount_cents !== amountCents) {
        await client.query('ROLLBACK'); res.status(409).json({ error:'Cet identifiant de requête a déjà servi avec un autre montant.' }); return;
      }
      await client.query('COMMIT');
      res.json({ balanceCents:raced.rows[0].balance_after_cents,creditedCents:amountCents,idempotent:true }); return;
    }
    const used = await client.query(
      `SELECT COALESCE(sum(amount_cents),0)::int AS total FROM sandbox_wallet_ledger
       WHERE user_id=$1 AND kind='test_topup' AND created_at>=date_trunc('day',now())`, [owner(req)],
    );
    if (used.rows[0].total + amountCents > MAX_DAILY_CREDITS_CENTS) {
      await client.query('ROLLBACK'); res.status(429).json({ error: 'Plafond quotidien des crédits sandbox atteint (200 USD de crédits fictifs).' }); return;
    }
    const balance = wallet.rows[0].balance_cents + amountCents;
    await client.query('UPDATE sandbox_wallets SET balance_cents=$2,updated_at=now() WHERE user_id=$1', [owner(req), balance]);
    await client.query(
      `INSERT INTO sandbox_wallet_ledger(user_id,kind,amount_cents,balance_after_cents,request_id,note)
       VALUES($1,'test_topup',$2,$3,$4,'Crédits fictifs Sandbox; aucune carte ni valeur monétaire réelle.')`,
      [owner(req), amountCents, balance, requestId],
    );
    await client.query('COMMIT');
    res.status(201).json({ balanceCents: balance, creditedCents: amountCents, idempotent: false });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

type PurchaseLine = { source: 'local' | 'shopify'; productId: string; variantId?: string; quantity: number };
type PricedLine = PurchaseLine & { name: string; unitPriceCents: number; currency: string; imageUrl: string | null };
router.post('/orders', wrap(async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) { res.status(400).json({ error:'Panier sandbox invalide.' }); return; }
  const { requestId, lines } = req.body ?? {};
  if (Object.keys(req.body ?? {}).some(key => !['requestId','lines'].includes(key)) ||
      !validRequestId(requestId) || !Array.isArray(lines) || lines.length < 1 || lines.length > 20) {
    res.status(400).json({ error: 'Panier sandbox invalide.' }); return;
  }
  const normalized: PurchaseLine[] = [];
  for (const item of lines) {
    if (!item || Object.keys(item).some(key => !['source','productId','variantId','quantity'].includes(key)) ||
        !['local','shopify'].includes(item.source) || typeof item.productId !== 'string' ||
        (item.source === 'local' ? !uuid.test(item.productId) : !/^[a-z0-9][a-z0-9-]{0,254}$/i.test(item.productId)) ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 20 ||
        (item.source === 'shopify' && (typeof item.variantId !== 'string' || !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(item.variantId))) ||
        (item.source === 'local' && item.variantId !== undefined)) {
      res.status(400).json({ error: 'Un article ou une quantité du panier est invalide.' }); return;
    }
    normalized.push({ source:item.source, productId:item.productId, ...(item.variantId ? { variantId:item.variantId } : {}), quantity:item.quantity });
  }
  const prior = await pool.query('SELECT id FROM sandbox_orders WHERE user_id=$1 AND idempotency_key=$2', [owner(req), requestId]);
  if (prior.rowCount) {
    const client = await pool.connect();
    try { res.json({ order: await orderResponse(client, prior.rows[0].id), idempotent: true }); }
    finally { client.release(); }
    return;
  }
  // Resolve physical Shopify products from the connected real catalog, but do
  // not create a Shopify cart/order or reserve its inventory in sandbox mode.
  const shopifyItems = normalized.filter(line => line.source === 'shopify');
  let catalog: Awaited<ReturnType<typeof getCatalog>> | null = null;
  if (shopifyItems.length) {
    try { catalog = await getCatalog(); }
    catch { res.status(503).json({ error: 'Catalogue Shopify indisponible; aucun article de démonstration ne sera créé.' }); return; }
  }
  const priced: PricedLine[] = [];
  for (const line of normalized.filter(item => item.source === 'shopify')) {
    const product = catalog!.products.find(item => item.handle === line.productId);
    const variant = product?.variants?.find(item => item.id === line.variantId);
    if (!product || !variant || !variant.availableForSale ||
        (variant.quantityAvailable !== null && line.quantity > variant.quantityAvailable)) {
      res.status(409).json({ error: 'Produit Shopify introuvable ou variante indisponible dans le catalogue actuel.' }); return;
    }
    if (variant.currency !== 'USD') { res.status(400).json({ error: 'Le portefeuille de test accepte uniquement les articles libellés en USD.' }); return; }
    priced.push({ ...line, name: product.name + (variant.title && variant.title !== 'Default Title' ? ` — ${variant.title}` : ''),
      unitPriceCents: Math.round(variant.price * 100), currency: variant.currency, imageUrl: product.images[0] ?? null });
  }
  await ensureWallet(owner(req));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const again = await client.query('SELECT id FROM sandbox_orders WHERE user_id=$1 AND idempotency_key=$2', [owner(req), requestId]);
    if (again.rowCount) {
      await client.query('COMMIT');
      res.json({ order: await orderResponse(client, again.rows[0].id), idempotent: true }); return;
    }
    const wallet = await client.query('SELECT balance_cents FROM sandbox_wallets WHERE user_id=$1 FOR UPDATE', [owner(req)]);
    for (const line of normalized.filter(item => item.source === 'local')) {
      const product = await client.query(
        `SELECT p.*,s.name AS store_name
         FROM seller_products p JOIN seller_stores s ON s.id=p.store_id
         JOIN user_profiles u ON u.clerk_user_id=s.owner_id
         LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
         WHERE p.published=true AND ${sellerIsVisibleSql} AND p.id=$1 FOR UPDATE OF p`,
        [line.productId],
      );
      const item = product.rows[0];
      if (!item || item.stock < line.quantity) { await client.query('ROLLBACK'); res.status(409).json({ error: 'Article Nexora indisponible ou stock insuffisant.' }); return; }
      priced.push({ ...line, name:item.name, unitPriceCents:item.price_cents, currency:'USD', imageUrl:item.image_url });
    }
    const totalCents = priced.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
    if (!Number.isSafeInteger(totalCents) || totalCents < 0 || totalCents > 1_000_000_000) {
      await client.query('ROLLBACK'); res.status(400).json({ error: 'Montant du panier hors limites.' }); return;
    }
    if (wallet.rows[0].balance_cents < totalCents) {
      await client.query('ROLLBACK'); res.status(402).json({ error: 'Crédits sandbox insuffisants. Ajoutez des crédits fictifs dans NexWallet pour continuer.' }); return;
    }
    const balance = wallet.rows[0].balance_cents - totalCents;
    const order = await client.query(
      `INSERT INTO sandbox_orders(user_id,idempotency_key,total_cents,currency,status) VALUES($1,$2,$3,'USD','sandbox_paid') RETURNING id`,
      [owner(req), requestId, totalCents],
    );
    for (const line of priced) await client.query(
      `INSERT INTO sandbox_order_lines(order_id,source,product_ref,variant_ref,name,quantity,unit_price_cents,currency,image_url)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [order.rows[0].id,line.source,line.productId,line.variantId ?? null,line.name,line.quantity,line.unitPriceCents,line.currency,line.imageUrl],
    );
    await client.query('UPDATE sandbox_wallets SET balance_cents=$2,updated_at=now() WHERE user_id=$1', [owner(req), balance]);
    await client.query(
      `INSERT INTO sandbox_wallet_ledger(user_id,kind,amount_cents,balance_after_cents,request_id,reference_id,note)
       VALUES($1,'test_purchase',$2,$3,$4,$5,'Commande Sandbox; aucun paiement, commande Shopify ou réservation de stock réels.')`,
      [owner(req), -totalCents, balance, requestId, order.rows[0].id],
    );
    await client.query('COMMIT');
    res.status(201).json({ order: await orderResponse(client, order.rows[0].id), balanceCents: balance, idempotent:false });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

router.post('/subscriptions', wrap(async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) { res.status(400).json({ error:'Demande d’abonnement invalide.' }); return; }
  const { planId,billingCycle,requestId } = req.body ?? {};
  if (Object.keys(req.body ?? {}).some(key => !['planId','billingCycle','requestId'].includes(key)) ||
      !['premium','pro'].includes(planId) || !['monthly','yearly'].includes(billingCycle) || !validRequestId(requestId)) {
    res.status(400).json({ error: 'Offre Sandbox ou cycle de facturation invalide.' }); return;
  }
  const plan = plans.find(item => item.id === planId)!;
  const priceCents = billingCycle === 'yearly' ? plan.annualPriceCents : plan.monthlyPriceCents;
  if (!priceCents) { res.status(400).json({ error: 'Cette offre ne possède pas ce tarif.' }); return; }
  await ensureWallet(owner(req));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const previous = await client.query(
      `SELECT l.reference_id,w.balance_cents FROM sandbox_wallet_ledger l JOIN sandbox_wallets w ON w.user_id=l.user_id
       WHERE l.user_id=$1 AND l.kind='test_subscription' AND l.request_id=$2`, [owner(req),requestId],
    );
    if (previous.rowCount) {
      await client.query('COMMIT');
      const membership = (await client.query('SELECT * FROM sandbox_subscriptions WHERE id=$1', [previous.rows[0].reference_id])).rows[0];
      res.json({ subscription: membership, balanceCents:previous.rows[0].balance_cents,idempotent:true }); return;
    }
    const wallet = await client.query('SELECT balance_cents FROM sandbox_wallets WHERE user_id=$1 FOR UPDATE', [owner(req)]);
    const raced = await client.query(
      `SELECT l.reference_id,w.balance_cents FROM sandbox_wallet_ledger l JOIN sandbox_wallets w ON w.user_id=l.user_id
       WHERE l.user_id=$1 AND l.kind='test_subscription' AND l.request_id=$2`, [owner(req),requestId],
    );
    if (raced.rowCount) {
      await client.query('COMMIT');
      const membership=(await client.query('SELECT * FROM sandbox_subscriptions WHERE id=$1',[raced.rows[0].reference_id])).rows[0];
      res.json({subscription:membership,balanceCents:raced.rows[0].balance_cents,idempotent:true}); return;
    }
    if (wallet.rows[0].balance_cents < priceCents) {
      await client.query('ROLLBACK'); res.status(402).json({ error:'Crédits sandbox insuffisants. Ajoutez des crédits fictifs dans NexWallet pour continuer.' }); return;
    }
    await client.query(`UPDATE sandbox_subscriptions SET status='canceled',ends_at=now() WHERE user_id=$1 AND status='active'`, [owner(req)]);
    const created = await client.query(
      `INSERT INTO sandbox_subscriptions(user_id,plan_id,billing_cycle,price_cents,currency,status,ends_at)
       VALUES($1,$2,$3,$4,'USD','active',now()+$5::interval)
       RETURNING *`, [owner(req),planId,billingCycle,priceCents,billingCycle==='yearly'?'1 year':'1 month'],
    );
    const balance = wallet.rows[0].balance_cents-priceCents;
    await client.query('UPDATE sandbox_wallets SET balance_cents=$2,updated_at=now() WHERE user_id=$1',[owner(req),balance]);
    await client.query(
      `INSERT INTO sandbox_wallet_ledger(user_id,kind,amount_cents,balance_after_cents,request_id,reference_id,note)
       VALUES($1,'test_subscription',$2,$3,$4,$5,$6)`,
      [owner(req),-priceCents,balance,requestId,created.rows[0].id,`Abonnement ${plan.name} ${billingCycle} — débit fictif Sandbox, sans fournisseur.`],
    );
    await client.query('COMMIT');
    res.status(201).json({ subscription:created.rows[0],balanceCents:balance,idempotent:false });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

router.post('/subscriptions/cancel', wrap(async (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length) { res.status(400).json({ error:'La requête d’annulation ne prend aucun paramètre.' }); return; }
  const result = await pool.query(
    `UPDATE sandbox_subscriptions SET status='canceled',ends_at=now()
     WHERE id=(SELECT id FROM sandbox_subscriptions WHERE user_id=$1 AND status='active' AND ends_at>now() ORDER BY starts_at DESC LIMIT 1)
     RETURNING *`,[owner(req)],
  );
  if (!result.rowCount) { res.status(404).json({ error:'Aucun abonnement sandbox actif.' }); return; }
  res.json({ subscription:result.rows[0],message:'Abonnement sandbox annulé. Aucun remboursement ni paiement réel n’a eu lieu.' });
}));

export default router;
