import { CreditCard, ShieldCheck } from 'lucide-react';

export default function Subscriptions() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-7">
        <h1 className="font-display text-2xl font-bold text-gradient">Abonnements</h1>
        <p className="mt-1 text-sm text-ink-300">Les offres payantes ne sont pas encore activées.</p>
      </div>
      <div className="card rounded-3xl p-6 md:p-8">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-orange/10 text-accent-orange"><CreditCard size={23} /></div>
        <h2 className="text-lg font-semibold text-white">Aucun paiement d’abonnement configuré</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-200">
          Un prestataire de paiement et des tarifs réels doivent être configurés avant de proposer un abonnement. Aucun plan payant n’est activé, aucun montant n’est facturé et aucune confirmation simulée n’est affichée.
        </p>
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-nexora-500/10 bg-ink-800/30 p-4">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent-green" />
          <p className="text-xs leading-relaxed text-ink-300">L’accès aux fonctions sociales gratuites reste indépendant de tout abonnement payant. Les accès premium ne seront accordés qu’après confirmation réelle du paiement.</p>
        </div>
      </div>
    </div>
  );
}
