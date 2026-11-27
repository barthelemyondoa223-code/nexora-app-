import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import express from 'express';
import { clerkMiddleware, getAuth } from '@clerk/express';
import { publishableKeyFromHost } from '@clerk/shared/keys';
import { createServer as createViteServer } from 'vite';
import { pool } from './db.js';
import { clerkConfigured, requireAuthenticatedUser } from './auth.js';
import authRoutes from './authRoutes.js';
import { updateUserProfile } from './profiles.js';
import socialRouter from './social.js';
import generatePostRouter from './generatePost.js';
import generateImageRouter from './generateImage.js';
import generateReplyRouter from './generateReply.js';
import aiVideoScriptsRouter from './aiVideoScripts.js';
import aiRouter from './ai.js';
import creatorVideosRouter from './creatorVideos.js';
import shopifyRouter from './shopify.js';
import preferencesRouter from './preferences.js';
import adminRouter from './admin.js';
import subscriptionsRouter from './subscriptions.js';
import creatorSubscriptionsRouter from './creatorSubscriptions.js';
import storesRouter from './stores.js';
import sandboxCommerceRouter from './sandboxCommerce.js';
import { ownsLocalUpload, uploadApiRouter, uploadedMediaRouter } from './uploads.js';
import { seedDemoVideosIfNeeded } from './demoVideosSeed.js';
import { ensureProfileExperienceSchema } from './profileExperienceSchema.js';
import { ensureCreatorSubscriptionsSchema } from './creatorSubscriptionsSchema.js';
import { ensureStoreConnectorsSchema } from './storeConnectorsSchema.js';
import { CLERK_PROXY_PATH, clerkProxyMiddleware, getClerkProxyHost } from './middlewares/clerkProxyMiddleware.js';

const app = express();
const httpServer = createHttpServer(app);
const port = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');

// The Clerk proxy must be mounted before body parsing so request bodies remain untouched.
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(express.json({ limit: '32kb' }));

if (clerkConfigured) {
  app.use(clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? '',
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })));
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', authentication: clerkConfigured ? 'configured' : 'not_configured' });
  } catch {
    res.status(503).json({ status: 'unavailable', database: 'unavailable' });
  }
});

app.get('/api/auth/status', (_req, res) => {
  res.json({ configured: clerkConfigured });
});

app.use(authRoutes);

app.patch('/api/me', requireAuthenticatedUser, async (req, res, next) => {
  try {
    const body: unknown = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'A profile object is required.' });
      return;
    }

    const input = body as Record<string, unknown>;
    const updates: {
      username?: string | null;
      displayName?: string;
      bio?: string;
      countryCode?: string | null;
      bannerUrl?: string | null;
      creatorCategory?: string | null;
      profileLinks?: Array<{ label: string; url: string }>;
      profileSkills?: string[];
    } = {};

    if ('username' in input) {
      if (input.username !== null && (
        typeof input.username !== 'string' ||
        !/^[a-zA-Z0-9_]{3,32}$/.test(input.username)
      )) {
        res.status(400).json({ error: 'Username must be 3–32 letters, numbers, or underscores.' });
        return;
      }
      updates.username = input.username === null ? null : input.username.toLowerCase();
    }

    if ('displayName' in input) {
      if (typeof input.displayName !== 'string' || input.displayName.trim().length < 1 || input.displayName.trim().length > 80) {
        res.status(400).json({ error: 'Display name must contain 1–80 characters.' });
        return;
      }
      updates.displayName = input.displayName.trim();
    }

    if ('bio' in input) {
      if (typeof input.bio !== 'string' || input.bio.length > 500) {
        res.status(400).json({ error: 'Bio must contain no more than 500 characters.' });
        return;
      }
      updates.bio = input.bio.trim();
    }

    if ('countryCode' in input) {
      if (input.countryCode !== null && (
        typeof input.countryCode !== 'string' ||
        !/^[A-Za-z]{2}$/.test(input.countryCode)
      )) {
        res.status(400).json({ error: 'Country code must contain two letters.' });
        return;
      }
      updates.countryCode = input.countryCode === null ? null : input.countryCode.toUpperCase();
    }

    if ('bannerUrl' in input) {
      if (input.bannerUrl !== null && typeof input.bannerUrl !== 'string') {
        res.status(400).json({ error: 'Banner URL must be HTTPS or an owned uploaded image.' });
        return;
      }
      const bannerUrl = typeof input.bannerUrl === 'string' ? input.bannerUrl.trim() : '';
      if (bannerUrl.length > 2048) {
        res.status(400).json({ error: 'Banner URL is too long.' });
        return;
      }
      if (bannerUrl.startsWith('/uploads/')) {
        if (!(await ownsLocalUpload(req.authUserId!, bannerUrl, 'image'))) {
          res.status(403).json({ error: 'Cette image importée n’appartient pas à votre compte.' });
          return;
        }
      } else if (bannerUrl) {
        try {
          const url = new URL(bannerUrl);
          if (url.protocol !== 'https:' || url.username || url.password) throw new Error('invalid');
        } catch {
          res.status(400).json({ error: 'Utilisez une image HTTPS ou importez-la depuis votre appareil.' });
          return;
        }
      }
      updates.bannerUrl = bannerUrl || null;
    }

    if ('creatorCategory' in input) {
      if (input.creatorCategory !== null && (
        typeof input.creatorCategory !== 'string' || input.creatorCategory.trim().length > 64
      )) {
        res.status(400).json({ error: 'La catégorie créateur ne peut pas dépasser 64 caractères.' });
        return;
      }
      updates.creatorCategory = typeof input.creatorCategory === 'string' ? input.creatorCategory.trim() || null : null;
    }

    if ('profileLinks' in input) {
      if (!Array.isArray(input.profileLinks) || input.profileLinks.length > 4) {
        res.status(400).json({ error: 'Ajoutez au maximum quatre liens de profil.' });
        return;
      }
      const links: Array<{ label: string; url: string }> = [];
      for (const value of input.profileLinks) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          res.status(400).json({ error: 'Chaque lien doit avoir un nom et une URL HTTPS.' });
          return;
        }
        const link = value as Record<string, unknown>;
        const label = typeof link.label === 'string' ? link.label.trim() : '';
        const urlValue = typeof link.url === 'string' ? link.url.trim() : '';
        try {
          const url = new URL(urlValue);
          if (!label || label.length > 24 || urlValue.length > 500 || url.protocol !== 'https:' || url.username || url.password) {
            throw new Error('invalid');
          }
        } catch {
          res.status(400).json({ error: 'Chaque lien doit avoir un nom court et une URL HTTPS valide.' });
          return;
        }
        links.push({ label, url: urlValue });
      }
      updates.profileLinks = links;
    }

    if ('profileSkills' in input) {
      if (!Array.isArray(input.profileSkills) || input.profileSkills.length > 12) {
        res.status(400).json({ error: 'Ajoutez au maximum douze compétences.' });
        return;
      }
      const skills: string[] = [];
      const seen = new Set<string>();
      for (const value of input.profileSkills) {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 32) {
          res.status(400).json({ error: 'Chaque compétence doit contenir de 1 à 32 caractères.' });
          return;
        }
        const skill = value.trim();
        const key = skill.toLocaleLowerCase();
        if (!seen.has(key)) {
          skills.push(skill);
          seen.add(key);
        }
      }
      updates.profileSkills = skills;
    }

    if (Object.keys(input).some((key) => !['username', 'displayName', 'bio', 'countryCode', 'bannerUrl', 'creatorCategory', 'profileLinks', 'profileSkills'].includes(key))) {
      res.status(400).json({ error: 'Le profil contient un champ non modifiable.' });
      return;
    }

    const profile = await updateUserProfile(req.authUserId!, updates);
    res.json({ profile });
  } catch (error) {
    // A username conflict is an input error, not a reason to lose the session.
    const cause = error as { code?: string; cause?: { code?: string } };
    if (cause?.code === '23505' || cause?.cause?.code === '23505') {
      res.status(409).json({ error: 'Ce nom d’utilisateur est déjà utilisé.' });
      return;
    }
    next(error);
  }
});

