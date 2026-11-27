export interface GeneratedPostImage {
  imageDataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
}

export interface UploadedGeneratedImage {
  url: string;
  mimeType: 'image/png' | 'image/jpeg';
  sizeBytes: number;
}

const generatedImagePattern = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/;
const uploadedImagePattern = /^\/uploads\/[0-9a-f-]{36}\.(?:png|jpg)$/i;

export async function generatePostImage(prompt: string, signal?: AbortSignal): Promise<GeneratedPostImage> {
  const trimmedPrompt = prompt.trim();
  if (trimmedPrompt.length < 3 || trimmedPrompt.length > 1000) {
    throw new Error('Décrivez l’image en 3 à 1 000 caractères.');
  }
  const response = await fetch('/api/generate-image', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: trimmedPrompt }),
    signal,
  });
  const payload = await response.json().catch(() => null) as {
    imageDataUrl?: unknown;
    mimeType?: unknown;
    error?: unknown;
  } | null;
  if (!response.ok) {
    throw new Error(typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'La génération Google Gemini a échoué. Veuillez réessayer dans quelques instants.');
  }
  if (typeof payload?.imageDataUrl !== 'string' || payload.imageDataUrl.length > 21_000_000 ||
      typeof payload.mimeType !== 'string') {
    throw new Error('Google Gemini n’a pas retourné une image exploitable. Réessayez.');
  }
  const match = generatedImagePattern.exec(payload.imageDataUrl);
  if (!match || match[1] !== payload.mimeType) {
    throw new Error('Google Gemini a retourné un format d’image invalide. Réessayez.');
  }
  return { imageDataUrl: payload.imageDataUrl, mimeType: match[1] as GeneratedPostImage['mimeType'] };
}

export async function uploadGeneratedPostImage(image: GeneratedPostImage, signal?: AbortSignal): Promise<UploadedGeneratedImage> {
  const match = generatedImagePattern.exec(image.imageDataUrl);
  if (!match || match[1] !== image.mimeType) {
    throw new Error('L’image générée est invalide. Relancez la génération.');
  }
  const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  const extension = image.mimeType === 'image/jpeg' ? 'jpg' : 'png';
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: image.mimeType }), `nexora-generated.${extension}`);
  const response = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    body: form,
    signal,
  });
  const payload = await response.json().catch(() => null) as {
    url?: unknown;
    mimeType?: unknown;
    sizeBytes?: unknown;
    error?: unknown;
  } | null;
  if (!response.ok) {
    throw new Error(typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'L’image générée n’a pas pu être enregistrée. Réessayez.');
  }
  if (typeof payload?.url !== 'string' || !uploadedImagePattern.test(payload.url) ||
      payload.mimeType !== image.mimeType || typeof payload.sizeBytes !== 'number') {
    throw new Error('Le serveur n’a pas retourné un fichier image enregistré valide.');
  }
  return {
    url: payload.url,
    mimeType: image.mimeType,
    sizeBytes: payload.sizeBytes,
  };
}
