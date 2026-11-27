export interface CreatorMembershipStatus {
  enabled: boolean;
  simulated: true;
  isSubscribed: boolean;
  priceCents: number;
  currency: 'USD';
}

export interface CreatorRevenueSummary {
  enabled: boolean;
  simulated: true;
  currency: 'USD';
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

export function simulateCreatorCheckout(creatorId: string) {
  return request<{ subscription: { status: 'active'; simulated: true }; message: string }>(
    `/${encodeURIComponent(creatorId)}/checkout`,
    { method: 'POST', body: JSON.stringify({}) },
  );
}

export function getCreatorRevenue() {
  return request<CreatorRevenueSummary>('/revenue');
}
