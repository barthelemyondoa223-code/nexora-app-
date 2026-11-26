import { Router } from 'express';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';
import { fileTypeFromBuffer } from 'file-type';
import { googleAiFailure } from './googleAiErrors.js';

export const IMAGE_GENERATION_MODEL = 'gemini-3.1-flash-image';
const maxImageBytes = 15 * 1024 * 1024;
const supportedImageTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface GeneratedPostImage {
  imageBase64: string;
  mimeType: string;
}

class ImageGenerationFailure extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function extractGeneratedImage(
  result: Pick<GenerateContentResponse, 'candidates' | 'promptFeedback'>,
): Promise<GeneratedPostImage> {
  if (result.promptFeedback?.blockReason || result.candidates?.some(candidate =>
    /SAFETY|PROHIBITED|BLOCKLIST|RECITATION/.test(candidate.finishReason ?? ''),
  )) {
    throw new ImageGenerationFailure(422, 'Google n’a pas pu générer cette image selon ses règles de sécurité. Essayez une autre description.');
  }
  // Thought images are intermediate work, not the final output.
  const image = result.candidates?.flatMap(candidate => candidate.content?.parts ?? [])
    .find(part => !part.thought && supportedImageTypes.has(part.inlineData?.mimeType ?? '') && part.inlineData?.data)
    ?.inlineData;
  if (!image?.data || !image.mimeType) {
    throw new ImageGenerationFailure(502, 'Google n’a renvoyé aucune image. Essayez une description plus précise.');
  }
  if (image.data.length > Math.ceil(maxImageBytes / 3) * 4) {
    throw new ImageGenerationFailure(502, 'L’image générée dépasse la taille maximale de 15 Mo. Essayez une autre description.');
  }
  const bytes = Buffer.from(image.data, 'base64');
  const detected = await fileTypeFromBuffer(bytes).catch(() => undefined);
  if (!bytes.length || bytes.length > maxImageBytes || bytes.toString('base64') !== image.data ||
      !detected || detected.mime !== image.mimeType || !supportedImageTypes.has(detected.mime)) {
    throw new ImageGenerationFailure(502, 'L’image reçue de Google est invalide. Veuillez réessayer.');
  }
  return { imageBase64: image.data, mimeType: detected.mime };
}

export async function generateGoogleImage(prompt: string): Promise<GeneratedPostImage> {
  const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY! });
  const result = await ai.models.generateContent({
    model: IMAGE_GENERATION_MODEL,
    contents: `Crée une seule image de couverture pour une publication sur un réseau social, à partir de cette description :\n${prompt}`,
    config: {
      responseModalities: ['TEXT', 'IMAGE'],
      imageConfig: { aspectRatio: '1:1', imageSize: '1K' },
      httpOptions: { timeout: 90_000, retryOptions: { attempts: 1 } },
    },
  });
  return extractGeneratedImage(result);
}

export function imageGenerationFailure(error: unknown) {
  if (error instanceof ImageGenerationFailure) return { status: error.status, message: error.message };
  return googleAiFailure(error);
}

// Isolated instances allow tests to exercise quotas and failures without a paid Google request.
export function createGenerateImageRouter(options: {
  generate?: (prompt: string) => Promise<GeneratedPostImage>;
  isConfigured?: () => boolean;
  now?: () => number;
} = {}) {
  const router = Router();
  const generate = options.generate ?? generateGoogleImage;
  const isConfigured = options.isConfigured ?? (() => Boolean(process.env.GOOGLE_API_KEY?.trim()));
  const now = options.now ?? Date.now;
  const recent = new Map<string, number[]>();
  const activeUsers = new Set<string>();

  router.post('/', (req, res, next) => {
    void (async () => {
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
      if (!isConfigured()) {
        res.status(503).json({ error: 'La génération d’images n’est pas configurée. Ajoutez GOOGLE_API_KEY dans les Secrets Replit.' });
        return;
      }
      if (activeUsers.has(userId)) {
        res.set('Retry-After', '10').status(429).json({ error: 'Une image est déjà en cours de génération pour votre compte. Patientez quelques instants.' });
        return;
      }
      if (activeUsers.size >= 4) {
        res.set('Retry-After', '10').status(503).json({ error: 'Le service de génération d’images est très demandé. Réessayez dans quelques instants.' });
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
      activeUsers.add(userId);
      try {
        const image = await generate(prompt);
        res.json(image);
      } catch (error) {
        const failure = imageGenerationFailure(error);
        if (failure.status === 429) res.set('Retry-After', '60');
        res.status(failure.status).json({ error: failure.message });
      } finally {
        activeUsers.delete(userId);
      }
    })().catch(next);
  });
  return router;
}

export default createGenerateImageRouter();
