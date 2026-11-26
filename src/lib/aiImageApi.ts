export interface GeneratedPostImage {
  imageUrl: string;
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
  const payload = await response.json().catch(() => null) as { imageUrl?: unknown; error?: unknown } | null;
  if (!response.ok) {
    throw new Error(typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'La préparation de l’image a échoué. Veuillez réessayer dans quelques instants.');
  }
  try {
    if (typeof payload?.imageUrl !== 'string' || payload.imageUrl.length > 2048) throw new Error();
    const url = new URL(payload.imageUrl);
    if (url.origin !== 'https://image.pollinations.ai' || !url.pathname.startsWith('/prompt/') ||
        url.username || url.password || url.hash || url.searchParams.get('width') !== '1024' ||
        url.searchParams.get('height') !== '1024' || url.searchParams.get('nologo') !== 'true') throw new Error();
    return { imageUrl: payload.imageUrl };
  } catch {
    throw new Error('Le serveur n’a pas retourné de lien Pollinations valide. Veuillez réessayer.');
  }
}
