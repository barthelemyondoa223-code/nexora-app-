import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';
import { internalTestEnabled } from './entitlements.js';
import { featuredVideoSql } from './creatorVideoPolicy.js';
import { readVideoProducts } from './videoProducts.js';
import { ownsLocalUpload } from './uploads.js';
import { sellerIsVisibleSql } from './storeVisibility.js';
import { validateHighlightMedia } from './highlightMedia.js';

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

function validMediaUrl(value: string,kind:'image'|'video') {
  if (value.length > 2048) return false;
  if(/^\/uploads\/[0-9a-f-]{36}\.(?:mp4|webm|jpe?g|png|webp|gif|avif)$/i.test(value)){
    const extension=value.slice(value.lastIndexOf('.')+1).toLowerCase();
    return kind==='video'?['mp4','webm'].includes(extension):['jpg','jpeg','png','webp','gif','avif'].includes(extension);
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function describeMediaUrl(value: string) {
  if (!value) return { kind: 'none', length: 0 };
  if (/^data:(?:image|video)\//i.test(value)) return { kind: 'base64-data-url', length: value.length };
  if (value.startsWith('/uploads/')) return { kind: 'owned-upload-path', length: value.length };
  try {
    const url = new URL(value);
    return { kind: 'https-url', host: url.hostname, length: value.length };
  } catch {
    return { kind: 'invalid', length: value.length };
  }
}

async function userCanViewPost(postId:string,userId:string){
  const result=await pool.query(
    `SELECT 1 FROM social_posts p WHERE p.id=$1 AND (
       (p.author_id=$2) OR
       (p.status='published' AND (p.visibility='public' OR
         (p.visibility='followers' AND EXISTS(
           SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
         )) OR (${internalTestEnabled ? 'true' : 'false'} AND p.visibility='subscribers' AND EXISTS(
           SELECT 1 FROM creator_paid_subscriptions paid
            WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$2
              AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
         ))
       ))
     )`,
    [postId,userId],
  );
  return Boolean(result.rowCount);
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
  const collection = typeof req.query.collection === 'string' ? req.query.collection : 'posts';
  const feed = typeof req.query.feed === 'string' ? req.query.feed : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const mediaType = req.query.mediaType;
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
  if (!['posts','drafts','reposts'].includes(collection)) {
    res.status(400).json({ error: 'Collection de profil invalide.' }); return;
  }
  if(feed&&!['discover','following'].includes(feed)){
    res.status(400).json({error:'Flux invalide.'});return;
  }
  if(!['recent','popular','for-you'].includes(sort)||(sort!=='recent'&&collection!=='posts')){
    res.status(400).json({error:'Tri de publications invalide.'});return;
  }
  if (collection === 'drafts' && authorId && authorId !== userId) {
    res.status(403).json({ error: 'Les brouillons et publications privées sont réservés à leur propriétaire.' }); return;
  }
  if (mediaType !== undefined && (typeof mediaType !== 'string' || !['text','image','video','reel','non-video'].includes(mediaType))) {
    res.status(400).json({ error: 'Filtre de média invalide.' }); return;
  }
  if (postId && !validUuid(postId)) {
    res.status(400).json({ error: 'Identifiant de publication invalide.' });
    return;
  }
  const params: unknown[] = [userId];
  const filters: string[] = [];
  const access = `(p.author_id=$1 OR p.visibility='public' OR
    (p.visibility='followers' AND EXISTS (
      SELECT 1 FROM social_follows access_follow
      WHERE access_follow.follower_id=$1 AND access_follow.followed_id=p.author_id
    )) OR (${internalTestEnabled ? 'true' : 'false'} AND p.visibility='subscribers' AND EXISTS (
      SELECT 1 FROM creator_paid_subscriptions paid
       WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$1
         AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
    )))`;
  if (collection === 'drafts') {
    filters.push(`p.author_id=$1 AND (p.status='draft' OR p.visibility='private')`);
  } else if (collection === 'reposts') {
    params.push(authorId || userId);
    filters.push(`EXISTS (SELECT 1 FROM social_post_reposts r WHERE r.post_id=p.id AND r.user_id=$${params.length})`);
    filters.push(`p.status='published' AND ${access}`);
  } else if (postId) {
    params.push(postId);
    filters.push(`p.id=$${params.length}`);
    filters.push(`(p.author_id=$1 OR (p.status='published' AND ${access}))`);
  } else if (mine) {
    filters.push('p.author_id=$1');
  } else if(feed==='discover'){
    filters.push(`p.status='published' AND p.visibility='public'`);
  } else if(feed==='following'){
    filters.push(`p.status='published' AND (
      (p.visibility IN ('public','followers') AND EXISTS(SELECT 1 FROM social_follows feed_follow
        WHERE feed_follow.follower_id=$1 AND feed_follow.followed_id=p.author_id))
      OR (${internalTestEnabled ? 'true' : 'false'} AND p.visibility='subscribers' AND EXISTS(
        SELECT 1 FROM creator_paid_subscriptions paid
         WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$1
           AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
      )))`);
  } else {
    filters.push(`p.status='published' AND ${access}`);
    if (authorId) {
      params.push(authorId);
      filters.push(`p.author_id=$${params.length}`);
    } else if (saved) {
      filters.push('EXISTS (SELECT 1 FROM social_post_saves s WHERE s.post_id=p.id AND s.user_id=$1)');
    } else if (liked) {
      filters.push('EXISTS (SELECT 1 FROM social_post_likes l WHERE l.post_id=p.id AND l.user_id=$1)');
    }
  }
  if (search) {
    params.push(`%${search.replace(/[%_]/g, '\\$&')}%`);
    filters.push(`(p.caption ILIKE $${params.length} OR EXISTS (
      SELECT 1 FROM unnest(p.hashtags) tag WHERE tag ILIKE $${params.length}
    ))`);
  }
  if (mediaType) {
    if(mediaType==='reel')filters.push(`p.type='video' AND p.is_reel=true`);
    else if(mediaType==='non-video')filters.push(`p.type<>'video'`);
    else{
      params.push(mediaType);
      filters.push(`p.type=$${params.length}`);
    }
  }
  const where = `WHERE ${filters.join(' AND ')}`;
  const engagementScore=`(SELECT count(*) FROM social_post_likes l WHERE l.post_id=p.id) * 4
       + (SELECT count(*) FROM social_comments c WHERE c.post_id=p.id) * 3
       + (SELECT count(*) FROM social_post_shares sh WHERE sh.post_id=p.id) * 2
       + LEAST((SELECT count(*) FROM social_post_views v WHERE v.post_id=p.id),100)`;
  const interestScore=`(SELECT count(*) FROM (
        SELECT DISTINCT lower(tags.tag) AS tag
          FROM social_posts interest_post
          CROSS JOIN LATERAL unnest(interest_post.hashtags) AS tags(tag)
         WHERE interest_post.status='published' AND interest_post.visibility='public'
           AND (EXISTS(SELECT 1 FROM social_post_likes l WHERE l.post_id=interest_post.id AND l.user_id=$1)
             OR EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=$1 AND f.followed_id=interest_post.author_id))
       ) viewer_tags
       WHERE EXISTS(SELECT 1 FROM unnest(p.hashtags) AS candidate(tag) WHERE lower(candidate.tag)=viewer_tags.tag))`;
  const orderBy = feed === 'discover' && sort === 'recent'
    ? 'p.created_at DESC'
    : sort === 'popular'
    ? `${engagementScore} DESC,
       COALESCE(${featuredVideoSql}, false) DESC, p.created_at DESC`
    :sort==='for-you'
    ? `${interestScore} DESC, ${engagementScore} DESC,
       COALESCE(${featuredVideoSql}, false) DESC, p.created_at DESC`
    : `COALESCE(${featuredVideoSql}, false) DESC, p.created_at DESC`;
  const posts = await pool.query(
     `SELECT p.id, p.author_id, p.caption, p.type, p.media_url, p.is_reel, p.hashtags, p.category,
            p.status, p.visibility,
            cv.id AS creator_video_id, cv.poster_url, COALESCE(${featuredVideoSql}, false) AS is_featured,
            p.location, p.music, p.created_at, u.username, u.display_name, u.avatar_url, u.country_code,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_post_likes l WHERE l.post_id = p.id) AS likes,
            (SELECT count(*)::int FROM social_post_saves s WHERE s.post_id = p.id) AS saves,
            (SELECT count(*)::int FROM social_post_shares sh WHERE sh.post_id = p.id) AS shares_count,
            (SELECT count(*)::int FROM social_post_views v WHERE v.post_id=p.id) AS views_count,
            (SELECT count(*)::int FROM social_comments c WHERE c.post_id = p.id) AS comments_count,
            EXISTS (SELECT 1 FROM social_post_likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
            EXISTS (SELECT 1 FROM social_post_saves s WHERE s.post_id = p.id AND s.user_id = $1) AS saved,
            EXISTS (SELECT 1 FROM social_post_reposts r WHERE r.post_id=p.id AND r.user_id=$1) AS reposted,
            EXISTS (SELECT 1 FROM social_follows f WHERE f.follower_id = $1 AND f.followed_id = p.author_id) AS is_following
       FROM social_posts p
       JOIN user_profiles u ON u.clerk_user_id = p.author_id
       LEFT JOIN creator_videos cv ON cv.post_id = p.id
       ${where}
       ORDER BY ${orderBy}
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
      isReel: post.is_reel,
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
      status: post.status,
      visibility: post.visibility,
      reposted: post.reposted,
      products: products.has(post.creator_video_id) ? [products.get(post.creator_video_id)] : [],
      music: post.music ?? '',
      views: post.views_count,
      country: post.country_code ?? '',
      createdAt: new Date(post.created_at).toISOString(),
    })),
  });
}));

router.post('/posts', asyncHandler(async (req, res) => {
  const requestId = randomUUID();
  const input = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body as Record<string, unknown>
    : {};
  const caption = typeof input.caption === 'string' ? input.caption.trim() : '';
  const type = input.type;
  const isReel = input.isReel === true;
  const mediaUrl = typeof input.mediaUrl === 'string' ? input.mediaUrl.trim() : '';
  const status = input.status === undefined ? 'published' : input.status;
  const visibility = input.visibility === undefined ? 'public' : input.visibility;
  console.info('[social.post] request received', {
    requestId,
    payloadBytes: Buffer.byteLength(JSON.stringify(input), 'utf8'),
    fields: Object.keys(input).sort(),
    captionLength: caption.length,
    type: typeof type === 'string' ? type : 'invalid',
    isReel,
    media: describeMediaUrl(mediaUrl),
    hashtagsCount: Array.isArray(input.hashtags) ? input.hashtags.length : 0,
    categoryLength: typeof input.category === 'string' ? input.category.length : 0,
    locationLength: typeof input.location === 'string' ? input.location.length : 0,
    musicLength: typeof input.music === 'string' ? input.music.length : 0,
    status: typeof status === 'string' ? status : 'invalid',
    visibility: typeof visibility === 'string' ? visibility : 'invalid',
  });
  if (!caption || caption.length > 2000) {
    console.warn('[social.post] request rejected', { requestId, reason: 'invalid-caption', captionLength: caption.length });
    res.status(400).json({ error: 'La publication doit contenir entre 1 et 2 000 caractères.' });
    return;
  }
  if (type !== 'text' && type !== 'image' && type !== 'video') {
    console.warn('[social.post] request rejected', { requestId, reason: 'invalid-type' });
    res.status(400).json({ error: 'Type de publication non pris en charge.' });
    return;
  }
  if ((input.isReel !== undefined && typeof input.isReel !== 'boolean') || (isReel && type !== 'video')) {
    console.warn('[social.post] request rejected', { requestId, reason: 'invalid-reel-classification', type });
    res.status(400).json({ error: 'Un Reel doit être une publication vidéo.' });
    return;
  }
  if (type === 'text' && mediaUrl) {
    console.warn('[social.post] request rejected', { requestId, reason: 'media-on-text-post', media: describeMediaUrl(mediaUrl) });
    res.status(400).json({ error: 'Une publication texte ne peut pas contenir de média.' });
    return;
  }
  if ((type === 'image' || type === 'video') && /^data:(?:image|video)\//i.test(mediaUrl)) {
    console.warn('[social.post] request rejected', { requestId, reason: 'base64-media-not-accepted', media: describeMediaUrl(mediaUrl) });
    res.status(400).json({ error: 'Les images Base64 ne sont pas enregistrées dans la base. Utilisez le lien HTTPS généré ou importez le fichier avec le bouton prévu.' });
    return;
  }
  if ((type === 'image' || type === 'video') && mediaUrl.length > 2048) {
    console.warn('[social.post] request rejected', { requestId, reason: 'media-url-too-long', media: describeMediaUrl(mediaUrl) });
    res.status(400).json({ error: 'Le lien du média dépasse 2 048 caractères. Utilisez le lien HTTPS ou importez le fichier avec le bouton prévu.' });
    return;
  }
  if ((type === 'image' || type === 'video') && !validMediaUrl(mediaUrl,type)) {
    console.warn('[social.post] request rejected', { requestId, reason: 'invalid-media-url', media: describeMediaUrl(mediaUrl) });
    res.status(400).json({ error: 'Ajoutez un lien HTTPS ou un fichier importé compatible avec ce type de média.' });
    return;
  }
  const hashtags = parseHashtags(input.hashtags);
  const category = typeof input.category === 'string' ? input.category.trim().slice(0, 80) || null : null;
  const location = typeof input.location === 'string' ? input.location.trim().slice(0, 120) || null : null;
  const music = typeof input.music === 'string' ? input.music.trim().slice(0, 160) || null : null;
  if (!['published','draft'].includes(String(status)) || !['public','followers','private','subscribers'].includes(String(visibility))) {
    console.warn('[social.post] request rejected', { requestId, reason: 'invalid-status-or-visibility' });
    res.status(400).json({ error: 'État ou visibilité de publication invalide.' }); return;
  }
  if (visibility === 'subscribers' && !internalTestEnabled) {
    res.status(403).json({ error: 'Les publications réservées aux abonnés payants sont désactivées hors développement.' }); return;
  }
  if((type==='image'||type==='video')&&!(await ownsLocalUpload(viewerId(req),mediaUrl,type))){
    console.warn('[social.post] request rejected', { requestId, reason: 'upload-not-owned', media: describeMediaUrl(mediaUrl) });
    res.status(403).json({error:'Le média importé n’appartient pas à votre compte.'});return;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO social_posts (author_id, caption, type, media_url, is_reel, hashtags, category, location, music,status,visibility)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id, created_at`,
      [viewerId(req), caption, type, type === 'text' ? null : mediaUrl, isReel, hashtags, category, location, music,status,visibility],
    );
    if (type === 'video' && status === 'published') await client.query(
      `INSERT INTO creator_videos (owner_id,title,caption,media_url,post_id,is_reel) VALUES ($1,$2,$3,$4,$5,$6)`,
      [viewerId(req), caption.slice(0, 160), caption, mediaUrl, result.rows[0].id, isReel],
    );
    await client.query('COMMIT');
    console.info('[social.post] saved', {
      requestId,
      postId: result.rows[0].id,
      type,
      status,
      visibility,
      media: describeMediaUrl(mediaUrl),
    });
    res.status(201).json({ id: result.rows[0].id, createdAt: result.rows[0].created_at,status,visibility });
  } catch (error) {
    await client.query('ROLLBACK');
    const databaseError = error && typeof error === 'object' ? error as { code?: unknown; constraint?: unknown; column?: unknown; table?: unknown } : {};
    console.error('[social.post] database transaction failed', {
      requestId,
      type,
      status,
      visibility,
      media: describeMediaUrl(mediaUrl),
      databaseCode: typeof databaseError.code === 'string' ? databaseError.code : undefined,
      constraint: typeof databaseError.constraint === 'string' ? databaseError.constraint : undefined,
      column: typeof databaseError.column === 'string' ? databaseError.column : undefined,
      table: typeof databaseError.table === 'string' ? databaseError.table : undefined,
    });
    throw error;
  }
  finally { client.release(); }
}));

