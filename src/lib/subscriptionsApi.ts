import type { PlanId, SubscriptionView } from '../../shared/subscriptions';

export async function fetchSubscription(planId?: Exclude<PlanId, 'basic'> | null, signal?: AbortSignal): Promise<SubscriptionView> {
  const updating = planId !== undefined;
  const response = await fetch(`/api/subscriptions${updating ? '/interest' : ''}`, {
    method: updating ? 'PATCH' : 'GET',
    credentials: 'same-origin',
    signal,
    headers: { Accept: 'application/json', ...(updating ? { 'Content-Type': 'application/json' } : {}) },
    ...(updating ? { body: JSON.stringify({ planId }) } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.subscription) {
    throw new Error(payload?.error || 'L’état d’abonnement est indisponible. Votre accès à l’application reste inchangé.');
  }
  return payload.subscription;
}

export async function setTestPlan(planId: Exclude<PlanId, 'vip'>): Promise<SubscriptionView> {
  const response = await fetch('/api/subscriptions/test-plan', {
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ planId }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.subscription) throw new Error(payload?.error || 'Le palier de test n’a pas été enregistré.');
  return payload.subscription;
}
