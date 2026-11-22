import { ArrowDownToLine, ArrowUpFromLine, WalletCards } from 'lucide-react';

export default function NexWallet() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-7">
        <h1 className="font-display text-2xl font-bold text-gradient">NexWallet</h1>
        <p className="mt-1 text-sm text-ink-300">Les mouvements sont affichés uniquement après confirmation réelle.</p>
      </div>
      <div className="card rounded-3xl p-6 md:p-8">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-blue/10 text-accent-blue"><WalletCards size={24} /></div>
        <h2 className="text-lg font-semibold text-white">Registre de paiement non connecté</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-200">
          NexWallet n’est relié à aucun prestataire qui fournisse un registre de transactions confirmé. Le solde n’est donc pas disponible et aucun montant fictif n’est affiché.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-nexora-500/10 p-4">
            <ArrowDownToLine size={18} className="mb-3 text-accent-green" />
            <h3 className="text-sm font-semibold text-white">Rechargement désactivé</h3>
            <p className="mt-1 text-xs text-ink-300">Aucun paiement ne peut être accepté dans le portefeuille.</p>
          </div>
          <div className="rounded-2xl border border-nexora-500/10 p-4">
            <ArrowUpFromLine size={18} className="mb-3 text-accent-orange" />
            <h3 className="text-sm font-semibold text-white">Retraits désactivés</h3>
            <p className="mt-1 text-xs text-ink-300">Aucun retrait n’est possible sans solde issu d’un registre confirmé.</p>
          </div>
        </div>
        <p className="mt-5 border-t border-nexora-500/10 pt-4 text-xs leading-relaxed text-ink-400">
          Les commandes Shopify de la boutique ne constituent pas un solde NexWallet : les paiements et versements marchands restent gérés dans Shopify.
        </p>
      </div>
    </div>
  );
}
