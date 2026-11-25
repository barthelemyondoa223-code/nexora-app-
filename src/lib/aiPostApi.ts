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
  const hashtags = Array.isArray(payload.hashtags)
    ? payload.hashtags.filter((tag): tag is string => typeof tag === 'string' && /^[\p{L}\p{N}_]{1,40}$/u.test(tag)).slice(0, 12)
    : [];
  return { text: payload.text.trim(), hashtags };
}
