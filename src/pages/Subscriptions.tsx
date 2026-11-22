import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { plans, statusLabels, formatPlanPrice, type PlanId } from '../../shared/subscriptions';

export default function Subscriptions() {
  const { subscription, subscriptionError, subscriptionLoading, refreshSubscription, switchTestPlan, navigate } = useApp();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  async function changePlan(planId: Exclude<PlanId, 'vip'>) {
    setSaving(true); setFeedback(''); setError('');
    try {
      await switchTestPlan(planId);
      setFeedback('Palier de test enregistré. Les droits sont appliqués immédiatement, sans paiement ni changement de rôle.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Changement impossible.'); }
    finally { setSaving(false); }
  }
  const currentPlan = plans.find(plan => plan.id === subscription?.effectivePlanId);
  return <div className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:px-6">
    <h1 className="font-display text-2xl font-bold text-gradient">Abonnements NEXORA SOCIAL</h1>
    <p className="mt-2 text-sm text-ink-300">Tarifs en USD · aucun Stripe ni Whop · aucun débit.</p>
    <section className="card my-6 rounded-2xl p-5">
      <h2 className="font-semibold text-white">Votre accès actuel</h2>
      {subscriptionLoading && <p role="status" className="mt-3 text-sm text-ink-300">Chargement…</p>}
      {subscriptionError && <p role="alert" className="mt-3 text-sm text-red-200">{subscriptionError} <button onClick={() => void refreshSubscription()} className="underline">Réessayer</button></p>}
      {subscription && <>
        <p className="mt-3 text-lg text-white">{currentPlan?.name}</p>
        <p className="mt-1 text-sm text-ink-300">{subscription.testPlanId ? 'Accès accordé par le test interne, pas par un paiement.' : statusLabels[subscription.status]}</p>
        <p className="mt-1 text-xs text-ink-400">Aucune facture ni prochaine échéance. Le rôle administrateur n’est jamais attribué par un palier.</p>
      </>}
    </section>
    {subscription?.internalTestEnabled && <section className="mb-6 rounded-2xl border border-accent-orange/30 p-5">
      <label htmlFor="test-plan" className="font-semibold text-white">Sélecteur de test interne</label>
      <p className="mb-3 mt-2 text-sm text-ink-300">Modifie uniquement votre compte connecté dans cet aperçu de développement. Le choix persiste en base et chaque changement est journalisé. Les droits de test sont ignorés en production.</p>
      <select id="test-plan" value={subscription.effectivePlanId} disabled={saving} onChange={event => void changePlan(event.target.value as Exclude<PlanId, 'vip'>)}
        className="w-full rounded-xl border border-nexora-500/20 bg-ink-800 p-3 text-white disabled:opacity-50">
        {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
      </select>
      {saving && <p role="status" className="mt-2 text-sm text-ink-300">Application des droits…</p>}
    </section>}
    {feedback && <p role="status" className="mb-4 text-sm text-accent-green">{feedback}</p>}
    {error && <p role="alert" className="mb-4 text-sm text-red-200">{error}</p>}
    <div className="mb-6 flex flex-wrap gap-3">
      <button onClick={() => navigate('publish')} className="rounded-xl glass px-4 py-3 text-sm text-white">Publier sans quota de palier</button>
      {subscription?.access.sellerStudio && <button onClick={() => navigate('seller-studio')} className="rounded-xl glass px-4 py-3 text-sm text-white">Ouvrir mon Studio Vendeur</button>}
      {subscription?.access.basicAgents && <button onClick={() => navigate('nexora-ai')} className="rounded-xl glass px-4 py-3 text-sm text-white">Utiliser mes agents IA</button>}
      {subscription?.access.commandCenter && <button onClick={() => navigate('command-center')} className="rounded-xl glass px-4 py-3 text-sm text-white">Ouvrir mon Command Center</button>}
    </div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {plans.map(plan => <article key={plan.id} className="card rounded-2xl p-5">
        <h2 className="text-lg font-semibold text-white">{plan.name}</h2>
        <p className="mt-1 text-sm text-ink-300">{plan.audience}</p>
        <p className="mt-4 font-semibold text-white">{formatPlanPrice(plan.monthlyPriceCents)} / mois</p>
        {plan.annualPriceCents !== null && <p className="mt-1 text-sm text-ink-200">ou {formatPlanPrice(plan.annualPriceCents)} / an</p>}
        <h3 className="mt-4 text-sm text-ink-200">Avantages du palier</h3>
        <ul className="my-3 list-inside list-disc space-y-2 text-sm text-ink-300">{[...plan.included, ...plan.planned].map(item => <li key={item}>{item}</li>)}</ul>
        <p className="text-xs text-ink-400">{plan.id === 'basic' ? 'Accès gratuit conservé.' : 'Avantages principaux accessibles par le sélecteur interne; aucune souscription payante.'}</p>
      </article>)}
    </div>
    <section className="card mt-6 rounded-2xl p-5">
      <h2 className="font-semibold text-white">Règles et limites réelles</h2>
      <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-relaxed text-ink-200">
        <li>Créateur Pro ouvre votre boutique Nexora et les agents Creator et Support. Business Studio ajoute tous les agents et votre Command Center personnel.</li>
        <li>La publication reste sans quota de palier, y compris pour Basic pour préserver l’accès existant. Les validations de contenu restent appliquées.</li>
        <li>Le retour à Basic retire l’accès aux outils du palier, mais ne supprime ni boutique, ni produits, ni missions. Les rôles vendeur/admin accordés indépendamment restent inchangés.</li>
        <li>Les boutiques et produits Nexora sont persistants et publiables dans le catalogue. Leur paiement en ligne n’est pas activé; les acheteurs peuvent contacter le vendeur. Shopify reste un parcours distinct.</li>
        <li>Les agents appellent réellement xAI. Un palier ne fournit pas de crédits au fournisseur; un refus ou un manque de crédits est affiché, jamais remplacé par une réponse simulée.</li>
        <li>Le badge du palier en test n’est pas une vérification d’identité. La mise en avant Business priorise le catalogue Nexora. Aucune commission n’est prélevée par ce catalogue; une réduction de commission ne peut donc pas encore être appliquée.</li>
        <li>Le Command Center reste limité à vos données. Aucune action sensible ou externe n’est exécutée automatiquement. L’administration globale exige toujours le rôle administrateur validé.</li>
      </ul>
    </section>
  </div>;
}
