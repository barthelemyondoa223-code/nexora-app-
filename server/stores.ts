import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { internalTestEnabled, requireEntitlement } from './entitlements.js';
import { sellerIsVisibleSql } from './storeVisibility.js';
import { ownsLocalUpload } from './uploads.js';
import storeConnectorsRouter from './storeConnectors.js';

const router = Router();
const wrap = (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const uuid = /^[0-9a-f-]{36}$/i;
const enabledOwner = `($1::boolean AND sub.test_plan_id IN ('premium', 'pro') OR u.role IN ('seller', 'admin'))`;

router.get('/catalog', wrap(async (_req, res) => {
  const result = await pool.query(
    `SELECT p.*, s.name AS store_name, s.owner_id FROM seller_products p
     JOIN seller_stores s ON s.id = p.store_id
     JOIN user_profiles u ON u.clerk_user_id = s.owner_id
     LEFT JOIN user_subscriptions sub ON sub.user_id = s.owner_id
     WHERE p.published = true AND ${enabledOwner}
     ORDER BY CASE WHEN $1::boolean AND sub.test_plan_id = 'pro' THEN 0 ELSE 1 END, p.created_at DESC LIMIT 100`,
    [internalTestEnabled],
  );
  res.json({ products: result.rows });
}));

router.get('/products/:id', wrap(async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) { res.status(400).json({ error: 'Produit invalide.' }); return; }
  const result = await pool.query(
    `SELECT p.*,s.name AS store_name,s.owner_id FROM seller_products p
     JOIN seller_stores s ON s.id=p.store_id JOIN user_profiles u ON u.clerk_user_id=s.owner_id
     LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
     WHERE p.id=$1 AND p.published=true AND ${sellerIsVisibleSql}`, [id],
  );
  if (!result.rowCount) { res.status(404).json({ error: 'Ce produit n’est plus disponible dans la boutique.' }); return; }
  res.json({ product: result.rows[0] });
}));

// Authentication is enforced by the application mount; entitlements are checked on every private request.
router.use(requireEntitlement('sellerStudio'));
router.use(storeConnectorsRouter);
router.get('/mine', wrap(async (req, res) => {
  const stores = await pool.query('SELECT * FROM seller_stores WHERE owner_id = $1', [req.authUserId]);
  const store = stores.rows[0] ?? null;
  const products = store ? (await pool.query('SELECT * FROM seller_products WHERE store_id = $1 ORDER BY created_at DESC', [store.id])).rows : [];
  res.json({ store, products });
}));

router.put('/mine', wrap(async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (!name || name.length > 80 || description.length > 1000) {
    res.status(400).json({ error: 'Nom requis (80 caractères maximum) et description de 1 000 caractères maximum.' }); return;
  }
  const result = await pool.query(
    `INSERT INTO seller_stores (owner_id, name, description) VALUES ($1, $2, $3)
     ON CONFLICT (owner_id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description RETURNING *`,
    [req.authUserId, name, description],
  );
  res.json({ store: result.rows[0] });
}));

function validProduct(input: Record<string, unknown> | undefined) {
  if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.length > 120 ||
    typeof input.description !== 'string' || input.description.length > 2000 ||
    !Number.isSafeInteger(input.priceCents) || Number(input.priceCents) < 0 || Number(input.priceCents) > 100_000_000 ||
    !Number.isSafeInteger(input.stock) || Number(input.stock) < 0 || Number(input.stock) > 1_000_000 ||
    typeof input.published !== 'boolean') return false;
  if (input.imageUrl) {
    if (typeof input.imageUrl !== 'string' || input.imageUrl.length > 2000) return false;
    if (!input.imageUrl.startsWith('/uploads/')) {
      try { if (new URL(input.imageUrl).protocol !== 'https:') return false; }
      catch { return false; }
    } else if (!/^\/uploads\/[0-9a-f-]{36}\.(?:jpe?g|png|webp|gif|avif)$/i.test(input.imageUrl)) return false;
  }
  return true;
}

async function ownsProductImage(ownerId: string, imageUrl: unknown) {
  return typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/') ||
    await ownsLocalUpload(ownerId, imageUrl, 'image');
}

router.post('/products', wrap(async (req, res) => {
  if (!validProduct(req.body)) { res.status(400).json({ error: 'Produit invalide : nom, prix USD, stock entier et image HTTPS ou import local attendus.' }); return; }
  if (!(await ownsProductImage(req.authUserId!, req.body.imageUrl))) { res.status(400).json({ error: 'Cette image locale n’appartient pas à votre compte ou n’est pas une image valide.' }); return; }
  const { name, description, priceCents, stock, imageUrl, published } = req.body;
  const result = await pool.query(
    `INSERT INTO seller_products (store_id, name, description, price_cents, stock, image_url, published)
     SELECT id, $2, $3, $4, $5, $6, $7 FROM seller_stores WHERE owner_id = $1 RETURNING *`,
    [req.authUserId, name.trim(), description.trim(), priceCents, stock, imageUrl || null, published],
  );
  if (!result.rowCount) { res.status(409).json({ error: 'Ouvrez votre boutique avant d’ajouter un produit.' }); return; }
  res.status(201).json({ product: result.rows[0] });
}));

router.put('/products/:id', wrap(async (req, res) => {
  if (!uuid.test(String(req.params.id)) || !validProduct(req.body)) { res.status(400).json({ error: 'Produit invalide.' }); return; }
  if (!(await ownsProductImage(req.authUserId!, req.body.imageUrl))) { res.status(400).json({ error: 'Cette image locale n’appartient pas à votre compte ou n’est pas une image valide.' }); return; }
  const { name, description, priceCents, stock, imageUrl, published } = req.body;
  const result = await pool.query(
    `UPDATE seller_products p SET name = $3, description = $4, price_cents = $5, stock = $6, image_url = $7, published = $8
     FROM seller_stores s WHERE p.store_id = s.id AND s.owner_id = $1 AND p.id = $2 RETURNING p.*`,
    [req.authUserId, req.params.id, name.trim(), description.trim(), priceCents, stock, imageUrl || null, published],
  );
  if (!result.rowCount) { res.status(404).json({ error: 'Produit introuvable dans votre boutique.' }); return; }
  res.json({ product: result.rows[0] });
}));

router.delete('/products/:id', wrap(async (req, res) => {
  if (!uuid.test(String(req.params.id))) { res.status(400).json({ error: 'Identifiant invalide.' }); return; }
  const result = await pool.query(
    `DELETE FROM seller_products p USING seller_stores s
     WHERE p.store_id = s.id AND s.owner_id = $1 AND p.id = $2 RETURNING p.id`, [req.authUserId, req.params.id],
  );
  if (!result.rowCount) { res.status(404).json({ error: 'Produit introuvable dans votre boutique.' }); return; }
  res.status(204).end();
}));
export default router;