app.use('/api/social', requireAuthenticatedUser, socialRouter);
app.use('/api/generate-post', generatePostRouter);
app.use('/api/generate-image', requireAuthenticatedUser, generateImageRouter);
app.use('/api/generate-reply', requireAuthenticatedUser, generateReplyRouter);
app.use('/api/ai-video-scripts', requireAuthenticatedUser, aiVideoScriptsRouter);
app.use('/api/creator-videos', requireAuthenticatedUser, creatorVideosRouter);
app.use('/api/upload', requireAuthenticatedUser, uploadApiRouter);
app.use('/uploads', (req, _res, next) => {
  // Uploaded previews are private until attached to visible content.
  if (clerkConfigured) req.authUserId = getAuth(req).userId ?? undefined;
  next();
}, uploadedMediaRouter);
app.use('/api/ai', aiRouter);
app.use('/api/shopify', shopifyRouter);
app.use('/api/preferences', requireAuthenticatedUser, preferencesRouter);
app.use('/api/subscriptions', requireAuthenticatedUser, subscriptionsRouter);
app.use('/api/creator-subscriptions', requireAuthenticatedUser, creatorSubscriptionsRouter);
app.use('/api/stores', requireAuthenticatedUser, storesRouter);
app.use('/api/sandbox-commerce', requireAuthenticatedUser, sandboxCommerceRouter);
app.use('/api/admin', requireAuthenticatedUser, adminRouter);

if (isProduction) {
  const distPath = resolve(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(resolve(distPath, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
} else {
  const vite = await createViteServer({
    configFile: resolve(process.cwd(), 'vite.config.ts'),
    appType: 'custom',
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
    },
  });

  app.use(vite.middlewares);
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }

    void (async () => {
      const template = await readFile(resolve(process.cwd(), 'index.html'), 'utf8');
      const html = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).type('html').send(html);
    })().catch((error: unknown) => {
      if (error instanceof Error) vite.ssrFixStacktrace(error);
      next(error);
    });
  });
}

app.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next;
  const parserError = error && typeof error === 'object'
    ? error as { type?: unknown; status?: unknown }
    : {};
  if (req.method === 'POST' && req.path === '/api/social/posts' && parserError.type === 'entity.too.large') {
    console.warn('[social.post] JSON request rejected as oversized', {
      contentLength: req.get('content-length') ?? 'unknown',
      configuredLimit: '32kb',
    });
    res.status(413).json({
      error: 'La demande de publication est trop volumineuse. Importez le fichier avec le bouton prévu; n’envoyez pas son contenu en Base64.',
    });
    return;
  }
  console.error('Request failed:', error instanceof Error ? error.message : 'Unknown server error');
  if (res.headersSent) return;
  res.status(500).json({ error: 'The request could not be completed.' });
});

await ensureProfileExperienceSchema();
await ensureCreatorSubscriptionsSchema();
await ensureStoreConnectorsSchema();
const seededVideos=await seedDemoVideosIfNeeded();
if(seededVideos)console.log(`Ensured ${seededVideos} public demo videos.`);

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`NEXORA server listening on port ${port}`);
});
