import { Router } from 'express';
import { requireAuthenticatedUser, requireRole } from './auth.js';
import { syncUserProfile } from './profiles.js';

const authRoutes = Router();

authRoutes.get('/api/me', requireAuthenticatedUser, async (req, res, next) => {
  try {
    const profile = await syncUserProfile(req.authUserId!);
    res.json({ profile });
  } catch (error) {
    next(error);
  }
});

authRoutes.get('/api/admin/health', requireAuthenticatedUser, requireRole('admin'), (_req, res) => {
  res.json({ status: 'ok' });
});

export default authRoutes;
