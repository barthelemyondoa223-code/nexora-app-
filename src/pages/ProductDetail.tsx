import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useShopifyCatalog } from '@/hooks/useShopifyCatalog';
import { getShopifyProduct } from '@/lib/shopifyApi';
import { formatPrice } from '@/data';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Minus, Plus, ShoppingBag, Store } from 'lucide-react';
import { ProductCard } from '@/pages/Discover';
import type { Product } from '@/types';

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-10" aria-label="Chargement du produit" aria-busy="true">
      <div className="mb-8 h-4 w-32 animate-pulse rounded bg-ink-700" />
      <div className="grid gap-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)] lg:gap-16">
        <div className="aspect-[4/4.4] animate-pulse rounded-[1.75rem] bg-ink-800" />
        <div className="space-y-5 pt-4">
          <div className="h-3 w-24 animate-pulse rounded bg-ink-700" />
          <div className="h-10 w-4/5 animate-pulse rounded bg-ink-700" />
          <div className="h-6 w-32 animate-pulse rounded bg-ink-700" />
          <div className="h-px w-full bg-ink-700/70" />
          <div className="h-28 animate-pulse rounded bg-ink-800" />
          <div className="h-12 animate-pulse rounded-xl bg-ink-700" />
          <div className="h-14 animate-pulse rounded-xl bg-ink-700" />
        </div>
      </div>
    </div>
  );
}

