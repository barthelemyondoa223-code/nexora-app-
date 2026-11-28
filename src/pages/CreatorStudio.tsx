import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import VideoProductPicker from '@/components/VideoProductPicker';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import VideoWatermark from '@/components/VideoWatermark';
import CreatorFollowerTrendChart from '@/components/CreatorFollowerTrendChart';
import { isValidMediaUrl } from '@/lib/mediaUrl';
import { countries, formatNumber } from '@/data';
import {
  createCreatorVideo, deleteCreatorVideo, getCreatorVideoCatalog, getMyCreatorVideos,
  publishCreatorVideo, updateCreatorVideo, type CreatorVideo, type CreatorVideoInput,
  type VideoProductRef,
} from '@/lib/creatorVideosApi';
import { getCreatorAnalytics, type CreatorAnalytics } from '@/lib/socialApi';
import { getCreatorRevenue, type CreatorRevenueSummary } from '@/lib/creatorSubscriptionsApi';
import { getMyAiVideoScripts, type AiVideoScript } from '@/lib/aiVideoScriptsApi';
import { ArrowUpRight, BarChart3, Clapperboard, Eye, ExternalLink, Globe2, Heart, LoaderCircle, MessageCircle, Pencil, Plus, RefreshCw, Save, Share2, Star, Trash2, Users, Video, X } from 'lucide-react';

type VideoForm = { title: string; caption: string; mediaUrl: string; posterUrl: string; featured: boolean; isReel: boolean };
const initialForm: VideoForm = { title: '', caption: '', mediaUrl: '', posterUrl: '', featured: false, isReel: false };
const fieldClass = 'mt-1.5 w-full rounded-xl border border-nexora-500/15 bg-ink-800/70 px-3.5 py-3 text-sm text-white placeholder:text-ink-400 outline-none focus:border-accent-blue/50';

function secureUrl(value: string, required: boolean) {
  return required?isValidMediaUrl(value,'video'):!value.trim()||isValidMediaUrl(value,'image');
}

function VideoPreview({ video, compact = false, username }: { video: Pick<CreatorVideo, 'title' | 'media_url' | 'poster_url'>; compact?: boolean; username?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [video.media_url]);
  return (
    <div className={`relative overflow-hidden rounded-xl bg-ink-950 ${compact ? 'aspect-video' : 'aspect-[4/5] sm:aspect-video'}`}>
      {!failed ? <><video key={video.media_url} controls playsInline preload="metadata" poster={video.poster_url || undefined}
        onError={() => setFailed(true)} className="h-full w-full object-contain" aria-label={`Aperçu vidéo : ${video.title}`}>
        <source src={video.media_url} />
        Votre navigateur ne peut pas lire cette vidéo.
      </video><VideoWatermark username={username} compact className="left-2 top-2"/></> : <div role="alert" className="flex h-full min-h-32 flex-col items-center justify-center gap-2 p-4 text-center text-xs text-ink-300"><Video size={21} /><span>Cette vidéo ne peut pas être chargée. Vérifiez le lien ou réimportez le fichier.</span></div>}
    </div>
  );
}

