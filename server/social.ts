import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';
import { internalTestEnabled } from './entitlements.js';
import { featuredVideoSql } from './creatorVideoPolicy.js';
import { readVideoProducts } from './videoProducts.js';

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function asyncHandler(handler: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

function viewerId(req: Request) {
  return req.authUserId!;
}

function validUuid(value: string) {
  return uuidPattern.test(value);
}

function routeParam(req: Request, key: string) {
  const value = req.params[key];
  return typeof value === 'string' ? value : '';
}

function parseHashtags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => tag.replace(/^#/, '').trim().toLowerCase())
    .filter((tag) => /^[\p{L}\p{N}_]{1,40}$/u.test(tag))
    .slice(0, 12);
}

function validMediaUrl(value: string) {
  if (value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

router.use(asyncHandler(async (req, _res, next) => {
  const profile = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id = $1', [viewerId(req)]);
  if (!profile.rowCount) await syncUserProfile(viewerId(req));
  next();
}));

router.get('/posts', asyncHandler(async (req, res) => {
  const userId = viewerId(req);
  const mine = req.query.mine === 'true';
  const saved = req.query.saved === 'true';
  const liked = req.query.liked === 'true';
  const authorId = typeof req.query.authorId === 'string' ? req.query.authorId : '';
  const postId = typeof req.query.postId === 'string' ? req.query.postId : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const mediaType = req.query.mediaType;
  if (mediaType !== undefined && (typeof mediaType !== 'string' || !['text','image','video'].includes(mediaType))) {
    res.status(400).json({ error: 'Filtre de média invalide.' }); return;
  }
  if (postId && !validUuid(postId)) {
    res.status(400).json({ error: 'Identifiant de publication invalide.' });
    return;
  }
  const params: unknown[] = [userId];
  let where = '';
  if (postId) {
    params.push(postId);
    where = `WHERE p.id = $${params.length}`;
  } else if (mine) {
    params.push(userId);
    where = `WHERE p.author_id = $${params.length}`;
  } else if (authorId) {
    params.push(authorId);
    where = `WHERE p.author_id = $${params.length}`;
  } else if (saved) {
    where = 'WHERE EXISTS (SELECT 1 FROM social_post_saves s WHERE s.post_id = p.id AND s.user_id = $1)';
  } else if (liked) {
    where = 'WHERE EXISTS (SELECT 1 FROM social_post_likes l WHERE l.post_id = p.id AND l.user_id = $1)';
  } else if (search) {
    params.push(`%${search.replace(/[%_]/g, '\\$&')}%`);
    where = `WHERE p.caption ILIKE $${params.length} OR EXISTS (
      SELECT 1 FROM unnest(p.hashtags) tag WHERE tag ILIKE $${params.length}
    )`;
  }
  if (mediaType) {
    params.push(mediaType);
    where = where ? `WHERE (${where.slice(6)}) AND p.type = $${params.length}` : `WHERE p.type = $${params.length}`;
  }
  const posts = await pool.query(
    `SELECT p.id, p.author_id, p.caption, p.type, p.media_url, p.hashtags, p.category,
            cv.id AS creator_video_id, cv.poster_url, COALESCE(${featuredVideoSql}, false) AS is_featured,
            p.location, p.music, p.created_at, u.username, u.display_name, u.avatar_url, u.country_code,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_post_likes l WHERE l.post_id = p.id) AS likes,
            (SELECT count(*)::int FROM social_post_saves s WHERE s.post_id = p.id) AS saves,
            (SELECT count(*)::int FROM social_post_shares sh WHERE sh.post_id = p.id) AS shares_count,
            (SELECT count(*)::int FROM social_comments c WHERE c.post_id = p.id) AS comments_count,
            EXISTS (SELECT 1 FROM social_post_likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
            EXISTS (SELECT 1 FROM social_post_saves s WHERE s.post_id = p.id AND s.user_id = $1) AS saved,
            EXISTS (SELECT 1 FROM social_follows f WHERE f.follower_id = $1 AND f.followed_id = p.author_id) AS is_following
       FROM social_posts p
       JOIN user_profiles u ON u.clerk_user_id = p.author_id
       LEFT JOIN creator_videos cv ON cv.post_id = p.id
       ${where}
       ORDER BY COALESCE(${featuredVideoSql}, false) DESC, p.created_at DESC
       LIMIT 50`,
    params,
  );
  const postIds = posts.rows.map((post) => post.id);
  const products = await readVideoProducts(posts.rows.map(post => post.creator_video_id).filter(Boolean));
  const comments = postIds.length
    ? await pool.query(
      `SELECT c.id, c.post_id, c.author_id, c.content, c.created_at,
              u.username, u.avatar_url, u.display_name
         FROM (
           SELECT c.*, row_number() OVER (PARTITION BY c.post_id ORDER BY c.created_at DESC) AS row_number
             FROM social_comments c WHERE c.post_id = ANY($1::uuid[])
         ) c
         JOIN user_profiles u ON u.clerk_user_id = c.author_id
        WHERE c.row_number <= 30
        ORDER BY c.post_id, c.created_at ASC`,
      [postIds],
    )
    : { rows: [] };
  const commentsByPost = new Map<string, unknown[]>();
  for (const comment of comments.rows) {
    const items = commentsByPost.get(comment.post_id) ?? [];
    items.push({
      id: comment.id,
      userId: comment.author_id,
      username: comment.username ?? 'membre',
      avatar: comment.avatar_url ?? '/nexora.svg',
      text: comment.content,
      likes: 0,
      createdAt: new Date(comment.created_at).toISOString(),
    });
    commentsByPost.set(comment.post_id, items);
  }
  res.json({
    posts: posts.rows.map((post) => ({
      id: post.id,
      userId: post.author_id,
      username: post.username ?? 'membre',
      displayName: post.display_name,
      avatar: post.avatar_url ?? '/nexora.svg',
      isVerified: post.is_verified,
      videoUrl: post.type === 'video' ? post.media_url ?? '' : '',
      mediaType: post.type,
      mediaUrl: post.media_url,
      posterUrl: post.type === 'video' ? post.poster_url ?? undefined : post.media_url ?? '/nexora.svg',
      isFeatured: post.is_featured,
      caption: post.caption,
      hashtags: post.hashtags,
      likes: post.likes,
      comments: commentsByPost.get(post.id) ?? [],
      commentsCount: post.comments_count,
      shares: post.shares_count,
      saves: post.saves,
      liked: post.liked,
      saved: post.saved,
      isFollowing: post.is_following,
      products: products.has(post.creator_video_id) ? [products.get(post.creator_video_id)] : [],
      music: post.music ?? '',
      views: 0,
      country: post.country_code ?? '',
      createdAt: new Date(post.created_at).toISOString(),
    })),
  });
}));

router.post('/posts', asyncHandler(async (req, res) => {
  const input = req.body as Record<string, unknown>;
  const caption = typeof input.caption === 'string' ? input.caption.trim() : '';
  const type = input.type;
  const mediaUrl = typeof input.mediaUrl === 'string' ? input.mediaUrl.trim() : '';
  if (!caption || caption.length > 2000) {
    res.status(400).json({ error: 'La publication doit contenir entre 1 et 2 000 caractères.' });
    return;
  }
  if (type !== 'text' && type !== 'image' && type !== 'video') {
    res.status(400).json({ error: 'Type de publication non pris en charge.' });
    return;
  }
  if (type === 'text' && mediaUrl) {
    res.status(400).json({ error: 'Une publication texte ne peut pas contenir de média.' });
    return;
  }
  if ((type === 'image' || type === 'video') && !validMediaUrl(mediaUrl)) {
    res.status(400).json({ error: 'Ajoutez un lien HTTPS valide pour le média.' });
    return;
  }
  const hashtags = parseHashtags(input.hashtags);
  const category = typeof input.category === 'string' ? input.category.trim().slice(0, 80) || null : null;
  const location = typeof input.location === 'string' ? input.location.trim().slice(0, 120) || null : null;
  const music = typeof input.music === 'string' ? input.music.trim().slice(0, 160) || null : null;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO social_posts (author_id, caption, type, media_url, hashtags, category, location, music)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, created_at`,
      [viewerId(req), caption, type, type === 'text' ? null : mediaUrl, hashtags, category, location, music],
    );
    if (type === 'video') await client.query(
      `INSERT INTO creator_videos (owner_id,title,caption,media_url,post_id) VALUES ($1,$2,$3,$4,$5)`,
      [viewerId(req), caption.slice(0, 160), caption, mediaUrl, result.rows[0].id],
    );
    await client.query('COMMIT');
    res.status(201).json({ id: result.rows[0].id, createdAt: result.rows[0].created_at });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

// Records use of the native-share / copy-link action, not a claim that another
// platform published the video. Count each account only once per publication.
router.post('/posts/:postId/share', asyncHandler(async (req, res) => {
  const id = routeParam(req, 'postId');
  if (!validUuid(id)) { res.status(400).json({ error: 'Publication invalide.' }); return; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (!(await client.query('SELECT id FROM social_posts WHERE id=$1 FOR KEY SHARE', [id])).rowCount) {
      await client.query('ROLLBACK'); res.status(404).json({ error: 'Cette publication n’existe plus.' }); return;
    }
    await client.query('INSERT INTO social_post_shares(post_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, viewerId(req)]);
    const count = (await client.query('SELECT count(*)::int AS count FROM social_post_shares WHERE post_id=$1', [id])).rows[0].count;
    await client.query('COMMIT');
    res.json({ shares: count });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));

router.post('/posts/:postId/comments', asyncHandler(async (req, res) => {
  const postId = routeParam(req, 'postId');
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!validUuid(postId)) {
    res.status(400).json({ error: 'Publication invalide.' });
    return;
  }
  if (!content || content.length > 1000) {
    res.status(400).json({ error: 'Le commentaire doit contenir entre 1 et 1 000 caractères.' });
    return;
  }
  const created = await pool.query(
    `INSERT INTO social_comments (post_id, author_id, content)
     SELECT p.id, $2, $3 FROM social_posts p WHERE p.id = $1
     RETURNING id, post_id, author_id, content, created_at`,
    [postId, viewerId(req), content],
  );
  if (!created.rowCount) {
    res.status(404).json({ error: 'Cette publication n’existe plus.' });
    return;
  }
  await pool.query(
    `INSERT INTO social_notifications (recipient_id, actor_id, type, post_id, comment_id)
     SELECT p.author_id, $2, 'comment', p.id, $3
       FROM social_posts p
       LEFT JOIN user_preferences pref ON pref.user_id = p.author_id
      WHERE p.id = $1 AND p.author_id <> $2 AND COALESCE(pref.comments, true)`,
    [postId, viewerId(req), created.rows[0].id],
  );
  const [comment] = (await pool.query(
    `SELECT c.id, c.author_id, c.content, c.created_at, u.username, u.avatar_url
       FROM social_comments c JOIN user_profiles u ON u.clerk_user_id = c.author_id
      WHERE c.id = $1`,
    [created.rows[0].id],
  )).rows;
  res.status(201).json({ comment: {
    id: comment.id,
    userId: comment.author_id,
    username: comment.username ?? 'membre',
    avatar: comment.avatar_url ?? '/nexora.svg',
    text: comment.content,
    likes: 0,
    createdAt: new Date(comment.created_at).toISOString(),
  } });
}));

router.put('/posts/:postId/like', asyncHandler(async (req, res) => {
  const postId = routeParam(req, 'postId');
  const liked = req.body?.liked;
  if (!validUuid(postId) || typeof liked !== 'boolean') {
    res.status(400).json({ error: 'Requête de réaction invalide.' });
    return;
  }
  const exists = await pool.query('SELECT 1 FROM social_posts WHERE id = $1', [postId]);
  if (!exists.rowCount) {
    res.status(404).json({ error: 'Cette publication n’existe plus.' });
    return;
  }
  if (liked) {
    const result = await pool.query(
      `INSERT INTO social_post_likes (post_id, user_id)
       SELECT p.id, $2 FROM social_posts p WHERE p.id = $1
       ON CONFLICT DO NOTHING RETURNING post_id`,
      [postId, viewerId(req)],
    );
    if (result.rowCount) {
      await pool.query(
        `INSERT INTO social_notifications (recipient_id, actor_id, type, post_id)
         SELECT p.author_id, $2, 'like', p.id FROM social_posts p
          LEFT JOIN user_preferences pref ON pref.user_id = p.author_id
          WHERE p.id = $1 AND p.author_id <> $2 AND COALESCE(pref.likes, true)`,
        [postId, viewerId(req)],
      );
    }
  } else {
    await pool.query('DELETE FROM social_post_likes WHERE post_id = $1 AND user_id = $2', [postId, viewerId(req)]);
  }
  const count = await pool.query('SELECT count(*)::int AS count FROM social_post_likes WHERE post_id = $1', [postId]);
  res.json({ liked, count: count.rows[0].count });
}));

router.put('/posts/:postId/save', asyncHandler(async (req, res) => {
  const postId = routeParam(req, 'postId');
  const saved = req.body?.saved;
  if (!validUuid(postId) || typeof saved !== 'boolean') {
    res.status(400).json({ error: 'Requête de favori invalide.' });
    return;
  }
  const exists = await pool.query('SELECT 1 FROM social_posts WHERE id = $1', [postId]);
  if (!exists.rowCount) {
    res.status(404).json({ error: 'Cette publication n’existe plus.' });
    return;
  }
  if (saved) {
    await pool.query(
      `INSERT INTO social_post_saves (post_id, user_id)
       SELECT p.id, $2 FROM social_posts p WHERE p.id = $1
       ON CONFLICT DO NOTHING RETURNING post_id`,
      [postId, viewerId(req)],
    );
  } else {
    await pool.query('DELETE FROM social_post_saves WHERE post_id = $1 AND user_id = $2', [postId, viewerId(req)]);
  }
  const count = await pool.query('SELECT count(*)::int AS count FROM social_post_saves WHERE post_id = $1', [postId]);
  res.json({ saved, count: count.rows[0].count });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const search = query ? `%${query.replace(/[%_]/g, '\\$&')}%` : '%';
  const result = await pool.query(
    `SELECT u.clerk_user_id, u.username, u.display_name, u.avatar_url, u.bio, u.country_code, u.role,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_follows f WHERE f.followed_id = u.clerk_user_id) AS followers,
            (SELECT count(*)::int FROM social_follows f WHERE f.follower_id = u.clerk_user_id) AS following,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id) AS posts_count,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.type='video') AS videos_count,
            EXISTS (SELECT 1 FROM social_follows f WHERE f.follower_id = $1 AND f.followed_id = u.clerk_user_id) AS is_following
       FROM user_profiles u
      WHERE u.clerk_user_id <> $1
        AND ($2 = '%' OR u.username ILIKE $2 OR u.display_name ILIKE $2)
      ORDER BY u.created_at DESC LIMIT 50`,
    [viewerId(req), search],
  );
  res.json({ users: result.rows.map((user) => ({
    id: user.clerk_user_id,
    username: user.username ?? 'membre',
    displayName: user.display_name,
    avatar: user.avatar_url ?? '/nexora.svg',
    bio: user.bio,
    countryCode: user.country_code ?? '',
    followers: user.followers,
    following: user.following,
    postsCount: user.posts_count,
    isFollowing: user.is_following,
    isCreator: user.role === 'creator' || user.videos_count > 0,
    videosCount: user.videos_count,
    isSeller: user.role === 'seller',
    isAdmin: user.role === 'admin',
    isVerified: user.is_verified,
    country: user.country_code ?? '',
    subscriptionTier: 'none',
  })) });
}));

router.get('/users/:userId', asyncHandler(async (req, res) => {
  const userId = routeParam(req, 'userId');
  const result = await pool.query(
    `SELECT u.clerk_user_id, u.username, u.display_name, u.avatar_url, u.bio, u.country_code, u.role,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_follows f WHERE f.followed_id = u.clerk_user_id) AS followers,
            (SELECT count(*)::int FROM social_follows f WHERE f.follower_id = u.clerk_user_id) AS following,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id) AS posts_count,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.type='video') AS videos_count,
            EXISTS (SELECT 1 FROM social_follows f WHERE f.follower_id = $2 AND f.followed_id = u.clerk_user_id) AS is_following
       FROM user_profiles u WHERE u.clerk_user_id = $1`,
    [userId, viewerId(req)],
  );
  if (!result.rowCount) {
    res.status(404).json({ error: 'Ce profil n’existe pas.' });
    return;
  }
  const user = result.rows[0];
  res.json({ user: {
    id: user.clerk_user_id,
    username: user.username ?? 'membre',
    displayName: user.display_name,
    avatar: user.avatar_url ?? '/nexora.svg',
    bio: user.bio,
    countryCode: user.country_code ?? '',
    country: user.country_code ?? '',
    followers: user.followers,
    following: user.following,
    postsCount: user.posts_count,
    isFollowing: user.is_following,
    isCreator: user.role === 'creator' || user.videos_count > 0,
    videosCount: user.videos_count,
    isSeller: user.role === 'seller',
    isAdmin: user.role === 'admin',
    isVerified: user.is_verified,
    subscriptionTier: 'none',
  } });
}));

router.put('/users/:userId/follow', asyncHandler(async (req, res) => {
  const followedId = routeParam(req, 'userId');
  const following = req.body?.following;
  if (typeof following !== 'boolean' || followedId === viewerId(req)) {
    res.status(400).json({ error: 'Abonnement invalide.' });
    return;
  }
  const target = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id = $1', [followedId]);
  if (!target.rowCount) {
    res.status(404).json({ error: 'Ce profil n’existe plus.' });
    return;
  }
  if (following) {
    const result = await pool.query(
      `INSERT INTO social_follows (follower_id, followed_id)
       SELECT $1, u.clerk_user_id FROM user_profiles u WHERE u.clerk_user_id = $2
       ON CONFLICT DO NOTHING RETURNING followed_id`,
      [viewerId(req), followedId],
    );
    if (result.rowCount) {
      await pool.query(
        `INSERT INTO social_notifications (recipient_id, actor_id, type)
         SELECT $1, $2, 'follow'
          WHERE COALESCE((SELECT follows FROM user_preferences WHERE user_id = $1), true)`,
        [followedId, viewerId(req)],
      );
    }
  } else {
    await pool.query('DELETE FROM social_follows WHERE follower_id = $1 AND followed_id = $2', [viewerId(req), followedId]);
  }
  res.json({ following });
}));

router.get('/conversations', asyncHandler(async (req, res) => {
  const userId = viewerId(req);
  const result = await pool.query(
    `SELECT c.id, c.updated_at,
            other.clerk_user_id AS user_id, other.username, other.display_name, other.avatar_url, other.role,
            latest.content AS last_message, latest.created_at AS last_message_at,
            (SELECT count(*)::int FROM social_messages m
              WHERE m.conversation_id = c.id AND m.sender_id <> $1 AND m.read_at IS NULL) AS unread
       FROM social_conversations c
       JOIN user_profiles other ON other.clerk_user_id =
            CASE WHEN c.participant_a_id = $1 THEN c.participant_b_id ELSE c.participant_a_id END
       LEFT JOIN LATERAL (
         SELECT content, created_at FROM social_messages
          WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1
       ) latest ON true
      WHERE c.participant_a_id = $1 OR c.participant_b_id = $1
      ORDER BY COALESCE(latest.created_at, c.updated_at) DESC`,
    [userId],
  );
  res.json({ conversations: result.rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    username: row.username ?? 'membre',
    displayName: row.display_name,
    avatar: row.avatar_url ?? '/nexora.svg',
    lastMessage: row.last_message ?? '',
    lastTime: row.last_message_at ? new Date(row.last_message_at).toISOString() : new Date(row.updated_at).toISOString(),
    unread: row.unread,
    online: false,
    isSeller: row.role === 'seller',
    isVerified: false,
  })) });
}));

router.post('/conversations', asyncHandler(async (req, res) => {
  const peerId = typeof req.body?.userId === 'string' ? req.body.userId : '';
  const userId = viewerId(req);
  if (!peerId || peerId === userId) {
    res.status(400).json({ error: 'Destinataire invalide.' });
    return;
  }
  const [participantA, participantB] = [userId, peerId].sort();
  const result = await pool.query(
    `INSERT INTO social_conversations (participant_a_id, participant_b_id)
     SELECT $1, u.clerk_user_id FROM user_profiles u WHERE u.clerk_user_id = $2
     ON CONFLICT (participant_a_id, participant_b_id)
     DO UPDATE SET updated_at = social_conversations.updated_at
     RETURNING id`,
    [participantA, participantB],
  );
  if (!result.rowCount) {
    res.status(404).json({ error: 'Ce profil n’existe pas.' });
    return;
  }
  res.status(201).json({ id: result.rows[0].id });
}));

router.get('/conversations/:conversationId/messages', asyncHandler(async (req, res) => {
  const conversationId = routeParam(req, 'conversationId');
  if (!validUuid(conversationId)) {
    res.status(400).json({ error: 'Conversation invalide.' });
    return;
  }
  const member = await pool.query(
    `SELECT id FROM social_conversations
      WHERE id = $1 AND (participant_a_id = $2 OR participant_b_id = $2)`,
    [conversationId, viewerId(req)],
  );
  if (!member.rowCount) {
    res.status(404).json({ error: 'Conversation introuvable.' });
    return;
  }
  await pool.query(
    `UPDATE social_messages SET read_at = now()
      WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
    [conversationId, viewerId(req)],
  );
  await pool.query(
    `UPDATE social_notifications SET read = true
      WHERE conversation_id = $1 AND recipient_id = $2 AND read = false`,
    [conversationId, viewerId(req)],
  );
  const messages = await pool.query(
    `SELECT m.id, m.sender_id, m.content, m.created_at, u.username
       FROM social_messages m JOIN user_profiles u ON u.clerk_user_id = m.sender_id
      WHERE m.conversation_id = $1 ORDER BY m.created_at ASC LIMIT 200`,
    [conversationId],
  );
  res.json({ messages: messages.rows.map((message) => ({
    id: message.id,
    senderId: message.sender_id,
    text: message.content,
    time: new Date(message.created_at).toISOString(),
    type: 'text',
    username: message.username ?? 'membre',
  })) });
}));

