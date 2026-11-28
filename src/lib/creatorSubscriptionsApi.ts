export interface CreatorMembershipStatus {
  enabled: boolean;
  simulated: boolean;
  isSubscribed: boolean;
  priceCents: number;
  currency: 'USD';
  message?: string;
}

export interface CreatorRevenueSummary {
  enabled: boolean;
  simulated: boolean;
  currency: 'USD';
  message?: string;
  priceCents?: number;
  activeSubscribers?: number;
  mrrCents?: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/creator-subscriptions${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || 'Le service d’abonnement de test est indisponible.');
  return payload as T;
}

export function getCreatorMembershipStatus(creatorId: string) {
  return request<CreatorMembershipStatus>(`/${encodeURIComponent(creatorId)}`);
}

export function getCreatorRevenue() {
  return request<CreatorRevenueSummary>('/revenue');
}
