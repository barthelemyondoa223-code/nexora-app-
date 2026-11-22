import { Router } from 'express';
import { pool } from './db.js';
import { requireRole } from './auth.js';

const router = Router();

function asyncHandler(handler: (req: import('express').Request, res: import('express').Response) => Promise<void>) {
  return (req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => {
    void handler(req, res).catch(next);
  };
}

router.get('/overview', requireRole('admin'), asyncHandler(async (_req, res) => {
  const [users, sellers, posts, comments, messages, follows] = await Promise.all([
    pool.query('SELECT count(*)::int AS count FROM user_profiles'),
    pool.query("SELECT count(*)::int AS count FROM user_profiles WHERE role = 'seller'"),
    pool.query('SELECT count(*)::int AS count FROM social_posts'),
    pool.query('SELECT count(*)::int AS count FROM social_comments'),
    pool.query('SELECT count(*)::int AS count FROM social_messages'),
    pool.query('SELECT count(*)::int AS count FROM social_follows'),
  ]);
  res.json({
    counts: {
      users: users.rows[0].count,
      sellers: sellers.rows[0].count,
      posts: posts.rows[0].count,
      comments: comments.rows[0].count,
      messages: messages.rows[0].count,
      follows: follows.rows[0].count,
    },
    capabilities: {
      moderation: false,
      accountSuspension: false,
      subscriptionBilling: false,
      walletOperations: false,
    },
  });
}));

router.get('/users', requireRole('admin'), asyncHandler(async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const users = await pool.query(
    `SELECT clerk_user_id, username, display_name, avatar_url, country_code, role, created_at
       FROM user_profiles
      WHERE $1 = '' OR username ILIKE $2 OR display_name ILIKE $2
      ORDER BY created_at DESC LIMIT 50`,
    [query, `%${query}%`],
  );
  res.json({
    users: users.rows.map((user) => ({
      id: user.clerk_user_id,
      username: user.username,
      displayName: user.display_name,
      avatar: user.avatar_url || '/nexora.svg',
      countryCode: user.country_code,
      role: user.role,
      createdAt: user.created_at,
    })),
  });
}));

export default router;