router.post('/posts/:postId/publish', asyncHandler(async(req,res)=>{
  const postId=routeParam(req,'postId');
  if(!validUuid(postId)){res.status(400).json({error:'Publication invalide.'});return;}
  const visibility=req.body?.visibility??'public';
  if(!['public','followers','private','subscribers'].includes(visibility)){res.status(400).json({error:'Visibilité invalide.'});return;}
  if(visibility==='subscribers'&&!internalTestEnabled){res.status(403).json({error:'Les publications réservées aux abonnés payants sont désactivées hors développement.'});return;}
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const post=await client.query(
      `UPDATE social_posts SET status='published',visibility=$3,updated_at=now()
        WHERE id=$1 AND author_id=$2 RETURNING id,type,caption,media_url`,
      [postId,viewerId(req),visibility],
    );
    if(!post.rowCount){await client.query('ROLLBACK');res.status(404).json({error:'Brouillon introuvable.'});return;}
    if(post.rows[0].type==='video')await client.query(
      `INSERT INTO creator_videos(owner_id,title,caption,media_url,post_id)
       VALUES($1,$2,$3,$4,$5) ON CONFLICT(post_id) DO NOTHING`,
      [viewerId(req),post.rows[0].caption.slice(0,160),post.rows[0].caption,post.rows[0].media_url,postId],
    );
    await client.query('COMMIT');
    res.json({id:postId,status:'published',visibility});
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
}));

