export type AiVideoPlatform = 'tiktok' | 'youtube' | 'instagram';
export type AiVideoDuration = '15s' | '30s' | '60s';
export type AiVideoTone = 'educational' | 'humorous' | 'inspiring';

export interface AiVideoScene {
  scene: number;
  timing: string;
  dialogue: string;
  screenAction: string;
}

export interface AiVideoScript {
  id?: string;
  topic: string;
  platform: AiVideoPlatform;
  duration: AiVideoDuration;
  tone: AiVideoTone;
  hook: string;
  scenes: AiVideoScene[];
  visualPrompt: string;
  hashtags: string[];
  createdAt?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/ai-video-scripts${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || 'Le service AI Video Studio est indisponible.');
  return payload as T;
}

export function generateAiVideoScript(input: Pick<AiVideoScript, 'topic' | 'platform' | 'duration' | 'tone'>) {
  return request<{ script: AiVideoScript }>('/generate', { method: 'POST', body: JSON.stringify(input) });
}

export function saveAiVideoScript(script: AiVideoScript) {
  return request<{ script: AiVideoScript }>('/', { method: 'POST', body: JSON.stringify({ script }) });
}

export function getMyAiVideoScripts() {
  return request<{ scripts: AiVideoScript[] }>('/');
}
