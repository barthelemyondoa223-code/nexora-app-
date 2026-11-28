// Controlled Openverse-style response: neither a paid Google call nor an
// external image search is made by the browser test.
export const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=';
export const imageBytes = Buffer.from(pngBase64, 'base64');
export const prompt = 'Une collection de céramiques lumineuses';
export const generatedImageDataUrl = `data:image/png;base64,${pngBase64}`;
export const uploadedImageUrl = '/uploads/00000000-0000-4000-8000-000000000000.png';
export const originalImageUrl = 'https://media.example.test/original.png';
export const originalVideoUrl = 'https://media.example.test/original.mp4';

export const controlledImage = {
  imageDataUrl: generatedImageDataUrl,
  mimeType: 'image/png',
  provider: 'openverse-search',
  fallbackLabel: 'Image générée par recherche intelligente',
};
