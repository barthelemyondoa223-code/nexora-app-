export type ReplyTone = 'professional' | 'friendly' | 'short';

export interface ReplySuggestion {
  tone: ReplyTone;
  label: string;
  text: string;
}

export class AiReplyApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AiReplyApiError';
    this.status = status;
  }
}

const expectedTones = new Set<ReplyTone>(['professional', 'friendly', 'short']);

function isSuggestion(value: unknown): value is ReplySuggestion {
  if (!value || typeof value !== 'object') return false;
  const suggestion = value as Partial<ReplySuggestion>;
  return typeof suggestion.tone === 'string'
    && expectedTones.has(suggestion.tone as ReplyTone)
    && typeof suggestion.label === 'string'
    && suggestion.label.trim().length > 0
    && typeof suggestion.text === 'string'
    && suggestion.text.trim().length > 0
    && suggestion.text.length <= 800;
}

function validateResponse(
  payload: unknown,
  conversationId: string,
): payload is { conversationId: string; suggestions: ReplySuggestion[] } {
  if (!payload || typeof payload !== 'object') return false;
  const result = payload as { conversationId?: unknown; suggestions?: unknown };
  if (result.conversationId !== conversationId || !Array.isArray(result.suggestions) || result.suggestions.length !== 3) return false;
  if (!result.suggestions.every(isSuggestion)) return false;

  const tones = result.suggestions.map(suggestion => suggestion.tone);
  const texts = result.suggestions.map(suggestion => suggestion.text.trim());
  return new Set(tones).size === 3 && new Set(texts).size === 3;
}

export async function generateReplySuggestions(
  conversationId: string,
  signal?: AbortSignal,
): Promise<ReplySuggestion[]> {
  const response = await fetch('/api/generate-reply', {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ conversationId }),
  });
  const payload = await response.json().catch(() => null) as { error?: unknown } | null;

  if (!response.ok) {
    const message = typeof payload?.error === 'string' && payload.error.trim()
      ? payload.error
      : 'Les suggestions sont momentanément indisponibles.';
    throw new AiReplyApiError(message, response.status);
  }

  if (!validateResponse(payload, conversationId)) {
    throw new AiReplyApiError('La réponse reçue est invalide. Réessayez.', 502);
  }

  return payload.suggestions;
}
