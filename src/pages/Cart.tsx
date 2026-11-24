import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { createShopifyCheckout } from '@/lib/shopifyApi';
import { createSandboxOrder } from '@/lib/sandboxCommerceApi';
import { formatPrice } from '@/data';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';

export default function Cart() {
  const { cart, cartTotal, removeFromCart, updateQuantity, clearCart, navigate, showToast } = useApp();
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const currency = cart[0]?.product.variants?.find(variant => variant.id === cart[0].variantId)?.currency
    ?? cart[0]?.product.currency
    ?? 'USD';
  const preview = import.meta.env.DEV;

  const handleCheckout = async () => {
    setError('');
    if (preview) {
      setCheckingOut(true);
      try {
        const lines = cart.map(item => ({
          source: item.product.source ?? (item.product.handle ? 'shopify' : 'local') as 'local'|'shopify',
          productId: item.product.handle || item.product.id,
          ...(item.variantId ? { variantId:item.variantId } : {}),
          quantity: item.quantity,
        }));
        const result = await createSandboxOrder(lines);
        clearCart();
        showToast(`Commande de test enregistrée · ${result.order.id.slice(0,8)}. Aucun paiement réel.`);
        navigate('wallet');
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'La commande sandbox ne peut pas être enregistrée.');
      } finally { setCheckingOut(false); }
      return;
    }
    if (cart.some(item => !item.variantId)) {
      setError('Une ligne du panier ne correspond pas à une variante Shopify. Supprimez-la et ajoutez à nouveau le produit depuis le catalogue.');
      return;
    }
    setCheckingOut(true);
    try {
      const result = await createShopifyCheckout(cart.map(item => ({ variantId: item.variantId!, quantity: item.quantity })));
      window.location.assign(result.checkoutUrl);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le paiement Shopify ne peut pas être ouvert.');
      setCheckingOut(false);
    }
  };

  if (!cart.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShoppingBag size={44} className="mx-auto mb-4 text-ink-400" />
        <h1 className="font-display text-xl font-bold text-white">Votre panier est vide</h1>
        <p className="mt-2 text-sm text-ink-300">Les produits peuvent venir des boutiques Nexora ou du catalogue Shopify.</p>
        <button onClick={() => navigate('marketplace')} className="mt-6 rounded-xl bg-gradient-accent px-6 py-3 text-sm font-semibold text-white">Voir les produits</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <button onClick={() => navigate('marketplace')} className="mb-5 flex items-center gap-2 text-sm text-ink-200"><ArrowLeft size={16} /> Continuer les achats</button>
      <h1 className="mb-6 font-display text-2xl font-bold text-white">Mon panier ({cart.reduce((sum, item) => sum + item.quantity, 0)})</h1>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-3">
          {cart.map(item => {
            const variant = item.product.variants?.find(candidate => candidate.id === item.variantId);
            const available = variant?.availableForSale ?? true;
            const maxQuantity = variant?.quantityAvailable && variant.quantityAvailable > 0 ? variant.quantityAvailable : 99;
            return (
              <article key={`${item.product.id}:${item.variantId || 'default'}`} className="card flex gap-4 rounded-2xl p-3">
                <img src={item.product.images[0]} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-sm font-semibold text-white">{item.product.name}</h2>
                  {variant && <p className="mt-1 text-xs text-ink-300">{variant.title}</p>}
                  <p className="mt-1 text-xs text-ink-400">{item.product.shopName}</p>
                  <p className="mt-2 text-sm font-bold text-gradient-blue">{formatPrice(variant?.price ?? item.product.price, variant?.currency ?? item.product.currency)}</p>
                  {!available && <p className="mt-1 text-xs text-red-300">Variante épuisée</p>}
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center rounded-lg border border-nexora-500/15">
                      <button aria-label="Diminuer la quantité" onClick={() => updateQuantity(item.product.id, item.quantity - 1, item.variantId)} className="p-2 text-white"><Minus size={13} /></button>
                      <span className="min-w-7 text-center text-xs text-white">{item.quantity}</span>
                      <button aria-label="Augmenter la quantité" onClick={() => updateQuantity(item.product.id, item.quantity + 1, item.variantId)} disabled={item.quantity >= maxQuantity} className="p-2 text-white disabled:opacity-40"><Plus size={13} /></button>
                    </div>
                    <button aria-label={`Retirer ${item.product.name}`} onClick={() => removeFromCart(item.product.id, item.variantId)} className="p-2 text-ink-400 hover:text-red-300"><Trash2 size={15} /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <aside className="card h-fit rounded-2xl p-5">
          <h2 className="mb-4 font-semibold text-white">Récapitulatif</h2>
          <div className="flex justify-between text-sm text-ink-200"><span>Sous-total</span><span>{formatPrice(cartTotal, currency)}</span></div>
          <p className="mt-3 border-t border-nexora-500/10 pt-3 text-xs leading-relaxed text-ink-400">
            {preview ? 'Montant recalculé côté serveur depuis les catalogues actuels; seuls les crédits de test sont utilisés.' : 'Taxes et livraison calculées par Shopify selon l’adresse de livraison.'}
          </p>
          {preview && <p className="mt-4 rounded-xl border border-accent-orange/20 bg-accent-orange/5 p-3 text-xs leading-relaxed text-ink-100">Sandbox de développement : commande fictive persistée dans PostgreSQL. Aucun débit bancaire, checkout Shopify, ordre marchand, livraison ou réservation du stock réel.</p>}
          {error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 p-3 text-sm text-red-200">{error}</p>}
          <button onClick={() => void handleCheckout()} disabled={checkingOut || (!preview && cart.some(item => item.variantId && !item.product.variants?.find(variant => variant.id === item.variantId)?.availableForSale))}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-accent py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
            <ShoppingBag size={17} /> {checkingOut ? (preview ? 'Validation sandbox…' : 'Ouverture de Shopify…') : preview ? 'Confirmer commande Sandbox' : 'Continuer sur Shopify'}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-400">{preview ? 'Les crédits et reçus Sandbox sont fictifs et sans valeur monétaire.' : 'Aucun paiement n’est traité par Nexora. Le paiement est sécurisé par Shopify et n’est débité qu’après votre confirmation sur sa page.'}</p>
        </aside>
      </div>
    </div>
  );
}
