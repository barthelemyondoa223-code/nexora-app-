import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { googleAiFailure } from './googleAiErrors.js';

const maxImageBytes = 15 * 1024 * 1024;

interface GeneratedImageData {
  imageBase64: string;
  mimeType: string;
}

type GenerateImage = (prompt: string, apiKey: string) => Promise<GeneratedImageData>;

async function generateGeminiImage(prompt: string, apiKey: string): Promise<GeneratedImageData> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.interactions.create({
    model: 'gemini-3-pro-image',
    input: prompt,
    response_modalities: ['image'],
    store: false,
    system_instruction: 'Génère une image fidèle au sujet décrit. Ne remplace pas le sujet principal par un autre et n’ajoute pas d’élément principal non demandé.',
  });
  const image = response.steps
    .filter(step => step.type === 'model_output')
    .flatMap(step => step.content ?? [])
    .find(content => content.type === 'image');
  if (!image?.data) {
    throw new Error('Gemini n’a pas retourné d’image exploitable.');
  }
  return {
    imageBase64: image.data,
    mimeType: image.mime_type || 'image/png',
  };
}

export function createGenerateImageRouter(options: {
  now?: () => number;
  getApiKey?: () => string | undefined;
  generateImage?: GenerateImage;
} = {}) {
  const router = Router();
  const now = options.now ?? Date.now;
  const getApiKey = options.getApiKey ?? (() => process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim());
  const generateImage = options.generateImage ?? generateGeminiImage;
  const recent = new Map<string, number[]>();

  router.post('/', async (req, res) => {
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
    const apiKey = getApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'GEMINI_API_KEY n’est pas configurée. Ajoutez ce Secret dans Replit pour générer des images avec Google Gemini.' });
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

    try {
      const result = await generateImage(prompt, apiKey);
      const mimeType = result.mimeType.toLowerCase();
      const imageBase64 = result.imageBase64.replace(/\s/g, '');
      if (!['image/png', 'image/jpeg'].includes(mimeType) ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64) ||
          imageBase64.length % 4 !== 0) {
        throw new Error('Google Gemini a retourné un format d’image invalide.');
      }
      const imageBytes = Buffer.from(imageBase64, 'base64');
      if (!imageBytes.length || imageBytes.length > maxImageBytes) {
        res.status(413).json({ error: 'L’image générée dépasse la limite d’import de 15 Mo. Réessayez avec une demande plus simple.' });
        return;
      }
      res.json({
        imageDataUrl: `data:${mimeType};base64,${imageBytes.toString('base64')}`,
        mimeType,
        provider: 'gemini-image',
      });
    } catch (error) {
      const failure = googleAiFailure(error);
      res.status(failure.status).json({ error: failure.message });
    }
  });
  return router;
}

export default createGenerateImageRouter();
