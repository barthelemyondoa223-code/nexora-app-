export type AiRole = 'user' | 'assistant';
export type MissionStatus = 'queued' | 'running' | 'review' | 'done' | 'blocked';
export type MissionPriority = 'low' | 'medium' | 'high';

export interface AiMessage {
  role: AiRole;
  content: string;
}

export interface AiStatus {
  provider: 'DeepSeek + Gemini';
  status: 'available' | 'credits_required' | 'unavailable' | 'local_only';
  model?: string;
  models?: string[];
  providers?: { deepseekConfigured: boolean; geminiConfigured: boolean };
  error?: string;
}

export interface AiAgent {
  id: string;
  name: string;
  role: string;
  description: string;
  icon: string;
  color: string;
  status: 'active' | 'standby' | 'paused';
  permissions: string[];
  requiresApproval: string[];
  tools: string[];
}

export interface AiMission {
  creatorVideoId?: string | null;
  id: string;
  agentId: string;
  title: string;
  description: string;
  priority: MissionPriority;
  status: MissionStatus;
  executionMode: 'xai' | 'local_test';
  result: string | null;
  errorMessage: string | null;
  toolsUsed: string[];
  promptTokens: number;
  completionTokens: number;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AiLog {
  id: string;
  missionId: string | null;
  agentId: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  action: string;
  createdAt: string;
}

export interface AiApproval {
  id: string;
  missionId: string;
  agentId?: string;
  missionTitle?: string;
  action: string;
  detail: string;
  risk: 'low' | 'medium' | 'high';
  status: 'pending' | 'approved' | 'rejected';
  executionMode: 'xai' | 'local_test';
  requestedAt: string;
  decidedAt: string | null;
}

export interface AiCommandCenter {
  localSimulationAvailable: boolean;
  agents: AiAgent[];
  model: AiStatus;
  missions: AiMission[];
  logs: AiLog[];
  approvals: AiApproval[];
  usage: { totalTokens: number; promptTokens: number; completionTokens: number };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/ai${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null) as ({ error?: string; code?: string } & T) | null;
  if (!response.ok) throw new Error(payload?.error || 'Le service IA ne peut pas répondre pour le moment.');
  return payload as T;
}

export function getAiStatus() {
  return request<AiStatus>('/status');
}

export function sendAiMessage(messages: AiMessage[], agentId?: string) {
  return request<{ reply: string; model: string; provider: string; fallbackFrom?: string; usage: { promptTokens: number; completionTokens: number; totalTokens: number } }>('/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, agentId }),
  });
}

export function getAiCommandCenter() {
  return request<AiCommandCenter>('/command-center');
}

export function setAiAgentStatus(agentId: string, status: 'active' | 'paused') {
  return request<{ agentId: string; status: string }>(`/agents/${encodeURIComponent(agentId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function createAiMission(input: { agentId: string; title: string; description: string; priority: MissionPriority; useShopifyData?: boolean; executionMode?: 'xai' | 'local_test'; requireApproval?: boolean }) {
  return request<{ mission: AiMission; approval?: AiApproval; provider?: string; model?: string; fallbackFrom?: string; usage?: { totalTokens: number } }>('/missions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function decideAiApproval(approvalId: string, decision: 'approved' | 'rejected') {
  return request<{ approval: AiApproval; message: string }>(`/approvals/${encodeURIComponent(approvalId)}`, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  });
}
