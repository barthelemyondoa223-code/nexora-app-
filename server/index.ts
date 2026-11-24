import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import express from 'express';
import { clerkMiddleware } from '@clerk/express';
import { publishableKeyFromHost } from '@clerk/shared/keys';
import { createServer as createViteServer } from 'vite';
import { pool } from './db.js';
import { clerkConfigured, requireAuthenticatedUser, requireRole } from './auth.js';
import { syncUserProfile, updateUserProfile } from './profiles.js';
import socialRouter from './social.js';
import aiRouter from './ai.js';
import creatorVideosRouter from './creatorVideos.js';
import shopifyRouter from './shopify.js';
import preferencesRouter from './preferences.js';
import adminRouter from './admin.js';
import subscriptionsRouter from './subscriptions.js';
import storesRouter from './stores.js';
import sandboxCommerceRouter from './sandboxCommerce.js';
import { uploadApiRouter, uploadedMediaRouter } from './uploads.js';
import { seedDemoVideosIfNeeded } from './demoVideosSeed.js';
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

app.get('/api/me', requireAuthenticatedUser, async (req, res, next) => {
  try {
    const profile = await syncUserProfile(req.authUserId!);
    res.json({ profile });
  } catch (error) {
    next(error);
  }
});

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

    if (Object.keys(input).some((key) => !['username', 'displayName', 'bio', 'countryCode'].includes(key))) {
      res.status(400).json({ error: 'Only username, displayName, bio, and countryCode can be updated.' });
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

// Keep a reusable role guard in the API layer; client-side visibility is not authorization.
app.get('/api/admin/health', requireAuthenticatedUser, requireRole('admin'), (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/social', requireAuthenticatedUser, socialRouter);
app.use('/api/creator-videos', requireAuthenticatedUser, creatorVideosRouter);
app.use('/api/upload', requireAuthenticatedUser, uploadApiRouter);
app.use('/uploads', uploadedMediaRouter);
app.use('/api/ai', aiRouter);
app.use('/api/shopify', shopifyRouter);
app.use('/api/preferences', requireAuthenticatedUser, preferencesRouter);
app.use('/api/subscriptions', requireAuthenticatedUser, subscriptionsRouter);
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

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next;
  console.error('Request failed:', error instanceof Error ? error.message : 'Unknown server error');
  if (res.headersSent) return;
  res.status(500).json({ error: 'The request could not be completed.' });
});

const seededVideos=await seedDemoVideosIfNeeded();
if(seededVideos)console.log(`Ensured ${seededVideos} public demo videos.`);

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`NEXORA server listening on port ${port}`);
});
