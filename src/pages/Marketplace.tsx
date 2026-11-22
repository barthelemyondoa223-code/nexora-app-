import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { products, shops, categories, formatNumber } from '@/data';
import { ProductCard } from '@/pages/Discover';
import { Store, CheckCircle2, Star, MapPin } from 'lucide-react';

export default function Marketplace() {
  const { navigate } = useApp();
  const [category, setCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'price-low' | 'price-high'>('popular');

  let filtered = category ? products.filter(p => p.category === category) : products;
  filtered = [...filtered].sort((a, b) => {
    if (sortBy === 'price-low') return a.price - b.price;
    if (sortBy === 'price-high') return b.price - a.price;
    if (sortBy === 'newest') return 0;
    return b.sold - a.sold;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-gradient">Marketplace</h1>
          <p className="text-sm text-ink-300 mt-1">Boutiques internationales & produits authentiques</p>
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="bg-ink-800/60 rounded-full px-4 py-2 text-sm text-white outline-none border border-nexora-500/10 cursor-pointer"
        >
          <option value="popular" className="bg-ink-850">Populaires</option>
          <option value="newest" className="bg-ink-850">Nouveautés</option>
          <option value="price-low" className="bg-ink-850">Prix croissant</option>
          <option value="price-high" className="bg-ink-850">Prix décroissant</option>
        </select>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
        <button
          onClick={() => setCategory(null)}
          className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
            !category ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'
          }`}
        >
          Toutes
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(category === cat ? null : cat)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
              category === cat ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-ink-100 flex items-center gap-2">
            <Store size={16} className="text-accent-purple" /> Boutiques en vedette
          </h3>
          <button className="text-xs text-accent-blue hover:underline">Voir tout</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {shops.slice(0, 3).map((s) => (
            <button
              key={s.id}
              onClick={() => navigate('shop', { shopId: s.id })}
              className="card card-hover rounded-2xl overflow-hidden text-left"
            >
              <div className="relative h-24">
                <img src={s.banner} alt="" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent" />
              </div>
              <div className="p-4 -mt-8 relative">
                <img src={s.avatar} alt={s.name} className="w-12 h-12 rounded-2xl border-2 border-ink-800 object-cover mb-2" />
                <div className="flex items-center gap-1">
                  <p className="font-semibold text-white text-sm">{s.name}</p>
                  {s.isVerified && <CheckCircle2 size={14} className="text-accent-blue" />}
                </div>
                <p className="text-xs text-ink-300 line-clamp-1">{s.description}</p>
                <div className="flex items-center gap-3 mt-2 text-xs text-ink-200">
                  <span className="flex items-center gap-0.5"><Star size={10} className="text-accent-orange" fill="#F59E0B" /> {s.rating}</span>
                  <span>{formatNumber(s.followers)} abonnés</span>
                  <span className="flex items-center gap-0.5"><MapPin size={10} /> {s.country}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-ink-100 mb-3">
          {category ? `${category} (${filtered.length})` : `Tous les produits (${filtered.length})`}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} onClick={() => navigate('product', { productId: p.id })} />
          ))}
        </div>
      </div>
    </div>
  );
}
