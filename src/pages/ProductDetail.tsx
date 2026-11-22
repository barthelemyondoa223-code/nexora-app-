import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useShopifyCatalog } from '@/hooks/useShopifyCatalog';
import { getShopifyProduct } from '@/lib/shopifyApi';
import { formatPrice } from '@/data';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingCart, Store } from 'lucide-react';
import { ProductCard } from '@/pages/Discover';
import type { Product } from '@/types';

export default function ProductDetail() {
  const { pageData, navigate, addToCart } = useApp();
  const handle = String(pageData?.productId || '');
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const { products: catalogProducts } = useShopifyCatalog();

  useEffect(() => {
    if (!handle) {
      setError('Aucun produit sélectionné.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    void getShopifyProduct(handle)
      .then(result => { if (!cancelled) setProduct(result.product); })
      .catch(failure => { if (!cancelled) setError(failure instanceof Error ? failure.message : 'Le produit ne peut pas être chargé.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [handle]);

  useEffect(() => {
    const firstAvailable = product?.variants?.find(variant => variant.availableForSale);
    setSelectedVariantId(firstAvailable?.id || product?.variants?.[0]?.id || '');
    setQuantity(1);
    setImageIndex(0);
  }, [product]);

  const selectedVariant = product?.variants?.find(variant => variant.id === selectedVariantId);
  const available = Boolean(selectedVariant?.availableForSale);
  const maxQuantity = selectedVariant?.quantityAvailable ?? 99;
  const recommendations = useMemo(
    () => catalogProducts.filter(item => item.handle !== handle).slice(0, 4),
    [catalogProducts, handle],
  );

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-ink-300">Chargement du produit Shopify…</div>;
  if (error || !product) return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <button onClick={() => navigate('marketplace')} className="mb-6 flex items-center gap-2 text-sm text-ink-200"><ArrowLeft size={16} /> Retour au marketplace</button>
      <div role="alert" className="card rounded-2xl p-6 text-sm text-ink-200">{error || 'Produit introuvable.'}</div>
    </div>
  );

  const handleAddToCart = () => {
    if (!selectedVariant || !available) return;
    addToCart(product, quantity, selectedVariant.id);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <button onClick={() => navigate('marketplace')} className="mb-5 flex items-center gap-2 text-sm text-ink-200"><ArrowLeft size={16} /> Retour au marketplace</button>
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-3xl bg-ink-800">
            <img src={product.images[imageIndex] || product.images[0]} alt={product.name} className="h-full w-full object-cover" />
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {product.images.map((image, index) => <button key={image} onClick={() => setImageIndex(index)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${imageIndex === index ? 'border-accent-blue' : 'border-transparent'}`}><img src={image} alt="" className="h-full w-full object-cover" /></button>)}
            </div>
          )}
        </div>

        <div className="py-1">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent-blue">{product.category}</p>
          <h1 className="mb-2 font-display text-2xl font-bold text-white md:text-3xl">{product.name}</h1>
          <button onClick={() => navigate('shop', { shopId: product.shopId })} className="mb-5 inline-flex items-center gap-2 text-sm text-ink-200 hover:text-white">
            <Store size={15} /> {product.shopName} {product.shopVerified && <CheckCircle2 size={13} className="text-accent-blue" />}
          </button>

          <div className="mb-5 flex items-baseline gap-3">
            <span className="text-2xl font-bold text-gradient-blue">{formatPrice(selectedVariant?.price ?? product.price, selectedVariant?.currency ?? product.currency)}</span>
            {selectedVariant?.compareAtPrice && selectedVariant.compareAtPrice > selectedVariant.price && <span className="text-sm text-ink-400 line-through">{formatPrice(selectedVariant.compareAtPrice, selectedVariant.currency)}</span>}
          </div>

          {product.variants && product.variants.length > 1 && (
            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-medium text-white">Variante</span>
              <select value={selectedVariantId} onChange={event => { setSelectedVariantId(event.target.value); setQuantity(1); }}
                className="w-full rounded-xl border border-nexora-500/20 bg-ink-800 px-4 py-3 text-sm text-white outline-none">
                {product.variants.map(variant => <option key={variant.id} value={variant.id} disabled={!variant.availableForSale}>{variant.title}{!variant.availableForSale ? ' — épuisé' : ''}</option>)}
              </select>
            </label>
          )}

          <p className="mb-6 whitespace-pre-line text-sm leading-relaxed text-ink-200">{product.description || 'Aucune description fournie par la boutique.'}</p>
          <p className={`mb-4 text-xs ${available ? 'text-emerald-300' : 'text-red-300'}`}>{available ? 'Disponible dans la boutique Shopify' : 'Cette variante est épuisée'}</p>

          <div className="mb-4 flex items-center gap-4">
            <div className="flex items-center rounded-xl border border-nexora-500/15 bg-ink-800/60">
              <button aria-label="Diminuer la quantité" onClick={() => setQuantity(value => Math.max(1, value - 1))} className="p-3 text-white"><Minus size={15} /></button>
              <span className="min-w-8 text-center text-sm text-white">{quantity}</span>
              <button aria-label="Augmenter la quantité" onClick={() => setQuantity(value => Math.min(maxQuantity, value + 1))} disabled={quantity >= maxQuantity} className="p-3 text-white disabled:opacity-40"><Plus size={15} /></button>
            </div>
            <button onClick={handleAddToCart} disabled={!available} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-accent py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
              <ShoppingCart size={18} /> {available ? 'Ajouter au panier' : 'Indisponible'}
            </button>
          </div>
          <p className="text-xs text-ink-400">La disponibilité, le prix final, les taxes et la livraison sont confirmés au paiement Shopify.</p>
        </div>
      </div>

      {recommendations.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-lg font-bold text-white">Autres produits disponibles</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {recommendations.map(item => <ProductCard key={item.id} product={item} onClick={() => navigate('product', { productId: item.handle || item.id })} />)}
          </div>
        </section>
      )}
    </div>
  );
}
