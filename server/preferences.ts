import { Router, type RequestHandler } from 'express';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';

const router = Router();
const preferenceKeys = ['likes', 'comments', 'follows', 'messages'] as const;
type PreferenceKey = (typeof preferenceKeys)[number];

const defaults: Record<PreferenceKey, boolean> = {
  likes: true,
  comments: true,
  follows: true,
  messages: true,
};

const ensureProfile: RequestHandler = (req, _res, next) => {
  void syncUserProfile(req.authUserId!).then(() => next()).catch(next);
};

router.use(ensureProfile);

router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT likes, comments, follows, messages FROM user_preferences WHERE user_id = $1',
      [req.authUserId],
    );
    const row = result.rows[0];
    res.json({
      preferences: row ? {
        likes: row.likes,
        comments: row.comments,
        follows: row.follows,
        messages: row.messages,
      } : defaults,
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/', async (req, res, next) => {
  try {
    const input = req.body;
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      res.status(400).json({ error: 'Un objet de préférences est requis.' });
      return;
    }
    const keys = Object.keys(input);
    if (!keys.length || keys.some(key => !preferenceKeys.includes(key as PreferenceKey)) ||
      keys.some(key => typeof input[key] !== 'boolean')) {
      res.status(400).json({ error: 'Préférences invalides.' });
      return;
    }

    const values = preferenceKeys.map(key => typeof input[key] === 'boolean' ? input[key] : null);
    const result = await pool.query(
      `INSERT INTO user_preferences (user_id, likes, comments, follows, messages)
       VALUES ($1, COALESCE($2, true), COALESCE($3, true), COALESCE($4, true), COALESCE($5, true))
       ON CONFLICT (user_id) DO UPDATE SET
         likes = COALESCE($2, user_preferences.likes),
         comments = COALESCE($3, user_preferences.comments),
         follows = COALESCE($4, user_preferences.follows),
         messages = COALESCE($5, user_preferences.messages),
         updated_at = now()
       RETURNING likes, comments, follows, messages`,
      [req.authUserId, ...values],
    );
    res.json({ preferences: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

export default router;
