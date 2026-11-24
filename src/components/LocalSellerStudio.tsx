import { useCallback, useEffect, useState } from 'react';
import { storeRequest, type ProductInput, type SellerProduct, type SellerStore } from '@/lib/storesApi';
import { formatPlanPrice } from '../../shared/subscriptions';
import { useApp } from '@/context/AppContext';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import EcommerceConnectors from '@/components/EcommerceConnectors';

const emptyProduct: ProductInput = { name: '', description: '', priceCents: 0, stock: 0, imageUrl: '', published: false };
const inputClass = 'w-full rounded-xl border border-nexora-500/20 bg-ink-800 p-3 text-sm text-white';

export default function LocalSellerStudio() {
  const { navigate } = useApp();
  const [store, setStore] = useState<SellerStore | null>(null);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [product, setProduct] = useState<ProductInput>(emptyProduct);
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const refresh = useCallback(async () => {
    setError('');
    try {
      const data = await storeRequest<{ store: SellerStore | null; products: SellerProduct[] }>('/mine');
      setStore(data.store); setProducts(data.products);
      setName(data.store?.name ?? ''); setDescription(data.store?.description ?? '');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Chargement impossible.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  async function run(action: () => Promise<void>) {
    setSaving(true); setError(''); setNotice('');
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Enregistrement impossible.'); }
    finally { setSaving(false); }
  }
  return <section className="mx-auto max-w-5xl px-4 py-6 pb-24 lg:pb-6">
    <h1 className="font-display text-2xl font-bold text-gradient">Mon Studio Vendeur Nexora</h1>
    <p className="mt-2 text-sm text-ink-300">Votre boutique et vos produits uniquement · prix en USD · aucun paiement en ligne pour ce catalogue.</p>
    {loading && <p role="status" className="my-5 text-ink-300">Chargement de votre boutique…</p>}
    {error && <p role="alert" className="my-4 text-sm text-red-200">{error} <button onClick={() => void refresh()} className="underline">Réessayer</button></p>}
    {notice && <p role="status" className="my-4 text-sm text-accent-green">{notice}</p>}
    {!loading && <form className="card mt-6 space-y-3 rounded-2xl p-5" onSubmit={event => {
      event.preventDefault(); void run(async () => {
        await storeRequest('/mine', 'PUT', { name, description });
        await refresh(); setNotice('Votre boutique a été enregistrée.');
      });
    }}>
      <h2 className="font-semibold text-white">{store ? 'Informations de la boutique' : 'Ouvrir ma boutique'}</h2>
      <label className="block text-sm text-ink-200">Nom de boutique<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} className={inputClass} /></label>
      <label className="block text-sm text-ink-200">Description<textarea maxLength={1000} value={description} onChange={event => setDescription(event.target.value)} className={inputClass} /></label>
      <button disabled={saving} className="rounded-xl bg-gradient-accent px-4 py-3 text-sm text-white disabled:opacity-50">{saving ? 'Enregistrement…' : store ? 'Enregistrer la boutique' : 'Créer ma boutique'}</button>
    </form>}
    {store && <>
      <form className="card mt-5 space-y-3 rounded-2xl p-5" onSubmit={event => {
        event.preventDefault(); void run(async () => {
          await storeRequest(editing ? `/products/${editing}` : '/products', editing ? 'PUT' : 'POST', product);
          setProduct(emptyProduct); setEditing(null); await refresh(); setNotice('Produit enregistré.');
        });
      }}>
        <h2 className="font-semibold text-white">{editing ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
        <label className="block text-sm text-ink-200">Nom du produit<input required maxLength={120} value={product.name} onChange={event => setProduct({ ...product, name: event.target.value })} className={inputClass} /></label>
        <label className="block text-sm text-ink-200">Description du produit<textarea maxLength={2000} value={product.description} onChange={event => setProduct({ ...product, description: event.target.value })} className={inputClass} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-ink-200">Prix ($ USD)<input required type="number" min="0" max="1000000" step="0.01" value={product.priceCents / 100} onChange={event => setProduct({ ...product, priceCents: Math.round(Number(event.target.value) * 100) })} className={inputClass} /></label>
          <label className="text-sm text-ink-200">Stock<input required type="number" min="0" max="1000000" step="1" value={product.stock} onChange={event => setProduct({ ...product, stock: Number(event.target.value) })} className={inputClass} /></label>
        </div>
         <div className="space-y-2">
           <label className="block text-sm text-ink-200">Image du produit (facultative)
             <input type="text" inputMode="url" maxLength={2000} value={product.imageUrl} onChange={event => setProduct({ ...product, imageUrl: event.target.value })} placeholder="https://… ou /uploads/…" className={inputClass} />
           </label>
           <LocalMediaUpload kind="image" accept="image/*" disabled={saving} onUploaded={media => setProduct(current => ({ ...current, imageUrl: media.url }))} />
           {product.imageUrl&&<img src={product.imageUrl} alt="Aperçu de l’image du produit" className="max-h-48 max-w-full rounded-xl border border-white/10 object-contain" />}
         </div>
        <label className="flex gap-2 text-sm text-ink-200"><input type="checkbox" checked={product.published} onChange={event => setProduct({ ...product, published: event.target.checked })} /> Publier dans la boutique Nexora</label>
        <button disabled={saving} className="rounded-xl bg-gradient-accent px-4 py-3 text-sm text-white disabled:opacity-50">Enregistrer le produit</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setProduct(emptyProduct); }} className="ml-3 text-sm text-ink-200">Annuler la modification</button>}
      </form>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-white">Mes produits ({products.length})</h2>
        <button onClick={() => navigate('marketplace')} className="text-sm text-accent-blue">Voir le catalogue public</button>
      </div>
      {products.length === 0 && <p className="my-6 text-sm text-ink-300">Aucun produit. Ajoutez votre premier article ci-dessus.</p>}
      <div className="mt-4 space-y-3">{products.map(item => <article key={item.id} className="card flex flex-wrap items-center gap-4 rounded-xl p-4">
        <div className="min-w-0 flex-1"><h3 className="break-words text-white">{item.name}</h3><p className="text-xs text-ink-300">{formatPlanPrice(item.price_cents)} · stock {item.stock} · {item.published ? 'Publié' : 'Brouillon'}</p></div>
        <button disabled={saving} onClick={() => { setEditing(item.id); setProduct({ name: item.name, description: item.description, priceCents: item.price_cents, stock: item.stock, imageUrl: item.image_url ?? '', published: item.published }); }} className="text-sm text-accent-blue">Modifier</button>
        <button disabled={saving} onClick={() => {
          if (window.confirm('Supprimer définitivement ce produit de votre boutique ?')) void run(async () => {
            await storeRequest(`/products/${item.id}`, 'DELETE'); if (editing === item.id) { setEditing(null); setProduct(emptyProduct); }
            await refresh(); setNotice('Produit supprimé.');
          });
        }} className="text-sm text-red-200">Supprimer</button>
      </article>)}</div>
      <EcommerceConnectors />
    </>}
  </section>;
}
