import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { products, sellerOrders, transactions, formatPrice, formatNumber } from '@/data';
import { Store, TrendingUp, ShoppingBag, Users, Package, DollarSign, Star, Bell, Settings, Plus, BarChart3, Eye } from 'lucide-react';

type StudioTab = 'overview' | 'orders' | 'products' | 'analytics' | 'promotions';

export default function SellerStudio() {
  const { navigate, showToast } = useApp();
  const [tab, setTab] = useState<StudioTab>('overview');

  const totalRevenue = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalOrders = sellerOrders.length;
  const pendingOrders = sellerOrders.filter(o => o.status === 'pending' || o.status === 'processing').length;

  const statusColors: Record<string, string> = {
    pending: 'bg-accent-orange/15 text-accent-orange',
    processing: 'bg-accent-blue/15 text-accent-blue',
    shipped: 'bg-nexora-500/15 text-nexora-300',
    delivered: 'bg-accent-green/15 text-accent-green',
    cancelled: 'bg-accent-red/15 text-accent-red',
  };
  const statusLabels: Record<string, string> = {
    pending: 'En attente',
    processing: 'Traitement',
    shipped: 'Expédiée',
    delivered: 'Livrée',
    cancelled: 'Annulée',
  };

  const tabs: { key: StudioTab; label: string; icon: typeof Store }[] = [
    { key: 'overview', label: 'Vue d\'ensemble', icon: BarChart3 },
    { key: 'orders', label: 'Commandes', icon: ShoppingBag },
    { key: 'products', label: 'Produits', icon: Package },
    { key: 'analytics', label: 'Statistiques', icon: TrendingUp },
    { key: 'promotions', label: 'Promotions', icon: DollarSign },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-gradient">Studio Vendeur</h1>
          <p className="text-sm text-ink-300 mt-1">Gérez votre boutique en ligne</p>
        </div>
        <button
          onClick={() => navigate('publish')}
          className="bg-gradient-accent text-white text-sm font-semibold px-4 py-2.5 rounded-full flex items-center gap-2 hover:scale-[1.02] transition-transform"
        >
          <Plus size={16} /> Ajouter produit
        </button>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                tab === t.key ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'
              }`}
            >
              <Icon size={16} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Chiffre d\'affaires', value: formatPrice(totalRevenue), icon: DollarSign, color: 'text-accent-green bg-accent-green/15', change: '+24%' },
              { label: 'Commandes', value: totalOrders.toString(), icon: ShoppingBag, color: 'text-accent-blue bg-accent-blue/15', change: '+8' },
              { label: 'Produits actifs', value: products.filter(p => p.stock > 0).length.toString(), icon: Package, color: 'text-accent-purple bg-accent-purple/15', change: '12' },
              { label: 'Clients', value: '1 240', icon: Users, color: 'text-accent-orange bg-accent-orange/15', change: '+42' },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="card rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.color}`}>
                      <Icon size={18} />
                    </div>
                    <span className="text-xs text-accent-green font-medium">{s.change}</span>
                  </div>
                  <p className="text-lg font-bold text-white">{s.value}</p>
                  <p className="text-xs text-ink-300">{s.label}</p>
                </div>
              );
            })}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Commandes récentes</h3>
              <div className="space-y-3">
                {sellerOrders.slice(0, 4).map((o) => (
                  <div key={o.id} className="flex items-center gap-3">
                    <img src={o.productImage} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{o.productName}</p>
                      <p className="text-xs text-ink-300">@{o.buyerName} · {o.date}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-white">{formatPrice(o.amount, o.currency)}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColors[o.status]}`}>{statusLabels[o.status]}</span>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => setTab('orders')} className="w-full mt-4 text-xs text-accent-blue font-medium">Voir toutes les commandes →</button>
            </div>

            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Produits les plus vendus</h3>
              <div className="space-y-3">
                {[...products].sort((a, b) => b.sold - a.sold).slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <img src={p.images[0]} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{p.name}</p>
                      <p className="text-xs text-ink-300">{formatNumber(p.sold)} vendus</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-gradient-blue">{formatPrice(p.price, p.currency)}</p>
                      <div className="flex items-center gap-0.5 justify-end">
                        <Star size={10} className="text-accent-orange" fill="#F59E0B" />
                        <span className="text-xs text-ink-200">{p.rating}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {pendingOrders > 0 && (
            <div className="card rounded-2xl p-4 flex items-center gap-3 border-accent-orange/20">
              <div className="w-10 h-10 rounded-xl bg-accent-orange/15 flex items-center justify-center">
                <Bell size={18} className="text-accent-orange" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-white font-medium">{pendingOrders} commandes en attente de traitement</p>
                <p className="text-xs text-ink-300">Traitez-les rapidement pour satisfaire vos clients</p>
              </div>
              <button onClick={() => setTab('orders')} className="text-xs text-accent-orange font-semibold">Traiter →</button>
            </div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {sellerOrders.map((o) => (
            <div key={o.id} className="card rounded-2xl p-4 flex items-center gap-4">
              <img src={o.productImage} alt="" className="w-14 h-14 rounded-xl object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{o.productName}</p>
                <div className="flex items-center gap-2 mt-1">
                  <img src={o.buyerAvatar} alt="" className="w-5 h-5 rounded-full" />
                  <span className="text-xs text-ink-200">@{o.buyerName}</span>
                  <span className="text-xs text-ink-400">· {o.country}</span>
                </div>
                <p className="text-xs text-ink-300 mt-0.5">{o.date}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-bold text-white">{formatPrice(o.amount, o.currency)}</p>
                <span className={`text-[10px] px-2 py-0.5 rounded-full inline-block mt-1 ${statusColors[o.status]}`}>{statusLabels[o.status]}</span>
              </div>
              <button
                onClick={() => showToast('Détails de commande — mode démonstration', 'info')}
                className="w-9 h-9 rounded-xl glass flex items-center justify-center hover:bg-ink-700/60 shrink-0"
              >
                <Eye size={16} className="text-ink-100" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-3">
          {products.map((p) => (
            <div key={p.id} className="card rounded-2xl p-4 flex items-center gap-4">
              <img src={p.images[0]} alt="" className="w-14 h-14 rounded-xl object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{p.name}</p>
                <p className="text-xs text-ink-300">{p.category} · {formatNumber(p.sold)} vendus</p>
                <div className="flex items-center gap-3 mt-1 text-xs">
                  <span className="text-ink-200">Stock: <strong className={p.stock < 10 ? 'text-accent-orange' : 'text-white'}>{p.stock}</strong></span>
                  <span className="text-ink-200">{formatPrice(p.price, p.currency)}</span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => navigate('product', { productId: p.id })} className="w-9 h-9 rounded-xl glass flex items-center justify-center hover:bg-ink-700/60">
                  <Eye size={16} className="text-ink-100" />
                </button>
                <button onClick={() => showToast('Édition de produit — mode démonstration', 'info')} className="w-9 h-9 rounded-xl glass flex items-center justify-center hover:bg-ink-700/60">
                  <Settings size={16} className="text-ink-100" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="card rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-4">Évolution du chiffre d'affaires</h3>
            <div className="flex items-end gap-2 h-40">
              {[40, 55, 45, 70, 60, 85, 75, 95, 80, 100, 90, 110].map((h, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full bg-gradient-to-t from-nexora-600 to-accent-blue rounded-t-lg transition-all hover:opacity-80"
                    style={{ height: `${h}%` }}
                  />
                  <span className="text-[8px] text-ink-400">{['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Top pays par ventes</h3>
              <div className="space-y-3">
                {[
                  { country: 'Côte d\'Ivoire', flag: '🇨🇮', sales: 45, amount: 1349 },
                  { country: 'France', flag: '🇫🇷', sales: 28, amount: 984 },
                  { country: 'Nigeria', flag: '🇳🇬', sales: 18, amount: 540 },
                  { country: 'Ghana', flag: '🇬🇭', sales: 9, amount: 286 },
                ].map((c) => (
                  <div key={c.country} className="flex items-center gap-3">
                    <span className="text-lg">{c.flag}</span>
                    <div className="flex-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-white">{c.country}</span>
                        <span className="text-ink-300">{c.sales}%</span>
                      </div>
                      <div className="h-1.5 bg-ink-700 rounded-full mt-1 overflow-hidden">
                        <div className="h-full bg-gradient-accent rounded-full" style={{ width: `${c.sales}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Satisfaction clients</h3>
              <div className="text-center mb-4">
                <p className="text-4xl font-bold text-gradient">4.8</p>
                <div className="flex items-center justify-center gap-0.5 mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={14} className="text-accent-orange" fill="#F59E0B" />
                  ))}
                </div>
                <p className="text-xs text-ink-300 mt-1">Basé sur 1 247 avis</p>
              </div>
              <div className="space-y-2">
                {[5, 4, 3, 2, 1].map((star) => (
                  <div key={star} className="flex items-center gap-2">
                    <span className="text-xs text-ink-200 w-3">{star}</span>
                    <Star size={10} className="text-accent-orange" fill="#F59E0B" />
                    <div className="flex-1 h-1.5 bg-ink-700 rounded-full overflow-hidden">
                      <div className="h-full bg-accent-orange rounded-full" style={{ width: `${star === 5 ? 78 : star === 4 ? 15 : star === 3 ? 5 : 1}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'promotions' && (
        <div className="space-y-4">
          <div className="card rounded-2xl p-6">
            <h3 className="text-sm font-semibold text-white mb-2">Créer une promotion</h3>
            <p className="text-xs text-ink-300 mb-4">Boostez la visibilité de vos produits</p>
            <div className="grid md:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-xs text-ink-200 mb-1.5 block">Produit à promouvoir</label>
                <select className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white outline-none border border-nexora-500/10">
                  {products.slice(0, 6).map((p) => <option key={p.id} className="bg-ink-850">{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-ink-200 mb-1.5 block">Budget ($)</label>
                <input type="number" placeholder="ex: 25" className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10" />
              </div>
            </div>
            <button onClick={() => showToast('Promotion créée — mode démonstration')} className="w-full bg-gradient-accent text-white font-semibold py-3 rounded-2xl">
              Lancer la promotion
            </button>
          </div>

          <div className="card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-3">Promotions actives</h3>
            <div className="space-y-3">
              {[
                { name: 'Soldes Wax Premium', budget: 23.99, reach: 12400, clicks: 340 },
                { name: 'Promo Beauté Naturelle', budget: 12.99, reach: 8200, clicks: 210 },
              ].map((promo) => (
                <div key={promo.name} className="glass rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-white font-medium">{promo.name}</p>
                    <span className="text-xs text-accent-green">Active</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div><p className="text-ink-300">Budget</p><p className="text-white font-medium">{formatPrice(promo.budget)}</p></div>
                    <div><p className="text-ink-300">Portée</p><p className="text-white font-medium">{formatNumber(promo.reach)}</p></div>
                    <div><p className="text-ink-300">Clics</p><p className="text-white font-medium">{promo.clicks}</p></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
