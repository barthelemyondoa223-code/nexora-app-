import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { clerkMiddleware, clerkClient } from '@clerk/express';
import { createServer as createViteServer } from 'vite';
import { pool } from './db.js';
import { clerkConfigured } from './auth.js';
import authRoutes from './authRoutes.js';
import { updateUserProfile } from './profiles.js';

function makeFixtureToken(userId: string, privateKey: string) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsignedToken = [
    encode({ alg: 'RS256', cat: 'cl_B7d4PD111AAA', typ: 'JWT' }),
    encode({
      azp: 'http://localhost',
      exp: now + 300,
      iat: now,
      iss: 'https://auth-fixture.clerk.accounts.dev',
      nbf: now - 1,
      sid: `sess_${randomUUID()}`,
      sub: userId,
    }),
  ].join('.');
  const signer = createSign('RSA-SHA256');
  signer.update(unsignedToken);
  signer.end();
  return `${unsignedToken}.${signer.sign(privateKey, 'base64url')}`;
}

test('public home and sign-in paths serve the frontend and remain registered', async () => {
  const vite = await createViteServer({
    configFile: resolve(process.cwd(), 'vite.config.ts'),
    appType: 'custom',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const app = express();
  const server = createHttpServer(app);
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
    })().catch(next);
  });

  try {
    await new Promise<void>(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
    const address = server.address() as AddressInfo;
    for (const path of ['/', '/sign-in']) {
      const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
      assert.equal(response.status, 200, `${path} should be publicly available`);
      const html = await response.text();
      assert.match(html, /<div id="root">/);
      assert.match(html, /src="\/src\/main\.tsx"/);
    }

    const routes = await readFile(resolve(process.cwd(), 'src/ClerkApp.tsx'), 'utf8');
    const landing = await readFile(resolve(process.cwd(), 'src/pages/Auth.tsx'), 'utf8');
    assert.match(routes, /<Route path="\/sign-in\/\*\?" component={SignInPage} \/>/);
    assert.match(routes, /<Route path="\/" component={HomeRedirect} \/>/);
    assert.match(landing, /href="\/sign-in"/);
  } finally {
    await new Promise<void>((resolveClose, reject) =>
      server.close(error => error ? reject(error) : resolveClose()),
    );
    await vite.close();
  }
});

test('Clerk auth provisions a profile, rejects anonymous calls, and denies member admin access', async (t) => {
  assert.ok(clerkConfigured, 'CLERK_SECRET_KEY and CLERK_PUBLISHABLE_KEY must be configured for this integration check');

  const fixtureId = `auth_fixture_${randomUUID()}`;
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const fixtureToken = makeFixtureToken(fixtureId, privateKey);
  const fixtureClerkUser = {
    id: fixtureId,
    firstName: 'Auth',
    lastName: 'Fixture',
    username: null,
    imageUrl: 'https://images.example.invalid/fixture.png',
    primaryEmailAddress: null,
  } as Awaited<ReturnType<typeof clerkClient.users.getUser>>;

  const users = clerkClient.users;
  t.mock.method(users, 'getUser', async (userId: string) => {
    assert.equal(userId, fixtureId);
    return fixtureClerkUser;
  });

  const app = express();
  app.use(clerkMiddleware({ jwtKey: publicKey }));
  app.use(authRoutes);
  const server = createHttpServer(app);
  await new Promise<void>(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id = $1', [fixtureId]);

    const anonymousProfile = await fetch(`${baseUrl}/api/me`);
    assert.equal(anonymousProfile.status, 401, 'anonymous profile requests must be rejected');

    const anonymousAdmin = await fetch(`${baseUrl}/api/admin/health`);
    assert.equal(anonymousAdmin.status, 401, 'anonymous admin requests must be rejected');

    const signedInProfile = await fetch(`${baseUrl}/api/me`, {
      headers: { Authorization: `Bearer ${fixtureToken}` },
    });
    assert.equal(signedInProfile.status, 200, 'a valid Clerk-signed fixture session should reach profile provisioning');
    const payload = await signedInProfile.json() as {
      profile: { clerkUserId: string; displayName: string; role: string };
    };
    assert.equal(payload.profile.clerkUserId, fixtureId);
    assert.equal(payload.profile.displayName, 'Auth Fixture');
    assert.equal(payload.profile.role, 'member', 'new profiles must not gain admin privileges');

    const storedProfile = await pool.query(
      'SELECT clerk_user_id, display_name, role FROM user_profiles WHERE clerk_user_id = $1',
      [fixtureId],
    );
    assert.deepEqual(storedProfile.rows, [{
      clerk_user_id: fixtureId,
      display_name: 'Auth Fixture',
      role: 'member',
    }]);

    await updateUserProfile(fixtureId, {
      bio: 'Biographie de test persistée',
      bannerUrl: 'https://images.example.invalid/profile-banner.webp',
      profileSkills: ['Montage vidéo', 'Design graphique'],
    });
    const editedProfile = await pool.query(
      'SELECT bio, banner_url, profile_skills FROM user_profiles WHERE clerk_user_id = $1',
      [fixtureId],
    );
    assert.deepEqual(editedProfile.rows, [{
      bio: 'Biographie de test persistée',
      banner_url: 'https://images.example.invalid/profile-banner.webp',
      profile_skills: ['Montage vidéo', 'Design graphique'],
    }]);

    const signedInAdmin = await fetch(`${baseUrl}/api/admin/health`, {
      headers: { Authorization: `Bearer ${fixtureToken}` },
    });
    assert.equal(signedInAdmin.status, 403, 'a signed-in member must not access admin-only APIs');
  } finally {
    await new Promise<void>((resolveClose, reject) =>
      server.close(error => error ? reject(error) : resolveClose()),
    );
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id = $1', [fixtureId]);
  }
});
