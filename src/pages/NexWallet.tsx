import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, RefreshCw, WalletCards, ShoppingBag, ShieldCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getSandboxWallet, sandboxWalletTopup, type SandboxWallet } from '@/lib/sandboxCommerceApi';
import { formatPrice } from '@/data';

const money = (cents:number,currency='USD') => formatPrice(cents/100,currency);
export default function NexWallet() {
  const { navigate, showToast } = useApp();
  const [wallet, setWallet] = useState<SandboxWallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState('');
  const preview = import.meta.env.DEV;
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try { setWallet(await getSandboxWallet()); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'NexWallet ne peut pas être chargé.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (preview) void refresh(); else setLoading(false); }, [preview, refresh]);

  async function topup(amount:number) {
    setPending(amount); setError('');
    try {
      await sandboxWalletTopup(amount);
      showToast(`${money(amount)} de crédits Sandbox fictifs ajoutés.`);
      await refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Le crédit sandbox n’a pas été ajouté.'); }
    finally { setPending(null); }
  }

  if (!preview) return <div className="mx-auto max-w-4xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
    <h1 className="font-display text-2xl font-bold text-gradient">NexWallet</h1>
    <section className="card mt-6 rounded-3xl p-6"><h2 className="text-lg font-semibold text-white">Portefeuille de test indisponible</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-200">Le portefeuille de simulation est désactivé hors aperçu de développement. Aucun solde réel ni retrait n’est pris en charge.</p></section>
  </div>;

  return <div className="mx-auto max-w-5xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="font-display text-2xl font-bold text-gradient">NexWallet · Sandbox</h1>
        <p className="mt-1 text-sm text-ink-300">Crédits fictifs pour tester achats et abonnements. Aucune carte, valeur monétaire ou opération bancaire.</p></div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-green/20 px-3 py-1.5 text-xs text-accent-green"><ShieldCheck size={14}/>Test interne</span>
    </header>
    {loading ? <p role="status" className="py-8 text-center text-sm text-ink-300">Chargement du registre sandbox…</p> :
      error && !wallet ? <div role="alert" className="card rounded-2xl p-5 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div> :
      <>
        <section className="card mb-5 rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-blue/10 text-accent-blue"><WalletCards size={24}/></div>
              <p className="text-xs text-ink-300">Solde de test</p><p className="mt-1 text-4xl font-bold text-white">{money(wallet?.balanceCents ?? 0)}</p></div>
            <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-sm text-white disabled:opacity-50"><RefreshCw size={15} className={loading?'animate-spin':''}/>Actualiser</button>
          </div>
          <p className="mt-4 rounded-xl border border-accent-orange/20 bg-accent-orange/5 p-3 text-xs leading-relaxed text-ink-100">Les commandes déduisent uniquement ces crédits simulés. Elles n’appellent pas Shopify Checkout, ne créent aucune commande marchande, ne réservent aucun stock réel et ne déclenchent ni livraison ni retrait.</p>
        </section>
        <section className="card mb-6 rounded-2xl p-5">
          <h2 className="font-semibold text-white">Ajouter des crédits de test</h2>
          <p className="mt-1 text-xs text-ink-300">Choix fixes 10, 25 ou 50 $ USD; plafond de crédits fictifs : 200 $ par compte et par jour.</p>
          <div className="mt-4 flex flex-wrap gap-2">{(wallet?.topUpOptionsCents ?? []).map(amount=><button key={amount} onClick={()=>void topup(amount)} disabled={pending!==null} className="rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{pending===amount?'Ajout…':`Ajouter ${money(amount)}`}</button>)}</div>
          {error && <p role="alert" className="mt-3 text-sm text-red-200">{error}</p>}
        </section>
        <section className="card mb-6 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-white">Achats sandbox</h2><p className="mt-1 text-xs text-ink-300">Les reçus de test sont conservés dans PostgreSQL; aucune commande n’est transmise à Shopify.</p></div>
            <button onClick={()=>navigate('marketplace')} className="inline-flex items-center gap-2 rounded-xl glass px-3 py-2 text-xs text-white"><ShoppingBag size={14}/>Ouvrir la boutique</button></div>
          {!wallet?.orders.length ? <p className="mt-4 text-sm text-ink-400">Aucun achat de test.</p> :
            <div className="mt-4 space-y-3">{wallet.orders.map(order=><article key={order.id} className="rounded-xl border border-nexora-500/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-white">Commande Sandbox · {order.id.slice(0,8)}</p><p className="mt-1 text-[11px] text-ink-400">{new Date(order.created_at).toLocaleString('fr-FR')} · {order.status}</p></div><p className="text-sm font-semibold text-white">{money(order.total_cents,order.currency)}</p></div>
              <ul className="mt-3 space-y-1 text-xs text-ink-200">{order.lines.map((line,index)=><li key={`${line.productId}:${index}`}>{line.quantity} × {line.name} · {money(line.unitPriceCents,line.currency)} par article</li>)}</ul>
            </article>)}</div>}
        </section>
        <section className="card rounded-2xl p-5"><h2 className="flex items-center gap-2 font-semibold text-white"><ArrowDownToLine size={16}/>Registre Sandbox</h2>
          {!wallet?.ledger.length ? <p className="mt-3 text-sm text-ink-400">Aucun mouvement enregistré.</p> :
            <div className="mt-3 divide-y divide-nexora-500/10">{wallet.ledger.map(entry=><div key={entry.id} className="flex flex-wrap justify-between gap-3 py-3">
              <div><p className="text-sm text-white">{entry.note}</p><p className="mt-1 text-[11px] text-ink-400">{new Date(entry.created_at).toLocaleString('fr-FR')} · {entry.kind}</p></div>
              <div className="text-right"><p className={`text-sm font-semibold ${entry.amount_cents<0?'text-accent-orange':'text-accent-green'}`}>{entry.amount_cents<0?'−':'+'}{money(Math.abs(entry.amount_cents))}</p><p className="text-[11px] text-ink-400">Solde test {money(entry.balance_after_cents)}</p></div>
            </div>)}</div>}
        </section>
        <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-ink-400"><ArrowUpFromLine size={15} className="mt-0.5 shrink-0"/>Recharges réelles, retraits et virements restent désactivés. N’utilisez pas les crédits de test pour annoncer un paiement réel.</p>
      </>}
  </div>;
}
