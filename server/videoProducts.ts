import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { getCatalog } from './shopify.js';
import { sellerIsVisibleSql } from './storeVisibility.js';
import { requireEntitlement } from './entitlements.js';

export interface VideoProductRef {
  id: string; source: 'local' | 'shopify'; name: string; price: number;
  currency: string; image: string; shopName: string;
}
type ProductCatalogReader = () => Promise<{ products: Array<{
  handle: string; name: string; price: number; currency: string; images: string[]; shopName: string;
}> }>;
const wrap = (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idOf = (req: Request) => typeof req.params.id === 'string' ? req.params.id : '';
const publicLocalProducts = `
  FROM seller_products p JOIN seller_stores s ON s.id=p.store_id
  JOIN user_profiles u ON u.clerk_user_id=s.owner_id
  LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
  WHERE p.published=true AND ${sellerIsVisibleSql}`;

export async function readVideoProducts(videoIds: string[]) {
  const products = new Map<string, VideoProductRef>();
  if (!videoIds.length) return products;
  const result = await pool.query(
    `SELECT l.*, p.name AS live_name, p.price_cents AS live_price, p.image_url AS live_image, s.name AS live_shop
     FROM creator_video_products l
     LEFT JOIN seller_products p ON l.source='local' AND p.id::text=l.product_ref
     LEFT JOIN seller_stores s ON s.id=p.store_id
     LEFT JOIN user_profiles u ON u.clerk_user_id=s.owner_id
     LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
     WHERE l.video_id=ANY($1::uuid[]) AND (l.source='shopify' OR (p.published=true AND ${sellerIsVisibleSql}))`,
    [videoIds],
  );
  for (const row of result.rows) products.set(row.video_id, {
    id: row.product_ref, source: row.source,
    name: row.source === 'local' ? row.live_name : row.name,
    price: (row.source === 'local' ? row.live_price : row.price_cents) / 100,
    currency: row.currency,
    image: (row.source === 'local' ? row.live_image : row.image_url) ?? '',
    shopName: row.source === 'local' ? row.live_shop : row.shop_name,
  });
  return products;
}

// The injectable catalogue reader lets isolated tests verify Shopify references
// without provisioning products or contacting any paid provider.
export function createVideoProductsRouter(catalogReader: ProductCatalogReader = getCatalog) {
  const router = Router();
  router.use(requireEntitlement('unlimitedPublishing'));
  router.get('/product-options', wrap(async (req, res) => {
    const source = req.query.source ?? 'local';
    if (source !== 'local' && source !== 'shopify') { res.status(400).json({ error: 'Source de catalogue invalide.' }); return; }
    if (source === 'shopify') {
      try {
        const catalog = await catalogReader();
        res.json({ products: catalog.products.map(product => ({
          id: product.handle, source: 'shopify', name: product.name, price: product.price,
          currency: product.currency, image: product.images[0] ?? '', shopName: product.shopName,
        })) });
      } catch {
        res.status(503).json({ error: 'Le catalogue Shopify est indisponible. Aucun article fictif n’est proposé. Réessayez ou choisissez le catalogue Nexora.' });
      }
      return;
    }
    const result = await pool.query(`SELECT p.*,s.name AS store_name ${publicLocalProducts} ORDER BY p.created_at DESC LIMIT 100`);
    res.json({ products: result.rows.map(row => ({
      id: row.id, source: 'local', name: row.name, price: row.price_cents / 100,
      currency: 'USD', image: row.image_url ?? '', shopName: row.store_name,
    })) });
  }));
  router.put('/:id/product', wrap(async (req, res) => {
    const videoId = idOf(req);
    if (!uuid.test(videoId)) { res.status(400).json({ error: 'Identifiant vidéo invalide.' }); return; }
    const body = req.body ?? {};
    if (Object.keys(body).some(key => !['source','productId'].includes(key)) ||
        !['local','shopify'].includes(body.source) || typeof body.productId !== 'string' ||
        (body.source === 'local' ? !uuid.test(body.productId) : !/^[a-z0-9][a-z0-9-]{0,254}$/i.test(body.productId))) {
      res.status(400).json({ error: 'Sélectionnez une référence valide du catalogue, sans prix ni attribution libres.' }); return;
    }
    // Fail before any external catalogue lookup when another account owns the video.
    if (!(await pool.query('SELECT 1 FROM creator_videos WHERE id=$1 AND owner_id=$2', [videoId, req.authUserId])).rowCount) {
      res.status(404).json({ error: 'Vidéo introuvable dans votre compte.' }); return;
    }
    let product: VideoProductRef;
    if (body.source === 'shopify') {
      let catalog;
      try { catalog = await catalogReader(); }
      catch { res.status(503).json({ error: 'Shopify est indisponible. Le lien existant n’a pas été modifié.' }); return; }
      const item = catalog.products.find(item => item.handle === body.productId);
      if (!item) { res.status(404).json({ error: 'Ce produit ne fait pas partie du catalogue Shopify disponible.' }); return; }
      product = { id: item.handle, source: 'shopify', name: item.name, price: item.price,
        currency: item.currency, image: item.images[0] ?? '', shopName: item.shopName };
    } else {
      const item = (await pool.query(
        `SELECT p.*,s.name AS store_name ${publicLocalProducts} AND p.id=$1`, [body.productId],
      )).rows[0];
      if (!item) { res.status(404).json({ error: 'Ce produit n’est plus publié ou sa boutique n’est plus accessible.' }); return; }
      product = { id: item.id, source: 'local', name: item.name, price: item.price_cents / 100,
        currency: 'USD', image: item.image_url ?? '', shopName: item.store_name };
    }
    const saved = await pool.query(
      `INSERT INTO creator_video_products (video_id,source,product_ref,name,price_cents,currency,image_url,shop_name)
       SELECT id,$3,$4,$5,$6,$7,$8,$9 FROM creator_videos WHERE id=$1 AND owner_id=$2
       ON CONFLICT(video_id) DO UPDATE SET source=EXCLUDED.source,product_ref=EXCLUDED.product_ref,
         name=EXCLUDED.name,price_cents=EXCLUDED.price_cents,currency=EXCLUDED.currency,
         image_url=EXCLUDED.image_url,shop_name=EXCLUDED.shop_name,updated_at=now()
       RETURNING video_id`,
      [videoId, req.authUserId, product.source, product.id, product.name,
        Math.round(product.price * 100), product.currency, product.image || null, product.shopName],
    );
    if (!saved.rowCount) { res.status(404).json({ error: 'La vidéo n’existe plus.' }); return; }
    res.json({ product });
  }));
  router.delete('/:id/product', wrap(async (req, res) => {
    if (!uuid.test(idOf(req))) { res.status(400).json({ error: 'Identifiant vidéo invalide.' }); return; }
    if (!(await pool.query('SELECT 1 FROM creator_videos WHERE id=$1 AND owner_id=$2', [idOf(req), req.authUserId])).rowCount) {
      res.status(404).json({ error: 'Vidéo introuvable dans votre compte.' }); return;
    }
    await pool.query(
      `DELETE FROM creator_video_products WHERE video_id IN (SELECT id FROM creator_videos WHERE id=$1 AND owner_id=$2)`,
      [idOf(req), req.authUserId],
    );
    res.sendStatus(204);
  }));
  return router;
}
