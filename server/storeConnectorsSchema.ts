import { pool } from './db.js';

export async function ensureStoreConnectorsSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS seller_connectors (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      provider varchar(20) NOT NULL CHECK (provider IN ('amazon','aliexpress')),
      public_config jsonb NOT NULL DEFAULT '{}'::jsonb,
      credentials_ciphertext text NOT NULL,
      status varchar(20) NOT NULL DEFAULT 'configured' CHECK (status IN ('configured','connected','error')),
      status_message varchar(240) NOT NULL DEFAULT '',
      last_tested_at timestamptz,
      last_synced_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(owner_id, provider)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS seller_product_sources (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      provider varchar(20) NOT NULL CHECK (provider IN ('amazon','aliexpress')),
      external_product_id text NOT NULL,
      product_id uuid NOT NULL REFERENCES seller_products(id) ON DELETE CASCADE,
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(owner_id, provider, external_product_id),
      UNIQUE(product_id)
    )
  `);
}
