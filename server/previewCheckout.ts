import type { RequestHandler } from 'express';

export const previewCheckoutGuard: RequestHandler = (_req, res, next) => {
  if (process.env.NODE_ENV !== 'production') {
    res.status(403).json({ error: 'Paiement désactivé dans l’aperçu de développement. Aucun checkout réel ne peut être ouvert.', code: 'preview_payment_disabled' });
    return;
  }
  next();
};
