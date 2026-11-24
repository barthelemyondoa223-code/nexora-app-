import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import VideoProductPicker from '@/components/VideoProductPicker';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import { isValidMediaUrl } from '@/lib/mediaUrl';
import {
  createCreatorVideo, deleteCreatorVideo, getCreatorVideoCatalog, getMyCreatorVideos,
  publishCreatorVideo, updateCreatorVideo, type CreatorVideo, type CreatorVideoInput,
  type VideoProductRef,
} from '@/lib/creatorVideosApi';
import { ArrowUpRight, Clapperboard, ExternalLink, LoaderCircle, Pencil, Plus, RefreshCw, Save, Star, Trash2, Video, X } from 'lucide-react';

type VideoForm = { title: string; caption: string; mediaUrl: string; posterUrl: string; featured: boolean };
const initialForm: VideoForm = { title: '', caption: '', mediaUrl: '', posterUrl: '', featured: false };
const fieldClass = 'mt-1.5 w-full rounded-xl border border-nexora-500/15 bg-ink-800/70 px-3.5 py-3 text-sm text-white placeholder:text-ink-400 outline-none focus:border-accent-blue/50';

function secureUrl(value: string, required: boolean) {
  return required?isValidMediaUrl(value,'video'):!value.trim()||isValidMediaUrl(value,'image');
}

function VideoPreview({ video, compact = false }: { video: Pick<CreatorVideo, 'title' | 'media_url' | 'poster_url'>; compact?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [video.media_url]);
  return (
    <div className={`relative overflow-hidden rounded-xl bg-ink-950 ${compact ? 'aspect-video' : 'aspect-[4/5] sm:aspect-video'}`}>
      {!failed ? <video key={video.media_url} controls playsInline preload="metadata" poster={video.poster_url || undefined}
        onError={() => setFailed(true)} className="h-full w-full object-contain" aria-label={`Aperçu vidéo : ${video.title}`}>
        <source src={video.media_url} />
        Votre navigateur ne peut pas lire cette vidéo.
      </video> : <div role="alert" className="flex h-full min-h-32 flex-col items-center justify-center gap-2 p-4 text-center text-xs text-ink-300"><Video size={21} /><span>Cette vidéo ne peut pas être chargée. Vérifiez le lien ou réimportez le fichier.</span></div>}
    </div>
  );
}