router.post('/conversations/:conversationId/messages', asyncHandler(async (req, res) => {
  const conversationId = routeParam(req, 'conversationId');
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!validUuid(conversationId) || !content || content.length > 4000) {
    res.status(400).json({ error: 'Le message doit contenir entre 1 et 4 000 caractères.' });
    return;
  }
  const conversation = await pool.query(
    `SELECT participant_a_id, participant_b_id FROM social_conversations
      WHERE id = $1 AND (participant_a_id = $2 OR participant_b_id = $2)`,
    [conversationId, viewerId(req)],
  );
  if (!conversation.rowCount) {
    res.status(404).json({ error: 'Conversation introuvable.' });
    return;
  }
  const senderId = viewerId(req);
  const recipientId = conversation.rows[0].participant_a_id === senderId
    ? conversation.rows[0].participant_b_id
    : conversation.rows[0].participant_a_id;
  const result = await pool.query(
    `INSERT INTO social_messages (conversation_id, sender_id, content)
     VALUES ($1, $2, $3) RETURNING id, sender_id, content, created_at`,
    [conversationId, senderId, content],
  );
  await pool.query('UPDATE social_conversations SET updated_at = now() WHERE id = $1', [conversationId]);
  await pool.query(
    `INSERT INTO social_notifications (recipient_id, actor_id, type, conversation_id, message_id)
     SELECT $1, $2, 'message', $3, $4
      WHERE COALESCE((SELECT messages FROM user_preferences WHERE user_id = $1), true)`,
    [recipientId, senderId, conversationId, result.rows[0].id],
  );
  res.status(201).json({ message: {
    id: result.rows[0].id,
    senderId,
    text: result.rows[0].content,
    time: new Date(result.rows[0].created_at).toISOString(),
    type: 'text',
  } });
}));

