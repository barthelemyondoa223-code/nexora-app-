export async function generatePostText(idea: string): Promise<string> {
  const response = await fetch('/api/generate-post', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ idea }),
  });
  const payload = await response.json().catch(() => null) as { text?: string; error?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.error || 'La génération de texte ne peut pas répondre pour le moment.');
  }
  if (typeof payload?.text !== 'string' || !payload.text.trim()) {
    throw new Error('Google AI n’a pas retourné de texte. Réessayez.');
  }
  return payload.text.trim();
}
