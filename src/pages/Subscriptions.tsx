import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { plans, statusLabels, formatPlanPrice, type PlanId } from '../../shared/subscriptions';

export default function Subscriptions() {
  const { subscription, subscriptionError, subscriptionLoading, refreshSubscription, savePlanInterest, navigate } = useApp();
  const [savingPlan, setSavingPlan] = useState<PlanId | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const currentPlan = plans.find(plan => plan.id === subscription?.effectivePlanId);

  async function toggleInterest(planId: Exclude<PlanId, 'basic'>) {
    const next = subscription?.interestedPlanId === planId ? null : planId;
    setSavingPlan(planId);
    setFeedback('');
    setError('');
    try {
      await savePlanInterest(next);
      setFeedback(next ? 'Votre intérêt est enregistré. Aucun paiement ni accès payant n’a été activé.' : 'Votre demande d’intérêt a été retirée.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Votre demande ne peut pas être enregistrée.');
    } finally { setSavingPlan(null); }
  }

  return <div className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:px-6">
    <h1 className="font-display text-2xl font-bold text-gradient">Abonnements NEXORA SOCIAL</h1>
    <p className="mt-2 text-sm text-ink-300">Les paliers payants restent indisponibles tant qu’un fournisseur de paiement n’est pas connecté.</p>
    <div className="my-6 rounded-2xl border border-accent-orange/20 bg-accent-orange/5 p-4 text-sm leading-relaxed text-ink-100">
      Aucun débit fictif n’est accepté. Les anciens achats Sandbox restent dans leur historique et ne donnent pas d’accès ni de revenus.
    </div>

    <section className="card my-6 rounded-2xl p-5">
      <h2 className="font-semibold text-white">Votre accès actuel</h2>
      {subscriptionLoading && <p role="status" className="mt-3 text-sm text-ink-300">Chargement…</p>}
      {subscriptionError && <p role="alert" className="mt-3 text-sm text-red-200">{subscriptionError} <button onClick={() => void refreshSubscription()} className="underline">Réessayer</button></p>}
      {subscription && <>
        <p className="mt-3 text-lg text-white">{currentPlan?.name || 'Basic / Découverte'}</p>
        <p className="mt-1 text-sm text-ink-300">{statusLabels[subscription.status]}</p>
        <p className="mt-1 text-xs text-ink-400">Les accès payants ne sont accordés qu’après confirmation par un fournisseur. Les rôles vendeur et administrateur sont gérés séparément.</p>
        {subscription.interestedPlanId && <p className="mt-3 text-xs text-accent-blue">Vous avez demandé à être informé pour {plans.find(plan => plan.id === subscription.interestedPlanId)?.name}.</p>}
      </>}
    </section>

    {feedback && <p role="status" className="mb-4 text-sm text-accent-green">{feedback}</p>}
    {error && <p role="alert" className="mb-4 text-sm text-red-200">{error}</p>}

    <div className="mb-6 flex flex-wrap gap-3">
      <button onClick={() => navigate('publish')} className="rounded-xl glass px-4 py-3 text-sm text-white">Publier sans quota de palier</button>
      {subscription?.access.sellerStudio && <button onClick={() => navigate('seller-studio')} className="rounded-xl glass px-4 py-3 text-sm text-white">Ouvrir mon Studio Vendeur</button>}
      {subscription?.access.basicAgents && <button onClick={() => navigate('nexora-ai')} className="rounded-xl glass px-4 py-3 text-sm text-white">Utiliser mes agents IA</button>}
      {subscription?.access.commandCenter && <button onClick={() => navigate('command-center')} className="rounded-xl glass px-4 py-3 text-sm text-white">Ouvrir mon Command Center</button>}
    </div>

    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {plans.map(plan => {
        const selected = subscription?.interestedPlanId === plan.id;
        return <article key={plan.id} className="card rounded-2xl p-5">
          <h2 className="text-lg font-semibold text-white">{plan.name}</h2>
          <p className="mt-1 text-sm text-ink-300">{plan.audience}</p>
          <p className="mt-4 font-semibold text-white">{formatPlanPrice(plan.monthlyPriceCents)} / mois</p>
          {plan.annualPriceCents !== null && <p className="mt-1 text-sm text-ink-200">ou {formatPlanPrice(plan.annualPriceCents)} / an</p>}
          <h3 className="mt-4 text-sm text-ink-200">Avantages du palier</h3>
          <ul className="my-3 list-inside list-disc space-y-2 text-sm text-ink-300">{[...plan.included, ...plan.planned].map(item => <li key={item}>{item}</li>)}</ul>
          {plan.id === 'basic'
            ? <p className="text-xs text-ink-400">Accès gratuit conservé.</p>
            : <button onClick={() => void toggleInterest(plan.id as Exclude<PlanId, 'basic'>)} disabled={savingPlan !== null} className="mt-2 w-full rounded-xl border border-accent-blue/25 px-4 py-2.5 text-sm font-semibold text-accent-blue transition hover:bg-accent-blue/10 disabled:opacity-50">
              {savingPlan === plan.id ? 'Enregistrement…' : selected ? 'Retirer ma demande d’intérêt' : 'M’avertir quand ce palier sera disponible'}
            </button>}
        </article>;
      })}
    </div>

    <section className="card mt-6 rounded-2xl p-5">
      <h2 className="font-semibold text-white">Règles d’accès</h2>
      <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-relaxed text-ink-200">
        <li>Les avantages payants ne sont activés qu’après une confirmation de paiement vérifiée.</li>
        <li>Les boutiques locales restent consultables; leur paiement en ligne et les reversements vendeurs ne sont pas connectés. Les acheteurs peuvent contacter le vendeur.</li>
        <li>Le checkout Shopify est un parcours séparé pour les produits de la boutique Shopify.</li>
        <li>Les anciens crédits et abonnements Sandbox ne donnent aucun accès, badge, droit vendeur ou revenu réel.</li>
        <li>Les rôles vendeur et administrateur sont indépendants des abonnements et ne peuvent pas être obtenus par paiement.</li>
      </ul>
    </section>
  </div>;
}
