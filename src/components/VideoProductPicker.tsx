import { useState } from 'react';
import { Link2, LoaderCircle, X } from 'lucide-react';
import type { CreatorVideo, VideoProductRef } from '@/lib/creatorVideosApi';
import { getVideoProductOptions, removeCreatorVideoProduct, setCreatorVideoProduct } from '@/lib/creatorVideosApi';

export default function VideoProductPicker({ video, onLinked }: { video: CreatorVideo; onLinked: (videoId: string, product: VideoProductRef | null) => void }) {
  const [source, setSource] = useState<'local' | 'shopify' | ''>('');
  const [products, setProducts] = useState<VideoProductRef[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function chooseSource(next: 'local' | 'shopify') {
    setSource(next);
    setProducts([]);
    setSelectedId('');
    setLoading(true);
    setError('');
    try { setProducts((await getVideoProductOptions(next)).products); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Les produits ne peuvent pas être chargés.'); }
    finally { setLoading(false); }
  }

  async function save() {
    if (!source || !selectedId || saving) return;
    setSaving(true);
    setError('');
    try {
      const result = await setCreatorVideoProduct(video.id, source, selectedId);
      onLinked(video.id, result.product);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'L’association ne peut pas être enregistrée.'); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (saving) return;
    setSaving(true);
    setError('');
    try { await removeCreatorVideoProduct(video.id); onLinked(video.id, null); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Le produit ne peut pas être retiré.'); }
    finally { setSaving(false); }
  }

  return <div className="mt-3 rounded-xl border border-nexora-500/15 bg-ink-900/50 p-3">
    {video.product ? <div className="flex items-center gap-3">
      {video.product.image && <img src={video.product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}
      <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{video.product.name}</p><p className="text-[10px] text-ink-300">{video.product.shopName} · {video.product.price} {video.product.currency}</p></div>
      <button onClick={() => void remove()} disabled={saving} aria-label="Retirer le produit lié" className="rounded-lg p-2 text-ink-300 hover:text-red-200 disabled:opacity-50">{saving ? <LoaderCircle size={14} className="animate-spin" /> : <X size={14} />}</button>
    </div> : <>
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-100"><Link2 size={14} className="text-accent-blue" /> Lien produit de la vidéo</div>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Source du produit" value={source} onChange={event => { if (event.target.value) void chooseSource(event.target.value as 'local' | 'shopify'); else { setSource(''); setProducts([]); } }} className="min-w-0 flex-1 rounded-lg border border-nexora-500/15 bg-ink-800 px-2.5 py-2 text-xs text-white">
          <option value="">Choisir une boutique…</option><option value="local">Boutiques Nexora</option><option value="shopify">Shopify</option>
        </select>
        {source && <select aria-label="Produit à associer" value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={loading || !products.length} className="min-w-0 flex-1 rounded-lg border border-nexora-500/15 bg-ink-800 px-2.5 py-2 text-xs text-white">
          <option value="">{loading ? 'Chargement…' : 'Choisir un article…'}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name} · {product.price} {product.currency}</option>)}
        </select>}
        <button onClick={() => void save()} disabled={saving || loading || !selectedId} className="rounded-lg bg-accent-blue/15 px-3 py-2 text-xs font-semibold text-accent-blue disabled:opacity-40">{saving ? '…' : 'Associer'}</button>
      </div>
    </>}
    {error && <p role="alert" className="mt-2 text-[11px] text-red-200">{error}</p>}
  </div>;
}
