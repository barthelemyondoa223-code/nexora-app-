import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { googleAiFailure } from './googleAiErrors.js';

export type AiProviderMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type AiProviderName = 'DeepSeek' | 'Gemini' | 'xAI';

export type AiProviderResult = {
  reply: string;
  model: string;
  provider: AiProviderName;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  fallbackFrom?: string;
};

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export const DEEPSEEK_MODEL = 'deepseek-flash';
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const writingAgents = new Set(['creator', 'marketing', 'support']);

export function preferredProviderForAgent(agentId?: string) {
  return agentId && writingAgents.has(agentId) ? 'Gemini' : 'DeepSeek';
}

export function isAgentProviderAvailable(agentId: string, providers: { deepseekConfigured: boolean; geminiConfigured: boolean }) {
  return preferredProviderForAgent(agentId) === 'Gemini'
    ? providers.geminiConfigured
    : providers.deepseekConfigured || providers.geminiConfigured;
}

export function isProviderConfigured(provider: 'DeepSeek' | 'Gemini') {
  return provider === 'DeepSeek'
    ? Boolean(process.env.DEEPSEEK_API_KEY?.trim())
    : Boolean(process.env.GOOGLE_API_KEY?.trim());
}

export function getRoutedProviderStatus() {
  const deepSeekConfigured = isProviderConfigured('DeepSeek');
  const geminiConfigured = isProviderConfigured('Gemini');
  const models = [
    ...(deepSeekConfigured ? [DEEPSEEK_MODEL] : []),
    ...(geminiConfigured ? [GEMINI_MODEL] : []),
  ];

  return {
    provider: 'DeepSeek + Gemini',
    status: models.length ? 'available' as const : 'unavailable' as const,
    model: deepSeekConfigured
      ? `${DEEPSEEK_MODEL} · Gemini en rédaction et secours`
      : geminiConfigured
        ? `${GEMINI_MODEL} · rédaction et secours; clé DeepSeek non configurée`
        : null,
    models,
    providers: { deepseekConfigured: deepSeekConfigured, geminiConfigured },
    error: models.length
      ? ''
      : 'Configurez GOOGLE_API_KEY et/ou DEEPSEEK_API_KEY dans les Secrets Replit.',
  };
}

function providerHttpStatus(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return undefined;
  const status = error.status;
  return typeof status === 'number' ? status : undefined;
}

function deepSeekError(error: unknown): AiProviderError {
  const status = providerHttpStatus(error);
  if (status === 402) return new AiProviderError('Le solde ou le quota DeepSeek est insuffisant.', 402, 'deepseek_credits');
  if (status === 429) return new AiProviderError('La limite de requêtes DeepSeek est atteinte.', 429, 'deepseek_rate_limit');
  if (status === 401 || status === 403) return new AiProviderError('La clé DEEPSEEK_API_KEY est invalide ou n’a pas accès à l’API.', 503, 'deepseek_auth');
  if (status && status >= 500) return new AiProviderError('Le service DeepSeek est temporairement indisponible.', 503, 'deepseek_unavailable');
  if (error instanceof Error && error.name === 'AbortError') return new AiProviderError('La requête DeepSeek a dépassé le délai autorisé.', 504, 'deepseek_timeout');
  return new AiProviderError('La réponse DeepSeek n’a pas pu être générée.', 502, 'deepseek_request');
}

export async function callDeepSeek(messages: AiProviderMessage[]): Promise<AiProviderResult> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError('DEEPSEEK_API_KEY n’est pas configurée.', 503, 'deepseek_not_configured');
  }

  const client = new OpenAI({
    apiKey,
    baseURL: 'https://api.deepseek.com',
    timeout: 30_000,
    maxRetries: 0,
  });
  try {
    const result = await client.chat.completions.create({
      model: DEEPSEEK_MODEL,
      messages,
      max_tokens: 1200,
    });
    const reply = result.choices[0]?.message.content?.trim();
    if (!reply) throw new AiProviderError('DeepSeek n’a pas retourné de texte.', 502, 'deepseek_empty_response');
    const usage = result.usage;
    const promptTokens = usage?.prompt_tokens ?? 0;
    const completionTokens = usage?.completion_tokens ?? 0;
    return {
      reply,
      model: DEEPSEEK_MODEL,
      provider: 'DeepSeek',
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: usage?.total_tokens ?? promptTokens + completionTokens,
      },
    };
  } catch (error) {
    if (error instanceof AiProviderError) throw error;
    throw deepSeekError(error);
  }
}

export async function callGemini(messages: AiProviderMessage[]): Promise<AiProviderResult> {
  const apiKey = process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError('GOOGLE_API_KEY n’est pas configurée; le fournisseur de secours est indisponible.', 503, 'gemini_not_configured');
  }

  const systemInstruction = messages.filter(message => message.role === 'system').map(message => message.content).join('\n\n');
  const contents = messages.filter(message => message.role !== 'system').map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));
  if (!contents.length) throw new AiProviderError('La conversation ne contient aucun message utilisateur.', 400, 'ai_empty_input');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: { systemInstruction, maxOutputTokens: 1200 },
    });
    const reply = result.text?.trim();
    if (!reply) throw new AiProviderError('Gemini n’a pas retourné de texte.', 502, 'gemini_empty_response');
    const promptTokens = result.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = result.usageMetadata?.candidatesTokenCount ?? 0;
    return {
      reply,
      model: GEMINI_MODEL,
      provider: 'Gemini',
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: result.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens,
      },
    };
  } catch (error) {
    if (error instanceof AiProviderError) throw error;
    const failure = googleAiFailure(error);
    throw new AiProviderError(failure.message, failure.status, 'gemini_unavailable');
  }
}

type ProviderCall = (messages: AiProviderMessage[]) => Promise<AiProviderResult>;

export async function routeAgentMessages(
  messages: AiProviderMessage[],
  agentId?: string,
  options: {
    deepSeekConfigured?: boolean;
    callDeepSeek?: ProviderCall;
    callGemini?: ProviderCall;
  } = {},
): Promise<AiProviderResult> {
  const gemini = options.callGemini ?? callGemini;
  if (preferredProviderForAgent(agentId) === 'Gemini') return gemini(messages);

  const deepSeekConfigured = options.deepSeekConfigured ?? isProviderConfigured('DeepSeek');
  if (!deepSeekConfigured) {
    const result = await gemini(messages);
    return { ...result, fallbackFrom: 'DeepSeek non configuré' };
  }

  try {
    return await (options.callDeepSeek ?? callDeepSeek)(messages);
  } catch (error) {
    const status = error instanceof AiProviderError ? error.status : providerHttpStatus(error);
    if (status !== 402 && status !== 429) throw error;
    const result = await gemini(messages);
    return { ...result, fallbackFrom: status === 402 ? 'quota DeepSeek (402)' : 'limite DeepSeek (429)' };
  }
}
