import { buildPollinationsImageUrl } from '../../server/generateImage';

// Controlled provider response using the same URL builder as production.
// Test-only: neither Pollinations nor a paid Google generation is invoked.
export const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=';
export const imageBytes = Buffer.from(pngBase64, 'base64');
export const prompt = 'Une collection de céramiques lumineuses';
export const generatedImageUrl = buildPollinationsImageUrl(prompt, 42);
export const originalImageUrl = 'https://media.example.test/original.png';
export const originalVideoUrl = 'https://media.example.test/original.mp4';
export const quotaMessage = 'Limite de génération d’images atteinte (3 par minute). Veuillez patienter avant de réessayer.';

export const controlledImage = { imageUrl: generatedImageUrl, provider: 'pollinations' };
