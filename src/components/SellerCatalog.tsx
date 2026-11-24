import { useCallback, useEffect, useState } from 'react';
import { storeRequest, type SellerProduct } from '@/lib/storesApi';
import { openConversation } from '@/lib/socialApi';
import { formatPlanPrice } from '../../shared/subscriptions';
import { useApp } from '@/context/AppContext';
import { ShoppingBag, Store } from 'lucide-react';

export default function SellerCatalog() {
  const { navigate, currentUser } = useApp();
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const refresh = useCallback(async () => {
    setError(''); setLoading(true);
    try { setProducts((await storeRequest<{ products: SellerProduct[] }>('/catalog')).products); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Catalogue indisponible.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  async function contact(product: SellerProduct) {
    if (product.owner_id === currentUser?.id) { navigate('seller-studio'); return; }
    if (!product.owner_id || pending) return;
    setPending(true); setError('');
    try { navigate('messages', { conversationId: (await openConversation(product.owner_id)).id }); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Conversation indisponible.'); }
    finally { setPending(false); }
  }
  return <section className="mb-8">
    <h2 className="mb-2 text-lg font-semibold text-white">Produits des vendeurs Nexora</h2>
    <p className="mb-4 text-xs text-ink-300">Produits réels créés dans le Studio Vendeur. Les offres Business sont présentées en priorité. Contactez le vendeur pour les détails; aucun paiement n’est traité ici.</p>
    {loading && <p role="status" className="text-sm text-ink-300">Chargement des boutiques…</p>}
    {error && <p role="alert" className="text-sm text-red-200">{error} <button onClick={() => void refresh()} className="underline">Réessayer</button></p>}
    {!loading && !error && products.length === 0 && <p className="text-sm text-ink-400">Aucun produit vendeur publié pour le moment.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{products.map(product => <article key={product.id} className="card rounded-2xl p-4">
      {product.image_url ? <img src={product.image_url} alt="" className="mb-3 h-40 w-full rounded-xl object-cover" /> : <div className="mb-3 flex h-40 items-center justify-center rounded-xl bg-ink-800 text-ink-400"><Store size={30}/></div>}
      <p className="text-xs text-ink-300">{product.store_name}</p>
      <h3 className="mt-1 break-words font-semibold text-white">{product.name}</h3>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-200">{product.description}</p>
      <p className="mt-3 text-sm text-white">{formatPlanPrice(product.price_cents)} · {product.stock > 0 ? `${product.stock} en stock` : 'Épuisé'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={()=>navigate('local-product',{productId:product.id})} className="inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold text-white"><ShoppingBag size={15}/>Voir l’article</button>
        <button disabled={pending} onClick={() => void contact(product)} className="rounded-xl glass px-4 py-2 text-sm text-white disabled:opacity-50">{product.owner_id === currentUser?.id ? 'Gérer ma boutique' : 'Contacter le vendeur'}</button>
      </div>
    </article>)}</div>
  </section>;
}
