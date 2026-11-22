/** Product preparation only: no checkout, provider, or paid entitlement activation. */
export const planIds = ['basic', 'premium', 'pro', 'vip'] as const;
export type PlanId = typeof planIds[number];
export const subscriptionStatuses = ['none', 'trialing', 'active', 'past_due', 'canceled', 'expired'] as const;
export type SubscriptionStatus = typeof subscriptionStatuses[number];

export const plans: Array<{
  id: PlanId; name: string; audience: string; available: boolean;
  currency: 'USD'; monthlyPriceCents: number; annualPriceCents: number | null;
  included: string[]; planned: string[];
}> = [
  {
    id: 'basic', name: 'Basic / Découverte', audience: 'Découvrir la communauté et la boutique', available: true,
    currency: 'USD', monthlyPriceCents: 0, annualPriceCents: null,
    included: ['Visionnage illimité', 'Achats en boutique', 'Profil standard'],
    planned: [],
  },
  {
    id: 'premium', name: 'Créateur Pro', audience: 'Créer et développer sa boutique', available: false,
    currency: 'USD', monthlyPriceCents: 999, annualPriceCents: 9500,
    included: ['Tous les avantages de Basic / Découverte'],
    planned: ['Ouverture de boutique vendeur', 'Publication illimitée', 'Agents IA de base', 'Badge vérifié'],
  },
  {
    id: 'pro', name: 'Business Studio', audience: 'Piloter et mettre en avant son activité', available: false,
    currency: 'USD', monthlyPriceCents: 2499, annualPriceCents: 23900,
    included: ['Tous les avantages de Basic / Découverte'],
    planned: ['Tous les avantages de Créateur Pro', 'Accès complet au Command Center', 'Agents IA avancés', 'Commissions réduites', 'Mise en avant prioritaire'],
  },
];

export const statusLabels: Record<SubscriptionStatus, string> = {
  none: 'Aucun abonnement payant',
  trialing: 'Essai',
  active: 'Actif',
  past_due: 'Échéance en attente',
  canceled: 'Résilié',
  expired: 'Expiré',
};

export interface SubscriptionView {
  planId: PlanId;
  status: SubscriptionStatus;
  interestedPlanId: PlanId | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  effectivePlanId: PlanId;
  billingEnabled: false;
  paidAccessEnabled: false;
}

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && planIds.includes(value as PlanId);
}

export function isInterestPlan(value: unknown): value is Exclude<PlanId, 'basic'> {
  return plans.some(plan => plan.id === value && !plan.available);
}

export function formatPlanPrice(cents: number): string {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(cents / 100)} $ USD`;
}

// Intentionally independent of stored status: no paid right is enabled during preparation.
export function effectivePlan(planId: PlanId, status: SubscriptionStatus): PlanId {
  // Evaluate only known records; invalid records cannot grant paid access either.
  if (!isPlanId(planId) || !subscriptionStatuses.includes(status)) return 'basic';
  return 'basic';
}
