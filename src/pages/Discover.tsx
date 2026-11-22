import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { videoPosts, products, users, shops, trendingHashtags, categories, countries, formatNumber, formatPrice } from '@/data';
import { Search, TrendingUp, Flame, ShoppingBag, Users, Store, Filter, MapPin, Star, CheckCircle2 } from 'lucide-react';

type Tab = 'all' | 'videos' | 'creators' | 'products' | 'shops';

export default function Discover() {
  const { navigate } = useApp();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState<'all' | 'low' | 'mid' | 'high'>('all');

  const filteredVideos = videoPosts.filter(v =>
    v.caption.toLowerCase().includes(query.toLowerCase()) ||
    v.hashtags.some(h => h.includes(query.toLowerCase())) ||
    v.username.includes(query.toLowerCase())
  );
  const filteredCreators = users.filter(u => u.id !== 'u_me' && (
    u.displayName.toLowerCase().includes(query.toLowerCase()) ||
    u.username.toLowerCase().includes(query.toLowerCase())
  ));
  const filteredProducts = products.filter(p => {
    const matchQuery = p.name.toLowerCase().includes(query.toLowerCase()) || p.tags.some(t => t.includes(query.toLowerCase()));
    const matchCat = !selectedCategory || p.category === selectedCategory;
    const matchCountry = !selectedCountry || p.country === selectedCountry;
    const matchPrice = priceRange === 'all' || (priceRange === 'low' && p.price < 15) || (priceRange === 'mid' && p.price >= 15 && p.price < 50) || (priceRange === 'high' && p.price >= 50);
    return matchQuery && matchCat && matchCountry && matchPrice;
  });
  const filteredShops = shops.filter(s => s.name.toLowerCase().includes(query.toLowerCase()) || s.description.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-300" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher vidéos, créateurs, produits..."
            className="w-full bg-ink-800/60 rounded-full pl-11 pr-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-12 h-12 rounded-full glass flex items-center justify-center hover:bg-ink-700/60 transition-colors"
        >
          <Filter size={18} className={showFilters ? 'text-accent-blue' : 'text-ink-100'} />
        </button>
      </div>

      {showFilters && (
        <div className="card p-4 mb-6 animate-fade-in-up space-y-4">
          <div>
            <h4 className="text-xs font-semibold text-ink-200 mb-2 uppercase tracking-wider">Catégories</h4>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    selectedCategory === cat ? 'bg-gradient-blue text-white' : 'bg-ink-700/40 text-ink-200 hover:bg-ink-600/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink-200 mb-2 uppercase tracking-wider">Pays</h4>
            <div className="flex flex-wrap gap-2">
              {countries.map((c) => (
                <button
                  key={c.code}
                  onClick={() => setSelectedCountry(selectedCountry === c.nameFr ? null : c.nameFr)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    selectedCountry === c.nameFr ? 'bg-gradient-blue text-white' : 'bg-ink-700/40 text-ink-200 hover:bg-ink-600/40'
                  }`}
                >
                  {c.flag} {c.nameFr}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink-200 mb-2 uppercase tracking-wider">Prix</h4>
            <div className="flex gap-2">
              {[
                { key: 'all', label: 'Tous' },
                { key: 'low', label: '< $15' },
                { key: 'mid', label: '$15 - $50' },
                { key: 'high', label: '> $50' },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPriceRange(p.key as typeof priceRange)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    priceRange === p.key ? 'bg-gradient-blue text-white' : 'bg-ink-700/40 text-ink-200 hover:bg-ink-600/40'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {([
          { key: 'all', label: 'Tout', icon: Flame },
          { key: 'videos', label: 'Vidéos', icon: TrendingUp },
          { key: 'creators', label: 'Créateurs', icon: Users },
          { key: 'products', label: 'Produits', icon: ShoppingBag },
          { key: 'shops', label: 'Boutiques', icon: Store },
        ] as { key: Tab; label: string; icon: typeof Flame }[]).map((t) => {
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

      {!query && tab === 'all' && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-ink-100 mb-3 flex items-center gap-2">
            <TrendingUp size={16} className="text-accent-blue" /> Tendances
          </h3>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2">
            {trendingHashtags.map((h) => (
              <button
                key={h.tag}
                onClick={() => setQuery(h.tag)}
                className="card card-hover px-4 py-3 rounded-2xl min-w-[140px] text-left"
              >
                <p className="text-sm font-bold text-gradient">#{h.tag}</p>
                <p className="text-xs text-ink-300 mt-1">{h.posts} publications</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {(tab === 'all' || tab === 'videos') && filteredVideos.length > 0 && (
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-ink-100 mb-3 flex items-center gap-2">
            <TrendingUp size={16} className="text-accent-pink" /> Vidéos tendances
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredVideos.slice(0, 6).map((v) => (
              <button
                key={v.id}
                onClick={() => navigate('home')}
                className="relative aspect-[9/16] rounded-2xl overflow-hidden group card-hover"
              >
                <img src={v.posterUrl} alt="" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                <div className="absolute bottom-2 left-2 right-2">
                  <p className="text-xs text-white font-medium line-clamp-2">{v.caption}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <img src={v.avatar} alt="" onClick={(e) => { e.stopPropagation(); navigate('profile', { userId: v.userId }); }} className="w-4 h-4 rounded-full cursor-pointer hover:ring-1 hover:ring-accent-blue/50 transition-all" />
                    <span className="text-[10px] text-ink-200 cursor-pointer hover:text-accent-blue transition-colors" onClick={(e) => { e.stopPropagation(); navigate('profile', { userId: v.userId }); }}>@{v.username}</span>
                  </div>
                </div>
                <div className="absolute top-2 right-2 glass-strong rounded-full px-2 py-0.5">
                  <span className="text-[10px] text-white font-medium flex items-center gap-1">
                    <Flame size={10} className="text-accent-orange" /> {formatNumber(v.views)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'creators') && filteredCreators.length > 0 && (
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-ink-100 mb-3 flex items-center gap-2">
            <Users size={16} className="text-accent-green" /> Créateurs populaires
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredCreators.slice(0, 8).map((u) => (
              <button
                key={u.id}
                onClick={() => navigate('profile', { userId: u.id })}
                className="card card-hover p-4 rounded-2xl text-center"
              >
                <img src={u.avatar} alt={u.displayName} className="w-16 h-16 rounded-full mx-auto mb-2 object-cover border-2 border-nexora-500/30" />
                <div className="flex items-center justify-center gap-1">
                  <p className="text-sm font-semibold text-white truncate">{u.displayName}</p>
                  {u.isVerified && <CheckCircle2 size={14} className="text-accent-blue shrink-0" />}
                </div>
                <p className="text-xs text-ink-300">@{u.username}</p>
                <p className="text-xs text-ink-200 mt-1">{formatNumber(u.followers)} abonnés</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'products') && filteredProducts.length > 0 && (
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-ink-100 mb-3 flex items-center gap-2">
            <ShoppingBag size={16} className="text-accent-blue" /> Produits populaires
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} onClick={() => navigate('product', { productId: p.id })} />
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'shops') && filteredShops.length > 0 && (
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-ink-100 mb-3 flex items-center gap-2">
            <Store size={16} className="text-accent-purple" /> Boutiques populaires
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredShops.map((s) => (
              <button
                key={s.id}
                onClick={() => navigate('shop', { shopId: s.id })}
                className="card card-hover p-4 rounded-2xl flex items-center gap-4 text-left"
              >
                <img src={s.avatar} alt={s.name} className="w-14 h-14 rounded-2xl object-cover" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="font-semibold text-white text-sm truncate">{s.name}</p>
                    {s.isVerified && <CheckCircle2 size={14} className="text-accent-blue shrink-0" />}
                  </div>
                  <p className="text-xs text-ink-300 truncate">{s.description}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-ink-200">
                    <span className="flex items-center gap-0.5"><Star size={10} className="text-accent-orange" fill="#F59E0B" /> {s.rating}</span>
                    <span>{formatNumber(s.followers)} abonnés</span>
                    <span className="flex items-center gap-0.5"><MapPin size={10} /> {s.country}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {query && filteredVideos.length === 0 && filteredCreators.length === 0 && filteredProducts.length === 0 && filteredShops.length === 0 && (
        <div className="text-center py-20">
          <Search size={48} className="text-ink-500 mx-auto mb-3" />
          <p className="text-ink-200">Aucun résultat pour "{query}"</p>
        </div>
      )}
    </div>
  );
}

export function ProductCard({ product, onClick }: { product: typeof products[0]; onClick: () => void }) {
  const { likedProducts, toggleProductLike } = useApp();
  const liked = likedProducts.has(product.id);

  return (
    <div onClick={onClick} className="card card-hover rounded-2xl overflow-hidden cursor-pointer group">
      <div className="relative aspect-square overflow-hidden">
        <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        {product.oldPrice && (
          <span className="absolute top-2 left-2 bg-accent-pink text-white text-[10px] font-bold px-2 py-1 rounded-lg">
            -{Math.round((1 - product.price / product.oldPrice) * 100)}%
          </span>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); toggleProductLike(product.id); }}
          className="absolute top-2 right-2 w-8 h-8 rounded-full glass-strong flex items-center justify-center"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={liked ? '#EC4899' : 'none'} stroke={liked ? '#EC4899' : 'white'} strokeWidth="2">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5l7 7Z"/>
          </svg>
        </button>
      </div>
      <div className="p-3">
        <p className="text-xs font-medium text-white line-clamp-2 mb-1">{product.name}</p>
        <div className="flex items-center gap-1 mb-1">
          <span className="text-xs text-ink-300">{product.shopName}</span>
          {product.shopVerified && <CheckCircle2 size={10} className="text-accent-blue" />}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-bold text-gradient-blue">{formatPrice(product.price, product.currency)}</span>
          {product.oldPrice && <span className="text-xs text-ink-400 line-through">{formatPrice(product.oldPrice, product.currency)}</span>}
        </div>
        <div className="flex items-center gap-2 mt-1 text-[10px] text-ink-300">
          <span className="flex items-center gap-0.5"><Star size={10} className="text-accent-orange" fill="#F59E0B" /> {product.rating}</span>
          <span>{formatNumber(product.sold)} vendus</span>
        </div>
      </div>
    </div>
  );
}
