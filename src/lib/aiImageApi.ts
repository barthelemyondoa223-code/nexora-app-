export interface GeneratedPostImage {
  dataUrl: string;
  file: File;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
}

export interface UploadedGeneratedImage {
  url: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  sizeBytes: number;
}

const supportedImageTypes = ['image/png', 'image/jpeg', 'image/webp'] as const;
type SupportedImageType = (typeof supportedImageTypes)[number];

function isSupportedImageType(value: unknown): value is SupportedImageType {
  return typeof value === 'string' && supportedImageTypes.includes(value as SupportedImageType);
}

function readError(response: Response, payload: { error?: unknown } | null, fallback: string) {
  if (response.status === 429) {
    return typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'Le quota de génération est atteint. Réessayez plus tard.';
  }
  if (response.status === 503) {
    return typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'La génération d’images est temporairement indisponible. Réessayez plus tard.';
  }
  return typeof payload?.error === 'string' && payload.error.trim() ? payload.error : fallback;
}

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
    imageBase64?: unknown;
    mimeType?: unknown;
    error?: unknown;
  } | null;

  if (!response.ok) {
    throw new Error(readError(response, payload, 'La génération de l’image n’a pas abouti. Vérifiez votre connexion puis réessayez.'));
  }
  if (typeof payload?.imageBase64 !== 'string' || !payload.imageBase64.trim() || !isSupportedImageType(payload.mimeType)) {
    throw new Error('La réponse de génération est incomplète. Vous pouvez relancer la génération.');
  }

  const base64 = payload.imageBase64.replace(/^data:[^,]+,/, '').replace(/\s/g, '');
  if (base64.length > Math.ceil(15 * 1024 * 1024 / 3) * 4) {
    throw new Error('L’image reçue dépasse la taille maximale de 15 Mo.');
  }
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw new Error('L’image reçue est illisible. Vous pouvez relancer la génération.');
  }

  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error('L’image reçue est illisible. Vous pouvez relancer la génération.');
  }
  if (!binary.length) throw new Error('Aucune image n’a été retournée. Vous pouvez relancer la génération.');

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const mimeType = payload.mimeType;
  const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
  const file = new File([bytes], `nexora-image.${extension}`, { type: mimeType });

  return {
    dataUrl: `data:${mimeType};base64,${base64}`,
    file,
    mimeType,
  };
}

export async function uploadGeneratedImage(file: File, signal?: AbortSignal): Promise<UploadedGeneratedImage> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    body: formData,
    signal,
  });
  const payload = await response.json().catch(() => null) as {
    url?: unknown;
    mimeType?: unknown;
    sizeBytes?: unknown;
    error?: unknown;
  } | null;

  if (!response.ok) {
    const message = typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : response.status === 413
        ? 'Cette image dépasse la taille autorisée. Vous pouvez générer une image plus légère.'
        : 'L’envoi de l’image a échoué. Vérifiez votre connexion puis réessayez.';
    throw new Error(message);
  }
  if (typeof payload?.url !== 'string' || !/^\/uploads\/[0-9a-f-]{36}\.(?:png|jpg|webp)$/i.test(payload.url) || !isSupportedImageType(payload.mimeType)
    || typeof payload.sizeBytes !== 'number' || !Number.isFinite(payload.sizeBytes) || payload.sizeBytes < 1) {
    throw new Error('Le serveur n’a pas confirmé l’envoi de l’image. Réessayez avant de l’ajouter.');
  }

  return { url: payload.url, mimeType: payload.mimeType, sizeBytes: payload.sizeBytes };
}
