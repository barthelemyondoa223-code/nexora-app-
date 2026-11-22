import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { shops, products, conversations, users, formatNumber } from '@/data';
import { ArrowLeft, CheckCircle2, Star, MapPin, Store, Share2, MessageCircle, ChevronRight, Grid3x3 } from 'lucide-react';
import { ProductCard } from '@/pages/Discover';

export default function Shop() {
  const { pageData, navigate, followingShops, toggleShopFollow, showToast } = useApp();
  const [tab, setTab] = useState<'products' | 'about'>('products');

  const shop = shops.find(s => s.id === pageData?.shopId) || shops[0];
  const shopProducts = products.filter(p => p.shopId === shop.id);
  const isFollowing = followingShops.has(shop.id);
  const shopConv = conversations.find(c => c.shopName === shop.name);
  const shopOwner = users.find(u => u.avatar === shop.avatar);

  return (
    <div className="max-w-5xl mx-auto pb-24 lg:pb-6">
      <div className="relative h-40 md:h-52">
        <img src={shop.banner} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent" />
        <button onClick={() => navigate('marketplace')} className="absolute top-4 left-4 w-9 h-9 rounded-full glass-strong flex items-center justify-center">
          <ArrowLeft size={18} className="text-white" />
        </button>
        <button onClick={() => showToast('Lien de boutique copié!')} className="absolute top-4 right-4 w-9 h-9 rounded-full glass-strong flex items-center justify-center">
          <Share2 size={18} className="text-white" />
        </button>
      </div>

      <div className="px-4 lg:px-6 -mt-10 relative">
        <img src={shop.avatar} alt={shop.name} className="w-20 h-20 rounded-3xl border-4 border-ink-900 object-cover" />

        <div className="mt-3 flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">{shop.name}</h1>
              {shop.isVerified && <CheckCircle2 size={18} className="text-accent-blue" />}
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-ink-200">
              <span className="flex items-center gap-1"><Star size={12} className="text-accent-orange" fill="#F59E0B" /> {shop.rating}</span>
              <span className="flex items-center gap-1"><MapPin size={12} /> {shop.country}</span>
              <span className="flex items-center gap-1"><Store size={12} /> {formatNumber(shop.productCount)} produits</span>
            </div>
            <p className="text-sm text-ink-100 mt-2">{shop.description}</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => shopConv && navigate('messages', { messageUserId: shopConv.userId })}
              className="w-11 h-11 rounded-full glass flex items-center justify-center hover:bg-ink-700/60"
            >
              <MessageCircle size={20} className="text-ink-100" />
            </button>
            <button
              onClick={() => toggleShopFollow(shop.id)}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                isFollowing ? 'glass text-white border border-white/20' : 'bg-gradient-accent text-white'
              }`}
            >
              {isFollowing ? 'Abonné' : 'Suivre'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-5">
          {[
            { label: 'Abonnés', value: formatNumber(shop.followers) },
            { label: 'Produits', value: shop.productCount.toString() },
            { label: 'Ventes', value: formatNumber(shop.salesCount) },
            { label: 'Note', value: shop.rating.toString() },
          ].map((s) => (
            <div key={s.label} className="card rounded-xl py-3 text-center">
              <p className="text-lg font-bold text-white">{s.value}</p>
              <p className="text-[10px] text-ink-300">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-2 mt-5">
          {shop.categories.map((c) => (
            <span key={c} className="px-3 py-1.5 rounded-full bg-nexora-500/15 text-nexora-300 text-xs font-medium">{c}</span>
          ))}
        </div>

        <div className="flex gap-1 mt-6 border-b border-nexora-500/15">
          {([
            { key: 'products', label: 'Produits', icon: Grid3x3 },
            { key: 'about', label: 'À propos', icon: Store },
          ] as { key: 'products' | 'about'; label: string; icon: typeof Grid3x3 }[]).map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-all relative ${active ? 'text-white' : 'text-ink-300'}`}
              >
                <Icon size={16} /> {t.label}
                {active && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-accent rounded-full" />}
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {tab === 'products' && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {shopProducts.map((p) => (
                <ProductCard key={p.id} product={p} onClick={() => navigate('product', { productId: p.id })} />
              ))}
              {shopProducts.length === 0 && (
                <div className="col-span-full text-center py-12 text-ink-300 text-sm">Aucun produit disponible</div>
              )}
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-4">
              <div className="card rounded-2xl p-5">
                <h3 className="text-sm font-semibold text-white mb-2">À propos de la boutique</h3>
                <p className="text-sm text-ink-100">{shop.description}</p>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="glass rounded-xl p-3">
                    <p className="text-xs text-ink-300">Pays</p>
                    <p className="text-sm text-white font-medium">{shop.country}</p>
                  </div>
                  <div className="glass rounded-xl p-3">
                    <p className="text-xs text-ink-300">Catégories</p>
                    <p className="text-sm text-white font-medium">{shop.categories.join(', ')}</p>
                  </div>
                  <div className="glass rounded-xl p-3">
                    <p className="text-xs text-ink-300">Note moyenne</p>
                    <p className="text-sm text-white font-medium flex items-center gap-1">
                      <Star size={14} className="text-accent-orange" fill="#F59E0B" /> {shop.rating} / 5
                    </p>
                  </div>
                  <div className="glass rounded-xl p-3">
                    <p className="text-xs text-ink-300">Total des ventes</p>
                    <p className="text-sm text-white font-medium">{formatNumber(shop.salesCount)} commandes</p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => shopConv && navigate('messages', { messageUserId: shopConv.userId })}
                className="w-full card rounded-2xl p-4 flex items-center gap-3 hover:border-accent-blue/30 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-blue flex items-center justify-center">
                  <MessageCircle size={20} className="text-white" />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-sm font-semibold text-white">Contacter le vendeur</p>
                  <p className="text-xs text-ink-300">Posez vos questions avant d'acheter</p>
                </div>
                <ChevronRight size={18} className="text-ink-400" />
              </button>

              {shopOwner && (
                <button
                  onClick={() => navigate('profile', { userId: shopOwner.id })}
                  className="w-full card rounded-2xl p-4 flex items-center gap-3 hover:border-accent-blue/30 transition-colors text-left"
                >
                  <img src={shopOwner.avatar} alt={shopOwner.displayName} className="w-10 h-10 rounded-xl object-cover" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white">Profil du créateur</p>
                    <p className="text-xs text-ink-300">@{shopOwner.username}</p>
                  </div>
                  <ChevronRight size={18} className="text-ink-400" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
