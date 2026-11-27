import { Router, type Request, type Response, type NextFunction } from 'express';
import { pool } from './db.js';
import { getAccountAccess, internalTestEnabled, requireEntitlement } from './entitlements.js';
import { syncUserProfile } from './profiles.js';
import { createLocalMission } from './aiSimulation.js';
import { featuredVideoSql } from './creatorVideoPolicy.js';
import { createVideoProductsRouter, readVideoProducts } from './videoProducts.js';
import { ownsLocalUpload } from './uploads.js';

const router = Router();
const wrap = (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idOf = (req: Request) => typeof req.params.id === 'string' ? req.params.id : '';
const canFeature = (account: Awaited<ReturnType<typeof getAccountAccess>>) => account.plan === 'pro' || account.role === 'admin';
function validMediaUrl(value: string,kind:'image'|'video') {
  if(value.length>2048)return false;
  if(/^\/uploads\/[0-9a-f-]{36}\.(?:mp4|webm|jpe?g|png|webp|gif|avif)$/i.test(value)){
    const extension=value.slice(value.lastIndexOf('.')+1).toLowerCase();
    return kind==='video'?['mp4','webm'].includes(extension):['jpg','jpeg','png','webp','gif','avif'].includes(extension);
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
function parseVideo(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some(key => !['title', 'caption', 'mediaUrl', 'posterUrl', 'featured', 'isReel'].includes(key))) return null;
  if (typeof input.title !== 'string' || typeof input.caption !== 'string' || typeof input.mediaUrl !== 'string') return null;
  if (input.featured !== undefined && typeof input.featured !== 'boolean') return null;
  if (input.isReel !== undefined && typeof input.isReel !== 'boolean') return null;
  if (input.posterUrl !== undefined && input.posterUrl !== null && typeof input.posterUrl !== 'string') return null;
  const title = input.title.trim(), caption = input.caption.trim(), mediaUrl = input.mediaUrl.trim();
  const posterUrl = typeof input.posterUrl === 'string' ? input.posterUrl.trim() : '';
  if (!title || title.length > 160 || !caption || caption.length > 2000 || !validMediaUrl(mediaUrl,'video') || (posterUrl && !validMediaUrl(posterUrl,'image'))) return null;
  return { title, caption, mediaUrl, posterUrl: posterUrl || null, featured: input.featured === true, isReel: input.isReel === true };
}

// Basic retains its existing unlimited publishing access. No role is assigned here.
router.use(requireEntitlement('unlimitedPublishing'));
router.use((req, _res, next) => {
  void (async () => {
    const exists = await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id = $1', [req.authUserId]);
    if (!exists.rowCount) await syncUserProfile(req.authUserId!);
  })().then(() => next(), next);
});
router.get('/mine', wrap(async (req, res) => {
  const account = await getAccountAccess(req.authUserId!);
  // Include videos published before the Studio existed, retaining the original
  // post and author, without creating duplicate publications or reactions.
  await pool.query(
    `INSERT INTO creator_videos (owner_id,title,caption,media_url,post_id,created_at,is_reel)
     SELECT author_id,left(caption,160),caption,media_url,id,created_at,is_reel FROM social_posts
     WHERE author_id=$1 AND type='video' AND media_url IS NOT NULL AND status='published'
     ON CONFLICT (post_id) DO NOTHING`, [req.authUserId],
  );
  const videos = await pool.query('SELECT * FROM creator_videos WHERE owner_id = $1 ORDER BY created_at DESC', [req.authUserId]);
  const products = await readVideoProducts(videos.rows.map(row => row.id));
  res.json({ videos: videos.rows.map(row => ({ ...row, product: products.get(row.id) ?? null })), canFeature: canFeature(account), canSimulate: account.access.commandCenter, localSimulationAvailable: internalTestEnabled });
}));
router.get('/catalog', wrap(async (req, res) => {
  const videos = await pool.query(
    `SELECT cv.*, u.display_name AS author_name, u.username, ${featuredVideoSql} AS effective_featured
     FROM creator_videos cv JOIN user_profiles u ON u.clerk_user_id = cv.owner_id
     JOIN social_posts p ON p.id = cv.post_id
     WHERE p.status='published' AND
       (p.author_id=$1 OR p.visibility='public' OR (p.visibility='followers' AND EXISTS(
         SELECT 1 FROM social_follows f WHERE f.follower_id=$1 AND f.followed_id=p.author_id
       )) OR (${internalTestEnabled ? 'true' : 'false'} AND p.visibility='subscribers' AND EXISTS(
         SELECT 1 FROM creator_paid_subscriptions paid
          WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$1
            AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
       )))
     ORDER BY ${featuredVideoSql} DESC, p.created_at DESC LIMIT 100`,
    [req.authUserId],
  );
  const products = await readVideoProducts(videos.rows.map(row => row.id));
  res.json({ videos: videos.rows.map(row => ({ ...row, product: products.get(row.id) ?? null })) });
}));
router.use(createVideoProductsRouter());
router.post('/', wrap(async (req, res) => {
  const input = parseVideo(req.body);
  if (!input) { res.status(400).json({ error: 'Titre (160 caractères), légende (2 000 caractères) et média HTTPS ou importé requis. Champs inconnus interdits.' }); return; }
  if(!(await ownsLocalUpload(req.authUserId!,input.mediaUrl,'video'))||
    (input.posterUrl!==null&&!(await ownsLocalUpload(req.authUserId!,input.posterUrl,'image')))){
    res.status(403).json({error:'La vidéo ou l’affiche importée ne vous appartient pas.'});return;
  }
  if (input.featured && !canFeature(await getAccountAccess(req.authUserId!))) { res.status(403).json({ error: 'La mise en avant nécessite Business Studio ou un rôle Admin validé.' }); return; }
  const video = await pool.query(
    `INSERT INTO creator_videos (owner_id, title, caption, media_url, poster_url, featured, is_reel) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [req.authUserId, input.title, input.caption, input.mediaUrl, input.posterUrl, input.featured, input.isReel],
  );
  res.status(201).json({ video: video.rows[0] });
}));
router.use('/:id', (req, res, next) => {
  if (!uuid.test(idOf(req))) { res.status(400).json({ error: 'Identifiant vidéo invalide.' }); return; }
  next();
});
router.put('/:id', wrap(async (req, res) => {
  const input = parseVideo(req.body);
  if (!input) { res.status(400).json({ error: 'Contenu vidéo invalide. Vérifiez les longueurs et le type des liens ou médias importés.' }); return; }
  if(!(await ownsLocalUpload(req.authUserId!,input.mediaUrl,'video'))||
    (input.posterUrl!==null&&!(await ownsLocalUpload(req.authUserId!,input.posterUrl,'image')))){
    res.status(403).json({error:'La vidéo ou l’affiche importée ne vous appartient pas.'});return;
  }
  if (input.featured && !canFeature(await getAccountAccess(req.authUserId!))) { res.status(403).json({ error: 'La mise en avant nécessite Business Studio ou un rôle Admin validé.' }); return; }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE creator_videos SET title=$3,caption=$4,media_url=$5,poster_url=$6,featured=$7,is_reel=$8,updated_at=now()
       WHERE id=$1 AND owner_id=$2 RETURNING *`,
      [idOf(req), req.authUserId, input.title, input.caption, input.mediaUrl, input.posterUrl, input.featured, input.isReel],
    );
    const video = result.rows[0];
    if (video?.post_id) await client.query(
      `UPDATE social_posts SET caption=$3,media_url=$4,is_reel=$5,updated_at=now() WHERE id=$1 AND author_id=$2`,
      [video.post_id, req.authUserId, input.caption, input.mediaUrl, input.isReel],
    );
    await client.query('COMMIT');
    if (!video) { res.status(404).json({ error: 'Vidéo introuvable dans votre compte.' }); return; }
    res.json({ video });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));
router.post('/:id/publish', wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const video = (await client.query('SELECT * FROM creator_videos WHERE id=$1 AND owner_id=$2 FOR UPDATE', [idOf(req), req.authUserId])).rows[0];
    if (!video) { await client.query('ROLLBACK'); res.status(404).json({ error: 'Vidéo introuvable dans votre compte.' }); return; }
    // Row lock makes publishing idempotent even with concurrent clicks.
    if (!video.post_id) {
      const post = await client.query(
        `INSERT INTO social_posts (author_id,caption,type,media_url,is_reel) VALUES ($1,$2,'video',$3,$4) RETURNING id`,
        [req.authUserId, video.caption, video.media_url, video.is_reel],
      );
      video.post_id = post.rows[0].id;
      await client.query('UPDATE creator_videos SET post_id=$2,updated_at=now() WHERE id=$1', [video.id, video.post_id]);
    }
    await client.query('COMMIT');
    res.json({ video });
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));
router.delete('/:id', wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const deleted = await client.query('DELETE FROM creator_videos WHERE id=$1 AND owner_id=$2 RETURNING post_id', [idOf(req), req.authUserId]);
    if (deleted.rows[0]?.post_id) await client.query('DELETE FROM social_posts WHERE id=$1 AND author_id=$2', [deleted.rows[0].post_id, req.authUserId]);
    await client.query('COMMIT');
    if (!deleted.rowCount) { res.status(404).json({ error: 'Vidéo introuvable dans votre compte.' }); return; }
    res.sendStatus(204);
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}));
router.post('/:id/simulate', requireEntitlement('commandCenter'), wrap(async (req, res) => {
  if (!internalTestEnabled) { res.status(403).json({ error: 'La simulation locale est désactivée en production.' }); return; }
  const body = req.body ?? {};
  const agentId = body.agentId ?? 'creator';
  if (!['creator', 'executive'].includes(agentId) || (body.requireApproval !== undefined && typeof body.requireApproval !== 'boolean') ||
      Object.keys(body).some(key => !['agentId', 'requireApproval'].includes(key))) {
    res.status(400).json({ error: 'Choisissez Creator ou Executive et une option d’approbation valide.' }); return;
  }
  try {
    const result = await createLocalMission({
      ownerId: req.authUserId!, agentId, title: 'Préparation vidéo — test local',
      description: 'Vérifier le parcours de préparation de cette vidéo. Test de consultation local uniquement, sans analyse IA ni génération de média.',
      priority: 'low', requireApproval: body.requireApproval === true, creatorVideoId: idOf(req),
    });
    res.status(201).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Vidéo introuvable')) { res.status(404).json({ error: message }); return; }
    if (message.includes('en pause')) { res.status(409).json({ error: message }); return; }
    if (message.includes('Limite de test local')) { res.status(429).json({ error: message }); return; }
    throw error;
  }
}));
export default router;
