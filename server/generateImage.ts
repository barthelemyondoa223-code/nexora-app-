import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { googleAiFailure } from './googleAiErrors.js';

const maxImageBytes = 15 * 1024 * 1024;
const frenchStopWords = new Set([
  'avec', 'dans', 'depuis', 'des', 'pour', 'sans', 'sous', 'sur', 'vers',
  'une', 'un', 'les', 'aux', 'du', 'de', 'la', 'le', 'et', 'ou', 'qui',
  'que', 'est', 'sont', 'mon', 'ma', 'mes', 'son', 'sa', 'ses', 'ce',
  'cet', 'cette', 'ces', 'comme', 'très', 'plus', 'moins', 'image',
]);

interface GeneratedImageData {
  imageBase64: string;
  mimeType: string;
}

type GenerateImage = (prompt: string, apiKey: string) => Promise<GeneratedImageData>;
type SearchImage = (query: string, apiKey: string) => Promise<GeneratedImageData>;

export function buildImageSearchQuery(prompt: string) {
  const terms = prompt
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr-FR')
    .match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const keywords = [...new Set(terms.filter(term => !frenchStopWords.has(term)))].slice(0, 8);
  return (keywords.length ? keywords.join(' ') : terms.slice(0, 8).join(' ')).slice(0, 100) || prompt.trim().slice(0, 100);
}

export function getGeminiImageApiKey(env: NodeJS.ProcessEnv = process.env) {
  return env.GEMINI_API_KEY?.trim() || env.GOOGLE_API_KEY?.trim();
}

async function searchPexelsImage(query: string, apiKey: string): Promise<GeneratedImageData> {
  const endpoint = new URL('https://api.pexels.com/v1/search');
  endpoint.searchParams.set('query', query);
  endpoint.searchParams.set('per_page', '1');
  endpoint.searchParams.set('orientation', 'square');
  const searchResponse = await fetch(endpoint, {
    headers: { Authorization: apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!searchResponse.ok) throw new Error('Pexels search failed.');

  const payload = await searchResponse.json() as {
    photos?: Array<{ src?: { medium?: unknown; large?: unknown } }>;
  };
  const imageUrl = payload.photos?.[0]?.src?.medium ?? payload.photos?.[0]?.src?.large;
  if (typeof imageUrl !== 'string') throw new Error('Pexels returned no image.');

  const parsedImageUrl = new URL(imageUrl);
  if (parsedImageUrl.protocol !== 'https:' || parsedImageUrl.hostname !== 'images.pexels.com') {
    throw new Error('Pexels returned an unexpected image host.');
  }

  const imageResponse = await fetch(parsedImageUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!imageResponse.ok) throw new Error('Pexels image download failed.');
  const mimeType = imageResponse.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  const contentLength = Number(imageResponse.headers.get('content-length'));
  if (!mimeType || !['image/jpeg', 'image/png'].includes(mimeType) ||
      (Number.isFinite(contentLength) && contentLength > maxImageBytes)) {
    throw new Error('Pexels image format or size is not supported.');
  }
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  if (!bytes.length || bytes.length > maxImageBytes) throw new Error('Pexels image is too large.');
  return { imageBase64: bytes.toString('base64'), mimeType };
}

function imageDataUrl(image: GeneratedImageData) {
  const mimeType = image.mimeType.toLowerCase();
  const imageBase64 = image.imageBase64.replace(/\s/g, '');
  if (!['image/png', 'image/jpeg'].includes(mimeType) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64) ||
      imageBase64.length % 4 !== 0) {
    throw new Error('Provider returned an invalid image.');
  }
  const imageBytes = Buffer.from(imageBase64, 'base64');
  if (!imageBytes.length || imageBytes.length > maxImageBytes) throw new Error('Provider image exceeds the size limit.');
  return { imageDataUrl: `data:${mimeType};base64,${imageBytes.toString('base64')}`, mimeType };
}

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
  getPexelsApiKey?: () => string | undefined;
  generateImage?: GenerateImage;
  searchImage?: SearchImage;
} = {}) {
  const router = Router();
  const now = options.now ?? Date.now;
  const getApiKey = options.getApiKey ?? (() => getGeminiImageApiKey());
  const getPexelsApiKey = options.getPexelsApiKey ?? (() => process.env.PEXELS_API_KEY?.trim());
  const generateImage = options.generateImage ?? generateGeminiImage;
  const searchImage = options.searchImage ?? searchPexelsImage;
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

    const apiKey = getApiKey();
    if (apiKey) {
      try {
        const result = imageDataUrl(await generateImage(prompt, apiKey));
        res.json({ ...result, provider: 'gemini-image' });
        return;
      } catch (error) {
        const failure = googleAiFailure(error);
        console.warn('[generate-image] Gemini unavailable; trying search fallback.', failure.status);
      }
    }

    const pexelsApiKey = getPexelsApiKey();
    if (pexelsApiKey) {
      try {
        const result = imageDataUrl(await searchImage(buildImageSearchQuery(prompt), pexelsApiKey));
        res.json({
          ...result,
          provider: 'pexels-search',
          fallbackLabel: 'Image générée par recherche intelligente',
        });
        return;
      } catch {
        console.warn('[generate-image] Pexels search unavailable; using local visual fallback.');
      }
    }

    res.json({
      provider: 'css-gradient',
      fallbackLabel: 'Visuel de secours créé localement',
    });
  });
  return router;
}

export default createGenerateImageRouter();