// Records use of the native-share / copy-link action, not a claim that another
// platform published the video. Count each account only once per publication.
router.post('/posts/:postId/view', asyncHandler(async(req,res)=>{
  const postId=routeParam(req,'postId');
  if(!validUuid(postId)){res.status(400).json({error:'Publication invalide.'});return;}
  const visible=await pool.query(
    `SELECT p.id,p.author_id FROM social_posts p WHERE p.id=$1 AND p.status='published'
      AND (p.author_id=$2 OR p.visibility='public' OR (p.visibility='followers' AND EXISTS (
        SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
      )) OR (${internalTestEnabled ? 'true' : 'false'} AND p.visibility='subscribers' AND EXISTS(
        SELECT 1 FROM creator_paid_subscriptions paid
         WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$2
           AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
      )))`,
    [postId,viewerId(req)],
  );
  if(!visible.rowCount){res.status(404).json({error:'Publication introuvable.'});return;}
  if(visible.rows[0].author_id!==viewerId(req))await pool.query(
    `INSERT INTO social_post_views(post_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,
    [postId,viewerId(req)],
  );
  const count=await pool.query('SELECT count(*)::int AS count FROM social_post_views WHERE post_id=$1',[postId]);
  res.json({views:count.rows[0].count});
}));

router.put('/posts/:postId/repost', asyncHandler(async(req,res)=>{
  const postId=routeParam(req,'postId'),reposted=req.body?.reposted;
  if(!validUuid(postId)||typeof reposted!=='boolean'){res.status(400).json({error:'Repost invalide.'});return;}
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const accessible=await client.query(
      `SELECT id FROM social_posts p WHERE p.id=$1 AND p.author_id<>$2 AND p.status='published'
        AND (p.visibility='public' OR (p.visibility='followers' AND EXISTS (
          SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
        ))) FOR KEY SHARE`,
      [postId,viewerId(req)],
    );
    if(!accessible.rowCount){await client.query('ROLLBACK');res.status(404).json({error:'Publication introuvable ou non partageable.'});return;}
    if(reposted)await client.query(
      'INSERT INTO social_post_reposts(post_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[postId,viewerId(req)],
    );
    else await client.query('DELETE FROM social_post_reposts WHERE post_id=$1 AND user_id=$2',[postId,viewerId(req)]);
    await client.query('COMMIT');
    res.json({reposted});
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
}));

router.post('/posts/:postId/share', asyncHandler(async (req, res) => {
  const id = routeParam(req, 'postId');
  if (!validUuid(id)) { res.status(400).json({ error: 'Publication invalide.' }); return; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (!(await client.query(
      `SELECT p.id FROM social_posts p WHERE p.id=$1 AND p.status='published'
        AND (p.author_id=$2 OR p.visibility='public' OR (p.visibility='followers' AND EXISTS(
          SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
        ))) FOR KEY SHARE`,[id,viewerId(req)],
    )).rowCount) {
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
  if(!(await userCanViewPost(postId,viewerId(req)))){
    res.status(404).json({error:'Cette publication n’existe pas ou n’est pas accessible.'});return;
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
  if (!(await userCanViewPost(postId,viewerId(req)))) {
    res.status(404).json({ error: 'Cette publication n’existe pas ou n’est pas accessible.' });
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
  if (!(await userCanViewPost(postId,viewerId(req)))) {
    res.status(404).json({ error: 'Cette publication n’existe pas ou n’est pas accessible.' });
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
  const followingOnly=req.query.following==='true';
  const result = await pool.query(
    `SELECT u.clerk_user_id, u.username, u.display_name, u.avatar_url, u.banner_url, u.creator_category,
            u.profile_links, u.profile_skills, u.bio, u.country_code, u.role,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_follows f WHERE f.followed_id = u.clerk_user_id) AS followers,
            (SELECT count(*)::int FROM social_follows f WHERE f.follower_id = u.clerk_user_id) AS following,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.status='published' AND p.visibility='public') AS posts_count,
            (SELECT count(*)::int FROM social_post_likes l JOIN social_posts p ON p.id=l.post_id WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public') AS likes_count,
            (SELECT jsonb_build_object('id',p.id,'name',p.name,'storeName',s.name,'imageUrl',p.image_url,'priceCents',p.price_cents)
               FROM seller_stores s JOIN seller_products p ON p.store_id=s.id
              WHERE s.owner_id=u.clerk_user_id AND p.published=true ORDER BY p.created_at DESC LIMIT 1) AS featured_product,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.type='video' AND p.status='published' AND p.visibility='public') AS videos_count,
            EXISTS (SELECT 1 FROM social_follows f WHERE f.follower_id = $1 AND f.followed_id = u.clerk_user_id) AS is_following
       FROM user_profiles u
      WHERE u.clerk_user_id <> $1
        AND ($2 = '%' OR u.username ILIKE $2 OR u.display_name ILIKE $2)
        AND (NOT $3::boolean OR EXISTS (
          SELECT 1 FROM social_follows followed WHERE followed.follower_id=$1 AND followed.followed_id=u.clerk_user_id
        ))
      ORDER BY u.created_at DESC LIMIT 50`,
    [viewerId(req), search, followingOnly],
  );
  res.json({ users: result.rows.map((user) => ({
    id: user.clerk_user_id,
    username: user.username ?? 'membre',
    displayName: user.display_name,
    avatar: user.avatar_url ?? '/nexora.svg',
    bannerUrl: user.banner_url ?? null,
    creatorCategory: user.creator_category ?? null,
    profileLinks: Array.isArray(user.profile_links) ? user.profile_links : [],
     profileSkills: Array.isArray(user.profile_skills) ? user.profile_skills : [],
    bio: user.bio,
    countryCode: user.country_code ?? '',
    followers: user.followers,
    following: user.following,
    postsCount: user.posts_count,
    likesCount: user.likes_count,
    featuredProduct: user.featured_product,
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
    `SELECT u.clerk_user_id, u.username, u.display_name, u.avatar_url, u.banner_url, u.creator_category,
            u.profile_links, u.profile_skills, u.bio, u.country_code, u.role, u.created_at,
            (${internalTestEnabled ? 'true' : 'false'} AND EXISTS (SELECT 1 FROM user_subscriptions sub WHERE sub.user_id = u.clerk_user_id AND sub.test_plan_id IN ('premium', 'pro'))) AS is_verified,
            (SELECT count(*)::int FROM social_follows f WHERE f.followed_id = u.clerk_user_id) AS followers,
            (SELECT count(*)::int FROM social_follows f WHERE f.follower_id = u.clerk_user_id) AS following,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.status='published' AND p.visibility='public') AS posts_count,
            (SELECT count(*)::int FROM social_post_likes l JOIN social_posts p ON p.id=l.post_id WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public') AS likes_count,
            (SELECT jsonb_build_object('id',p.id,'name',p.name,'storeName',s.name,'imageUrl',p.image_url,'priceCents',p.price_cents)
               FROM seller_stores s JOIN seller_products p ON p.store_id=s.id
              WHERE s.owner_id=u.clerk_user_id AND p.published=true ORDER BY p.created_at DESC LIMIT 1) AS featured_product,
            (SELECT count(*)::int FROM social_posts p WHERE p.author_id = u.clerk_user_id AND p.type='video' AND p.status='published' AND p.visibility='public') AS videos_count,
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
    bannerUrl: user.banner_url ?? null,
    creatorCategory: user.creator_category ?? null,
    profileLinks: Array.isArray(user.profile_links) ? user.profile_links : [],
    profileSkills: Array.isArray(user.profile_skills) ? user.profile_skills : [],
    bio: user.bio,
    countryCode: user.country_code ?? '',
    country: user.country_code ?? '',
    followers: user.followers,
    following: user.following,
    postsCount: user.posts_count,
    likesCount: user.likes_count,
    featuredProduct: user.featured_product,
    isFollowing: user.is_following,
    isCreator: user.role === 'creator' || user.videos_count > 0,
    videosCount: user.videos_count,
    isSeller: user.role === 'seller',
    isAdmin: user.role === 'admin',
    isVerified: user.is_verified,
    createdAt: user.created_at ? new Date(user.created_at).toISOString() : null,
    subscriptionTier: 'none',
  } });
}));

