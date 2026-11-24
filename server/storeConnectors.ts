import { Router, type NextFunction, type Request, type Response } from 'express';
import { pool } from './db.js';
import {
  decryptConnectorCredentials,
  encryptConnectorCredentials,
  maskCredential,
} from './storeConnectorCrypto.js';
import {
  syncAliExpressProducts,
  syncAmazonProducts,
  testAliExpressConnector,
  testAmazonConnector,
  type AliCredentials,
  type AmazonConfig,
  type AmazonCredentials,
  type ConnectorProduct,
} from './storeConnectorProviders.js';

type Provider = 'amazon' | 'aliexpress';
type ConnectorRow = {
  provider: Provider;
  public_config: Record<string, string>;
  credentials_ciphertext: string;
  status: 'configured' | 'connected' | 'error';
  status_message: string;
  last_tested_at: Date | null;
  last_synced_at: Date | null;
};

const router = Router();
const asyncHandler = (handler: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void handler(req, res, next).catch(next); };

function providerValue(value: unknown): Provider | null {
  return value === 'amazon' || value === 'aliexpress' ? value : null;
}

function stringValue(value: unknown, maxLength = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function safeStoreUrl(value: unknown) {
  const url = stringValue(value, 500);
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function requiredCredentials(provider: Provider) {
  return provider === 'amazon'
    ? ['lwaClientId', 'lwaClientSecret', 'refreshToken', 'awsAccessKeyId', 'awsSecretAccessKey', 'roleArn']
    : ['appKey', 'appSecret', 'accessToken'];
}

function acceptedCredentialFields(provider: Provider) {
  return provider === 'amazon' ? [...requiredCredentials(provider), 'externalId'] : requiredCredentials(provider);
}

function maskedCredentials(provider: Provider, credentials: Record<string, string>) {
  const fields = acceptedCredentialFields(provider);
  return Object.fromEntries(fields.map(field => [field, maskCredential(credentials[field])]));
}

function publicConnector(row: ConnectorRow) {
  let credentials: Record<string, string> = {};
  let status = row.status;
  let message = row.status_message;
  try {
    credentials = decryptConnectorCredentials(row.credentials_ciphertext);
  } catch {
    status = 'error';
    message = 'Les identifiants doivent être saisis de nouveau après une rotation de la clé de chiffrement.';
  }
  return {
    provider: row.provider,
    status,
    statusMessage: message,
    publicConfig: row.public_config,
    maskedCredentials: maskedCredentials(row.provider, credentials),
    lastTestedAt: row.last_tested_at,
    lastSyncedAt: row.last_synced_at,
  };
}

router.get('/connectors', asyncHandler(async (req, res) => {
  const result = await pool.query<ConnectorRow>(
    `SELECT provider,public_config,credentials_ciphertext,status,status_message,last_tested_at,last_synced_at
       FROM seller_connectors WHERE owner_id=$1`,
    [req.authUserId],
  );
  res.json({
    connectors: result.rows.map(publicConnector),
    providers: ['amazon', 'aliexpress'],
  });
}));

router.put('/connectors/:provider', asyncHandler(async (req, res) => {
  const provider = providerValue(req.params.provider);
  if (!provider) { res.status(404).json({ error: 'Connecteur non reconnu.' }); return; }
  const ownerId = req.authUserId!;
  const current = await pool.query<ConnectorRow>(
    `SELECT provider,public_config,credentials_ciphertext,status,status_message,last_tested_at,last_synced_at
       FROM seller_connectors WHERE owner_id=$1 AND provider=$2`,
    [ownerId, provider],
  );
  let previousCredentials: Record<string, string> = {};
  if (current.rowCount) {
    try { previousCredentials = decryptConnectorCredentials(current.rows[0].credentials_ciphertext); }
    catch { previousCredentials = {}; }
  }
  const fields = requiredCredentials(provider);
  const credentials = { ...previousCredentials };
  for (const field of acceptedCredentialFields(provider)) {
    const submitted = stringValue(req.body?.[field], 4000);
    if (submitted) credentials[field] = submitted;
  }
  if (fields.some(field => !credentials[field])) {
    res.status(400).json({ error: 'Renseignez tous les identifiants requis avant l’enregistrement.' });
    return;
  }
  const publicConfig: Record<string, string> = provider === 'amazon'
    ? {
        sellerId: stringValue(req.body?.sellerId, 128),
        marketplaceId: stringValue(req.body?.marketplaceId, 64),
        region: stringValue(req.body?.region, 4),
      }
    : { storeUrl: safeStoreUrl(req.body?.storeUrl) };
  if (provider === 'amazon' && (
    !/^[A-Za-z0-9_-]{3,128}$/.test(publicConfig.sellerId) ||
    !/^[A-Z0-9]{8,20}$/.test(publicConfig.marketplaceId) ||
    !['na', 'eu', 'fe'].includes(publicConfig.region)
  )) {
    res.status(400).json({ error: 'Identifiant vendeur, marketplace ou région Amazon invalide.' });
    return;
  }
  if (provider === 'amazon' && !/^arn:aws:iam::\d{12}:role\/[A-Za-z0-9+=,.@_/-]{1,512}$/.test(credentials.roleArn)) {
    res.status(400).json({ error: 'Le Role ARN AWS Amazon doit être un ARN de rôle IAM valide.' });
    return;
  }
  if (provider === 'aliexpress' && req.body?.storeUrl && !publicConfig.storeUrl) {
    res.status(400).json({ error: 'L’URL de boutique AliExpress doit commencer par HTTPS.' });
    return;
  }

  const saved = await pool.query<ConnectorRow>(
    `INSERT INTO seller_connectors(owner_id,provider,public_config,credentials_ciphertext,status,status_message,updated_at)
     VALUES($1,$2,$3::jsonb,$4,'configured','Identifiants chiffrés et enregistrés.',now())
     ON CONFLICT(owner_id,provider) DO UPDATE SET
       public_config=EXCLUDED.public_config,
       credentials_ciphertext=EXCLUDED.credentials_ciphertext,
       status='configured',
       status_message='Identifiants chiffrés et enregistrés.',
       last_tested_at=NULL,
       updated_at=now()
     RETURNING provider,public_config,credentials_ciphertext,status,status_message,last_tested_at,last_synced_at`,
    [ownerId, provider, JSON.stringify(publicConfig), encryptConnectorCredentials(credentials)],
  );
  res.json({ connector: publicConnector(saved.rows[0]) });
}));

async function connectorFor(ownerId: string, provider: Provider) {
  const result = await pool.query<ConnectorRow>(
    `SELECT provider,public_config,credentials_ciphertext,status,status_message,last_tested_at,last_synced_at
       FROM seller_connectors WHERE owner_id=$1 AND provider=$2`,
    [ownerId, provider],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Enregistrez les identifiants avant de tester ce connecteur.');
  const credentials = decryptConnectorCredentials(row.credentials_ciphertext);
  return { row, credentials, config: row.public_config };
}

async function updateConnectorStatus(ownerId: string, provider: Provider, status: string, message: string, kind: 'test' | 'sync') {
  const timestampColumn = kind === 'test' ? 'last_tested_at' : 'last_synced_at';
  await pool.query(
    `UPDATE seller_connectors SET status=$3,status_message=$4,${timestampColumn}=now(),updated_at=now()
      WHERE owner_id=$1 AND provider=$2`,
    [ownerId, provider, status, message.slice(0, 240)],
  );
}

router.post('/connectors/:provider/test', asyncHandler(async (req, res) => {
  const provider = providerValue(req.params.provider);
  if (!provider) { res.status(404).json({ error: 'Connecteur non reconnu.' }); return; }
  const ownerId = req.authUserId!;
  try {
    const { credentials, config } = await connectorFor(ownerId, provider);
    const result = provider === 'amazon'
      ? await testAmazonConnector(credentials as unknown as AmazonCredentials, config as unknown as AmazonConfig)
      : await testAliExpressConnector(credentials as unknown as AliCredentials);
    await updateConnectorStatus(ownerId, provider, 'connected', result.message, 'test');
    const saved = await connectorFor(ownerId, provider);
    res.json({ connector: publicConnector(saved.row), productCount: result.productCount });
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : 'Le test du connecteur a échoué.';
    await updateConnectorStatus(ownerId, provider, 'error', message, 'test');
    res.status(502).json({ error: message });
  }
}));

async function saveImportedProducts(
  ownerId: string,
  provider: Provider,
  products: ConnectorProduct[],
) {
  const storeResult = await pool.query<{ id: string }>(
    'SELECT id FROM seller_stores WHERE owner_id=$1',
    [ownerId],
  );
  const storeId = storeResult.rows[0]?.id;
  if (!storeId) throw new Error('Ouvrez votre boutique Nexora avant de synchroniser des produits.');
  const client = await pool.connect();
  let inserted = 0;
  let updated = 0;
  try {
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('nexora-seller-sync:'||$1||':'||$2))`, [ownerId, provider]);
    for (const product of products) {
      const mapping = await client.query<{ product_id: string }>(
        'SELECT product_id FROM seller_product_sources WHERE owner_id=$1 AND provider=$2 AND external_product_id=$3',
        [ownerId, provider, product.externalId],
      );
      if (mapping.rowCount) {
        await client.query(
          `UPDATE seller_products SET name=$2,description=$3,price_cents=$4,stock=$5,
             image_url=COALESCE($6,image_url)
            WHERE id=$1 AND store_id=$7`,
          [mapping.rows[0].product_id, product.name, product.description, product.priceCents, product.stock, product.imageUrl, storeId],
        );
        await client.query(
          `UPDATE seller_product_sources SET updated_at=now() WHERE owner_id=$1 AND provider=$2 AND external_product_id=$3`,
          [ownerId, provider, product.externalId],
        );
        updated += 1;
      } else {
        const created = await client.query<{ id: string }>(
          `INSERT INTO seller_products(store_id,name,description,price_cents,stock,image_url,published)
           VALUES($1,$2,$3,$4,$5,$6,true) RETURNING id`,
          [storeId, product.name, product.description, product.priceCents, product.stock, product.imageUrl],
        );
        await client.query(
          `INSERT INTO seller_product_sources(owner_id,provider,external_product_id,product_id)
           VALUES($1,$2,$3,$4) ON CONFLICT(owner_id,provider,external_product_id) DO NOTHING`,
          [ownerId, provider, product.externalId, created.rows[0].id],
        );
        inserted += 1;
      }
    }
    await client.query('COMMIT');
    return { inserted, updated };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

router.post('/connectors/:provider/sync', asyncHandler(async (req, res) => {
  const provider = providerValue(req.params.provider);
  if (!provider) { res.status(404).json({ error: 'Connecteur non reconnu.' }); return; }
  const ownerId = req.authUserId!;
  try {
    const { credentials, config } = await connectorFor(ownerId, provider);
    const result = provider === 'amazon'
      ? await syncAmazonProducts(credentials as unknown as AmazonCredentials, {
          sellerId: config.sellerId, marketplaceId: config.marketplaceId, region: config.region,
        } as AmazonConfig)
      : await syncAliExpressProducts(credentials as unknown as AliCredentials);
    const counts = await saveImportedProducts(ownerId, provider, result.products);
    const message = `${counts.inserted} nouveau(x) produit(s), ${counts.updated} mis à jour; ${result.skipped} ignoré(s).`;
    await updateConnectorStatus(ownerId, provider, 'connected', message, 'sync');
    const saved = await connectorFor(ownerId, provider);
    res.json({
      connector: publicConnector(saved.row),
      imported: counts.inserted,
      updated: counts.updated,
      skipped: result.skipped,
      total: result.products.length,
      message,
    });
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : 'La synchronisation du catalogue a échoué.';
    await updateConnectorStatus(ownerId, provider, 'error', message, 'sync');
    res.status(502).json({ error: message });
  }
}));

export default router;