export default function CreatorStudio() {
  const { navigate, showToast, currentUser } = useApp();
  const [videos, setVideos] = useState<CreatorVideo[]>([]);
  const [catalog, setCatalog] = useState<CreatorVideo[]>([]);
  const [canFeature, setCanFeature] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CreatorVideo | null>(null);
  const [form, setForm] = useState<VideoForm>(initialForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const refresh = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError('');
    setCatalogError('');
    const [mineResult, catalogResult] = await Promise.allSettled([getMyCreatorVideos(), getCreatorVideoCatalog()]);
    if (mineResult.status === 'fulfilled') {
      setVideos(mineResult.value.videos);
      setCanFeature(mineResult.value.canFeature);
    } else setError(mineResult.reason instanceof Error ? mineResult.reason.message : 'Vos vidéos ne peuvent pas être chargées.');
    if (catalogResult.status === 'fulfilled') setCatalog(catalogResult.value.videos);
    else setCatalogError(catalogResult.reason instanceof Error ? catalogResult.reason.message : 'La vitrine est indisponible.');
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const openCreate = () => { setEditing(null); setForm(initialForm); setFormError(''); setFormOpen(true); };
  const openEdit = (video: CreatorVideo) => {
    setEditing(video);
    setForm({ title: video.title, caption: video.caption, mediaUrl: video.media_url, posterUrl: video.poster_url || '', featured: canFeature && video.featured });
    setFormError('');
    setFormOpen(true);
  };

  async function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!secureUrl(form.mediaUrl, true) || !secureUrl(form.posterUrl, false)) {
      setFormError('Utilisez un lien HTTPS ou importez une vidéo MP4/WebM et une affiche image compatible.');
      return;
    }
    setSaving(true);
    const input: CreatorVideoInput = {
      title: form.title.trim(), caption: form.caption.trim(), mediaUrl: form.mediaUrl.trim(),
      posterUrl: form.posterUrl.trim() || null, featured: canFeature && form.featured,
    };
    try {
      if (editing) await updateCreatorVideo(editing.id, input);
      else await createCreatorVideo(input);
      setFormOpen(false);
      showToast(editing ? 'Vidéo enregistrée. La publication associée a été mise à jour.' : 'Brouillon vidéo enregistré.');
      await refresh(true);
    } catch (failure) {
      setFormError(failure instanceof Error ? failure.message : 'La vidéo n’a pas pu être enregistrée.');
    } finally { setSaving(false); }
  }

  async function publish(video: CreatorVideo) {
    setPendingId(video.id);
    try {
      await publishCreatorVideo(video.id);
      showToast('Vidéo publiée sur votre profil.');
      await refresh(true);
    } catch (failure) { showToast(failure instanceof Error ? failure.message : 'La publication a échoué.', 'error'); }
    finally { setPendingId(null); }
  }

  async function remove(video: CreatorVideo) {
    setPendingId(video.id);
    try {
      await deleteCreatorVideo(video.id);
      setDeleteId(null);
      showToast('Vidéo supprimée.');
      await refresh(true);
    } catch (failure) { showToast(failure instanceof Error ? failure.message : 'La suppression a échoué.', 'error'); }
    finally { setPendingId(null); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-8">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent-blue"><Clapperboard size={14} /> Création vidéo</p>
          <h1 className="font-display text-2xl font-bold text-gradient sm:text-3xl">Studio Créateur</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-300">Vos vidéos, votre vitrine. Ajoutez un lien vidéo public HTTPS, préparez vos brouillons et publiez quand vous le décidez.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate('profile', { userId: currentUser?.id })} className="inline-flex items-center justify-center gap-2 rounded-xl glass px-4 py-2.5 text-sm text-white"><ExternalLink size={15} /> Mon profil et mon fil</button>
          <button onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Nouvelle vidéo</button>
        </div>
      </header>

      <section className="mb-9">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold text-white">Mes vidéos</h2><p className="mt-1 text-xs text-ink-300">{videos.length} vidéo{videos.length === 1 ? '' : 's'} enregistrée{videos.length === 1 ? '' : 's'} · brouillons inclus</p></div>
          <button onClick={() => void refresh(true)} disabled={refreshing} aria-label="Actualiser mes vidéos" className="rounded-lg glass p-2.5 text-ink-200 disabled:opacity-50"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /></button>
        </div>
        {loading ? <div role="status" className="grid gap-4 md:grid-cols-2"><div className="card h-56 animate-pulse rounded-2xl" /><div className="card h-56 animate-pulse rounded-2xl" /></div> :
          error ? <div role="alert" className="rounded-2xl border border-accent-red/20 bg-accent-red/5 p-5 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div> :
          videos.length === 0 ? <div className="card flex flex-col items-center rounded-2xl border-dashed p-8 text-center"><div className="mb-3 rounded-2xl bg-accent-blue/10 p-3 text-accent-blue"><Video size={22} /></div><h3 className="text-sm font-semibold text-white">Aucune vidéo pour le moment</h3><p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-300">Créez un brouillon avec un lien HTTPS ou importez directement une vidéo MP4/WebM depuis votre appareil.</p><button onClick={openCreate} className="mt-4 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white">Créer un brouillon</button></div> :
          <div className="grid gap-4 md:grid-cols-2">{videos.map(video => <article key={video.id} className="card overflow-hidden rounded-2xl p-3 sm:p-4">
            <VideoPreview video={video} compact />
            <div className="mt-3 flex items-start justify-between gap-3">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-semibold text-white">{video.title}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] ${video.post_id ? 'bg-accent-green/10 text-accent-green' : 'bg-ink-700/60 text-ink-300'}`}>{video.post_id ? 'Publiée' : 'Brouillon'}</span>{video.effective_featured && <span className="inline-flex items-center gap-1 text-[10px] text-accent-orange"><Star size={11} /> Mise en avant</span>}</div><p className="mt-1 line-clamp-2 text-xs text-ink-300">{video.caption || 'Aucune légende'}</p></div>
              <button onClick={() => openEdit(video)} aria-label={`Modifier ${video.title}`} className="rounded-lg glass p-2 text-ink-200 hover:text-white"><Pencil size={14} /></button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {!video.post_id && <button onClick={() => void publish(video)} disabled={pendingId === video.id} className="inline-flex items-center gap-1.5 rounded-lg bg-accent-green/10 px-3 py-2 text-xs font-semibold text-accent-green disabled:opacity-50">{pendingId === video.id ? <LoaderCircle size={13} className="animate-spin" /> : <ArrowUpRight size={13} />} Publier</button>}
              <button onClick={() => setDeleteId(deleteId === video.id ? null : video.id)} disabled={pendingId === video.id} className="inline-flex items-center gap-1.5 rounded-lg border border-accent-red/15 px-3 py-2 text-xs text-red-200 disabled:opacity-50"><Trash2 size={13} /> Supprimer</button>
            </div>
            <VideoProductPicker video={video} onLinked={(videoId, product: VideoProductRef | null) => setVideos(items => items.map(item => item.id === videoId ? { ...item, product } : item))} />
            {deleteId === video.id && <div className="mt-3 rounded-xl border border-accent-red/20 bg-accent-red/5 p-3" role="alert">
              <p className="text-xs font-semibold text-red-100">Confirmer la suppression de « {video.title} » ?</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-200">La vidéo, la publication sociale associée et ses réactions seront également supprimées. Les instantanés de mission et journaux déjà conservés seront maintenus. Cette action est irréversible.</p>
              <div className="mt-3 flex justify-end gap-2"><button onClick={() => setDeleteId(null)} className="rounded-lg glass px-3 py-2 text-xs text-ink-100">Annuler</button><button onClick={() => void remove(video)} disabled={pendingId === video.id} className="rounded-lg bg-accent-red/20 px-3 py-2 text-xs font-semibold text-red-100 disabled:opacity-50">{pendingId === video.id ? 'Suppression…' : 'Confirmer la suppression'}</button></div>
            </div>}
          </article>)}</div>}
      </section>

      <section>
        <div className="mb-3"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent-purple">Découvrir</p><h2 className="mt-1 text-lg font-semibold text-white">Vitrine communautaire</h2><p className="mt-1 text-xs text-ink-300">Vidéos publiées par les membres, avec leur attribution réelle.</p></div>
        {catalogError ? <div role="alert" className="rounded-2xl border border-accent-orange/20 p-4 text-sm text-ink-200">{catalogError}<button onClick={() => void refresh(true)} className="ml-2 underline">Réessayer</button></div> :
          catalog.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{catalog.map(video => <article key={video.id} className="card overflow-hidden rounded-2xl p-3">
            <VideoPreview video={video} compact />
            <div className="px-1 pb-1 pt-3"><div className="flex items-center justify-between gap-2"><h3 className="truncate text-sm font-semibold text-white">{video.title}</h3>{video.effective_featured && <Star size={14} className="shrink-0 text-accent-orange" aria-label="Vidéo mise en avant" />}</div><p className="mt-1 text-xs text-accent-blue">{video.author_name || (video.username ? `@${video.username}` : 'Créateur')}</p><p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-300">{video.caption}</p></div>
          </article>)}</div> :
            !loading && <div className="rounded-2xl border border-dashed border-nexora-500/15 py-9 text-center text-sm text-ink-300">La vitrine ne contient pas encore de vidéo publiée.</div>}
      </section>

      {formOpen && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => !saving && setFormOpen(false)}>
        <form onSubmit={saveDraft} onClick={event => event.stopPropagation()} className="glass-strong max-h-[94dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-white">{editing ? 'Modifier la vidéo' : 'Nouveau brouillon vidéo'}</h2><p className="mt-1 text-xs text-ink-300">Collez un lien HTTPS ou importez une vidéo depuis votre téléphone.</p></div><button type="button" onClick={() => setFormOpen(false)} disabled={saving} aria-label="Fermer" className="rounded-lg glass p-2 text-ink-200"><X size={17} /></button></div>
          <label className="block text-xs text-ink-200">Titre<input required maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className={fieldClass} placeholder="Un titre pour votre vidéo" /></label>
          <label className="block text-xs text-ink-200">Lien direct de la vidéo<input required type="text" inputMode="url" maxLength={2048} value={form.mediaUrl} onChange={event => setForm({ ...form, mediaUrl: event.target.value })} className={fieldClass} placeholder="https://… ou importez depuis l’appareil" /><span className="mt-1 block text-[11px] text-ink-400">Lien HTTPS direct ou vidéo MP4/WebM importée. Un lien de page YouTube n’est pas un lien vidéo direct.</span></label>
          <LocalMediaUpload kind="video" accept="video/mp4,video/webm" disabled={saving} onUploaded={media=>setForm(current=>({...current,mediaUrl:media.url}))}/>
          <label className="block text-xs text-ink-200">Légende<textarea required maxLength={2000} rows={3} value={form.caption} onChange={event => setForm({ ...form, caption: event.target.value })} className={fieldClass} placeholder="Quelques mots sur cette vidéo…" /></label>
          <label className="block text-xs text-ink-200">Lien HTTPS de l’affiche (facultatif)<input type="text" inputMode="url" value={form.posterUrl} onChange={event => setForm({ ...form, posterUrl: event.target.value })} className={fieldClass} placeholder="https://…" /></label>
          <LocalMediaUpload kind="image" accept="image/*" disabled={saving} onUploaded={media=>setForm(current=>({...current,posterUrl:media.url}))}/>
          <label className={`flex items-start gap-3 rounded-xl border border-nexora-500/15 p-3 text-xs ${canFeature ? 'text-ink-100' : 'text-ink-400'}`}><input type="checkbox" checked={canFeature && form.featured} disabled={!canFeature} onChange={event => setForm({ ...form, featured: event.target.checked })} className="mt-0.5 accent-blue-500" /><span><strong className="block text-ink-100">Mettre en avant</strong>{canFeature ? 'Priorité de présentation dans la vitrine.' : 'Cette option nécessite l’accès Business. Vos vidéos restent publiables sans priorité.'}</span></label>
          {secureUrl(form.mediaUrl, true) && form.mediaUrl.trim() && <div><p className="mb-2 text-xs font-medium text-ink-200">Aperçu vidéo</p><VideoPreview video={{ media_url: form.mediaUrl, poster_url: form.posterUrl || null, title: form.title }} compact /></div>}
          {formError && <p role="alert" className="rounded-lg border border-accent-red/20 p-3 text-xs text-red-200">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="rounded-xl glass px-4 py-3 text-sm text-ink-100 disabled:opacity-50">Annuler</button><button type="submit" disabled={saving || !form.title.trim() || !form.mediaUrl.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? <><LoaderCircle size={15} className="animate-spin" /> Enregistrement…</> : <><Save size={15} /> {editing ? 'Enregistrer les modifications' : 'Enregistrer le brouillon'}</>}</button></div>
        </form>
      </div>}
    </div>
  );
}
