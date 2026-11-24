import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { plans, statusLabels, formatPlanPrice, type PlanId } from '../../shared/subscriptions';
import { cancelSandboxSubscription, createSandboxSubscription } from '@/lib/sandboxCommerceApi';

export default function Subscriptions() {
  const { subscription, subscriptionError, subscriptionLoading, refreshSubscription, switchTestPlan, navigate } = useApp();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [sandboxPending, setSandboxPending] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly'|'yearly'>('monthly');
  async function changePlan(planId: Exclude<PlanId, 'vip'>) {
    setSaving(true); setFeedback(''); setError('');
    try {
      await switchTestPlan(planId);
      setFeedback('Palier de test enregistré. Les droits sont appliqués immédiatement, sans paiement ni changement de rôle.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Changement impossible.'); }
    finally { setSaving(false); }
  }
  async function buySandbox(planId:'premium'|'pro') {
    const key = `${planId}:${billingCycle}`;
    setSandboxPending(key); setError(''); setFeedback('');
    try {
      await createSandboxSubscription(planId,billingCycle);
      await refreshSubscription();
      setFeedback('Abonnement Sandbox enregistré en base. Les avantages sont appliqués sans paiement réel ni changement de rôle.');
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Le test d’abonnement a échoué.';
      setError(message);
      if (message.includes('Crédits sandbox insuffisants')) setFeedback('Ajoutez des crédits fictifs dans NexWallet puis relancez le test.');
    } finally { setSandboxPending(''); }
  }
  async function cancelSandbox() {
    setSandboxPending('cancel'); setError(''); setFeedback('');
    try {
      const result=await cancelSandboxSubscription();
      await refreshSubscription();
      setFeedback(result.message);
    } catch (failure) { setError(failure instanceof Error?failure.message:'L’annulation du test a échoué.'); }
    finally { setSandboxPending(''); }
  }
  const currentPlan = plans.find(plan => plan.id === subscription?.effectivePlanId);
  return <div className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:px-6">
    <h1 className="font-display text-2xl font-bold text-gradient">Abonnements NEXORA SOCIAL</h1>
    <p className="mt-2 text-sm text-ink-300">Tarifs en USD · aperçu sandbox uniquement · aucun débit bancaire.</p>
    <section className="card my-6 rounded-2xl p-5">
      <h2 className="font-semibold text-white">Votre accès actuel</h2>
      {subscriptionLoading && <p role="status" className="mt-3 text-sm text-ink-300">Chargement…</p>}
      {subscriptionError && <p role="alert" className="mt-3 text-sm text-red-200">{subscriptionError} <button onClick={() => void refreshSubscription()} className="underline">Réessayer</button></p>}
      {subscription && <>
        <p className="mt-3 text-lg text-white">{currentPlan?.name}</p>
        <p className="mt-1 text-sm text-ink-300">{subscription.sandboxSubscription?.status==='active' ? 'Accès accordé par un abonnement Sandbox et des crédits fictifs.' : subscription.testPlanId ? 'Accès accordé par le test interne, pas par un paiement.' : statusLabels[subscription.status]}</p>
        <p className="mt-1 text-xs text-ink-400">Aucune facture ni prochaine échéance. Le rôle administrateur n’est jamais attribué par un palier.</p>
        {subscription.sandboxSubscription && <div className="mt-4 rounded-xl border border-accent-green/20 bg-accent-green/5 p-4">
          <p className="text-sm font-semibold text-white">Abonnement Sandbox · {subscription.sandboxSubscription.status==='active'?'actif':subscription.sandboxSubscription.status==='canceled'?'annulé':'expiré'}</p>
          <p className="mt-1 text-xs text-ink-200">{plans.find(plan=>plan.id===subscription.sandboxSubscription?.planId)?.name} · {subscription.sandboxSubscription.billingCycle==='yearly'?'annuel':'mensuel'} · débit fictif {formatPlanPrice(subscription.sandboxSubscription.priceCents)}</p>
          <p className="mt-1 text-[11px] text-ink-400">Fin de la période de test : {new Date(subscription.sandboxSubscription.endsAt).toLocaleString('fr-FR')}</p>
          {subscription.sandboxSubscription.status==='active' && <button onClick={()=>void cancelSandbox()} disabled={sandboxPending!==''} className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs text-ink-100 disabled:opacity-50">{sandboxPending==='cancel'?'Annulation…':'Annuler le test'}</button>}
        </div>}
      </>}
    </section>
    {subscription?.internalTestEnabled && <section className="mb-6 rounded-2xl border border-accent-orange/30 p-5">
      <label htmlFor="test-plan" className="font-semibold text-white">Sélecteur de test interne</label>
      <p className="mb-3 mt-2 text-sm text-ink-300">Modifie uniquement votre compte connecté dans cet aperçu de développement. Le choix persiste en base et chaque changement est journalisé. Les droits de test sont ignorés en production.</p>
      <select id="test-plan" value={subscription.effectivePlanId} disabled={saving || subscription.sandboxSubscription?.status==='active'} onChange={event => void changePlan(event.target.value as Exclude<PlanId, 'vip'>)}
        className="w-full rounded-xl border border-nexora-500/20 bg-ink-800 p-3 text-white disabled:opacity-50">
        {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
      </select>
      {subscription.sandboxSubscription?.status==='active' && <p className="mt-2 text-xs text-ink-400">Annulez d’abord l’abonnement Sandbox pour modifier le palier via le sélecteur interne.</p>}
      {saving && <p role="status" className="mt-2 text-sm text-ink-300">Application des droits…</p>}
    </section>}
    {feedback && <p role="status" className="mb-4 text-sm text-accent-green">{feedback}</p>}
    {error && <p role="alert" className="mb-4 text-sm text-red-200">{error}</p>}
    {subscription?.internalTestEnabled && <section className="card mb-7 rounded-2xl border border-accent-blue/20 p-5">
      <h2 className="font-semibold text-white">Tester un abonnement payant · Sandbox</h2>
      <p className="mt-1 text-sm text-ink-300">Débite uniquement vos crédits fictifs NexWallet et enregistre la période dans PostgreSQL. Ne crée aucun paiement, reçu fournisseur ou changement de rôle réel.</p>
      <label className="mt-4 block max-w-xs text-xs text-ink-200">Période de test
        <select value={billingCycle} onChange={event=>setBillingCycle(event.target.value as 'monthly'|'yearly')} className="mt-1 block w-full rounded-xl border border-nexora-500/15 bg-ink-800 p-3 text-sm text-white">
          <option value="monthly">Mensuelle</option><option value="yearly">Annuelle</option>
        </select>
      </label>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {plans.filter(plan=>plan.id==='premium'||plan.id==='pro').map(plan=>{
          const amount=billingCycle==='yearly'?plan.annualPriceCents??0:plan.monthlyPriceCents;
          const key=`${plan.id}:${billingCycle}`;
          return <article key={plan.id} className="rounded-xl border border-nexora-500/10 p-4">
            <h3 className="font-medium text-white">{plan.name}</h3><p className="mt-1 text-sm text-ink-300">{formatPlanPrice(amount)} / {billingCycle==='yearly'?'an':'mois'}</p>
            <button onClick={()=>void buySandbox(plan.id as 'premium'|'pro')} disabled={sandboxPending!==''} className="mt-3 w-full rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{sandboxPending===key?'Validation…':'Débiter les crédits Sandbox'}</button>
          </article>;
        })}
      </div>
      <button onClick={()=>navigate('wallet')} className="mt-3 text-xs text-accent-blue underline">Voir NexWallet et créditer le solde de test</button>
    </section>}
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
        <p className="text-xs text-ink-400">{plan.id === 'basic' ? 'Accès gratuit conservé.' : 'Avantages accessibles en test interne ou via un abonnement Sandbox avec crédits fictifs; aucun paiement réel.'}</p>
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
