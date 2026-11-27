import { pool } from './db.js';

/**
 * Additive profile-experience schema setup. Existing profile and post rows are
 * left in place; this is also safe to run on every application start.
 */
export async function ensureProfileExperienceSchema() {
  await pool.query(`
    ALTER TABLE user_profiles
      ADD COLUMN IF NOT EXISTS banner_url text,
      ADD COLUMN IF NOT EXISTS creator_category varchar(64),
      ADD COLUMN IF NOT EXISTS profile_links jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS profile_skills jsonb NOT NULL DEFAULT '[]'::jsonb
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS social_profile_pins (
      owner_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      post_id uuid NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
      position integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT social_profile_pins_post_unique UNIQUE (owner_id, post_id),
      CONSTRAINT social_profile_pins_position_unique UNIQUE (owner_id, position)
    )
  `);
  // Keep post-linked highlights intact; standalone uploads have no post_id.
  await pool.query(`
    ALTER TABLE social_profile_highlights
      ALTER COLUMN post_id DROP NOT NULL,
      ADD COLUMN IF NOT EXISTS media_url text,
      ADD COLUMN IF NOT EXISTS media_type varchar(5)
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='social_profile_highlights'::regclass AND conname='highlight_source_check') THEN
        ALTER TABLE social_profile_highlights ADD CONSTRAINT highlight_source_check CHECK (
          (post_id IS NOT NULL AND media_url IS NULL AND media_type IS NULL) OR
          (post_id IS NULL AND media_url IS NOT NULL AND media_type IS NOT NULL AND media_type IN ('image','video'))
        );
      END IF;
    END $$
  `);
  await pool.query(`
    ALTER TABLE social_posts
      ADD COLUMN IF NOT EXISTS is_reel boolean NOT NULL DEFAULT false
  `);
  await pool.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='social_posts'::regclass AND conname='social_posts_reel_video_check') THEN
        ALTER TABLE social_posts ADD CONSTRAINT social_posts_reel_video_check CHECK (NOT is_reel OR type='video');
      END IF;
    END $$
  `);
  await pool.query(`
    ALTER TABLE creator_videos
      ADD COLUMN IF NOT EXISTS is_reel boolean NOT NULL DEFAULT false
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS creator_follower_baselines (
      user_id text PRIMARY KEY REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      follower_count integer NOT NULL DEFAULT 0,
      captured_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS creator_follower_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      creator_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      follower_id text NOT NULL REFERENCES user_profiles(clerk_user_id) ON DELETE CASCADE,
      event_type varchar(8) NOT NULL CHECK (event_type IN ('follow','unfollow')),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`
    ALTER TABLE creator_follower_events
      ALTER COLUMN event_type TYPE varchar(8)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS creator_follower_events_creator_time_idx
      ON creator_follower_events(creator_id, created_at)
  `);
}
