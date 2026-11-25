import { normalizeHashtag } from '../../shared/hashtags.js';

export interface GeneratedPostText {
  text: string;
  hashtags: string[];
}

export async function generatePostText(idea: string): Promise<GeneratedPostText> {
  const response = await fetch('/api/generate-post', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ idea }),
  });
  const payload = await response.json().catch(() => null) as { text?: string; hashtags?: unknown; error?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.error || 'La génération de texte ne peut pas répondre pour le moment.');
  }
  if (typeof payload?.text !== 'string' || !payload.text.trim()) {
    throw new Error('Google AI n’a pas retourné de texte. Réessayez.');
  }
  const uniqueHashtags = new Map<string, string>();
  if (Array.isArray(payload.hashtags)) {
    for (const value of payload.hashtags) {
      const tag = normalizeHashtag(value);
      if (tag && !uniqueHashtags.has(tag.toLocaleLowerCase())) uniqueHashtags.set(tag.toLocaleLowerCase(), tag);
      if (uniqueHashtags.size >= 12) break;
    }
  }
  const hashtags = [...uniqueHashtags.values()];
  return { text: payload.text.trim(), hashtags };
}
