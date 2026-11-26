import { randomInt } from 'node:crypto';
import { Router } from 'express';

export function buildPollinationsImageUrl(prompt: string, seed: number) {
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
}

export function createGenerateImageRouter(options: { now?: () => number; seed?: () => number } = {}) {
  const router = Router();
  const now = options.now ?? Date.now;
  const seed = options.seed ?? (() => randomInt(1_000_000_000));
  const recent = new Map<string, number[]>();

  router.post('/', (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    const userId = req.authUserId;
    if (!userId) {
      res.status(401).json({ error: 'Connectez-vous pour générer une image.' });
      return;
    }
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 1000) {
      res.status(400).json({ error: 'Décrivez votre image en 3 à 1 000 caractères.' });
      return;
    }
    let imageUrl: string;
    try {
      imageUrl = buildPollinationsImageUrl(prompt, seed());
    } catch {
      res.status(400).json({ error: 'La description contient un caractère invalide. Veuillez la reformuler.' });
      return;
    }
    // Existing post/media limits also apply to external image URLs.
    if (imageUrl.length > 2048) {
      res.status(400).json({ error: 'La description est trop longue une fois encodée. Raccourcissez-la pour créer un lien image valide.' });
      return;
    }
    const time = now();
    for (const [key, timestamps] of recent) {
      const fresh = timestamps.filter(timestamp => time - timestamp < 60_000);
      if (fresh.length) recent.set(key, fresh);
      else recent.delete(key);
    }
    const attempts = recent.get(userId) ?? [];
    if (attempts.length >= 3) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((attempts[0] + 60_000 - time) / 1000))));
      res.status(429).json({ error: 'Limite de génération d’images atteinte (3 par minute). Veuillez patienter avant de réessayer.' });
      return;
    }
    recent.set(userId, [...attempts, time]);
    // No provider call or credential: the browser loads this URL directly.
    res.json({ imageUrl, provider: 'pollinations' });
  });
  return router;
}

export default createGenerateImageRouter();
