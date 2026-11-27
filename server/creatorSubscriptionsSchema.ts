import { pool } from './db.js';

/**
 * Additive schema for test-only creator memberships and subscriber-only posts.
 * Existing owner-private posts and account-plan subscriptions are untouched.
 */
export async function ensureCreatorSubscriptionsSchema() {
  await pool.query(`ALTER TYPE social_post_visibility ADD VALUE IF NOT EXISTS 'subscribers'`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS creator_paid_subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      creator_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      subscriber_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      status varchar(12) NOT NULL DEFAULT 'active' CHECK (status IN ('active','canceled')),
      price_cents integer NOT NULL DEFAULT 2900 CHECK (price_cents = 2900),
      currency varchar(3) NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
      billing_interval varchar(8) NOT NULL DEFAULT 'month' CHECK (billing_interval = 'month'),
      provider varchar(16) NOT NULL DEFAULT 'simulation' CHECK (provider = 'simulation'),
      is_simulated boolean NOT NULL DEFAULT true CHECK (is_simulated),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT creator_paid_subscriptions_no_self CHECK (creator_id <> subscriber_id),
      CONSTRAINT creator_paid_subscriptions_pair_unique UNIQUE (creator_id, subscriber_id)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS creator_paid_subscriptions_active_idx
      ON creator_paid_subscriptions (creator_id, status)
  `);
}