router.get('/notifications', asyncHandler(async (req, res) => {
  const result = await pool.query(
    `SELECT n.id, n.type, n.read, n.created_at, n.post_id, n.conversation_id,
            actor.clerk_user_id AS user_id, actor.username, actor.avatar_url, actor.display_name
       FROM social_notifications n
       LEFT JOIN user_profiles actor ON actor.clerk_user_id = n.actor_id
      WHERE n.recipient_id = $1
      ORDER BY n.created_at DESC LIMIT 100`,
    [viewerId(req)],
  );
  res.json({ notifications: result.rows.map((item) => ({
    id: item.id,
    type: item.type,
    userId: item.user_id,
    username: item.username,
    avatar: item.avatar_url,
    text: item.type === 'like' ? 'a aimé votre publication'
      : item.type === 'comment' ? 'a commenté votre publication'
        : item.type === 'follow' ? 'vous suit maintenant'
          : 'vous a envoyé un message',
    time: new Date(item.created_at).toISOString(),
    read: item.read,
    link: item.type === 'message' ? 'messages' : item.type === 'follow' ? 'profile' : 'home',
    postId: item.post_id,
    conversationId: item.conversation_id,
  })) });
}));

router.put('/notifications/:notificationId/read', asyncHandler(async (req, res) => {
  const notificationId = routeParam(req, 'notificationId');
  if (!validUuid(notificationId)) {
    res.status(400).json({ error: 'Notification invalide.' });
    return;
  }
  await pool.query(
    'UPDATE social_notifications SET read = true WHERE id = $1 AND recipient_id = $2',
    [notificationId, viewerId(req)],
  );
  res.status(204).end();
}));

router.put('/notifications/read-all', asyncHandler(async (req, res) => {
  await pool.query('UPDATE social_notifications SET read = true WHERE recipient_id = $1 AND read = false', [viewerId(req)]);
  res.status(204).end();
}));

export default router;
