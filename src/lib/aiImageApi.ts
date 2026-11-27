export type GeneratedImageProvider = 'gemini-image' | 'openverse-search' | 'pixabay-search' | 'css-gradient';

export interface GeneratedPostImage {
  imageDataUrl: string;
  mimeType: 'image/png' | 'image/jpeg';
  provider: GeneratedImageProvider;
  fallbackLabel?: string;
}

export interface UploadedGeneratedImage {
  url: string;
  mimeType: 'image/png' | 'image/jpeg';
  sizeBytes: number;
}

const generatedImagePattern = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/;
const uploadedImagePattern = /^\/uploads\/[0-9a-f-]{36}\.(?:png|jpg)$/i;

export function createLocalGradientImage(prompt: string, fallbackLabel = 'Visuel de secours créé localement'): GeneratedPostImage {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Le visuel de secours ne peut pas être rendu dans ce navigateur.');

  let hash = 0;
  for (const character of prompt) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  const gradient = context.createLinearGradient(0, 0, 1024, 1024);
  gradient.addColorStop(0, `hsl(${hue} 76% 39%)`);
  gradient.addColorStop(0.52, `hsl(${(hue + 78) % 360} 72% 29%)`);
  gradient.addColorStop(1, `hsl(${(hue + 184) % 360} 68% 16%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1024, 1024);

  const glow = context.createRadialGradient(260, 250, 12, 260, 250, 560);
  glow.addColorStop(0, 'rgba(255,255,255,.24)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 1024, 1024);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'rgba(255,255,255,.76)';
  context.font = '700 19px system-ui, sans-serif';
  context.fillText('NEXORA · VISUEL IA', 512, 350);

  context.font = '700 44px system-ui, sans-serif';
  context.fillStyle = '#ffffff';
  context.shadowColor = 'rgba(0,0,0,.35)';
  context.shadowBlur = 18;
  const lines: string[] = [];
  let line = '';
  for (const word of prompt.trim().split(/\s+/u).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > 820) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  const visibleLines = lines.slice(0, 6);
  if (lines.length > visibleLines.length) {
    visibleLines[visibleLines.length - 1] = `${visibleLines[visibleLines.length - 1].slice(0, 27).trim()}…`;
  }
  const lineHeight = 64;
  const startY = 512 - ((visibleLines.length - 1) * lineHeight) / 2;
  visibleLines.forEach((text, index) => context.fillText(text, 512, startY + index * lineHeight, 850));
  context.shadowBlur = 0;

  return {
    imageDataUrl: canvas.toDataURL('image/png'),
    mimeType: 'image/png',
    provider: 'css-gradient',
    fallbackLabel,
  };
}

export async function generatePostImage(prompt: string, signal?: AbortSignal): Promise<GeneratedPostImage> {
  const trimmedPrompt = prompt.trim();
  if (trimmedPrompt.length < 3 || trimmedPrompt.length > 1000) {
    throw new Error('Décrivez l’image en 3 à 1 000 caractères.');
  }
  let response: Response;
  const requestController = new AbortController();
  const abortFromCaller = () => requestController.abort();
  if (signal?.aborted) requestController.abort();
  else signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => requestController.abort(), 45_000);
  try {
    response = await fetch('/api/generate-image', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: trimmedPrompt }),
      signal: requestController.signal,
    });
  } catch (failure) {
    if (signal?.aborted) throw failure;
    return createLocalGradientImage(trimmedPrompt);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortFromCaller);
  }
  const payload = await response.json().catch(() => null) as {
    imageDataUrl?: unknown;
    mimeType?: unknown;
    provider?: unknown;
    fallbackLabel?: unknown;
    error?: unknown;
  } | null;
  if (response.status === 401 || response.status === 400) {
    throw new Error(typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'La demande d’image ne peut pas être traitée.');
  }
  if (!response.ok) return createLocalGradientImage(trimmedPrompt);
  if (payload?.provider === 'css-gradient') {
    return createLocalGradientImage(
      trimmedPrompt,
      typeof payload.fallbackLabel === 'string' ? payload.fallbackLabel : 'Visuel de secours créé localement',
    );
  }
  if (typeof payload?.imageDataUrl !== 'string' || payload.imageDataUrl.length > 21_000_000 ||
      typeof payload.mimeType !== 'string' ||
      (payload.provider !== 'gemini-image' &&
        payload.provider !== 'openverse-search' &&
        payload.provider !== 'pixabay-search')) {
    return createLocalGradientImage(trimmedPrompt);
  }
  const match = generatedImagePattern.exec(payload.imageDataUrl);
  if (!match || match[1] !== payload.mimeType) return createLocalGradientImage(trimmedPrompt);
  return {
    imageDataUrl: payload.imageDataUrl,
    mimeType: match[1] as GeneratedPostImage['mimeType'],
    provider: payload.provider,
    fallbackLabel: typeof payload.fallbackLabel === 'string' ? payload.fallbackLabel : undefined,
  };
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
