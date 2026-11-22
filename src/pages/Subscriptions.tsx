import { useState } from 'react';
import { Check, Crown, ShieldCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { plans, statusLabels, formatPlanPrice, type PlanId } from '../../shared/subscriptions';

export default function Subscriptions() {
  const { subscription, subscriptionError, subscriptionLoading, refreshSubscription, savePlanInterest } = useApp();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function selectInterest(planId: Exclude<PlanId, 'basic'> | null) {
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      await savePlanInterest(planId);
      setFeedback(planId ? 'Votre intérêt est enregistré. Aucun abonnement activé et aucun paiement effectué.' : 'Votre intérêt a été retiré. Votre accès reste inchangé.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Enregistrement impossible.');
    } finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
      <h1 className="font-display text-2xl font-bold text-gradient">Abonnements NEXORA SOCIAL</h1>
      <p className="mt-2 text-sm text-ink-300">Offres en préparation · paiements désactivés · aucun écran existant bloqué.</p>

      <section className="card my-6 rounded-2xl p-5" aria-label="Votre abonnement">
        <h2 className="flex items-center gap-2 font-semibold text-white"><Crown size={18} /> Votre situation actuelle</h2>
        {subscriptionLoading && <p role="status" className="mt-3 text-sm text-ink-300">Chargement de votre état enregistré…</p>}
        {subscriptionError && <p role="alert" className="mt-3 text-sm text-red-200">{subscriptionError} <button className="underline" onClick={() => void refreshSubscription()}>Réessayer</button></p>}
        {!subscriptionLoading && subscription && (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-ink-300">Accès effectif</dt><dd className="mt-1 text-white">Basic / Découverte · gratuit</dd></div>
            <div><dt className="text-ink-300">État enregistré</dt><dd className="mt-1 text-white">{statusLabels[subscription.status]}</dd></div>
            <div><dt className="text-ink-300">Offre d’intérêt</dt><dd className="mt-1 text-white">{plans.find(plan => plan.id === subscription.interestedPlanId)?.name ?? (subscription.interestedPlanId ? 'Ancienne offre retirée' : 'Aucune')}</dd></div>
            <div><dt className="text-ink-300">Prochaine facturation</dt><dd className="mt-1 text-white">Aucune · paiement désactivé</dd></div>
          </dl>
        )}
        {subscription && subscription.planId !== 'basic' && <p className="mt-3 text-xs text-ink-300">Palier enregistré : {plans.find(plan => plan.id === subscription.planId)?.name ?? 'Ancienne offre retirée'}. Aucun droit payant n’est appliqué pendant cette phase préparatoire.</p>}
        {subscription?.interestedPlanId === 'vip' && <button disabled={saving} onClick={() => void selectInterest(null)} className="mt-3 text-sm text-accent-blue disabled:opacity-50">Retirer mon intérêt pour l’ancienne offre</button>}
        {subscription?.currentPeriodEnd && <p className="mt-3 text-xs text-ink-300">Fin de période enregistrée : {new Date(subscription.currentPeriodEnd).toLocaleDateString('fr-FR')}{subscription.cancelAtPeriodEnd ? ' · résiliation prévue en fin de période' : ''}. Cette date ne déclenche aucun débit.</p>}
      </section>

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-accent-blue/20 bg-accent-blue/5 p-4">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-accent-blue" />
        <p className="text-sm leading-relaxed text-ink-200">Basic / Découverte reste gratuit. Les tarifs sont définis en dollars américains (USD), mais les offres payantes et leurs avantages ne sont pas activés. Indiquer votre intérêt est facultatif, sans engagement, sans essai automatique et sans carte bancaire.</p>
      </div>
      {feedback && <p role="status" className="mb-4 text-sm text-accent-green">{feedback}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-red-200">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map(plan => {
          const selected = subscription?.interestedPlanId === plan.id;
          return <article key={plan.id} className={`card flex flex-col rounded-2xl p-5 ${selected ? 'border-accent-blue/50' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-white">{plan.name}</h2>
              <span className="rounded-full bg-ink-700/60 px-3 py-1 text-xs text-ink-200">{plan.available ? 'Disponible' : 'En préparation'}</span>
            </div>
            <p className="mt-1 text-sm text-ink-300">{plan.audience}</p>
            <div className="my-4">
              <p className="font-semibold text-white">{formatPlanPrice(plan.monthlyPriceCents)}<span className="text-sm font-normal text-ink-300"> / mois</span></p>
              {plan.annualPriceCents !== null && <p className="mt-1 text-sm text-ink-200">ou {formatPlanPrice(plan.annualPriceCents)} / an · tarif annuel total</p>}
              {!plan.available && <p className="mt-1 text-xs text-ink-400">Tarif défini · aucune souscription ni facturation disponible</p>}
            </div>
            <h3 className="text-xs font-semibold uppercase text-ink-300">Disponible aujourd’hui</h3>
            <ul className="my-3 space-y-2">{plan.included.map(item => <li key={item} className="flex gap-2 text-sm text-ink-100"><Check size={15} className="mt-0.5 shrink-0 text-accent-green" />{item}</li>)}</ul>
            {plan.planned.length > 0 && <>
              <h3 className="mt-2 text-xs font-semibold uppercase text-ink-300">Avantages du palier · non activés</h3>
              <ul className="mb-5 mt-3 list-inside list-disc space-y-2 text-sm text-ink-300">{plan.planned.map(item => <li key={item}>{item}</li>)}</ul>
            </>}
            {plan.id === 'basic'
              ? <p className="mt-auto rounded-xl bg-ink-700/40 p-3 text-center text-sm text-ink-100">Accès gratuit conservé</p>
              : <button disabled={saving || !subscription || subscriptionLoading}
                onClick={() => void selectInterest(selected ? null : plan.id as Exclude<PlanId, 'basic'>)}
                className="mt-auto rounded-xl border border-accent-blue/30 px-4 py-3 text-sm text-white hover:bg-accent-blue/10 disabled:opacity-50">
                {saving ? 'Enregistrement…' : selected ? 'Retirer mon intérêt' : `Cette offre m’intéresse`}
              </button>}
          </article>;
        })}
      </div>
      <section className="card mt-6 rounded-2xl p-5">
        <h2 className="font-semibold text-white">Règles d’accès</h2>
        <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-relaxed text-ink-200">
          <li>Aucun palier ne donne automatiquement un rôle administrateur. Toute attribution de ce rôle nécessite une validation explicite.</li>
          <li>L’ouverture de boutique de Créateur Pro et l’accès complet au Command Center de Business Studio sont des avantages prévus, non activés dans ce mode sans paiement.</li>
          <li>Pour l’instant, le Studio Vendeur reste réservé aux vendeurs et administrateurs autorisés. Administration et Command Center conservent leurs contrôles d’accès administrateur existants.</li>
          <li>Le badge vérifié n’est pas attribué par une simple sélection d’offre. Les commissions réduites et la mise en avant prioritaire ne sont pas encore appliquées; aucun taux de réduction n’est fixé.</li>
          <li>NEXORA AI conserve ses limites et dépend de la disponibilité du fournisseur. Aucun palier ne promet des crédits IA ou ne résout un manque de crédits xAI.</li>
          <li>Les achats Shopify sont distincts des abonnements NEXORA. NexWallet reste indisponible.</li>
          <li>Les états essai, actif, échéance en attente, résilié et expiré sont préparés en base. Aucun ne déclenche actuellement de paiement ni de droit premium.</li>
          <li>Une indisponibilité de l’état d’abonnement n’empêche pas d’utiliser les autres écrans.</li>
        </ul>
      </section>
    </div>
  );
}
