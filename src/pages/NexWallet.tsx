import { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, RefreshCw, ShoppingBag } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getSandboxWallet, type SandboxWallet } from '@/lib/sandboxCommerceApi';
import { formatPrice } from '@/data';

const money = (cents:number,currency='USD') => formatPrice(cents/100,currency);

export default function NexWallet() {
  const { navigate } = useApp();
  const [archive, setArchive] = useState<SandboxWallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setArchive(await getSandboxWallet()); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'L’historique des tests ne peut pas être chargé.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return <div className="mx-auto max-w-5xl px-4 py-8 pb-24 lg:px-6 lg:pb-6">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold text-gradient">Historique des tests de paiement</h1>
        <p className="mt-1 text-sm text-ink-300">Les anciens crédits et achats Sandbox sont archivés; aucune opération fictive ne peut désormais être créée.</p>
      </div>
      <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-sm text-white disabled:opacity-50"><RefreshCw size={15} className={loading?'animate-spin':''}/>Actualiser</button>
    </header>
    <div className="mb-6 rounded-2xl border border-accent-orange/20 bg-accent-orange/5 p-4 text-sm leading-relaxed text-ink-100">
      Cet historique n’est ni un portefeuille ni une preuve de paiement. Les montants Sandbox n’ont aucune valeur monétaire, ne débloquent aucun avantage et ne sont pas comptés comme revenus.
    </div>
    {loading ? <p role="status" className="py-8 text-center text-sm text-ink-300">Chargement de l’historique…</p> :
      error ? <div role="alert" className="card rounded-2xl p-5 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div> :
      <>
        {archive && archive.balanceCents > 0 && <p className="mb-5 rounded-xl border border-white/[.07] p-4 text-sm text-ink-200">Ancien solde fictif non utilisable : <strong>{money(archive.balanceCents,archive.currency)}</strong></p>}
        <section className="card mb-6 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-white">Anciennes commandes d’essai</h2><p className="mt-1 text-xs text-ink-300">Elles n’ont jamais été transmises à Shopify et ne représentent pas des achats payés.</p></div>
            <button onClick={()=>navigate('marketplace')} className="inline-flex items-center gap-2 rounded-xl glass px-3 py-2 text-xs text-white"><ShoppingBag size={14}/>Ouvrir la boutique</button>
          </div>
          {!archive?.orders.length ? <p className="mt-4 text-sm text-ink-400">Aucune commande d’essai archivée.</p> :
            <div className="mt-4 space-y-3">{archive.orders.map(order=><article key={order.id} className="rounded-xl border border-nexora-500/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-sm font-semibold text-white">Commande d’essai · {order.id.slice(0,8)}</p><p className="mt-1 text-[11px] text-ink-400">{new Date(order.created_at).toLocaleString('fr-FR')} · jamais payée</p></div>
                <p className="text-sm font-semibold text-ink-300">{money(order.total_cents,order.currency)} · fictif</p>
              </div>
              <ul className="mt-3 space-y-1 text-xs text-ink-200">{order.lines.map((line,index)=><li key={`${line.productId}:${index}`}>{line.quantity} × {line.name} · {money(line.unitPriceCents,line.currency)} (test)</li>)}</ul>
            </article>)}</div>}
        </section>
        <section className="card rounded-2xl p-5">
          <h2 className="flex items-center gap-2 font-semibold text-white"><ArrowDownToLine size={16}/>Registre historique Sandbox</h2>
          {!archive?.ledger.length ? <p className="mt-3 text-sm text-ink-400">Aucun mouvement de test archivé.</p> :
            <div className="mt-3 divide-y divide-nexora-500/10">{archive.ledger.map(entry=><div key={entry.id} className="flex flex-wrap justify-between gap-3 py-3">
              <div><p className="text-sm text-white">{entry.note}</p><p className="mt-1 text-[11px] text-ink-400">{new Date(entry.created_at).toLocaleString('fr-FR')} · test archivé</p></div>
              <div className="text-right"><p className="text-sm font-semibold text-ink-300">{entry.amount_cents<0?'−':'+'}{money(Math.abs(entry.amount_cents))} fictifs</p><p className="text-[11px] text-ink-400">Solde test {money(entry.balance_after_cents)} · non utilisable</p></div>
            </div>)}</div>}
        </section>
      </>}
  </div>;
}
