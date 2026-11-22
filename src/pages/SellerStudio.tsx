import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getShopifySellerDashboard, type ShopifySellerDashboard } from '@/lib/shopifyApi';
import { formatPrice } from '@/data';
import { BarChart3, ExternalLink, Package, RefreshCw, ShoppingBag, Store } from 'lucide-react';

type StudioTab = 'overview' | 'orders' | 'products';

const financialLabels: Record<string, string> = {
  PAID: 'Payée',
  PENDING: 'En attente',
  AUTHORIZED: 'Autorisée',
  PARTIALLY_PAID: 'Partiellement payée',
  PARTIALLY_REFUNDED: 'Partiellement remboursée',
  REFUNDED: 'Remboursée',
  VOIDED: 'Annulée',
};

const fulfillmentLabels: Record<string, string> = {
  FULFILLED: 'Expédiée',
  PARTIALLY_FULFILLED: 'Partiellement expédiée',
  UNFULFILLED: 'À traiter',
  ON_HOLD: 'En attente',
  RESTOCKED: 'Réapprovisionnée',
};

export default function SellerStudio() {
  const { currentUser } = useApp();
  const canManage = Boolean(currentUser?.isSeller || currentUser?.isAdmin);
  const [tab, setTab] = useState<StudioTab>('overview');
  const [dashboard, setDashboard] = useState<ShopifySellerDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError('');
    try {
      setDashboard(await getShopifySellerDashboard());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Les données Shopify ne peuvent pas être chargées.');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!canManage) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card rounded-3xl p-8 text-center">
          <Store size={34} className="mx-auto mb-4 text-accent-blue" />
          <h1 className="font-display text-xl font-bold text-white">Accès vendeur requis</h1>
          <p className="mt-2 text-sm text-ink-300">Le studio vendeur et les commandes Shopify sont réservés aux comptes vendeur ou administrateur.</p>
        </div>
      </div>
    );
  }

  const orders = dashboard?.orders ?? [];
  const products = dashboard?.products ?? [];
  const paidOrders = orders.filter(order => order.financialStatus === 'PAID');
  const revenue = paidOrders.reduce((total, order) => total + order.total, 0);
  const currency = paidOrders[0]?.currency || orders[0]?.currency || 'USD';
  const needsFulfillment = orders.filter(order => order.fulfillmentStatus === 'UNFULFILLED').length;
  const tabs: Array<{ id: StudioTab; label: string; icon: typeof Store }> = [
    { id: 'overview', label: 'Vue d’ensemble', icon: BarChart3 },
    { id: 'orders', label: `Commandes (${orders.length})`, icon: ShoppingBag },
    { id: 'products', label: `Produits (${products.length})`, icon: Package },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-gradient">Studio Vendeur</h1>
          <p className="mt-1 text-sm text-ink-300">Données de la boutique Shopify connectée</p>
        </div>
        {dashboard && <div className="flex gap-2">
          <a href={dashboard.adminProductsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-4 py-2 text-sm text-white"><ExternalLink size={14} /> Gérer les produits</a>
          <a href={dashboard.adminOrdersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full glass px-4 py-2 text-sm text-white"><ExternalLink size={14} /> Gérer les commandes</a>
        </div>}
      </div>

      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-400/20 p-4 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="inline-flex items-center gap-2 underline"><RefreshCw size={14} /> Réessayer</button></div>}
      {loading && <p role="status" className="py-12 text-center text-sm text-ink-300">Chargement des données Shopify…</p>}

      {!loading && !error && dashboard && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card rounded-2xl p-4"><p className="text-xs text-ink-300">Commandes chargées</p><p className="mt-2 text-xl font-bold text-white">{orders.length}</p></div>
            <div className="card rounded-2xl p-4"><p className="text-xs text-ink-300">Commandes payées</p><p className="mt-2 text-xl font-bold text-white">{paidOrders.length}</p></div>
            <div className="card rounded-2xl p-4"><p className="text-xs text-ink-300">Ventes payées récentes</p><p className="mt-2 text-xl font-bold text-white">{formatPrice(revenue, currency)}</p></div>
            <div className="card rounded-2xl p-4"><p className="text-xs text-ink-300">À traiter</p><p className="mt-2 text-xl font-bold text-white">{needsFulfillment}</p></div>
          </div>
          <p className="mb-5 text-xs text-ink-400">Les indicateurs de commandes portent sur les 50 commandes les plus récentes retournées par Shopify.</p>

          <div className="mb-5 flex gap-2 overflow-x-auto scrollbar-hide">
            {tabs.map(item => {
              const Icon = item.icon;
              return <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm ${tab === item.id ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}><Icon size={15} />{item.label}</button>;
            })}
          </div>

          {tab === 'overview' && (
            <section className="card rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-white">Commandes récentes</h2>
                <button onClick={() => setTab('orders')} className="text-xs text-accent-blue">Voir toutes</button>
              </div>
              <OrdersTable orders={orders.slice(0, 5)} />
              {orders.length === 0 && <p className="py-8 text-center text-sm text-ink-300">Aucune commande Shopify pour le moment.</p>}
            </section>
          )}

          {tab === 'orders' && (
            <section className="card rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-white">Commandes Shopify</h2><span className="text-xs text-ink-400">50 dernières au maximum</span></div>
              <OrdersTable orders={orders} />
              {orders.length === 0 && <p className="py-8 text-center text-sm text-ink-300">Aucune commande Shopify pour le moment.</p>}
            </section>
          )}

          {tab === 'products' && (
            <section className="card rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-white">Produits Shopify</h2><span className="text-xs text-ink-400">50 derniers au maximum</span></div>
              {products.length === 0 ? <p className="py-8 text-center text-sm text-ink-300">Aucun produit n’a encore été créé dans Shopify.</p> : (
                <div className="space-y-3">
                  {products.map(product => (
                    <article key={product.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-nexora-500/10 p-3">
                      <img src={product.imageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{product.title}</p>
                        <p className="mt-1 text-xs text-ink-300">{product.status} · Stock total : {product.totalInventory}</p>
                        <p className="mt-1 text-xs text-ink-400">{product.variants.length} variante{product.variants.length !== 1 ? 's' : ''}</p>
                      </div>
                      <a href={dashboard.adminProductsUrl} target="_blank" rel="noreferrer" className="rounded-lg glass px-3 py-2 text-xs text-white">Modifier dans Shopify</a>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          <p className="mt-4 text-xs text-ink-400">Les modifications de produits, de stock et le traitement des commandes sont effectués dans Shopify. Les ventes de ce tableau ne représentent pas un solde retirable.</p>
        </>
      )}
    </div>
  );
}

function OrdersTable({ orders }: { orders: ShopifySellerDashboard['orders'] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead><tr className="border-b border-nexora-500/10 text-xs text-ink-400"><th className="py-3">Commande</th><th className="py-3">Date</th><th className="py-3">Articles</th><th className="py-3">Paiement</th><th className="py-3">Traitement</th><th className="py-3 text-right">Total</th></tr></thead>
        <tbody>
          {orders.map(order => (
            <tr key={order.id} className="border-b border-nexora-500/5 text-ink-200">
              <td className="py-3 font-medium text-white">{order.name}</td>
              <td className="py-3">{new Date(order.createdAt).toLocaleDateString('fr-FR')}</td>
              <td className="py-3">{order.items.map(item => `${item.title} × ${item.quantity}`).join(', ') || '—'}</td>
              <td className="py-3">{financialLabels[order.financialStatus] || order.financialStatus}</td>
              <td className="py-3">{fulfillmentLabels[order.fulfillmentStatus] || order.fulfillmentStatus}</td>
              <td className="py-3 text-right font-medium text-white">{formatPrice(order.total, order.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