export default function ProductDetail() {
  const { pageData, navigate, addToCart } = useApp();
  const handle = String(pageData?.productId || '');
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [added, setAdded] = useState(false);
  const { products: catalogProducts } = useShopifyCatalog();

  useEffect(() => {
    let cancelled = false;
    if (!handle) {
      setError('Aucun produit n’a été sélectionné.');
      setLoading(false);
      return () => { cancelled = true; };
    }
    setLoading(true);
    setError('');
    setProduct(null);
    void getShopifyProduct(handle)
      .then(result => { if (!cancelled) setProduct(result.product); })
      .catch(failure => {
        if (!cancelled) setError(failure instanceof Error ? failure.message : 'Le produit ne peut pas être chargé pour le moment.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [handle, attempt]);

  useEffect(() => {
    const firstAvailable = product?.variants?.find(variant => variant.availableForSale);
    setSelectedVariantId(firstAvailable?.id || product?.variants?.[0]?.id || '');
    setQuantity(1);
    setImageIndex(0);
    setAdded(false);
  }, [product]);

  const selectedVariant = product?.variants?.find(variant => variant.id === selectedVariantId);
  const available = selectedVariant
    ? selectedVariant.availableForSale && (selectedVariant.quantityAvailable === null || selectedVariant.quantityAvailable > 0)
    : Boolean(product?.availableForSale ?? (product && product.stock > 0));
  const maxQuantity = selectedVariant?.quantityAvailable ?? 99;
  const images = product?.images?.filter(Boolean) ?? [];
  const recommendations = useMemo(
    () => catalogProducts.filter(item => item.handle !== handle).slice(0, 4),
    [catalogProducts, handle],
  );

  const handleAddToCart = () => {
    if (!product || !available) return;
    addToCart(product, quantity, selectedVariant?.id);
    setAdded(true);
  };
  const changeImage = (direction: -1 | 1) => {
    if (images.length < 2) return;
    setImageIndex(index => (index + direction + images.length) % images.length);
  };

  if (loading) return <ProductSkeleton />;

  if (error || !product) {
    return (
      <main className="mx-auto min-h-[65vh] max-w-7xl px-4 py-6 sm:px-6 lg:px-10">
        <button onClick={() => navigate('marketplace')} className="group mb-12 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.035] px-4 py-2.5 text-sm text-ink-200 transition hover:border-accent-blue/40 hover:text-white">
          <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-1" /> Retour à la Boutique
        </button>
        <section role="alert" className="mx-auto max-w-xl rounded-[1.75rem] border border-white/10 bg-ink-850/80 px-6 py-12 text-center shadow-[0_24px_80px_rgba(0,0,0,.24)] sm:px-12">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-blue/20 bg-accent-blue/[.07] text-accent-blue">
            <ShoppingBag size={22} />
          </span>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.24em] text-accent-blue">Boutique NEXORA</p>
          <h1 className="font-display text-2xl font-semibold text-white">Ce produit reste introuvable</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-200">{error || 'Ce produit n’est plus disponible dans la boutique.'}</p>
          {handle && (
            <button onClick={() => setAttempt(value => value + 1)} className="mt-7 rounded-xl bg-gradient-blue px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900">
              Réessayer
            </button>
          )}
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-[70vh] pb-64 lg:pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-10">
        <button onClick={() => navigate('marketplace')} className="group mb-5 inline-flex min-h-10 items-center gap-2 rounded-full px-1 text-[13px] font-medium text-ink-200 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue sm:mb-8">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[.035] transition group-hover:border-accent-blue/40 group-hover:bg-accent-blue/10">
            <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-0.5" />
          </span>
          Retour à la Boutique
        </button>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)] lg:gap-[clamp(3rem,7vw,7rem)]">
          <section aria-label="Galerie produit" className="min-w-0">
            <div className="group/gallery relative isolate aspect-[4/4.25] overflow-hidden rounded-[1.5rem] border border-white/[.08] bg-[#10182a] sm:aspect-[1/1] sm:rounded-[2rem]">
              {images.length > 0 ? (
                <img
                  key={images[imageIndex]}
                  src={images[imageIndex]}
                  alt={`${product.name} — image ${imageIndex + 1} sur ${images.length}`}
                  className="h-full w-full animate-fade-in object-contain transition-transform duration-700 group-hover/gallery:scale-[1.025]"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-[radial-gradient(ellipse_at_50%_35%,rgba(0,212,255,.10),transparent_54%),linear-gradient(145deg,#141b38,#0b1020)]">
                  <ShoppingBag aria-hidden="true" size={42} strokeWidth={1} className="text-ink-400" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#080b14]/60 to-transparent" />
              <div className="absolute left-4 top-4 flex max-w-[75%] items-center gap-2 rounded-full border border-white/10 bg-[#080b14]/65 px-3 py-2 text-[10px] font-semibold uppercase tracking-[.16em] text-white/90 backdrop-blur-md sm:left-5 sm:top-5">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-blue shadow-[0_0_10px_rgba(0,212,255,.7)]" />
                {product.category || 'Sélection'}
              </div>
              {images.length > 1 && (
                <>
                  <span className="absolute bottom-4 right-4 rounded-full border border-white/10 bg-[#080b14]/60 px-3 py-1.5 font-mono text-[11px] tabular-nums text-white/90 backdrop-blur-md sm:bottom-5 sm:right-5" aria-live="polite">
                    {String(imageIndex + 1).padStart(2, '0')} <span className="text-white/40">/</span> {String(images.length).padStart(2, '0')}
                  </span>
                  <button aria-label="Image précédente" onClick={() => changeImage(-1)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#080b14]/55 text-white backdrop-blur-md transition hover:scale-105 hover:bg-[#080b14]/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue sm:left-5 sm:h-11 sm:w-11">
                    <ChevronLeft size={19} />
                  </button>
                  <button aria-label="Image suivante" onClick={() => changeImage(1)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#080b14]/55 text-white backdrop-blur-md transition hover:scale-105 hover:bg-[#080b14]/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue sm:right-5 sm:h-11 sm:w-11">
                    <ChevronRight size={19} />
                  </button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="scrollbar-hide mt-3 flex snap-x gap-2.5 overflow-x-auto pb-1 sm:mt-4 sm:gap-3" aria-label="Choisir une image">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    aria-label={`Afficher l’image ${index + 1}`}
                    aria-current={imageIndex === index ? 'true' : undefined}
                    onClick={() => setImageIndex(index)}
                    className={`relative h-[4.35rem] w-[4.35rem] shrink-0 snap-start overflow-hidden rounded-xl border transition duration-200 sm:h-[5.1rem] sm:w-[5.1rem] ${imageIndex === index ? 'border-accent-blue shadow-[0_0_0_1px_rgba(0,212,255,.28)]' : 'border-white/[.08] opacity-65 hover:border-white/30 hover:opacity-100'}`}
                  >
                    <img src={image} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 lg:pt-5">
            <div className="mb-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.23em] text-accent-blue">
              <span className="h-px w-6 bg-accent-blue/60" /> Pièce de la boutique
            </div>
            <h1 className="max-w-2xl font-display text-[2rem] font-semibold leading-[1.08] tracking-[-.04em] text-white sm:text-[2.65rem] lg:text-[3rem]">
              {product.name}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[.045] text-accent-blue">
                <Store size={14} />
              </span>
              <span className="text-sm font-medium text-ink-100">{product.shopName}</span>
              {product.shopVerified && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-blue/20 bg-accent-blue/[.07] px-2 py-1 text-[10px] font-medium text-accent-blue">
                  <Check size={11} strokeWidth={2.5} /> Boutique vérifiée
                </span>
              )}
            </div>

            <div className="mt-7 flex items-end gap-3 border-b border-white/[.09] pb-6 sm:mt-8">
              <span className="font-display text-[1.85rem] font-semibold tracking-[-.035em] text-white sm:text-[2.15rem]">
                {formatPrice(selectedVariant?.price ?? product.price, selectedVariant?.currency ?? product.currency)}
              </span>
              {selectedVariant?.compareAtPrice != null && selectedVariant.compareAtPrice > selectedVariant.price && (
                <span className="mb-1 text-sm text-ink-300 line-through">
                  {formatPrice(selectedVariant.compareAtPrice, selectedVariant.currency)}
                </span>
              )}
            </div>

            {product.variants && product.variants.length > 0 && (
              <div className="mt-6">
                <label htmlFor="product-variant" className="mb-2.5 flex items-center justify-between text-sm font-medium text-white">
                  <span>Choisir une variante</span>
                  <span className="text-xs font-normal text-ink-300">{product.variants.length} options</span>
                </label>
                <div className="relative">
                  <select
                    id="product-variant"
                    value={selectedVariantId}
                    onChange={event => { setSelectedVariantId(event.target.value); setQuantity(1); setAdded(false); }}
                    className="h-12 w-full appearance-none rounded-xl border border-white/[.12] bg-[#10182a] px-4 pr-11 text-sm text-white outline-none transition hover:border-white/20 focus:border-accent-blue/70 focus:ring-2 focus:ring-accent-blue/15"
                  >
                    {product.variants.map(variant => (
                      <option key={variant.id} value={variant.id} disabled={!variant.availableForSale || variant.quantityAvailable === 0}>
                        {variant.title}{!variant.availableForSale || variant.quantityAvailable === 0 ? ' — épuisé' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronRight aria-hidden="true" size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-ink-200" />
                </div>
              </div>
            )}

            <div className="mt-6">
              <div className="mb-3 flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${available ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                <p className={`text-xs font-medium ${available ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {available ? 'Disponible' : 'Variante épuisée'}
                </p>
              </div>
              <h2 className="mb-2 text-sm font-semibold text-white">Description du produit</h2>
              <p className="whitespace-pre-line text-[13px] leading-[1.85] text-ink-200 sm:text-sm">{product.description || 'Aucune description fournie par la boutique.'}</p>
            </div>

            <div className="mt-7 hidden items-center gap-3 lg:flex">
              <div className="flex h-[3.35rem] items-center rounded-xl border border-white/[.12] bg-white/[.025]">
                <button
                  type="button"
                  aria-label="Diminuer la quantité"
                  onClick={() => { setQuantity(value => Math.max(1, value - 1)); setAdded(false); }}
                  disabled={quantity <= 1}
                  className="flex h-full w-11 items-center justify-center rounded-l-xl text-ink-100 transition hover:bg-white/[.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                ><Minus size={15} /></button>
                <span aria-live="polite" className="min-w-8 text-center font-mono text-sm tabular-nums text-white">{quantity}</span>
                <button
                  type="button"
                  aria-label="Augmenter la quantité"
                  onClick={() => { setQuantity(value => Math.min(maxQuantity, value + 1)); setAdded(false); }}
                  disabled={quantity >= maxQuantity || !available}
                  className="flex h-full w-11 items-center justify-center rounded-r-xl text-ink-100 transition hover:bg-white/[.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                ><Plus size={15} /></button>
              </div>
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!available}
                className="group flex h-[3.35rem] flex-1 items-center justify-center gap-2.5 rounded-xl bg-gradient-blue px-5 text-sm font-semibold text-[#07101b] shadow-[0_8px_24px_rgba(0,212,255,.12)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_12px_30px_rgba(0,212,255,.2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
              >
                {added ? <Check size={17} /> : <ShoppingBag size={17} className="transition-transform group-hover:-rotate-6" />}
                {available ? (added ? 'Ajouté au panier' : 'Ajouter au panier') : 'Indisponible'}
              </button>
            </div>
            <button type="button" onClick={() => navigate('cart')} className="mt-3 hidden w-full items-center justify-center gap-2 py-2 text-xs font-medium text-ink-300 transition hover:text-accent-blue focus:outline-none focus-visible:text-accent-blue lg:flex">
              Voir mon panier <ChevronRight size={14} />
            </button>
          </section>
        </div>

        {recommendations.length > 0 && (
          <section className="mt-14 border-t border-white/[.08] pt-8 sm:mt-20 sm:pt-10">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.22em] text-accent-blue">À découvrir ensuite</p>
                <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">D’autres pièces de la Boutique</h2>
              </div>
              <button onClick={() => navigate('marketplace')} className="shrink-0 pb-1 text-xs font-medium text-ink-200 transition hover:text-accent-blue">Tout voir <span aria-hidden="true">→</span></button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {recommendations.map(item => (
                <ProductCard key={item.id} product={item} onClick={() => navigate('product', { productId: item.handle || item.id })} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-[80px] z-40 border-y border-white/[.09] bg-[#080b14]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 sm:px-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-ink-300">{product.name}</p>
            <p className="font-display text-base font-semibold text-white">{formatPrice(selectedVariant?.price ?? product.price, selectedVariant?.currency ?? product.currency)}</p>
          </div>
          <div className="flex h-11 shrink-0 items-center rounded-xl border border-white/[.12] bg-white/[.025]">
            <button type="button" aria-label="Diminuer la quantité" onClick={() => { setQuantity(value => Math.max(1, value - 1)); setAdded(false); }} disabled={quantity <= 1} className="flex h-full w-9 items-center justify-center rounded-l-xl text-ink-100 disabled:opacity-35"><Minus size={14} /></button>
            <span className="min-w-6 text-center font-mono text-xs tabular-nums text-white">{quantity}</span>
            <button type="button" aria-label="Augmenter la quantité" onClick={() => { setQuantity(value => Math.min(maxQuantity, value + 1)); setAdded(false); }} disabled={quantity >= maxQuantity || !available} className="flex h-full w-9 items-center justify-center rounded-r-xl text-ink-100 disabled:opacity-35"><Plus size={14} /></button>
          </div>
          <button type="button" onClick={handleAddToCart} disabled={!available} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-blue px-4 text-sm font-semibold text-white transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue disabled:cursor-not-allowed disabled:opacity-45 sm:px-5">
            {added ? <Check size={16} /> : <ShoppingBag size={16} />}
            <span>{available ? (added ? 'Ajouté au panier' : 'Ajouter au panier') : 'Épuisé'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