export default function CreatorStudio() {
  const { pageData, navigate, showToast, currentUser } = useApp();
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
  const [analytics,setAnalytics]=useState<CreatorAnalytics|null>(null);
  const [analyticsLoading,setAnalyticsLoading]=useState(true);
  const [analyticsError,setAnalyticsError]=useState('');
  const [studioTab,setStudioTab]=useState<'overview'|'revenue'|'scripts'>(()=>pageData?.studioTab==='scripts'?'scripts':'overview');
  const [revenue,setRevenue]=useState<CreatorRevenueSummary|null>(null);
  const [revenueLoading,setRevenueLoading]=useState(false);
  const [revenueError,setRevenueError]=useState('');

  const loadAnalytics=useCallback(async()=>{
    if(!currentUser?.id){setAnalytics(null);setAnalyticsError('Votre compte créateur est indisponible.');setAnalyticsLoading(false);return;}
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try{setAnalytics(await getCreatorAnalytics(currentUser.id));}
    catch(failure){setAnalytics(null);setAnalyticsError(failure instanceof Error?failure.message:'Les performances ne peuvent pas être chargées.');}
    finally{setAnalyticsLoading(false);}
  },[currentUser?.id]);

  const loadRevenue=useCallback(async()=>{
    setRevenueLoading(true);
    setRevenueError('');
    try{setRevenue(await getCreatorRevenue());}
    catch(failure){setRevenue(null);setRevenueError(failure instanceof Error?failure.message:'Les revenus ne peuvent pas être chargés.');}
    finally{setRevenueLoading(false);}
  },[]);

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
  useEffect(() => { void loadAnalytics(); }, [loadAnalytics]);
  useEffect(() => { if(studioTab==='revenue')void loadRevenue(); }, [studioTab,loadRevenue]);

  const openCreate = () => { setEditing(null); setForm(initialForm); setFormError(''); setFormOpen(true); };
  const openEdit = (video: CreatorVideo) => {
    setEditing(video);
    setForm({ title: video.title, caption: video.caption, mediaUrl: video.media_url, posterUrl: video.poster_url || '', featured: canFeature && video.featured, isReel: video.is_reel });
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
      posterUrl: form.posterUrl.trim() || null, featured: canFeature && form.featured, isReel: form.isReel,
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
      await loadAnalytics();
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
      await loadAnalytics();
    } catch (failure) { showToast(failure instanceof Error ? failure.message : 'La suppression a échoué.', 'error'); }
    finally { setPendingId(null); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:px-6 lg:pb-8">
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

      <nav aria-label="Sections du Studio Créateur" role="tablist" className="mb-6 flex w-full gap-2 overflow-x-auto rounded-2xl border border-white/[.06] bg-[#090f1d]/65 p-1.5 sm:w-fit">
        <button type="button" role="tab" aria-selected={studioTab==='overview'} onClick={()=>setStudioTab('overview')} className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition ${studioTab==='overview'?'bg-white/[.09] text-white shadow-sm':'text-ink-300 hover:bg-white/[.04] hover:text-white'}`}>Vue d’ensemble</button>
        <button type="button" role="tab" aria-selected={studioTab==='scripts'} onClick={()=>setStudioTab('scripts')} className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition ${studioTab==='scripts'?'bg-white/[.09] text-white shadow-sm':'text-ink-300 hover:bg-white/[.04] hover:text-white'}`}>Mes Scripts IA</button>
        <button type="button" role="tab" aria-selected={studioTab==='revenue'} onClick={()=>setStudioTab('revenue')} className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition ${studioTab==='revenue'?'bg-white/[.09] text-white shadow-sm':'text-ink-300 hover:bg-white/[.04] hover:text-white'}`}>Revenus</button>
      </nav>

      {studioTab==='revenue'
        ? <section aria-labelledby="studio-revenue-heading" className="mb-9 overflow-hidden rounded-[1.6rem] border border-accent-purple/15 bg-[radial-gradient(ellipse_at_top_right,rgba(129,87,255,.12),transparent_42%),linear-gradient(135deg,rgba(14,22,42,.96),rgba(8,12,25,.96))] shadow-[0_24px_70px_-48px_rgba(129,87,255,.3)]">
          <div className="flex flex-col gap-4 border-b border-white/[.06] px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div><p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-accent-purple"><BarChart3 size={14}/>Revenus créateur</p><h2 id="studio-revenue-heading" className="font-display text-xl font-semibold text-white">Abonnements et MRR</h2><p className="mt-1 text-xs text-ink-300">Seuls les paiements confirmés par un fournisseur réel peuvent être comptabilisés.</p></div>
            <button onClick={()=>void loadRevenue()} disabled={revenueLoading} aria-label="Actualiser les revenus" className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/[.035] px-3 py-2 text-xs font-semibold text-ink-100 transition hover:border-accent-purple/25 disabled:opacity-50"><RefreshCw size={14} className={revenueLoading?'animate-spin':''}/>Actualiser</button>
          </div>
          <div className="p-4 sm:p-6">
            <p className="mb-4 rounded-xl border border-accent-orange/20 bg-accent-orange/[.05] px-3 py-2.5 text-[11px] leading-5 text-ink-200">Aucun fournisseur de paiement n’est connecté; les abonnements créateurs et le MRR restent indisponibles. Les anciens tests ne sont pas comptés.</p>
            {revenueLoading&&!revenue?<div role="status" className="h-32 animate-pulse rounded-2xl bg-white/[.05]"/>:
              revenueError?<div role="alert" className="rounded-xl border border-accent-red/20 bg-accent-red/5 p-4 text-sm text-ink-100"><p>{revenueError}</p><button onClick={()=>void loadRevenue()} className="mt-2 text-xs font-semibold text-white underline underline-offset-4">Réessayer</button></div>:
              revenue&&!revenue.enabled?<div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center"><p className="text-sm font-semibold text-white">Les revenus réels ne sont pas encore disponibles.</p><p className="mt-1 text-xs text-ink-300">{revenue.message||'Les indicateurs apparaîtront après la connexion et la confirmation des paiements.'}</p></div>:
              revenue?.enabled&&<div className="overflow-x-auto rounded-2xl border border-white/[.07] bg-[#090f1d]/75">
                <table className="w-full min-w-[360px] text-left text-xs">
                  <caption className="sr-only">Nombre d’abonnés payants confirmés et revenu mensuel récurrent réel</caption>
                  <thead className="border-b border-white/[.07] bg-white/[.025] text-[10px] font-semibold uppercase tracking-[.12em] text-ink-400">
                    <tr><th scope="col" className="px-4 py-3 sm:px-5">Indicateur</th><th scope="col" className="px-4 py-3 text-right sm:px-5">Valeur</th><th scope="col" className="hidden px-4 py-3 sm:table-cell sm:px-5">Détail</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06]">
                    <tr>
                      <th scope="row" className="px-4 py-4 font-medium text-ink-100 sm:px-5">Abonnés actifs confirmés</th>
                      <td className="px-4 py-4 text-right font-display text-lg font-semibold text-white sm:px-5">{formatNumber(revenue.activeSubscribers??0)}</td>
                      <td className="hidden px-4 py-4 text-ink-400 sm:table-cell sm:px-5">Abonnements confirmés par le fournisseur.</td>
                    </tr>
                    <tr>
                      <th scope="row" className="px-4 py-4 font-medium text-ink-100 sm:px-5">MRR réel</th>
                      <td className="px-4 py-4 text-right font-display text-lg font-semibold text-accent-purple sm:px-5">{new Intl.NumberFormat('fr-FR',{style:'currency',currency:revenue.currency}).format((revenue.mrrCents??0)/100)}</td>
                      <td className="hidden px-4 py-4 text-ink-400 sm:table-cell sm:px-5">{revenue.priceCents!=null?`${formatNumber(revenue.activeSubscribers??0)} × ${new Intl.NumberFormat('fr-FR',{style:'currency',currency:revenue.currency}).format(revenue.priceCents/100)} / mois`:'Total théorique des abonnements actifs.'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>}
          </div>
         </section>
         : studioTab==='scripts'
           ? <AiVideoScriptsSection/>
           : <>
      <section aria-labelledby="studio-analytics-heading" className="mb-9 overflow-hidden rounded-[1.6rem] border border-accent-blue/15 bg-[radial-gradient(ellipse_at_top_right,rgba(0,212,255,.10),transparent_42%),linear-gradient(135deg,rgba(14,22,42,.96),rgba(8,12,25,.96))] shadow-[0_24px_70px_-48px_rgba(0,212,255,.35)]">
        <div className="flex flex-col gap-4 border-b border-white/[.06] px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div><p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-accent-blue"><BarChart3 size={14}/> Tableau de bord privé</p><h2 id="studio-analytics-heading" className="font-display text-xl font-semibold text-white">Performances & audience</h2><p className="mt-1 text-xs text-ink-300">La portée de vos contenus, calculée à partir de votre activité réelle.</p></div>
          <button onClick={()=>void loadAnalytics()} disabled={analyticsLoading} aria-label="Actualiser les statistiques" className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/[.035] px-3 py-2 text-xs font-semibold text-ink-100 transition hover:border-accent-blue/25 disabled:opacity-50"><RefreshCw size={14} className={analyticsLoading?'animate-spin':''}/>Actualiser</button>
        </div>
        <div className="p-4 sm:p-6">
          {analyticsLoading&&!analytics?<div role="status" aria-label="Chargement des performances" className="grid grid-cols-2 gap-3 lg:grid-cols-4"><div className="h-24 animate-pulse rounded-2xl bg-white/[.05]"/><div className="h-24 animate-pulse rounded-2xl bg-white/[.05]"/><div className="h-24 animate-pulse rounded-2xl bg-white/[.05]"/><div className="h-24 animate-pulse rounded-2xl bg-white/[.05]"/></div>:
            analyticsError?<div role="alert" className="rounded-xl border border-accent-red/20 bg-accent-red/5 p-4 text-sm text-ink-100"><p>{analyticsError}</p><button onClick={()=>void loadAnalytics()} className="mt-2 text-xs font-semibold text-white underline underline-offset-4">Réessayer</button></div>:
            analytics&&<StudioAnalytics analytics={analytics}/>}
        </div>
      </section>

      <section className="mb-9">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold text-white">Mes vidéos</h2><p className="mt-1 text-xs text-ink-300">{videos.length} vidéo{videos.length === 1 ? '' : 's'} enregistrée{videos.length === 1 ? '' : 's'} · brouillons inclus</p></div>
          <button onClick={() => void refresh(true)} disabled={refreshing} aria-label="Actualiser mes vidéos" className="rounded-lg glass p-2.5 text-ink-200 disabled:opacity-50"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /></button>
        </div>
        {loading ? <div role="status" className="grid gap-4 md:grid-cols-2"><div className="card h-56 animate-pulse rounded-2xl" /><div className="card h-56 animate-pulse rounded-2xl" /></div> :
          error ? <div role="alert" className="rounded-2xl border border-accent-red/20 bg-accent-red/5 p-5 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div> :
          videos.length === 0 ? <div className="card flex flex-col items-center rounded-2xl border-dashed p-8 text-center"><div className="mb-3 rounded-2xl bg-accent-blue/10 p-3 text-accent-blue"><Video size={22} /></div><h3 className="text-sm font-semibold text-white">Aucune vidéo pour le moment</h3><p className="mt-1 max-w-sm text-xs leading-relaxed text-ink-300">Créez un brouillon avec un lien HTTPS ou importez directement une vidéo MP4/WebM depuis votre appareil.</p><button onClick={openCreate} className="mt-4 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white">Créer un brouillon</button></div> :
          <div className="grid gap-4 md:grid-cols-2">{videos.map(video => <article key={video.id} className="card overflow-hidden rounded-2xl p-3 sm:p-4">
            <VideoPreview video={video} compact username={currentUser?.username} />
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
            <VideoPreview video={video} compact username={currentUser?.username} />
            <div className="px-1 pb-1 pt-3"><div className="flex items-center justify-between gap-2"><h3 className="truncate text-sm font-semibold text-white">{video.title}</h3>{video.effective_featured && <Star size={14} className="shrink-0 text-accent-orange" aria-label="Vidéo mise en avant" />}</div><p className="mt-1 text-xs text-accent-blue">{video.author_name || (video.username ? `@${video.username}` : 'Créateur')}</p><p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-300">{video.caption}</p></div>
          </article>)}</div> :
            !loading && <div className="rounded-2xl border border-dashed border-nexora-500/15 py-9 text-center text-sm text-ink-300">La vitrine ne contient pas encore de vidéo publiée.</div>}
      </section>
      </>}

      {formOpen && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={() => !saving && setFormOpen(false)}>
        <form onSubmit={saveDraft} onClick={event => event.stopPropagation()} className="glass-strong max-h-[94dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-white">{editing ? 'Modifier la vidéo' : 'Nouveau brouillon vidéo'}</h2><p className="mt-1 text-xs text-ink-300">Collez un lien HTTPS ou importez une vidéo depuis votre téléphone.</p></div><button type="button" onClick={() => setFormOpen(false)} disabled={saving} aria-label="Fermer" className="rounded-lg glass p-2 text-ink-200"><X size={17} /></button></div>
          <label className="block text-xs text-ink-200">Titre<input required maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className={fieldClass} placeholder="Un titre pour votre vidéo" /></label>
          <label className="block text-xs text-ink-200">Lien direct de la vidéo<input required type="text" inputMode="url" maxLength={2048} value={form.mediaUrl} onChange={event => setForm({ ...form, mediaUrl: event.target.value })} className={fieldClass} placeholder="https://… ou importez depuis l’appareil" /><span className="mt-1 block text-[11px] text-ink-400">Lien HTTPS direct ou vidéo MP4/WebM importée. Un lien de page YouTube n’est pas un lien vidéo direct.</span></label>
          <LocalMediaUpload kind="video" accept="video/mp4,video/webm" disabled={saving} onUploaded={media=>setForm(current=>({...current,mediaUrl:media.url}))}/>
          <label className="block text-xs text-ink-200">Légende<textarea required maxLength={2000} rows={3} value={form.caption} onChange={event => setForm({ ...form, caption: event.target.value })} className={fieldClass} placeholder="Quelques mots sur cette vidéo…" /></label>
          <label className="block text-xs text-ink-200">Lien HTTPS de l’affiche (facultatif)<input type="text" inputMode="url" value={form.posterUrl} onChange={event => setForm({ ...form, posterUrl: event.target.value })} className={fieldClass} placeholder="https://…" /></label>
          <LocalMediaUpload kind="image" accept="image/*" disabled={saving} onUploaded={media=>setForm(current=>({...current,posterUrl:media.url}))}/>
           <div className="grid gap-2 sm:grid-cols-2">
             <label className="flex items-start gap-3 rounded-xl border border-accent-blue/20 bg-accent-blue/[.035] p-3 text-xs text-ink-100"><input type="checkbox" checked={form.isReel} onChange={event => setForm({ ...form, isReel: event.target.checked })} className="mt-0.5 accent-blue-500" /><span><strong className="block">Classer comme Reel</strong>Ce format restera distinct des autres vidéos du profil.</span></label>
             <label className={`flex items-start gap-3 rounded-xl border border-nexora-500/15 p-3 text-xs ${canFeature ? 'text-ink-100' : 'text-ink-400'}`}><input type="checkbox" checked={canFeature && form.featured} disabled={!canFeature} onChange={event => setForm({ ...form, featured: event.target.checked })} className="mt-0.5 accent-blue-500" /><span><strong className="block text-ink-100">Mettre en avant</strong>{canFeature ? 'Priorité de présentation dans la vitrine.' : 'Cette option nécessite l’accès Business. Vos vidéos restent publiables sans priorité.'}</span></label>
           </div>
          {secureUrl(form.mediaUrl, true) && form.mediaUrl.trim() && <div><p className="mb-2 text-xs font-medium text-ink-200">Aperçu vidéo</p><VideoPreview video={{ media_url: form.mediaUrl, poster_url: form.posterUrl || null, title: form.title }} compact username={currentUser?.username} /></div>}
          {formError && <p role="alert" className="rounded-lg border border-accent-red/20 p-3 text-xs text-red-200">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setFormOpen(false)} disabled={saving} className="rounded-xl glass px-4 py-3 text-sm text-ink-100 disabled:opacity-50">Annuler</button><button type="submit" disabled={saving || !form.title.trim() || !form.mediaUrl.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? <><LoaderCircle size={15} className="animate-spin" /> Enregistrement…</> : <><Save size={15} /> {editing ? 'Enregistrer les modifications' : 'Enregistrer le brouillon'}</>}</button></div>
        </form>
      </div>}
    </div>
  );
}

function AiVideoScriptsSection(){
  const [scripts,setScripts]=useState<AiVideoScript[]>([]);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [error,setError]=useState('');
  const refresh=useCallback(async(quiet=false)=>{
    if(quiet)setRefreshing(true);else setLoading(true);
    setError('');
    try{setScripts((await getMyAiVideoScripts()).scripts);}
    catch(failure){setError(failure instanceof Error?failure.message:'Les scripts sauvegardés ne peuvent pas être chargés.');}
    finally{setLoading(false);setRefreshing(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);

  return <section aria-labelledby="ai-video-scripts-heading" className="mb-9 overflow-hidden rounded-[1.6rem] border border-accent-purple/15 bg-[radial-gradient(ellipse_at_top_right,rgba(129,87,255,.10),transparent_42%),linear-gradient(135deg,rgba(14,22,42,.96),rgba(8,12,25,.96))] p-4 sm:p-6">
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><p className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-accent-purple"><Clapperboard size={14}/>Bibliothèque personnelle</p><h2 id="ai-video-scripts-heading" className="font-display text-xl font-semibold text-white">Mes Scripts IA</h2><p className="mt-1 text-xs text-ink-300">Scripts sauvegardés dans votre compte, visibles uniquement par vous.</p></div>
      <button onClick={()=>void refresh(true)} disabled={refreshing} aria-label="Actualiser Mes Scripts IA" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.035] px-3 py-2 text-xs font-semibold text-ink-100 transition hover:border-accent-purple/25 disabled:opacity-50"><RefreshCw size={14} className={refreshing?'animate-spin':''}/>Actualiser</button>
    </header>
    {loading?<div role="status" className="h-28 animate-pulse rounded-2xl bg-white/[.04]"/>:
      error?<div role="alert" className="rounded-xl border border-accent-red/20 bg-accent-red/5 p-4 text-sm text-ink-100">{error}<button onClick={()=>void refresh()} className="ml-2 underline">Réessayer</button></div>:
      !scripts.length?<div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center"><Video size={22} className="mx-auto text-ink-400"/><p className="mt-3 text-sm font-semibold text-white">Aucun script sauvegardé</p><p className="mt-1 text-xs text-ink-300">Générez une idée dans AI Video Studio, puis sauvegardez-la ici.</p></div>:
      <div className="grid gap-3 lg:grid-cols-2">{scripts.map(script=><article key={script.id} className="rounded-2xl border border-white/[.07] bg-[#090f1d]/75 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-accent-blue"><span className="rounded-full bg-accent-blue/10 px-2.5 py-1">{script.platform}</span><span>{script.duration}</span><span>·</span><span>{script.tone}</span>{script.createdAt&&<span className="ml-auto text-ink-400">{new Date(script.createdAt).toLocaleDateString('fr-FR')}</span>}</div>
        <h3 className="mt-3 line-clamp-2 text-sm font-semibold leading-5 text-white">{script.topic}</h3>
        <div className="mt-3 rounded-xl border border-accent-purple/15 bg-accent-purple/[.05] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-accent-purple">Hook</p><p className="mt-1 text-xs leading-5 text-ink-100">{script.hook}</p></div>
        <details className="group mt-3 rounded-xl border border-white/[.06] bg-white/[.02] p-3">
          <summary className="cursor-pointer list-none text-xs font-semibold text-ink-100 marker:hidden">Afficher le script complet<span className="float-right text-accent-blue group-open:rotate-180">⌄</span></summary>
          <div className="mt-3 space-y-3">{script.scenes.map(scene=><div key={scene.scene} className="border-l-2 border-accent-blue/35 pl-3"><p className="text-[10px] font-semibold text-accent-blue">Scène {scene.scene} · {scene.timing}</p><p className="mt-1 text-xs leading-5 text-ink-100"><strong>À dire :</strong> {scene.dialogue}</p><p className="mt-1 text-xs leading-5 text-ink-300"><strong>À l’écran :</strong> {scene.screenAction}</p></div>)}
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] font-semibold text-accent-purple">Prompt visuel</p><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-ink-200">{script.visualPrompt}</p></div>
            <div className="flex flex-wrap gap-1.5">{script.hashtags.map(tag=><span key={tag} className="rounded-full bg-accent-blue/10 px-2 py-1 text-[10px] text-accent-blue">#{tag}</span>)}</div>
          </div>
        </details>
      </article>)}</div>}
  </section>;
}

function StudioAnalytics({analytics}:{analytics:CreatorAnalytics}){
  const {summary}=analytics;
  const interactions=summary.likes+summary.comments+summary.shares;
  const hasData=summary.followers>0||summary.posts>0||summary.views>0||interactions>0||analytics.topPosts.length>0||analytics.audienceCountries.length>0;
  const rate=summary.views===0?null:summary.engagementRate;
  const followerChange=summary.followerChange30d;
  const metrics=[
    {label:'Vues totales',value:summary.views,detail:`${formatNumber(summary.views30d)} sur 30 jours`,icon:Eye,tint:'text-accent-blue',wash:'bg-accent-blue/10'},
    {label:'Interactions',value:interactions,detail:`${formatNumber(summary.likes30d+summary.comments30d+summary.shares30d)} sur 30 jours`,icon:Heart,tint:'text-accent-purple',wash:'bg-accent-purple/10'},
    {label:'Abonnés',value:summary.followers,detail:`${followerChange>0?'+':''}${formatNumber(followerChange)} net · 30 jours`,icon:Users,tint:'text-[#91d9f0]',wash:'bg-[#91d9f0]/10'},
    {label:'Publications',value:summary.posts,detail:`${formatNumber(summary.videos)} vidéos · ${formatNumber(summary.reels)} Reels`,icon:BarChart3,tint:'text-[#c3a5ff]',wash:'bg-[#c3a5ff]/10'},
  ];
  return <div className="space-y-4">
    {!hasData&&<div className="rounded-xl border border-dashed border-white/10 bg-white/[.015] px-4 py-5 text-center"><p className="text-sm font-medium text-ink-100">Vos performances démarrent ici.</p><p className="mt-1 text-xs text-ink-400">Les statistiques apparaîtront dès que votre activité aura généré des vues ou des interactions.</p></div>}
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {metrics.map(metric=>{const Icon=metric.icon;return <article key={metric.label} className="rounded-2xl border border-white/[.07] bg-[#090f1d]/75 p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-accent-blue/20 sm:p-4">
        <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-[.12em] text-ink-400">{metric.label}</span><span className={`rounded-lg p-1.5 ${metric.wash} ${metric.tint}`}><Icon size={14}/></span></div>
        <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-white sm:text-[1.75rem]">{formatNumber(metric.value)}</p><p className="mt-1 text-[10px] text-ink-400">{metric.detail}</p>
      </article>;})}
    </div>

    <article className="rounded-2xl border border-white/[.07] bg-[#090f1d]/65 p-4 sm:p-5">
      <div className="mb-3"><h3 className="text-sm font-semibold text-white">Évolution des abonnés</h3><p className="mt-1 text-[11px] text-ink-400">Historique mesuré à partir des abonnements et désabonnements enregistrés.</p></div>
      <CreatorFollowerTrendChart points={analytics.followerTrend} trackingStartedAt={analytics.trendTrackingStartedAt} />
    </article>

    <div className="grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
      <article className="rounded-2xl border border-white/[.07] bg-[#090f1d]/65 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Contenus les plus performants</h3><p className="mt-1 text-[11px] text-ink-400">Classement fourni par vos statistiques de contenu.</p></div><span className="rounded-full border border-accent-blue/15 bg-accent-blue/[.06] px-2.5 py-1 text-[10px] font-semibold text-accent-blue">{analytics.topPosts.length} contenu{analytics.topPosts.length===1?'':'s'}</span></div>
        {analytics.topPosts.length?<div className="mt-3 divide-y divide-white/[.06]">{[...analytics.topPosts].sort((a,b)=>b.views-a.views).map((post,index)=><div key={post.id} className="flex items-center gap-3 py-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[.06] bg-white/[.03] font-mono text-[10px] text-ink-300">{String(index+1).padStart(2,'0')}</span>
           <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-ink-100">{post.caption||'Publication sans légende'}</p><p className="mt-1 text-[10px] text-ink-400">{post.isReel?'Reel':post.mediaType==='video'?'Vidéo':post.mediaType==='image'?'Image':'Publication'} · {post.visibility==='public'?'Public':post.visibility==='followers'?'Abonnés':post.visibility==='subscribers'?'Abonnés payants':'Privé'}</p></div>
          <div className="grid shrink-0 grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-ink-300"><span><Eye size={11} className="mr-1 inline text-accent-blue"/>{formatNumber(post.views)}</span><span><Heart size={11} className="mr-1 inline text-accent-purple"/>{formatNumber(post.likes)}</span><span><MessageCircle size={11} className="mr-1 inline"/>{formatNumber(post.comments)}</span><span><Share2 size={11} className="mr-1 inline"/>{formatNumber(post.shares)}</span></div>
        </div>)}</div>:<div className="mt-4 rounded-xl border border-dashed border-white/[.08] py-7 text-center text-xs text-ink-400">Aucun contenu classé pour le moment.</div>}
      </article>

      <article className="rounded-2xl border border-white/[.07] bg-[#090f1d]/65 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-white">Votre audience</h3><p className="mt-1 text-[11px] text-ink-400">Abonnés par pays, seuil de confidentialité respecté.</p></div><Globe2 size={17} className="text-accent-purple"/></div>
        {analytics.audienceCountries.length?<div className="mt-4 space-y-4">{analytics.audienceCountries.map(country=><div key={country.countryCode}><div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className="truncate text-ink-200">{countries.find(item=>item.code===country.countryCode)?.nameFr||country.countryCode}</span><span className="font-mono text-ink-300">{formatNumber(country.followers)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-purple" style={{width:`${Math.max(4,Math.min(100,country.followers/Math.max(...analytics.audienceCountries.map(item=>item.followers))*100))}%`}}/></div></div>)}</div>:<div className="mt-4 rounded-xl border border-dashed border-white/[.08] px-3 py-6 text-center"><p className="text-xs text-ink-300">Pas encore de pays à afficher.</p><p className="mt-1 text-[10px] leading-4 text-ink-500">Une zone apparaît uniquement à partir de cinq abonnés.</p></div>}
        <div className="mt-5 border-t border-white/[.06] pt-4"><div className="flex items-center justify-between gap-3"><span className="text-xs text-ink-300">Engagement par vue</span><span className="font-display text-lg font-semibold text-accent-purple">{rate===null?'—':`${(rate*100).toLocaleString('fr-FR',{maximumFractionDigits:2})} %`}</span></div><p className="mt-1 text-[10px] leading-4 text-ink-500">{summary.views===0?'Indisponible tant qu’aucune vue n’a été enregistrée.':'Likes, commentaires et partages rapportés aux vues.'}</p></div>
      </article>
    </div>

  </div>;
}
