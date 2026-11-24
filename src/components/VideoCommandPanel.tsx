import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getMyCreatorVideos, simulateCreatorVideoMission, type CreatorVideo } from '@/lib/creatorVideosApi';
import VideoWatermark from '@/components/VideoWatermark';
import { ArrowUpRight, Clapperboard, LoaderCircle, RefreshCw, ShieldCheck, Video } from 'lucide-react';

export default function VideoCommandPanel({ onMissionCreated }: { onMissionCreated: () => void }) {
  const { currentUser, subscription, navigate, showToast } = useApp();
  const [videos, setVideos] = useState<CreatorVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [localAvailable, setLocalAvailable] = useState(false);
  const [canSimulate, setCanSimulate] = useState(false);
  const [agentId, setAgentId] = useState<'creator' | 'executive'>('creator');
  const [requireApproval, setRequireApproval] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const hasCommandAccess = Boolean(currentUser?.isAdmin || subscription?.access.commandCenter);
  const canRunLocal = Boolean(import.meta.env.DEV && hasCommandAccess && localAvailable && canSimulate);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getMyCreatorVideos();
      setVideos(result.videos);
      setLocalAvailable(result.localSimulationAvailable);
      setCanSimulate(result.canSimulate);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Vos vidéos ne peuvent pas être chargées.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function run(video: CreatorVideo) {
    setPendingId(video.id);
    setError('');
    try {
      const result = await simulateCreatorVideoMission(video.id, { agentId, requireApproval });
      showToast(result.approval ? 'Mission locale enregistrée en attente d’approbation.' : 'Mission locale enregistrée, sans appel fournisseur.');
      onMissionCreated();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'La mission locale n’a pas pu être créée.');
    } finally { setPendingId(null); }
  }

  return (
    <section className="mb-6 rounded-2xl border border-accent-blue/20 bg-accent-blue/[0.04] p-4 sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-accent-blue/10 p-2.5 text-accent-blue"><Clapperboard size={19} /></div>
          <div><h2 className="text-sm font-semibold text-white">Missions liées à vos vidéos</h2><p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-300">Choisissez une de vos vidéos pour enregistrer une simulation locale de mission. Elle ne génère pas de vidéo, n’appelle aucun fournisseur et ne publie rien automatiquement.</p></div>
        </div>
        <button onClick={() => navigate('creator-studio')} className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg glass px-3 py-2 text-xs text-white"><ArrowUpRight size={13} /> Studio Créateur</button>
      </div>
      {error && <div role="alert" className="mb-3 rounded-xl border border-accent-red/20 p-3 text-xs text-red-200">{error}<button onClick={() => void load()} className="ml-2 underline">Réessayer</button></div>}
      {loading ? <div role="status" className="flex items-center gap-2 py-4 text-xs text-ink-300"><LoaderCircle size={14} className="animate-spin" /> Chargement de vos vidéos…</div> :
        videos.length === 0 ? <div className="rounded-xl border border-dashed border-nexora-500/15 px-4 py-6 text-center"><Video size={18} className="mx-auto mb-2 text-ink-400" /><p className="text-xs text-ink-300">Aucune vidéo à associer à une mission.</p><button onClick={() => navigate('creator-studio')} className="mt-2 text-xs text-accent-blue underline">Créer un brouillon vidéo</button></div> :
        <div className="space-y-3">
          {canRunLocal && <div className="flex flex-col gap-3 rounded-xl border border-accent-purple/20 bg-accent-purple/[0.04] p-3 sm:flex-row sm:items-center">
            <label className="flex-1 text-[11px] text-ink-200">Agent<select value={agentId} onChange={event => setAgentId(event.target.value as 'creator' | 'executive')} className="mt-1 block w-full rounded-lg border border-nexora-500/15 bg-ink-800 px-3 py-2 text-xs text-white sm:max-w-[220px]"><option value="creator">Creator</option><option value="executive">Executive</option></select></label>
            <label className="flex items-center gap-2 text-[11px] text-ink-200"><input type="checkbox" checked={requireApproval} onChange={event => setRequireApproval(event.target.checked)} className="accent-blue-500" /> Tester l’approbation humaine</label>
            <span className="inline-flex items-center gap-1 self-start rounded-full border border-accent-green/20 px-2 py-1 text-[10px] text-accent-green"><ShieldCheck size={11} /> Local · 0 appel fournisseur</span>
          </div>}
          {videos.map(video => <VideoMissionRow key={video.id} video={video} username={currentUser?.username} disabled={!canRunLocal || pendingId !== null} pending={pendingId === video.id} onRun={() => void run(video)} canRun={canRunLocal} />)}
          {!canRunLocal && <p className="text-[11px] leading-relaxed text-ink-400">{!import.meta.env.DEV ? 'La simulation locale est disponible en environnement de développement uniquement.' : !hasCommandAccess ? 'La simulation vidéo nécessite l’accès Command Center Business.' : 'La simulation locale est indisponible pour le moment.'}</p>}
        </div>}
      <p className="mt-3 text-[10px] text-ink-400">Connecté en tant que {currentUser?.displayName || 'votre compte'} · seules vos vidéos sont proposées.</p>
    </section>
  );
}

function VideoMissionRow({ video, username, disabled, pending, onRun, canRun }: { video: CreatorVideo; username?: string; disabled: boolean; pending: boolean; onRun: () => void; canRun: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [video.media_url]);
  return <article className="flex flex-col gap-3 rounded-xl border border-nexora-500/10 bg-ink-900/30 p-3 sm:flex-row sm:items-center">
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-ink-950 sm:w-36 sm:shrink-0">
      {!failed ? <><video controls playsInline preload="metadata" poster={video.poster_url || undefined} onError={() => setFailed(true)} className="h-full w-full object-contain" aria-label={`Aperçu de ${video.title}`}><source src={video.media_url} /></video><VideoWatermark username={username} compact className="left-2 top-2"/></> : <div role="alert" className="flex h-full min-h-20 items-center justify-center p-2 text-center text-[10px] text-ink-400">Aperçu indisponible</div>}
    </div>
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-xs font-semibold text-white">{video.title}</h3><span className={`rounded-full px-2 py-0.5 text-[9px] ${video.post_id ? 'bg-accent-green/10 text-accent-green' : 'bg-ink-700/60 text-ink-300'}`}>{video.post_id ? 'Publiée' : 'Brouillon'}</span></div><p className="mt-1 line-clamp-2 text-[11px] text-ink-300">{video.caption || 'Aucune légende'}</p></div>
    <button onClick={onRun} disabled={disabled || !canRun} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg glass px-3 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">{pending ? <LoaderCircle size={13} className="animate-spin" /> : <RefreshCw size={13} />} {pending ? 'Création…' : 'Créer mission locale'}</button>
  </article>;
}
