/** Product preparation only: no checkout, provider, or paid entitlement activation. */
export const planIds = ['basic', 'premium', 'pro', 'vip'] as const;
export type PlanId = typeof planIds[number];
export const subscriptionStatuses = ['none', 'trialing', 'active', 'past_due', 'canceled', 'expired'] as const;
export type SubscriptionStatus = typeof subscriptionStatuses[number];

export const plans: Array<{
  id: PlanId; name: string; audience: string; available: boolean;
  included: string[]; planned: string[];
}> = [
  {
    id: 'basic', name: 'Basic', audience: 'Participer à la communauté', available: true,
    included: ['Flux et découverte', 'Publications, commentaires et abonnements sociaux', 'Messagerie et profil', 'Navigation boutique et panier'],
    planned: [],
  },
  {
    id: 'premium', name: 'Premium', audience: 'Développer sa création de contenu', available: false,
    included: ['Toutes les fonctions sociales de Basic'],
    planned: ['Statistiques détaillées de contenu', 'Organisation et programmation des publications', 'Outils de création assistée par IA et quotas dédiés'],
  },
  {
    id: 'pro', name: 'Pro', audience: 'Accompagner une activité commerciale', available: false,
    included: ['Toutes les fonctions sociales de Basic'],
    planned: ['Avantages Premium', 'Analyses commerciales avancées', 'Automatisations commerce avec validation humaine'],
  },
  {
    id: 'vip', name: 'VIP', audience: 'Coordonner une équipe et ses activités', available: false,
    included: ['Toutes les fonctions sociales de Basic'],
    planned: ['Avantages Pro', 'Espaces collaboratifs et délégation', 'Accompagnement et limites adaptées à l’équipe'],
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

// Intentionally independent of stored status: no paid right is enabled during preparation.
export function effectivePlan(planId: PlanId, status: SubscriptionStatus): PlanId {
  // Evaluate only known records; invalid records cannot grant paid access either.
  if (!isPlanId(planId) || !subscriptionStatuses.includes(status)) return 'basic';
  return 'basic';
}