router.get('/users/:userId/analytics', asyncHandler(async (req, res) => {
  const userId = routeParam(req, 'userId');
  if (userId !== viewerId(req)) {
    res.status(403).json({ error: 'Les statistiques détaillées sont accessibles uniquement au propriétaire du profil.' });
    return;
  }

  // Establish a truthful starting point. Older follows cannot be presented as
  // a historical trend because the relationship table has no past snapshots.
  await pool.query(
    `INSERT INTO creator_follower_baselines (user_id, follower_count)
     SELECT $1, count(*)::int FROM social_follows WHERE followed_id=$1
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  const [summary, audience, topPosts, followerTrend, baseline] = await Promise.all([
    pool.query(
      `WITH own_posts AS (
         SELECT id, type, is_reel FROM social_posts
         WHERE author_id=$1 AND status='published'
       )
       SELECT
         (SELECT count(*)::int FROM social_follows WHERE followed_id=$1) AS followers,
         (SELECT count(*)::int FROM social_follows WHERE follower_id=$1) AS following,
         (SELECT count(*)::int FROM own_posts) AS posts,
         (SELECT count(*)::int FROM own_posts WHERE type='video') AS videos,
          (SELECT count(*)::int FROM own_posts WHERE is_reel) AS reels,
         (SELECT count(*)::int FROM social_post_views v JOIN own_posts p ON p.id=v.post_id) AS views,
         (SELECT count(*)::int FROM social_post_likes l JOIN own_posts p ON p.id=l.post_id) AS likes,
         (SELECT count(*)::int FROM social_comments c JOIN own_posts p ON p.id=c.post_id) AS comments,
         (SELECT count(*)::int FROM social_post_shares sh JOIN own_posts p ON p.id=sh.post_id) AS shares,
          (SELECT COALESCE(sum(CASE WHEN e.event_type='follow' THEN 1 ELSE -1 END), 0)::int FROM creator_follower_events e
            JOIN creator_follower_baselines b ON b.user_id=e.creator_id
            WHERE e.creator_id=$1
              AND e.created_at >= GREATEST(b.captured_at, now() - interval '30 days')) AS new_followers_30d,
         (SELECT count(*)::int FROM social_post_views v JOIN own_posts p ON p.id=v.post_id
           WHERE v.created_at >= now() - interval '30 days') AS views_30d,
         (SELECT count(*)::int FROM social_post_likes l JOIN own_posts p ON p.id=l.post_id
           WHERE l.created_at >= now() - interval '30 days') AS likes_30d,
         (SELECT count(*)::int FROM social_comments c JOIN own_posts p ON p.id=c.post_id
           WHERE c.created_at >= now() - interval '30 days') AS comments_30d,
         (SELECT count(*)::int FROM social_post_shares sh JOIN own_posts p ON p.id=sh.post_id
           WHERE sh.created_at >= now() - interval '30 days') AS shares_30d`,
      [userId],
    ),
    pool.query(
      `SELECT u.country_code, count(*)::int AS followers
         FROM social_follows f
         JOIN user_profiles u ON u.clerk_user_id=f.follower_id
        WHERE f.followed_id=$1 AND NULLIF(u.country_code,'') IS NOT NULL
        GROUP BY u.country_code
       HAVING count(*) >= 5
        ORDER BY count(*) DESC
        LIMIT 6`,
      [userId],
    ),
    pool.query(
      `SELECT p.id, p.caption, p.type, p.is_reel, p.visibility,
              (SELECT count(*)::int FROM social_post_views v WHERE v.post_id=p.id) AS views,
              (SELECT count(*)::int FROM social_post_likes l WHERE l.post_id=p.id) AS likes,
              (SELECT count(*)::int FROM social_comments c WHERE c.post_id=p.id) AS comments,
              (SELECT count(*)::int FROM social_post_shares sh WHERE sh.post_id=p.id) AS shares
         FROM social_posts p
        WHERE p.author_id=$1 AND p.status='published'
        ORDER BY
          (SELECT count(*) FROM social_post_views v WHERE v.post_id=p.id) DESC,
          (SELECT count(*) FROM social_post_likes l WHERE l.post_id=p.id)
            + (SELECT count(*) FROM social_comments c WHERE c.post_id=p.id)
            + (SELECT count(*) FROM social_post_shares sh WHERE sh.post_id=p.id) DESC,
          p.created_at DESC
        LIMIT 5`,
      [userId],
    ),
    pool.query(
      `WITH baseline AS (
         SELECT user_id, follower_count, captured_at,
                GREATEST(captured_at, now() - interval '29 days') AS start_at,
                now() AS end_at
           FROM creator_follower_baselines
          WHERE user_id=$1
       ), points AS (
         SELECT start_at AS recorded_at FROM baseline
         UNION
         SELECT day AS recorded_at
           FROM baseline
           CROSS JOIN LATERAL generate_series(start_at + interval '1 day', end_at, interval '1 day') AS day
         UNION
         SELECT end_at AS recorded_at FROM baseline
       )
       SELECT points.recorded_at,
              (baseline.follower_count + COALESCE((
                SELECT sum(CASE WHEN event_type='follow' THEN 1 ELSE -1 END)
                  FROM creator_follower_events
                 WHERE creator_id=$1
                   AND created_at > baseline.captured_at
                   AND created_at <= points.recorded_at
              ), 0))::int AS followers
         FROM points CROSS JOIN baseline
        ORDER BY points.recorded_at`,
      [userId],
    ),
    pool.query('SELECT captured_at FROM creator_follower_baselines WHERE user_id=$1', [userId]),
  ]);

  const row = summary.rows[0] ?? {};
  const views = Number(row.views ?? 0);
  const likes = Number(row.likes ?? 0);
  const comments = Number(row.comments ?? 0);
  const shares = Number(row.shares ?? 0);
  const engagements = likes + comments + shares;
  res.json({
    summary: {
      followers: Number(row.followers ?? 0),
      following: Number(row.following ?? 0),
      posts: Number(row.posts ?? 0),
      videos: Number(row.videos ?? 0),
      reels: Number(row.reels ?? 0),
      views,
      likes,
      comments,
      shares,
      engagements,
      engagementRate: views > 0 ? engagements / views : null,
      followerChange30d: Number(row.new_followers_30d ?? 0),
      views30d: Number(row.views_30d ?? 0),
      likes30d: Number(row.likes_30d ?? 0),
      comments30d: Number(row.comments_30d ?? 0),
      shares30d: Number(row.shares_30d ?? 0),
    },
    followerTrend: followerTrend.rows.map(point => ({
      recordedAt: new Date(point.recorded_at).toISOString(),
      followers: Number(point.followers),
    })),
    trendTrackingStartedAt: baseline.rows[0]?.captured_at
      ? new Date(baseline.rows[0].captured_at).toISOString()
      : new Date().toISOString(),
    audienceCountries: audience.rows.map(country => ({
      countryCode: country.country_code,
      followers: Number(country.followers),
    })),
    topPosts: topPosts.rows.map(post => ({
      id: post.id,
      caption: post.caption,
      mediaType: post.type,
      isReel: post.is_reel,
      visibility: post.visibility,
      views: Number(post.views),
      likes: Number(post.likes),
      comments: Number(post.comments),
      shares: Number(post.shares),
    })),
  });
}));

router.get('/users/:userId/highlights', asyncHandler(async (req, res) => {
  const profileId=routeParam(req,'userId');
  const result=await pool.query(
    `SELECT h.id,h.title,h.post_id,COALESCE(h.media_type,p.type::text) AS type,
            COALESCE(h.media_url,p.media_url) AS media_url,cv.poster_url,COALESCE(p.caption,h.title) AS caption
       FROM social_profile_highlights h
       LEFT JOIN social_posts p ON p.id=h.post_id AND p.author_id=h.owner_id
       LEFT JOIN creator_videos cv ON cv.post_id=p.id
      WHERE h.owner_id=$1 AND (
        (h.post_id IS NOT NULL AND p.status='published' AND p.visibility='public') OR
        (h.post_id IS NULL AND EXISTS (
          SELECT 1 FROM media_uploads m WHERE m.owner_id=h.owner_id
            AND '/uploads/'||m.filename=h.media_url AND m.mime_type LIKE h.media_type||'/%'
        ))
      )
      ORDER BY h.created_at DESC LIMIT 12`,[profileId],
  );
  res.json({highlights:result.rows.map(row=>({
    id:row.id,title:row.title,postId:row.post_id,mediaType:row.type,
    mediaUrl:row.media_url??null,coverUrl:row.type==='video'?(row.poster_url??null):(row.media_url??null),caption:row.caption,
  }))});
}));

router.post('/users/:userId/highlights', asyncHandler(async (req,res)=>{
  const profileId=routeParam(req,'userId');
  const title=typeof req.body?.title==='string'?req.body.title.trim():'';
  const postId=typeof req.body?.postId==='string'?req.body.postId:'';
  if(profileId!==viewerId(req)){res.status(403).json({error:'Vous ne pouvez modifier que vos propres temps forts.'});return;}
  const mediaUrl=typeof req.body?.mediaUrl==='string'?req.body.mediaUrl:'';
  const mediaType=req.body?.mediaType;
  if(!title||title.length>32||Boolean(postId)===Boolean(mediaUrl)||
     (postId&&!validUuid(postId))||(mediaUrl&&mediaType!=='image'&&mediaType!=='video')){
    res.status(400).json({error:'Choisissez un média importé ou une publication publique et un titre de 1 à 32 caractères.'});return;
  }
  if(mediaUrl){
    const error=await validateHighlightMedia(viewerId(req),mediaUrl,mediaType);
    if(error){res.status(400).json({error});return;}
  }
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('nexora-highlights:'||$1))`,[profileId]);
    const count=await client.query('SELECT count(*)::int AS count FROM social_profile_highlights WHERE owner_id=$1',[profileId]);
    const existing=postId ? await client.query('SELECT 1 FROM social_profile_highlights WHERE owner_id=$1 AND post_id=$2',[profileId,postId]) : null;
    if(count.rows[0].count>=12&&!existing?.rowCount){
      await client.query('ROLLBACK');res.status(409).json({error:'Vous avez atteint la limite de 12 temps forts.'});return;
    }
    const result=postId ? await client.query(
      `INSERT INTO social_profile_highlights(owner_id,post_id,title)
       SELECT p.author_id,p.id,$3 FROM social_posts p
        WHERE p.id=$2 AND p.author_id=$1 AND p.status='published' AND p.visibility='public'
       ON CONFLICT(owner_id,post_id) DO UPDATE SET title=EXCLUDED.title
       RETURNING id,title,post_id,created_at`,[profileId,postId,title],
    ) : await client.query(
      `INSERT INTO social_profile_highlights(owner_id,media_url,media_type,title)
       VALUES($1,$2,$3,$4) RETURNING id,title,media_url,media_type,created_at`,[profileId,mediaUrl,mediaType,title],
    );
    if(!result.rowCount){await client.query('ROLLBACK');res.status(404).json({error:'Publication publique introuvable.'});return;}
    await client.query('COMMIT');
    res.status(201).json({highlight:result.rows[0]});
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}));

