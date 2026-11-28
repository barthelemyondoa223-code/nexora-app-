import { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, Store } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { openConversation } from '@/lib/socialApi';
import { storeRequest, type SellerProduct } from '@/lib/storesApi';
import { formatPlanPrice } from '../../shared/subscriptions';

export default function LocalProductDetail() {
  const { pageData, navigate, goBack, currentUser, showToast } = useApp();
  const productId = String(pageData?.productId || '');
  const [product, setProduct] = useState<SellerProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contacting, setContacting] = useState(false);

  useEffect(() => {
    if (!productId) { setError('Aucun article sélectionné.'); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setError('');
    void storeRequest<{ product: SellerProduct }>(`/products/${encodeURIComponent(productId)}`)
      .then(({ product: result }) => { if (!cancelled) setProduct(result); })
      .catch(failure => { if (!cancelled) setError(failure instanceof Error ? failure.message : 'Cet article n’est plus disponible.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [productId]);

  async function contactOwner() {
    if (!product?.owner_id || contacting) return;
    if (product.owner_id === currentUser?.id) { navigate('seller-studio'); return; }
    setContacting(true);
    try { navigate('messages', { conversationId: (await openConversation(product.owner_id)).id }); }
    catch (failure) { showToast(failure instanceof Error ? failure.message : 'Conversation indisponible.', 'error'); }
    finally { setContacting(false); }
  }

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-ink-300" role="status">Chargement de l’article…</div>;
  if (error || !product) return <div className="mx-auto max-w-5xl px-4 py-12">
    <button onClick={goBack} className="mb-5 flex items-center gap-2 text-sm text-ink-200"><ArrowLeft size={16} /> Retour</button>
    <div role="alert" className="card rounded-2xl p-6 text-sm text-ink-200">{error || 'Article introuvable ou non publié.'}</div>
  </div>;

  return <div className="mx-auto max-w-5xl px-4 py-6 pb-24 lg:px-6 lg:pb-8">
    <button onClick={goBack} className="mb-5 flex items-center gap-2 text-sm text-ink-200"><ArrowLeft size={16} /> Retour</button>
    <div className="grid gap-7 md:grid-cols-[1.05fr_.95fr]">
      <div className="overflow-hidden rounded-3xl bg-ink-800">
        {product.image_url ? <img src={product.image_url} alt={product.name} className="aspect-square w-full object-cover" /> : <div className="flex aspect-square items-center justify-center text-sm text-ink-400">Image non fournie</div>}
      </div>
      <section className="py-2">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[.16em] text-accent-blue">Article Nexora · Boutique locale</p>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{product.name}</h1>
        {product.store_name && <p className="mt-3 flex items-center gap-2 text-sm text-ink-200"><Store size={15} />{product.store_name}</p>}
        <p className="mt-5 text-2xl font-bold text-white">{formatPlanPrice(product.price_cents)}</p>
        <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-ink-200">{product.description || 'Aucune description fournie.'}</p>
        <p className="mt-6 rounded-xl border border-accent-blue/15 bg-accent-blue/5 p-3 text-xs leading-relaxed text-ink-200">Le paiement en ligne de ces articles n’est pas connecté. Contactez directement la boutique pour vérifier les détails et convenir de l’achat; aucun débit fictif ne sera enregistré.</p>
        <button onClick={() => void contactOwner()} disabled={contacting || !product.owner_id} className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
          <MessageCircle size={16} />{contacting ? 'Ouverture…' : product.owner_id === currentUser?.id ? 'Gérer mon article' : 'Contacter la boutique'}
        </button>
      </section>
    </div>
  </div>;
}
