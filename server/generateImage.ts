import { GoogleGenAI } from '@google/genai';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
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
type SearchOpenverse = (query: string) => Promise<GeneratedImageData>;
type SearchPixabay = (query: string, apiKey: string) => Promise<GeneratedImageData>;
type DownloadImage = (imageUrl: string) => Promise<GeneratedImageData>;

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

export function getPixabayApiKey(env: NodeJS.ProcessEnv = process.env) {
  return env.PIXABAY_API_KEY?.trim();
}

function isPublicIp(address: string) {
  const version = isIP(address);
  if (version === 4) {
    const [a, b, c] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113));
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    return /^[23]/.test(normalized) && !normalized.startsWith('2001:db8:');
  }
  return false;
}

async function isPublicImageHost(hostname: string) {
  if (hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) return false;
  if (isIP(hostname)) return isPublicIp(hostname);
  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    return addresses.length > 0 && addresses.every(({ address }) => isPublicIp(address));
  } catch {
    return false;
  }
}

async function downloadSearchImage(imageUrl: string): Promise<GeneratedImageData> {
  const parsedImageUrl = new URL(imageUrl);
  if (parsedImageUrl.protocol !== 'https:' || parsedImageUrl.username || parsedImageUrl.password ||
      (parsedImageUrl.port && parsedImageUrl.port !== '443') ||
      !(await isPublicImageHost(parsedImageUrl.hostname))) {
    throw new Error('Image provider returned an unsafe image URL.');
  }
  const imageResponse = await fetch(parsedImageUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!imageResponse.ok) throw new Error('Image download failed.');
  const mimeType = imageResponse.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  const contentLength = Number(imageResponse.headers.get('content-length'));
  if (!mimeType || !['image/jpeg', 'image/png'].includes(mimeType) ||
      (Number.isFinite(contentLength) && contentLength > maxImageBytes)) {
    throw new Error('Image format or size is not supported.');
  }
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  if (!bytes.length || bytes.length > maxImageBytes) throw new Error('Image is too large.');
  return { imageBase64: bytes.toString('base64'), mimeType };
}

async function searchOpenverseImage(query: string, downloadImage: DownloadImage): Promise<GeneratedImageData> {
  const endpoint = new URL('https://api.openverse.org/v1/images/');
  endpoint.searchParams.set('q', query);
  endpoint.searchParams.set('page_size', '3');
  endpoint.searchParams.set('license', 'cc0,pdm');
  endpoint.searchParams.set('extension', 'jpg,png');
  endpoint.searchParams.set('mature', 'false');
  const searchResponse = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!searchResponse.ok) throw new Error('Openverse search failed.');

  const payload = await searchResponse.json() as {
    results?: Array<{ url?: unknown; thumbnail?: unknown; license?: unknown }>;
  };
  for (const result of payload.results ?? []) {
    if ((result.license !== 'cc0' && result.license !== 'pdm') ||
        (typeof result.thumbnail !== 'string' && typeof result.url !== 'string')) continue;
    try {
      return await downloadImage(typeof result.thumbnail === 'string' ? result.thumbnail : result.url as string);
    } catch {
      // Try the next public-domain result before falling back to another provider.
    }
  }
  throw new Error('Openverse returned no usable public-domain image.');
}

async function searchPixabayImage(query: string, apiKey: string, downloadImage: DownloadImage): Promise<GeneratedImageData> {
  const endpoint = new URL('https://pixabay.com/api/');
  endpoint.searchParams.set('key', apiKey);
  endpoint.searchParams.set('q', query);
  endpoint.searchParams.set('image_type', 'photo');
  endpoint.searchParams.set('safesearch', 'true');
  endpoint.searchParams.set('per_page', '3');
  const searchResponse = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!searchResponse.ok) throw new Error('Pixabay search failed.');

  const payload = await searchResponse.json() as {
    hits?: Array<{ webformatURL?: unknown; largeImageURL?: unknown }>;
  };
  const imageUrl = payload.hits?.[0]?.webformatURL ?? payload.hits?.[0]?.largeImageURL;
  if (typeof imageUrl !== 'string') throw new Error('Pixabay returned no image.');
  const parsedImageUrl = new URL(imageUrl);
  if (parsedImageUrl.hostname !== 'cdn.pixabay.com') {
    throw new Error('Pixabay returned an unexpected image host.');
  }
  return downloadImage(parsedImageUrl.toString());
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
  getPixabayApiKey?: () => string | undefined;
  generateImage?: GenerateImage;
  searchOpenverse?: SearchOpenverse;
  searchPixabay?: SearchPixabay;
  downloadImage?: DownloadImage;
} = {}) {
  const router = Router();
  const now = options.now ?? Date.now;
  const getApiKey = options.getApiKey ?? (() => getGeminiImageApiKey());
  const getPixabayApiKeyFromEnv = options.getPixabayApiKey ?? (() => getPixabayApiKey());
  const generateImage = options.generateImage ?? generateGeminiImage;
  const downloadImage = options.downloadImage ?? downloadSearchImage;
  const searchOpenverse = options.searchOpenverse ?? ((query: string) => searchOpenverseImage(query, downloadImage));
  const searchPixabay = options.searchPixabay ?? ((query: string, apiKey: string) =>
    searchPixabayImage(query, apiKey, downloadImage));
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
        console.warn('[generate-image] Gemini unavailable; trying Openverse fallback.', failure.status);
      }
    }

    const query = buildImageSearchQuery(prompt);
    try {
      const result = imageDataUrl(await searchOpenverse(query));
      res.json({
        ...result,
        provider: 'openverse-search',
        fallbackLabel: 'Image générée par recherche intelligente',
      });
      return;
    } catch {
      console.warn('[generate-image] Openverse unavailable; trying Pixabay or local visual fallback.');
    }

    const pixabayApiKey = getPixabayApiKeyFromEnv();
    if (pixabayApiKey) {
      try {
        const result = imageDataUrl(await searchPixabay(query, pixabayApiKey));
        res.json({
          ...result,
          provider: 'pixabay-search',
          fallbackLabel: 'Image trouvée via Pixabay',
        });
        return;
      } catch {
        console.warn('[generate-image] Pixabay unavailable; using local visual fallback.');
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
