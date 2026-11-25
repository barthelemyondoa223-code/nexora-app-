import { useApp } from '@/context/AppContext';
import { useShopifyCatalog } from '@/hooks/useShopifyCatalog';
import { ShopifyProductCard } from '@/components/ShopifyProductCard';
import { ExternalLink, Store } from 'lucide-react';

export default function Shop() {
  const { navigate } = useApp();
  const { catalog, products, loading, error, refresh } = useShopifyCatalog();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <button onClick={() => navigate('marketplace')} className="mb-5 text-sm text-ink-200 hover:text-white">← Retour au marketplace</button>
      <section className="card mb-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-accent"><Store size={25} className="text-white" /></div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">{catalog?.store.name || 'Boutique Shopify'}</h1>
            <p className="mt-1 text-sm text-ink-300">Catalogue synchronisé avec Shopify</p>
          </div>
        </div>
        {catalog?.store.storefrontUrl && <a href={catalog.store.storefrontUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2 text-sm text-white"><ExternalLink size={15} /> Ouvrir la boutique</a>}
      </section>

      {(error || catalog?.connectionStatus === 'unavailable') && <div role="alert" className="mb-5 rounded-2xl border border-accent-orange/20 bg-accent-orange/5 p-4 text-sm text-ink-100">{error || catalog?.connectionMessage}<button onClick={() => void refresh()} className="ml-2 font-semibold underline">Réessayer</button></div>}
      {loading && <p role="status" className="py-12 text-center text-sm text-ink-300">Chargement des produits…</p>}
      {!loading && !error && catalog?.connectionStatus === 'connected' && products.length === 0 && (
        <div className="card rounded-3xl px-6 py-14 text-center">
          <Store size={32} className="mx-auto mb-4 text-accent-blue" />
          <h2 className="font-semibold text-white">Aucun produit publié</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-ink-300">Les produits publiés dans le canal de vente en ligne Shopify apparaîtront ici automatiquement.</p>
        </div>
      )}
      {!loading && products.length > 0 && (
        <>
          <h2 className="mb-4 text-sm font-semibold text-ink-100">{products.length} produit{products.length > 1 ? 's' : ''} du catalogue Shopify</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {products.map(product => <ShopifyProductCard key={product.id} product={product} onClick={() => navigate('product', { productId: product.handle || product.id })} />)}
          </div>
        </>
      )}
    </div>
  );
}
