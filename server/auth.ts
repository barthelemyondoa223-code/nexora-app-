import { getAuth } from '@clerk/express';
import type { RequestHandler } from 'express';
import { eq } from 'drizzle-orm';
import { db } from './db.js';
import { userProfiles, type UserProfile } from '../shared/schema.js';

declare module 'express-serve-static-core' {
  interface Request {
    authUserId?: string;
  }
}

export const clerkConfigured = Boolean(
  process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY,
);

export const requireAuthenticatedUser: RequestHandler = (req, res, next) => {
  if (!clerkConfigured) {
    res.status(503).json({ error: 'Authentication is not configured.' });
    return;
  }

  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: 'Authentication is required.' });
    return;
  }

  req.authUserId = userId;
  next();
};

export function requireRole(...allowedRoles: UserProfile['role'][]): RequestHandler {
  return async (req, res, next) => {
    if (!req.authUserId) {
      res.status(401).json({ error: 'Authentication is required.' });
      return;
    }

    try {
      const [profile] = await db
        .select({ role: userProfiles.role })
        .from(userProfiles)
        .where(eq(userProfiles.clerkUserId, req.authUserId))
        .limit(1);

      if (!profile || !allowedRoles.includes(profile.role)) {
        res.status(403).json({ error: 'This action is not allowed for your account.' });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