router.delete('/users/:userId/highlights/:highlightId', asyncHandler(async(req,res)=>{
  const profileId=routeParam(req,'userId'),highlightId=routeParam(req,'highlightId');
  if(profileId!==viewerId(req)){res.status(403).json({error:'Vous ne pouvez supprimer que vos propres temps forts.'});return;}
  if(!validUuid(highlightId)){res.status(400).json({error:'Temps fort invalide.'});return;}
  await pool.query('DELETE FROM social_profile_highlights WHERE id=$1 AND owner_id=$2',[highlightId,viewerId(req)]);
  res.status(204).end();
}));

router.get('/users/:userId/pins', asyncHandler(async(req,res)=>{
  const profileId=routeParam(req,'userId');
  const result=await pool.query(
    `SELECT pin.post_id,pin.position
       FROM social_profile_pins pin
       JOIN social_posts p ON p.id=pin.post_id
      WHERE pin.owner_id=$1 AND p.author_id=$1 AND p.status='published' AND p.visibility='public'
      ORDER BY pin.position`,[profileId],
  );
  res.json({pins:result.rows.map(row=>({postId:row.post_id,position:row.position}))});
}));

router.post('/users/:userId/pins', asyncHandler(async(req,res)=>{
  const profileId=routeParam(req,'userId');
  const postId=typeof req.body?.postId==='string'?req.body.postId:'';
  if(profileId!==viewerId(req)){res.status(403).json({error:'Vous ne pouvez épingler que vos propres publications.'});return;}
  if(!validUuid(postId)){res.status(400).json({error:'Publication invalide.'});return;}
  const visiblePost=await pool.query(
    `SELECT 1 FROM social_posts WHERE id=$1 AND author_id=$2 AND status='published' AND visibility='public'`,
    [postId,profileId],
  );
  if(!visiblePost.rowCount){res.status(404).json({error:'Seules vos publications publiques peuvent être épinglées.'});return;}
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('nexora-profile-pins:'||$1))`,[profileId]);
    const existing=await client.query('SELECT 1 FROM social_profile_pins WHERE owner_id=$1 AND post_id=$2',[profileId,postId]);
    const count=await client.query('SELECT count(*)::int AS count FROM social_profile_pins WHERE owner_id=$1',[profileId]);
    if(!existing.rowCount&&count.rows[0].count>=3){
      await client.query('ROLLBACK');
      res.status(409).json({error:'Vous pouvez épingler au maximum trois publications.'});
      return;
    }
    const position=existing.rowCount
      ?(await client.query('SELECT position FROM social_profile_pins WHERE owner_id=$1 AND post_id=$2',[profileId,postId])).rows[0].position
      :(await client.query('SELECT COALESCE(max(position)+1,0)::int AS position FROM social_profile_pins WHERE owner_id=$1',[profileId])).rows[0].position;
    await client.query(
      `INSERT INTO social_profile_pins(owner_id,post_id,position) VALUES($1,$2,$3)
       ON CONFLICT(owner_id,post_id) DO NOTHING`,[profileId,postId,position],
    );
    await client.query('COMMIT');
    res.status(201).json({pin:{postId,position}});
  }catch(error){
    await client.query('ROLLBACK').catch(()=>undefined);
    throw error;
  }finally{client.release();}
}));

router.delete('/users/:userId/pins/:postId', asyncHandler(async(req,res)=>{
  const profileId=routeParam(req,'userId'),postId=routeParam(req,'postId');
  if(profileId!==viewerId(req)){res.status(403).json({error:'Vous ne pouvez retirer que vos propres épingles.'});return;}
  if(!validUuid(postId)){res.status(400).json({error:'Publication invalide.'});return;}
  await pool.query('DELETE FROM social_profile_pins WHERE owner_id=$1 AND post_id=$2',[profileId,postId]);
  res.status(204).end();
}));

router.get('/users/:userId/products', asyncHandler(async(req,res)=>{
  const profileId=routeParam(req,'userId');
  const result=await pool.query(
    `SELECT p.id,p.name,p.description,p.price_cents,p.stock,p.image_url,s.id AS store_id,
            s.name AS store_name,s.owner_id
       FROM seller_stores s
       JOIN seller_products p ON p.store_id=s.id
       JOIN user_profiles u ON u.clerk_user_id=s.owner_id
       LEFT JOIN user_subscriptions sub ON sub.user_id=s.owner_id
      WHERE s.owner_id=$1 AND p.published=true AND ${sellerIsVisibleSql}
      ORDER BY p.created_at DESC LIMIT 24`,[profileId],
  );
  res.json({products:result.rows.map(product=>({
    id:product.id,name:product.name,description:product.description,
    priceCents:product.price_cents,currency:'USD',stock:product.stock,
    imageUrl:product.image_url,storeId:product.store_id,storeName:product.store_name,
    ownerId:product.owner_id,
  }))});
}));

router.get('/discover/creators', asyncHandler(async(req,res)=>{
  const result=await pool.query(
    `WITH interest_posts AS (
       SELECT p.hashtags
         FROM social_posts p
        WHERE p.status='published' AND p.visibility='public'
          AND (EXISTS(SELECT 1 FROM social_post_likes l WHERE l.post_id=p.id AND l.user_id=$1)
            OR EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=$1 AND f.followed_id=p.author_id))
     ), interest_tags AS (
       SELECT lower(tags.tag) AS tag,count(*)::int AS frequency
         FROM interest_posts i CROSS JOIN LATERAL unnest(i.hashtags) AS tags(tag)
        GROUP BY lower(tags.tag)
     ), creator_scores AS (
       SELECT u.clerk_user_id,u.username,u.display_name,u.avatar_url,u.banner_url,u.creator_category,
               u.profile_links,u.profile_skills,u.bio,u.country_code,u.role,u.created_at,
              (SELECT count(*)::int FROM social_follows f WHERE f.followed_id=u.clerk_user_id) AS followers,
              (SELECT count(*)::int FROM social_follows f WHERE f.follower_id=u.clerk_user_id) AS following,
              (SELECT count(*)::int FROM social_posts p WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public') AS posts_count,
              (SELECT count(*)::int FROM social_post_likes l JOIN social_posts p ON p.id=l.post_id WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public') AS likes_count,
              (SELECT count(*)::int FROM social_posts p WHERE p.author_id=u.clerk_user_id AND p.type='video' AND p.status='published' AND p.visibility='public') AS videos_count,
              COALESCE((SELECT sum(tags.frequency)::int
                  FROM social_posts p CROSS JOIN LATERAL unnest(p.hashtags) AS candidate(tag)
                  JOIN interest_tags tags ON tags.tag=lower(candidate.tag)
                 WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public'),0) AS interest_score,
              COALESCE((SELECT sum(
                    (SELECT count(*) FROM social_post_likes l WHERE l.post_id=p.id)*4
                    +(SELECT count(*) FROM social_comments c WHERE c.post_id=p.id)*3
                    +(SELECT count(*) FROM social_post_shares sh WHERE sh.post_id=p.id)*2
                  )::int
                  FROM social_posts p
                 WHERE p.author_id=u.clerk_user_id AND p.status='published' AND p.visibility='public'
                   AND p.created_at>now()-interval '30 days'),0) AS engagement_score,
              EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=$1 AND f.followed_id=u.clerk_user_id) AS is_following,
              (${internalTestEnabled?'true':'false'} AND EXISTS(
                SELECT 1 FROM user_subscriptions sub WHERE sub.user_id=u.clerk_user_id AND sub.test_plan_id IN ('premium','pro')
              )) AS is_verified,
              (SELECT jsonb_build_object('id',p.id,'name',p.name,'storeName',s.name,'imageUrl',p.image_url,'priceCents',p.price_cents)
                 FROM seller_stores s JOIN seller_products p ON p.store_id=s.id
                WHERE s.owner_id=u.clerk_user_id AND p.published=true
                ORDER BY p.created_at DESC LIMIT 1) AS featured_product
         FROM user_profiles u
        WHERE u.clerk_user_id<>$1
          AND (u.role='creator' OR EXISTS(
            SELECT 1 FROM social_posts p WHERE p.author_id=u.clerk_user_id AND p.type='video' AND p.status='published' AND p.visibility='public'
          ))
          AND NOT EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=$1 AND f.followed_id=u.clerk_user_id)
     )
     SELECT * FROM creator_scores
      ORDER BY interest_score DESC,engagement_score DESC,followers DESC,created_at DESC
      LIMIT 12`,[viewerId(req)],
  );
  res.json({creators:result.rows.map(user=>({
    id:user.clerk_user_id,username:user.username??'membre',displayName:user.display_name,
    avatar:user.avatar_url??'/nexora.svg',bannerUrl:user.banner_url??null,
    creatorCategory:user.creator_category??null,profileLinks:Array.isArray(user.profile_links)?user.profile_links:[],
     profileSkills:Array.isArray(user.profile_skills)?user.profile_skills:[],
    bio:user.bio,countryCode:user.country_code??'',country:user.country_code??'',
    followers:user.followers,following:user.following,postsCount:user.posts_count,likesCount:user.likes_count,
    videosCount:user.videos_count,featuredProduct:user.featured_product,isFollowing:user.is_following,
    isCreator:user.role==='creator'||user.videos_count>0,isSeller:user.role==='seller',
    isAdmin:user.role==='admin',isVerified:user.is_verified,
    recommendationReason:Number(user.interest_score)>0?'Pour vous':'Tendance',
    subscriptionTier:'none',
  }))});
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
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO creator_follower_baselines (user_id, follower_count, captured_at)
       SELECT $1, count(*)::int, clock_timestamp() FROM social_follows WHERE followed_id=$1
       ON CONFLICT (user_id) DO NOTHING`,
      [followedId],
    );
    let changed = false;
    if (following) {
      const result = await client.query(
        `INSERT INTO social_follows (follower_id, followed_id)
         SELECT $1, u.clerk_user_id FROM user_profiles u WHERE u.clerk_user_id = $2
         ON CONFLICT DO NOTHING RETURNING followed_id`,
        [viewerId(req), followedId],
      );
      changed = Boolean(result.rowCount);
      if (changed) {
        await client.query(
          `INSERT INTO creator_follower_events (creator_id, follower_id, event_type, created_at)
           VALUES ($1, $2, 'follow', clock_timestamp())`,
          [followedId, viewerId(req)],
        );
        await client.query(
          `INSERT INTO social_notifications (recipient_id, actor_id, type)
           SELECT $1, $2, 'follow'
            WHERE COALESCE((SELECT follows FROM user_preferences WHERE user_id = $1), true)`,
          [followedId, viewerId(req)],
        );
      }
    } else {
      const result = await client.query(
        'DELETE FROM social_follows WHERE follower_id = $1 AND followed_id = $2 RETURNING followed_id',
        [viewerId(req), followedId],
      );
      changed = Boolean(result.rowCount);
      if (changed) {
        await client.query(
          `INSERT INTO creator_follower_events (creator_id, follower_id, event_type, created_at)
           VALUES ($1, $2, 'unfollow', clock_timestamp())`,
          [followedId, viewerId(req)],
        );
      }
    }
    await client.query('COMMIT');
    res.json({ following, changed });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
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

router.get('/messages/unread-count', asyncHandler(async(req,res)=>{
  const result=await pool.query(
    `SELECT count(*)::int AS count FROM social_messages m
      JOIN social_conversations c ON c.id=m.conversation_id
     WHERE m.sender_id<>$1 AND m.read_at IS NULL
       AND (c.participant_a_id=$1 OR c.participant_b_id=$1)`,
    [viewerId(req)],
  );
  res.json({count:result.rows[0].count});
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
