import { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useShopifyCatalog } from '@/hooks/useShopifyCatalog';
import { ShopifyProductCard } from '@/components/ShopifyProductCard';
import { ExternalLink, Store } from 'lucide-react';
import SellerCatalog from '@/components/SellerCatalog';

type SortOption = 'title' | 'price-low' | 'price-high';

export default function Marketplace() {
  const { navigate } = useApp();
  const { catalog, products, loading, error, refresh } = useShopifyCatalog();
  const [category, setCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('title');
  const categories = [...new Set(products.map(product => product.category).filter(Boolean))].sort();
  const filtered = useMemo(() => {
    const result = category ? products.filter(product => product.category === category) : [...products];
    return result.sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      return a.name.localeCompare(b.name);
    });
  }, [category, products, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <SellerCatalog />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
            <h1 className="font-display text-2xl font-bold text-gradient">Boutique NEXORA</h1>
            <p className="mt-1 text-sm text-ink-300">
            {catalog ? `Boutiques vendeurs et catalogue de ${catalog.store.name}` : 'Boutiques des vendeurs NEXORA et catalogue Shopify'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {catalog?.store.storefrontUrl && <a href={catalog.store.storefrontUrl} target="_blank" rel="noreferrer" className="rounded-full glass p-2 text-ink-200" aria-label="Ouvrir la boutique Shopify"><ExternalLink size={16} /></a>}
          <select value={sortBy} onChange={event => setSortBy(event.target.value as SortOption)}
            className="cursor-pointer rounded-full border border-nexora-500/10 bg-ink-800/60 px-4 py-2 text-sm text-white outline-none">
            <option value="title">Nom</option>
            <option value="price-low">Prix croissant</option>
            <option value="price-high">Prix décroissant</option>
          </select>
        </div>
      </div>

      {(error || catalog?.connectionStatus === 'unavailable') && <div role="alert" className="mb-5 rounded-2xl border border-accent-orange/20 bg-accent-orange/5 p-4 text-sm text-ink-100">{error || catalog?.connectionMessage}<button onClick={() => void refresh()} className="ml-2 font-semibold underline">Réessayer</button></div>}
      {loading && <p role="status" className="py-12 text-center text-sm text-ink-300">Chargement du catalogue Shopify…</p>}

      {!loading && !error && categories.length > 0 && (
        <div className="mb-6 flex gap-2 overflow-x-auto scrollbar-hide">
          <button onClick={() => setCategory(null)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${!category ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}>Toutes</button>
          {categories.map(item => <button key={item} onClick={() => setCategory(category === item ? null : item)} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${category === item ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}>{item}</button>)}
        </div>
      )}

      {!loading && !error && catalog?.connectionStatus === 'connected' && filtered.length === 0 && (
        <div className="card rounded-3xl px-6 py-16 text-center">
          <Store size={34} className="mx-auto mb-4 text-accent-blue" />
          <h2 className="text-lg font-semibold text-white">Aucun produit publié</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-ink-300">
            La boutique Shopify est connectée, mais aucun produit n’est actuellement visible dans son catalogue. Les produits apparaîtront ici après leur publication dans Shopify.
          </p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-ink-100">{category || 'Produits Shopify'} ({filtered.length})</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map(product => <ShopifyProductCard key={product.id} product={product} onClick={() => navigate('product', { productId: product.handle || product.id })} />)}
          </div>
        </section>
      )}
    </div>
  );
}
