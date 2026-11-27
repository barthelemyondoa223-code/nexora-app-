import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import { createPost, recordPostShare, recordPostView, setRepost, setUserFollow, type SocialPost } from '@/lib/socialApi';
import VideoWatermark from '@/components/VideoWatermark';
import AiReelComposer from '@/components/AiReelComposer';
import { generateAiVideoScript, type AiVideoScript } from '@/lib/aiVideoScriptsApi';
import { AI_REEL_SILENT_MARKER, renderAiReelVideo } from '@/lib/aiReelRenderer';
import { uploadGeneratedReel } from '@/lib/aiReelUpload';
import { ArrowLeft, Bookmark, Check, ChevronDown, ChevronUp, Heart, MessageCircle, Play, Forward, Volume2, VolumeX, Pause, ShoppingBag, ShoppingCart, Plus, MapPin, RotateCw, Repeat, Sparkles } from 'lucide-react';

function formatFeedCount(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

function makeShareUrl(postId: string) {
  const base = import.meta.env.BASE_URL || '/';
  const path = `${base.replace(/\/?$/, '/')}user-portal`;
  const url = new URL(path, window.location.origin);
  url.searchParams.set('post', postId);
  return url.toString();
}

export default function Home() {
  const { pageData, navigate, goBack, canGoBack, showToast, cartCount } = useApp();
  const requestedPostId = typeof pageData?.postId === 'string' ? pageData.postId : undefined;
  const [feedMode,setFeedMode]=useState<'discover'|'following'>('discover');
  const { posts, setPosts, loading, error, refresh, toggleLike, toggleSave, comment } = useSocialPosts({
    postId: requestedPostId,
    feed: requestedPostId ? undefined : feedMode,
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [showAiReelComposer, setShowAiReelComposer] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const followLocks = useRef(new Set<string>());
  const countedViews = useRef(new Set<string>());

  useEffect(() => {
    const onPublished = (event: Event) => {
      const postId = (event as CustomEvent<{ postId?: string }>).detail?.postId;
      void refresh().then(updated => {
        if (!updated) return;
        const index = postId ? updated.findIndex(post => post.id === postId) : -1;
        const targetIndex = index >= 0 ? index : 0;
        setCurrentIndex(targetIndex);
        requestAnimationFrame(() => {
          const container = containerRef.current;
          const target = container?.querySelector<HTMLElement>(`[data-index="${targetIndex}"]`);
          if (container && target) container.scrollTo({
            top: target.offsetTop - container.offsetTop,
            behavior: 'instant',
          });
        });
      });
    };
    window.addEventListener('nexora:post-published', onPublished);
    return () => window.removeEventListener('nexora:post-published', onPublished);
  }, [refresh]);

  useEffect(()=>{
    setCurrentIndex(0);
    countedViews.current.clear();
    containerRef.current?.scrollTo({top:0,behavior:'instant'});
  },[feedMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || loading) return;
    const updateActive = () => {
      const box = container.getBoundingClientRect();
      const center = box.top + box.height / 2;
      let nearest = 0;
      let distance = Number.POSITIVE_INFINITY;
      container.querySelectorAll<HTMLElement>('[data-index]').forEach(item => {
        const rect = item.getBoundingClientRect();
        const itemCenter = rect.top + rect.height / 2;
        const nextDistance = Math.abs(itemCenter - center);
        if (nextDistance < distance) { distance = nextDistance; nearest = Number(item.dataset.index); }
      });
      setCurrentIndex(nearest);
    };
    container.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
    return () => container.removeEventListener('scroll', updateActive);
  }, [loading, posts.length]);

  useEffect(()=>{
    const active=posts[currentIndex];
    if(!active||countedViews.current.has(active.id))return;
    countedViews.current.add(active.id);
    void recordPostView(active.id).then(result=>{
      setPosts(items=>items.map(item=>item.id===active.id?{...item,views:result.views}:item));
    }).catch(()=>{countedViews.current.delete(active.id);});
  },[currentIndex,posts,setPosts]);

  useEffect(() => {
    if (!requestedPostId || loading) return;
    const index = posts.findIndex(post => post.id === requestedPostId);
    if (index < 0) {
      showToast('Cette publication n’est plus disponible ou n’est pas accessible.', 'info');
      navigate('home');
      return;
    }
    setCurrentIndex(index);
    requestAnimationFrame(() => {
      const container = containerRef.current;
      const target = container?.querySelector<HTMLElement>(`[data-index="${index}"]`);
      if (container && target) container.scrollTo({ top: target.offsetTop - container.offsetTop, behavior: 'instant' });
    });
  }, [loading, navigate, posts, requestedPostId, showToast]);

  const moveTo = useCallback((index: number) => {
    const container = containerRef.current;
    const target = container?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (container && target && index >= 0 && index < posts.length) {
      container.scrollTo({ top: target.offsetTop - container.offsetTop, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, [posts.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || target?.closest('input, textarea, select, [role="textbox"]')) return;
      if (event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); moveTo(currentIndex + 1); }
      if (event.key === 'ArrowUp' || event.key === 'PageUp') { event.preventDefault(); moveTo(currentIndex - 1); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, moveTo]);

  const handleFollow = async (post: SocialPost) => {
    if (followLocks.current.has(post.userId)) return;
    followLocks.current.add(post.userId);
    const next = !post.isFollowing;
    setPosts(items => items.map(item => item.userId === post.userId ? { ...item, isFollowing: next } : item));
    try { await setUserFollow(post.userId, next); }
    catch (failure) {
      setPosts(items => items.map(item => item.userId === post.userId ? { ...item, isFollowing: post.isFollowing } : item));
      showToast(failure instanceof Error ? failure.message : 'Abonnement impossible.', 'error');
    } finally {
      followLocks.current.delete(post.userId);
    }
  };

  const updateShareCount = (postId: string, count: number) => setPosts(items => items.map(item => item.id === postId ? { ...item, shares: count } : item));
  const toggleRepost = async (post:SocialPost) => {
    const next=!post.reposted;
    const result=await setRepost(post.id,next);
    setPosts(items=>items.map(item=>item.id===post.id?{...item,reposted:result.reposted}:item));
    window.dispatchEvent(new Event('nexora:profile-updated'));
    showToast(next?'Publication ajoutée à vos reposts.':'Repost retiré.');
  };

  async function generateReelScript(input: {
    topic: string;
    platform: 'tiktok' | 'youtube' | 'instagram';
    duration: '15s' | '30s' | '60s';
    tone: 'educational' | 'humorous' | 'inspiring';
  }): Promise<AiVideoScript> {
    return (await generateAiVideoScript(input)).script;
  }

  async function publishAiReel(script: AiVideoScript, video: Blob) {
    const uploaded = await uploadGeneratedReel(video);
    const result = await createPost({
      caption: [script.hook, script.topic].filter(Boolean).join('\n\n').slice(0, 2000),
      type: 'video',
      isReel: true,
      mediaUrl: uploaded.url,
      hashtags: script.hashtags,
      music: AI_REEL_SILENT_MARKER,
      status: 'published',
      visibility: 'public',
    });
    if (result.status !== 'published' || result.visibility !== 'public') {
      throw new Error('Le serveur n’a pas confirmé la publication publique du Reel.');
    }
    showToast('Votre Reel IA est publié dans le flux.');
    if (feedMode === 'discover') {
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('nexora:post-published', {
        detail: { postId: result.id },
      })), 0);
    } else {
      setFeedMode('discover');
    }
  }

  return <div className="relative h-full min-h-0 overflow-hidden bg-black">
    {canGoBack&&<button onClick={goBack} aria-label="Retour à la page précédente" title="Retour" className="absolute left-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-xl transition hover:bg-black/75"><ArrowLeft size={18}/></button>}
    <div className="absolute left-14 right-14 top-3 z-40 flex items-center justify-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/55 p-1 backdrop-blur-xl" role="tablist" aria-label="Choisir le flux">
      <button role="tab" aria-selected={feedMode==='discover'} onClick={()=>setFeedMode('discover')} className={`whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold transition sm:px-4 sm:text-xs ${feedMode==='discover'?'bg-white text-ink-900':'text-white/75 hover:text-white'}`}>Découverte / Pour toi</button>
      <button role="tab" aria-selected={feedMode==='following'} onClick={()=>setFeedMode('following')} className={`whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold transition sm:px-4 sm:text-xs ${feedMode==='following'?'bg-white text-ink-900':'text-white/75 hover:text-white'}`}>Suivis</button>
    </div>
    <button onClick={()=>navigate('cart')} aria-label={cartCount?`Ouvrir le panier, ${cartCount} article${cartCount>1?'s':''}`:'Ouvrir le panier'} title="Ouvrir le panier" className="absolute right-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-xl transition hover:bg-black/75">
      <ShoppingCart size={18}/>
      {cartCount>0&&<span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[9px] font-bold text-white">{cartCount>99?'99+':cartCount}</span>}
    </button>
    {loading?<div className="flex h-full items-center justify-center bg-ink-900 text-sm text-ink-200" role="status"><div className="w-full max-w-sm space-y-4 px-6"><div className="h-5 w-36 animate-pulse rounded bg-ink-700" /><div className="h-2 w-full animate-pulse rounded bg-ink-800" /><div className="h-4 w-3/4 animate-pulse rounded bg-ink-800" /></div></div>:
      error?<div className="flex h-full flex-col items-center justify-center gap-3 bg-ink-900 px-6 text-center"><p className="text-sm text-ink-200">{error}</p><button onClick={()=>void refresh()} className="rounded-xl bg-gradient-accent px-4 py-2 text-sm text-white">Réessayer</button></div>:
      !posts.length?<div className="flex h-full flex-col items-center justify-center gap-3 bg-ink-900 px-6 text-center text-white"><div className="rounded-2xl border border-accent-blue/20 bg-accent-blue/5 p-4 text-accent-blue"><Play size={22}/></div>
        <h1 className="text-xl font-semibold">{feedMode==='discover'?'Le flux attend sa première publication':'Aucun contenu dans les comptes suivis'}</h1>
        <p className="max-w-sm text-sm text-ink-200">{feedMode==='discover'?'Les publications publiques de la communauté apparaîtront ici.':'Suivez des créateurs pour retrouver leurs publications et vidéos dans cet onglet.'}</p>
        {feedMode==='following'?<button onClick={()=>setFeedMode('discover')} className="rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold text-white">Explorer Découverte</button>:<button onClick={()=>navigate('publish')} className="flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold"><Plus size={16}/>Publier</button>}
      </div>:<>
        <div ref={containerRef} aria-label={feedMode==='discover'?'Publications de Découverte':'Publications des comptes suivis'} className="snap-y-feed h-full min-h-0">
          {posts.map((post,index)=><VideoCard key={post.id} post={post} index={index} isActive={index===currentIndex} muted={muted}
            onToggleMute={()=>setMuted(value=>!value)} onLike={()=>toggleLike(post.id)} onSave={()=>toggleSave(post.id)}
            onFollow={()=>handleFollow(post)} onComment={content=>comment(post.id,content)}
            onShareCount={count=>updateShareCount(post.id,count)} onRepost={()=>toggleRepost(post)} showToast={showToast}/>)}
        </div>
        <div className="absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          <button onClick={()=>moveTo(currentIndex-1)} disabled={currentIndex===0} aria-label="Publication précédente" className="flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white disabled:opacity-30"><ChevronUp size={20}/></button>
          <button onClick={()=>moveTo(currentIndex+1)} disabled={currentIndex>=posts.length-1} aria-label="Publication suivante" className="flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white disabled:opacity-30"><ChevronDown size={20}/></button>
        </div>
      </>}
    <button
      type="button"
      onClick={() => setShowAiReelComposer(true)}
      className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-30 inline-flex -translate-x-1/2 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 bg-gradient-accent px-5 py-3 text-xs font-bold text-white shadow-[0_12px_34px_rgba(0,212,255,.3)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white sm:px-6 sm:text-sm"
      aria-label="Générer un Reel avec l’intelligence artificielle"
    >
      <Sparkles size={16} />
      Générer un Reel IA
    </button>
    <AiReelComposer
      open={showAiReelComposer}
      onClose={() => setShowAiReelComposer(false)}
      onGenerate={generateReelScript}
      onRender={renderAiReelVideo}
      onPublish={publishAiReel}
    />
  </div>;
}

function VideoCard({ post, index, isActive, muted, onToggleMute, onLike, onSave, onFollow, onComment, onShareCount, onRepost, showToast }: {
  post: SocialPost; index: number; isActive: boolean; muted: boolean; onToggleMute: () => void;
  onLike: () => Promise<void>; onSave: () => Promise<void>; onFollow: () => Promise<void>;
  onComment: (content: string) => Promise<void>; onShareCount: (shares: number) => void;
  onRepost:()=>Promise<void>;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const { navigate, currentUser } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const inFlight = useRef(new Set<string>());
  const [playing, setPlaying] = useState(false);
  const [playRejected, setPlayRejected] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentPending, setCommentPending] = useState(false);
  const [followPending, setFollowPending] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!isActive || document.hidden) { video.pause(); setPlaying(false); return; }
    let alive = true;
    setPlayRejected(false);
    const attempt = video.play();
    if (attempt) void attempt.then(() => { if (alive) { setPlaying(true); setPlayRejected(false); } })
      .catch(() => { if (alive) { setPlaying(false); setPlayRejected(true); } });
    return () => { alive = false; video.pause(); };
  }, [isActive, post.mediaUrl, retryToken]);

  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) { video.pause(); setPlaying(false); }
      else if (isActive) {
        void video.play().then(() => { setPlaying(true); setPlayRejected(false); })
          .catch(() => { setPlaying(false); setPlayRejected(true); });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isActive]);

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video || !isActive) return;
    if (video.paused) {
      try { await video.play(); setPlaying(true); setPlayRejected(false); }
      catch { setPlayRejected(true); setPlaying(false); }
    } else { video.pause(); setPlaying(false); }
  }

  function updatePlaybackProgress() {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      setPlaybackProgress(0);
      return;
    }
    setPlaybackProgress(Math.max(0, Math.min(100, video.currentTime / video.duration * 100)));
  }

  async function runSerialized(key: string, action: () => Promise<void>, message: string) {
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    try { await action(); }
    catch (failure) { showToast(failure instanceof Error ? failure.message : message, 'error'); }
    finally { inFlight.current.delete(key); }
  }

  async function share() {
    const url = makeShareUrl(post.id);
    const creatorSignature = `NEXORA · @${post.username}`;
    const shareText = [creatorSignature, post.caption].filter(Boolean).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'NEXORA SOCIAL', text: shareText, url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(`${shareText}\n${url}`); showToast('Signature et lien de la publication copiés.'); }
      else throw new Error('Le partage n’est pas disponible dans ce navigateur.');
      try { onShareCount((await recordPostShare(post.id)).shares); }
      catch (failure) { showToast(failure instanceof Error ? `Lien partagé, compteur indisponible : ${failure.message}` : 'Lien partagé, compteur indisponible.', 'error'); }
    } catch (failure) {
      if (failure instanceof Error && failure.name === 'AbortError') return;
      showToast(failure instanceof Error ? failure.message : 'Partage impossible.', 'error');
    }
  }

  async function sendComment() {
    if (!commentText.trim() || commentPending) return;
    setCommentPending(true);
    try { await onComment(commentText.trim()); setCommentText(''); }
    catch (failure) { showToast(failure instanceof Error ? failure.message : 'Commentaire non envoyé.', 'error'); }
    finally { setCommentPending(false); }
  }

  async function toggleFollow() {
    if (followPending) return;
    setFollowPending(true);
    try { await onFollow(); } catch (failure) { showToast(failure instanceof Error ? failure.message : 'Abonnement impossible.', 'error'); }
    finally { setFollowPending(false); }
  }

  return <article className="snap-item relative flex h-full w-full snap-start items-center justify-center overflow-hidden" data-index={index}>
    <div className="relative mx-auto h-full w-full max-w-[560px] bg-ink-900">
      {post.mediaType === 'video' && post.mediaUrl ? <>
        {!mediaError ? <video ref={videoRef} src={post.mediaUrl} poster={post.posterUrl || undefined} playsInline loop muted={muted}
          preload={isActive ? 'auto' : 'none'} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onTimeUpdate={updatePlaybackProgress} onLoadedMetadata={updatePlaybackProgress}
          onError={() => { setMediaError(true); setPlaying(false); }}
          className="absolute inset-0 h-full w-full object-cover" aria-label={post.caption} /> :
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-900 text-center text-sm text-ink-200"><p>Cette vidéo ne peut pas être lue.</p><button onClick={() => { setMediaError(false); setRetryToken(value => value + 1); }} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2 text-white"><RotateCw size={15} /> Réessayer</button><button onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))} className="text-accent-blue underline">Passer à la vidéo suivante</button></div>}
        {!mediaError && isActive && <button onClick={() => void togglePlayback()} aria-label={playing ? 'Mettre la vidéo en pause' : 'Lire la vidéo'} className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">{playing ? <Pause size={17} /> : <Play size={17} />}</button>}
       {!mediaError && <VideoWatermark username={post.username} className="left-4 top-16" />}
        {isActive && playRejected && <button onClick={() => void togglePlayback()} className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold text-white">Appuyez pour lire</button>}
      </> : post.mediaType === 'image' && post.mediaUrl ? <img src={post.mediaUrl} alt={post.caption} className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 bg-gradient-to-br from-ink-800 via-ink-900 to-nexora-900" />}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/65" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-32 bg-gradient-to-l from-black/55 via-black/20 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[48%] bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

      <div className="absolute bottom-0 left-0 right-[5.4rem] z-10 px-4 pb-24 pt-28 md:px-6">
        <button onClick={() => navigate('profile', { userId: post.userId })} className="mb-2 inline-flex max-w-full items-center gap-1 truncate text-left text-sm font-bold text-white" aria-label={`Voir le profil de ${post.displayName}`}>
          @{post.username}{post.isVerified && <Check size={13} className="shrink-0 text-accent-blue" />}
        </button>
        {post.country && <p className="mb-2 flex items-center gap-1 text-[10px] text-white/70"><MapPin size={10} />{post.country}</p>}
        <p className="mb-2 line-clamp-3 text-sm leading-relaxed text-white">{post.caption}</p>
        <div className="mb-2 flex flex-wrap gap-x-2 text-xs font-semibold text-white/95">{post.hashtags.map(tag => <span key={tag}>#{tag}</span>)}</div>
        {post.products?.length > 0 && <div className="mb-3 flex flex-col gap-2">
          {post.products.map(product => <button key={`${product.source || 'shopify'}:${product.id}`} onClick={() => navigate(product.source === 'local' ? 'local-product' : 'product', { productId: product.id })} className="flex max-w-full items-center gap-2 rounded-xl border border-white/15 bg-black/55 p-2 text-left backdrop-blur-md">
            {product.image && <img src={product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{product.name}</span><span className="block truncate text-[10px] text-white/70">{product.shopName}</span></span>
            <span className="shrink-0 text-xs font-semibold text-accent-blue">{product.price} {product.currency}</span><ShoppingBag size={14} className="shrink-0 text-white" />
          </button>)}
        </div>}
        <p className="text-[10px] text-white/55">{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</p>
      </div>

      <div className="absolute bottom-[calc(5.6rem+env(safe-area-inset-bottom))] right-2 z-20 flex flex-col items-center gap-3 md:bottom-8 md:right-4">
        <button onClick={() => void runSerialized('like', onLike, 'Réaction impossible.')} aria-label={post.liked ? 'Retirer la mention J’aime' : 'Aimer cette publication'} className="flex flex-col items-center gap-1 text-white">
          <span className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90 ${post.liked ? 'bg-red-500/15' : 'drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]'}`}><Heart size={25} className={post.liked ? 'text-red-500' : 'text-white'} fill={post.liked ? 'currentColor' : 'none'} /></span><span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.likes)}</span>
        </button>
        <button onClick={() => setShowComments(true)} aria-label={`Commentaires, ${post.commentsCount}`} className="flex flex-col items-center gap-1 text-white"><span className="flex h-11 w-11 items-center justify-center rounded-full drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]"><MessageCircle size={25} /></span><span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.commentsCount)}</span></button>
        <button onClick={() => void runSerialized('save', onSave, 'Favori impossible.')} aria-label={post.saved ? 'Retirer des favoris' : 'Enregistrer cette publication'} className="flex flex-col items-center gap-1 text-white"><span className={`flex h-11 w-11 items-center justify-center rounded-full ${post.saved ? 'bg-accent-blue/25' : 'drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]'}`}><Bookmark size={24} className={post.saved ? 'text-accent-blue' : 'text-white'} fill={post.saved ? 'currentColor' : 'none'} /></span><span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.saves)}</span></button>
        <button onClick={() => void runSerialized('share', share, 'Partage impossible.')} aria-label="Partager cette publication" className="flex flex-col items-center gap-1 text-white"><span className="flex h-11 w-11 items-center justify-center rounded-full drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]"><Forward size={25} /></span><span className="text-[10px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.shares)}</span></button>
        {post.mediaType==='video'&&post.music!==AI_REEL_SILENT_MARKER&&!mediaError&&<button onClick={onToggleMute} aria-label={muted?'Activer le son':'Couper le son'} title={muted?'Activer le son':'Couper le son'} className="flex flex-col items-center gap-1 text-white"><span className="flex h-11 w-11 items-center justify-center rounded-full glass-strong">{muted?<VolumeX size={20}/>:<Volume2 size={20}/>}</span><span className="text-[10px] font-semibold">Son</span></button>}
        {post.userId!==currentUser?.id&&<button onClick={() => void runSerialized('repost', onRepost, 'Repost impossible.')} aria-label={post.reposted?'Retirer le repost':'Reposter cette publication'} className="flex flex-col items-center gap-1 text-white"><span className={`flex h-11 w-11 items-center justify-center rounded-full ${post.reposted?'bg-accent-green/25':'glass-strong'}`}><Repeat size={20} className={post.reposted?'text-accent-green':'text-white'}/></span><span className="text-[10px] font-semibold">Repost</span></button>}
        <div className="flex flex-col items-center gap-1.5">
          <button onClick={() => navigate('profile', { userId: post.userId })} aria-label={`Voir le profil de ${post.displayName}`} title={`Voir le profil de @${post.username}`} className="h-11 w-11 overflow-hidden rounded-full border-2 border-white shadow-lg shadow-black/50">
            <img src={post.avatar} alt="" className="h-full w-full object-cover" />
          </button>
          {post.userId!==currentUser?.id&&<button onClick={() => void runSerialized('follow', toggleFollow, 'Abonnement impossible.')} disabled={followPending} aria-label={post.isFollowing?`Ne plus suivre @${post.username}`:`Suivre @${post.username}`} title={post.isFollowing?'Abonné':'Suivre le créateur'} className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-black text-white disabled:opacity-60 ${post.isFollowing?'bg-accent-green':'bg-[#ff4d32]'}`}>
            {post.isFollowing?<Check size={12}/>:<Plus size={13}/>}
          </button>}
        </div>
      </div>

      {post.mediaType === 'video' && <div
        role="progressbar"
        aria-label="Progression de la vidéo"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(playbackProgress)}
        className="absolute inset-x-0 bottom-0 z-30 h-[3px] bg-white/30"
      ><div className="h-full bg-white transition-[width] duration-100" style={{ width: `${playbackProgress}%` }} /></div>}

      {showComments && <div className="absolute inset-x-0 bottom-0 z-40 flex max-h-[72%] flex-col rounded-t-3xl border-t border-white/10 glass-strong">
        <div className="flex items-center justify-between border-b border-white/10 p-4"><div><h3 className="text-sm font-semibold text-white">Commentaires</h3><p className="text-[10px] text-ink-300">{formatFeedCount(post.commentsCount)} commentaires</p></div><button onClick={() => setShowComments(false)} className="rounded-full px-3 py-1 text-sm text-ink-200">Fermer</button></div>
        <div className="min-h-24 flex-1 space-y-4 overflow-y-auto p-4">{post.comments.map(item => <div key={item.id} className="flex gap-3"><button onClick={() => navigate('profile', { userId: item.userId })} className="h-8 w-8 shrink-0 overflow-hidden rounded-full"><img src={item.avatar} alt="" className="h-full w-full object-cover" /></button><div className="min-w-0"><button onClick={() => navigate('profile', { userId: item.userId })} className="text-xs font-semibold text-white">@{item.username}</button><p className="text-sm text-ink-100">{item.text}</p></div></div>)}{!post.comments.length && <p className="py-8 text-center text-sm text-ink-300">Aucun commentaire. Lancez la conversation.</p>}</div>
        <form onSubmit={event => { event.preventDefault(); void sendComment(); }} className="flex gap-2 border-t border-white/10 p-3">
          <input value={commentText} onChange={event => setCommentText(event.target.value)} placeholder="Écrire un commentaire…" maxLength={1000} className="min-w-0 flex-1 rounded-full border border-white/10 bg-ink-800/80 px-4 py-2.5 text-sm text-white outline-none focus:border-accent-blue/60" />
          <button disabled={!commentText.trim() || commentPending} className="rounded-full bg-gradient-accent px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">{commentPending ? '…' : 'Envoyer'}</button>
        </form>
      </div>}
    </div>
  </article>;
}
