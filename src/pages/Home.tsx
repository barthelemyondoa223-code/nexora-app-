import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import { createPost, getSocialUsers, openConversation, recordPostShare, recordPostView, sendMessage, setUserFollow, type SocialPost, type SocialUser } from '@/lib/socialApi';
import AiReelComposer from '@/components/AiReelComposer';
import MobileQuickLinks from '@/components/MobileQuickLinks';
import { generateAiVideoScript, type AiVideoScript } from '@/lib/aiVideoScriptsApi';
import { AI_REEL_MUSIC_LABEL, AI_REEL_SILENT_MARKER, renderAiReelVideo } from '@/lib/aiReelRenderer';
import { uploadGeneratedReel } from '@/lib/aiReelUpload';
import { ArrowLeft, Bookmark, Check, ChevronDown, ChevronUp, Heart, MessageCircle, Play, Forward, Volume2, VolumeX, Pause, ShoppingBag, ShoppingCart, Plus, MapPin, RotateCw, Repeat, WandSparkles, X, Search, CirclePlus, Download, Copy } from 'lucide-react';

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
    if (followLocks.current.has(post.userId)) return false;
    followLocks.current.add(post.userId);
    try {
      const result = await setUserFollow(post.userId, true);
      if (!result.following) throw new Error('Abonnement non confirmé. Réessayez.');
      setPosts(items => items.map(item => item.userId === post.userId ? { ...item, isFollowing: true } : item));
      return true;
    }
    catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Abonnement impossible.', 'error');
      return false;
    } finally {
      followLocks.current.delete(post.userId);
    }
  };

  const updateShareCount = (postId: string, count: number) => setPosts(items => items.map(item => item.id === postId ? { ...item, shares: count } : item));
  const republishPost = async (post:SocialPost) => {
    const result = await createPost({
      caption: [`Republié depuis @${post.username}`, post.caption].filter(Boolean).join('\n\n').slice(0, 2000),
      type: post.mediaType,
      isReel: post.isReel,
      mediaUrl: post.mediaUrl || undefined,
      hashtags: post.hashtags,
      music: post.music,
      status: 'published',
      visibility: post.visibility,
    });
    window.dispatchEvent(new CustomEvent('nexora:post-published', { detail: { postId: result.id } }));
    window.dispatchEvent(new Event('nexora:profile-updated'));
    showToast('Publication republiée sur votre profil.');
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
      music: AI_REEL_MUSIC_LABEL,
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
    <div className="absolute left-14 right-[8.5rem] top-3 z-40 flex items-center justify-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/55 p-1 backdrop-blur-xl" role="tablist" aria-label="Choisir le flux">
      <button role="tab" aria-selected={feedMode==='discover'} onClick={()=>setFeedMode('discover')} className={`whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold transition sm:px-4 sm:text-xs ${feedMode==='discover'?'bg-white text-ink-900':'text-white/75 hover:text-white'}`}>Découverte / Pour toi</button>
      <button role="tab" aria-selected={feedMode==='following'} onClick={()=>setFeedMode('following')} className={`whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold transition sm:px-4 sm:text-xs ${feedMode==='following'?'bg-white text-ink-900':'text-white/75 hover:text-white'}`}>Suivis</button>
    </div>
    <button onClick={()=>navigate('cart')} aria-label={cartCount?`Ouvrir le panier, ${cartCount} article${cartCount>1?'s':''}`:'Ouvrir le panier'} title="Ouvrir le panier" className="absolute right-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-xl transition hover:bg-black/75">
      <ShoppingCart size={18}/>
      {cartCount>0&&<span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[9px] font-bold text-white">{cartCount>99?'99+':cartCount}</span>}
    </button>
    <button type="button" onClick={()=>setShowAiReelComposer(true)} aria-label="Générer un Reel IA" title="Générer un Reel IA" className="absolute right-[3.25rem] top-3 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/45 text-white/85 backdrop-blur-xl transition hover:bg-black/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
      <WandSparkles size={16}/>
    </button>
    <MobileQuickLinks className="absolute right-24 top-3 z-50"/>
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
            onShareCount={count=>updateShareCount(post.id,count)} onRepost={()=>republishPost(post)} showToast={showToast}/>)}
        </div>
        <div className="absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          <button onClick={()=>moveTo(currentIndex-1)} disabled={currentIndex===0} aria-label="Publication précédente" className="flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white disabled:opacity-30"><ChevronUp size={20}/></button>
          <button onClick={()=>moveTo(currentIndex+1)} disabled={currentIndex>=posts.length-1} aria-label="Publication suivante" className="flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white disabled:opacity-30"><ChevronDown size={20}/></button>
        </div>
      </>}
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
  onLike: () => Promise<void>; onSave: () => Promise<void>; onFollow: () => Promise<boolean>;
  onComment: (content: string) => Promise<void>; onShareCount: (shares: number) => void;
  onRepost:()=>Promise<void>;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const { navigate, currentUser } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const inFlight = useRef(new Set<string>());
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [playRejected, setPlayRejected] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentPending, setCommentPending] = useState(false);
  const [followPending, setFollowPending] = useState(false);
  const [followButtonVisible, setFollowButtonVisible] = useState(() => !post.isFollowing);
  const [followFadingOut, setFollowFadingOut] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [shareSearch, setShareSearch] = useState('');
  const [shareContacts, setShareContacts] = useState<SocialUser[]>([]);
  const [shareContactsLoading, setShareContactsLoading] = useState(false);
  const [shareContactsError, setShareContactsError] = useState('');
  const [shareBusy, setShareBusy] = useState(false);

  useEffect(() => {
    if (!showShareSheet) return;
    let cancelled = false;
    setShareContactsLoading(true);
    setShareContactsError('');
    const timeout = window.setTimeout(() => {
      void getSocialUsers(shareSearch, true)
        .then(result => { if (!cancelled) setShareContacts(result.users); })
        .catch(() => { if (!cancelled) setShareContactsError('Impossible de charger les contacts.'); })
        .finally(() => { if (!cancelled) setShareContactsLoading(false); });
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [showShareSheet, shareSearch]);

  useEffect(() => {
    if (!post.isFollowing) {
      setFollowButtonVisible(true);
      setFollowFadingOut(false);
      return;
    }
    if (!followButtonVisible) return;
    setFollowFadingOut(true);
    const timeout = window.setTimeout(() => setFollowButtonVisible(false), 220);
    return () => window.clearTimeout(timeout);
  }, [followButtonVisible, post.isFollowing]);

  useEffect(() => {
    if (!showShareSheet) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowShareSheet(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showShareSheet]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!isActive || document.hidden) { video.pause(); setPlaying(false); setUserPaused(false); setEnded(false); return; }
    let alive = true;
    setUserPaused(false);
    setEnded(false);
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
      if (document.hidden) { video.pause(); setPlaying(false); setUserPaused(false); }
      else if (isActive) {
        setUserPaused(false);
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
      setUserPaused(false);
      try { await video.play(); setPlaying(true); setPlayRejected(false); }
      catch { setPlayRejected(true); setPlaying(false); }
    } else { setUserPaused(true); video.pause(); setPlaying(false); }
  }

  async function replayVideo() {
    const video = videoRef.current;
    if (!video || !isActive) return;
    setEnded(false);
    setUserPaused(false);
    setPlayRejected(false);
    video.currentTime = 0;
    setPlaybackProgress(0);
    try {
      await video.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
      setPlayRejected(true);
    }
  }

  function handleVideoKeyDown(event: ReactKeyboardEvent<HTMLVideoElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    void togglePlayback();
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

  function getShareDetails() {
    const url = makeShareUrl(post.id);
    const creatorSignature = `NEXORA · @${post.username}`;
    const shareText = [creatorSignature, post.caption].filter(Boolean).join('\n');
    return { url, shareText, message: `${shareText}\n${url}` };
  }

  async function countShare() {
    try { onShareCount((await recordPostShare(post.id)).shares); }
    catch (failure) { showToast(failure instanceof Error ? `Lien partagé, compteur indisponible : ${failure.message}` : 'Lien partagé, compteur indisponible.', 'error'); }
  }

  async function copyTextToClipboard(value: string) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        return;
      } catch {
        // Fall through to the legacy copy method when clipboard permissions are denied.
      }
    }
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try { copied = document.execCommand('copy'); }
    finally { textarea.remove(); }
    if (!copied) throw new Error('La copie n’est pas disponible dans ce navigateur.');
  }

  async function runShareAction(action: () => Promise<void>) {
    if (shareBusy) return;
    setShareBusy(true);
    try { await action(); }
    catch (failure) {
      if (failure instanceof Error && failure.name === 'AbortError') return;
      showToast(failure instanceof Error ? failure.message : 'Partage impossible.', 'error');
    } finally { setShareBusy(false); }
  }

  async function shareWithContact(contact: SocialUser) {
    await runShareAction(async () => {
      const { message } = getShareDetails();
      const conversation = await openConversation(contact.id);
      await sendMessage(conversation.id, message);
      await countShare();
      setShowShareSheet(false);
      showToast(`Message envoyé à ${contact.displayName || `@${contact.username}`}.`);
    });
  }

  async function copyShareLink() {
    await runShareAction(async () => {
      const { url } = getShareDetails();
      await copyTextToClipboard(url);
      await countShare();
      setShowShareSheet(false);
      showToast('Lien copié !');
    });
  }

  async function shareToWhatsApp() {
    await runShareAction(async () => {
      const { url } = getShareDetails();
      const message = `Regarde cette vidéo sur Nexora : ${url}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
      await countShare();
      setShowShareSheet(false);
    });
  }

  async function shareToStatus() {
    await runShareAction(async () => {
      const { url, shareText } = getShareDetails();
      if (!navigator.share) {
        await copyTextToClipboard(`${shareText}\n${url}`);
        showToast('Lien copié. Ouvrez WhatsApp Status pour le publier.');
      } else await navigator.share({ title: 'NEXORA SOCIAL', text: shareText, url });
      await countShare();
      setShowShareSheet(false);
    });
  }

  async function shareToFacebook() {
    await runShareAction(async () => {
      const { url } = getShareDetails();
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
      await countShare();
      setShowShareSheet(false);
    });
  }

  async function downloadPost() {
    await runShareAction(async () => {
      const { message } = getShareDetails();
      let blob: Blob;
      let filename: string;
      if (post.mediaUrl) {
        filename = `nexora-${post.id}`;
        let response: Response;
        try {
          response = await fetch(post.mediaUrl);
        } catch {
          const link = document.createElement('a');
          link.href = post.mediaUrl;
          link.download = filename;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          link.remove();
          await countShare();
          setShowShareSheet(false);
          showToast('Téléchargement demandé.');
          return;
        }
        if (!response.ok) throw new Error('Le média ne peut pas être téléchargé pour le moment.');
        blob = await response.blob();
        const mimeType = blob.type.split(';')[0].toLowerCase();
        const extensions: Record<string, string> = {
          'image/gif': 'gif',
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp',
          'video/mp4': 'mp4',
          'video/quicktime': 'mov',
          'video/webm': 'webm',
          'video/ogg': 'ogv',
        };
        filename += `.${extensions[mimeType] || 'bin'}`;
      } else {
        blob = new Blob([message], { type: 'text/plain;charset=utf-8' });
        filename = `nexora-${post.id}.txt`;
      }
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      await countShare();
      setShowShareSheet(false);
      showToast('Téléchargement lancé.');
    });
  }

  async function republishFromSheet() {
    await runShareAction(async () => {
      await onRepost();
      setShowShareSheet(false);
    });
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
        {!mediaError ? <video ref={videoRef} src={post.mediaUrl} poster={post.posterUrl || undefined} playsInline muted={muted}
          preload={isActive ? 'auto' : 'none'} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onTimeUpdate={updatePlaybackProgress} onLoadedMetadata={updatePlaybackProgress}
          onEnded={() => { updatePlaybackProgress(); setPlaying(false); setUserPaused(false); setEnded(true); }}
          onError={() => { setMediaError(true); setPlaying(false); }}
          onClick={() => void togglePlayback()} onKeyDown={handleVideoKeyDown}
          className="absolute inset-0 h-full w-full object-cover" role="button" tabIndex={isActive ? 0 : -1}
          aria-label={playing ? 'Mettre la vidéo en pause' : 'Reprendre la vidéo'} /> :
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-900 text-center text-sm text-ink-200"><p>Cette vidéo ne peut pas être lue.</p><button onClick={() => { setMediaError(false); setRetryToken(value => value + 1); }} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2 text-white"><RotateCw size={15} /> Réessayer</button><button onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))} className="text-accent-blue underline">Passer à la vidéo suivante</button></div>}
        {!mediaError && isActive && <button onClick={() => void togglePlayback()} aria-label={playing ? 'Mettre la vidéo en pause' : 'Lire la vidéo'} className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full glass-strong text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">{playing ? <Pause size={17} /> : <Play size={17} />}</button>}
        {isActive && playRejected && <button onClick={() => void togglePlayback()} className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold text-white">Appuyez pour lire</button>}
        {isActive && userPaused && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <span className="play-feedback flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white shadow-2xl backdrop-blur-sm"><Play size={34} fill="currentColor" className="ml-1"/></span>
        </div>}
        {isActive && ended && <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-black/70 px-6 text-center" role="status" aria-label="Vidéo terminée">
          <div className="flex flex-col items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-accent font-display text-2xl font-bold text-white shadow-lg shadow-accent-blue/20">N</span>
            <span className="font-display text-xl font-bold tracking-[0.24em] text-white">NEXORA</span>
          </div>
          <button type="button" onClick={() => void replayVideo()} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xl transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
            <RotateCw size={17}/>Rejouer
          </button>
        </div>}
      </> : post.mediaType === 'image' && post.mediaUrl ? <img src={post.mediaUrl} alt={post.caption} className="absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 bg-gradient-to-br from-ink-800 via-ink-900 to-nexora-900" />}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/65" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-32 bg-gradient-to-l from-black/55 via-black/20 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[48%] bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

      <div className="absolute bottom-0 left-0 right-[5.4rem] z-10 px-4 pb-7 pt-28 md:px-6">
        <button onClick={() => navigate('profile', { userId: post.userId })} className="mb-2 inline-flex max-w-full items-center gap-1 truncate text-left text-sm font-bold text-white" aria-label={`Voir le profil de ${post.displayName}`}>
          @{post.username}{post.isVerified && <Check size={13} className="shrink-0 text-accent-blue" />}
        </button>
        {post.country && <p className="mb-2 flex items-center gap-1 text-[10px] text-white/70"><MapPin size={10} />{post.country}</p>}
        <p className="mb-2 line-clamp-2 text-sm leading-relaxed text-white">{post.caption}</p>
        <div className="mb-2 flex flex-wrap gap-x-2 text-xs font-semibold text-white/95">{post.hashtags.map(tag => <span key={tag}>#{tag}</span>)}</div>
        {post.mediaType==='video'&&post.music!==AI_REEL_SILENT_MARKER&&<div className="mb-2 flex max-w-full items-center gap-2 text-white">
          <span className="shrink-0 text-[10px] text-white/75">♫</span>
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="feed-sound-marquee whitespace-nowrap text-[10px] font-medium">{post.music?.trim()||`Son original · @${post.username}`}</div>
          </div>
        </div>}
        {post.products?.length > 0 && <div className="mb-3 flex flex-col gap-2">
          {post.products.map(product => <button key={`${product.source || 'shopify'}:${product.id}`} onClick={() => navigate(product.source === 'local' ? 'local-product' : 'product', { productId: product.id })} className="flex max-w-full items-center gap-2 rounded-xl border border-white/15 bg-black/55 p-2 text-left backdrop-blur-md">
            {product.image && <img src={product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{product.name}</span><span className="block truncate text-[10px] text-white/70">{product.shopName}</span></span>
            <span className="shrink-0 text-xs font-semibold text-accent-blue">{product.price} {product.currency}</span><ShoppingBag size={14} className="shrink-0 text-white" />
          </button>)}
        </div>}
        <p className="text-[10px] text-white/55">{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : ''}</p>
      </div>

      <div className="absolute bottom-20 right-2 z-20 flex flex-col items-center gap-2 md:right-4">
        <div className={`relative w-11 ${followButtonVisible && post.userId!==currentUser?.id ? 'h-[50px]' : 'h-10'}`}>
          <button onClick={() => navigate('profile', { userId: post.userId })} aria-label={`Voir le profil de ${post.displayName}`} title={`Voir le profil de @${post.username}`} className="h-10 w-10 overflow-hidden rounded-full border-2 border-white shadow-lg shadow-black/50">
            <img src={post.avatar} alt="" className="h-full w-full object-cover" />
          </button>
          {post.userId!==currentUser?.id&&followButtonVisible&&<button onClick={() => void runSerialized('follow', toggleFollow, 'Abonnement impossible.')} disabled={followPending||followFadingOut} aria-hidden={followFadingOut} aria-label={`Suivre @${post.username}`} title="S’abonner au créateur" className={`absolute bottom-0 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border-2 border-[#080b14] bg-[#ff4d32] text-white shadow-md transition-[opacity,transform] duration-200 ease-out disabled:opacity-60 ${followFadingOut?'pointer-events-none scale-50 opacity-0':'scale-100 opacity-100'}`}>
            <Plus size={13}/>
          </button>}
        </div>
        <button onClick={() => void runSerialized('like', onLike, 'Réaction impossible.')} aria-label={post.liked ? 'Retirer la mention J’aime' : 'Aimer cette publication'} className="flex flex-col items-center gap-1 text-white">
          <span className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90 ${post.liked ? 'bg-red-500/15' : 'drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]'}`}><Heart size={23} className={post.liked ? 'text-red-500' : 'text-white'} fill={post.liked ? 'currentColor' : 'none'} /></span><span className="text-[9px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.likes)}</span>
        </button>
        <button onClick={() => setShowComments(true)} aria-label={`Commentaires, ${post.commentsCount}`} className="flex flex-col items-center gap-1 text-white"><span className="flex h-10 w-10 items-center justify-center rounded-full drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]"><MessageCircle size={23} /></span><span className="text-[9px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.commentsCount)}</span></button>
        <button onClick={() => void runSerialized('save', onSave, 'Favori impossible.')} aria-label={post.saved ? 'Retirer des favoris' : 'Enregistrer cette publication'} className="flex flex-col items-center gap-1 text-white"><span className={`flex h-10 w-10 items-center justify-center rounded-full ${post.saved ? 'bg-accent-blue/25' : 'drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]'}`}><Bookmark size={22} className={post.saved ? 'text-accent-blue' : 'text-white'} fill={post.saved ? 'currentColor' : 'none'} /></span><span className="text-[9px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.saves)}</span></button>
        <button onClick={() => setShowShareSheet(true)} aria-label="Partager cette publication" className="flex flex-col items-center gap-1 text-white"><span className="flex h-10 w-10 items-center justify-center rounded-full drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]"><Forward size={23} /></span><span className="text-[9px] font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,.9)]">{formatFeedCount(post.shares)}</span></button>
      </div>

      {isActive&&post.mediaType==='video'&&post.music!==AI_REEL_SILENT_MARKER&&!mediaError&&<button onClick={onToggleMute} aria-label={muted?'Activer le son':'Couper le son'} title={muted?'Activer le son':'Couper le son'} className="absolute bottom-4 right-2 z-20 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/20 bg-black/75 p-1 text-white shadow-lg md:right-4">
        <span className="music-vinyl music-vinyl-spin flex h-full w-full items-center justify-center rounded-full p-1">
          <img src={post.avatar} alt="" className="h-7 w-7 rounded-full border border-white/30 object-cover"/>
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#080b14] bg-black/85">{muted?<VolumeX size={11}/>:<Volume2 size={11}/>}</span>
      </button>}

      {post.mediaType === 'video' && <div
        role="progressbar"
        aria-label="Progression de la vidéo"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(playbackProgress)}
        className="pointer-events-none absolute inset-x-0 bottom-0 z-40 h-[2px] bg-white/25 shadow-[0_0_8px_rgba(255,255,255,.25)]"
      ><div className="h-full bg-white transition-[width] duration-100" style={{ width: `${playbackProgress}%` }} /></div>}

      {showShareSheet && <>
        <div aria-hidden="true" className="absolute inset-0 z-40 animate-fade-in bg-black/50" />
        <div className="absolute inset-0 z-50 flex items-end" onClick={() => setShowShareSheet(false)} onWheel={event => event.stopPropagation()} onTouchMove={event => event.stopPropagation()}>
          <section role="dialog" aria-modal="true" aria-labelledby={`share-sheet-title-${post.id}`} className="animate-share-sheet-up max-h-[min(78dvh,640px)] w-full overflow-y-auto rounded-t-[1.75rem] border-t border-white/10 bg-[#111723] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,.45)]" onClick={event => event.stopPropagation()}>
            <div className="sticky top-0 z-10 bg-[#111723]/95 px-5 pb-3 pt-4 backdrop-blur-xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 id={`share-sheet-title-${post.id}`} className="text-base font-bold text-white">Envoyer à</h2>
                <button type="button" onClick={() => setShowShareSheet(false)} aria-label="Fermer le menu de partage" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/15"><X size={18}/></button>
              </div>
              <label className="flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3 text-white/60 focus-within:border-accent-blue/50">
                <Search size={16}/>
                <input value={shareSearch} onChange={event => setShareSearch(event.target.value)} placeholder="Rechercher un contact" aria-label="Rechercher un contact" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"/>
              </label>
            </div>

            <div className="px-5 pb-4">
              <div className="-mx-1 flex min-h-[104px] gap-4 overflow-x-auto px-1 pb-2">
                {shareContactsLoading && <p className="flex w-full items-center justify-center text-xs text-white/55">Chargement des contacts…</p>}
                {!shareContactsLoading && shareContactsError && <p className="flex w-full items-center justify-center text-xs text-red-300">{shareContactsError}</p>}
                {!shareContactsLoading && !shareContactsError && shareContacts.map(contact => <button key={contact.id} type="button" disabled={shareBusy} onClick={() => void shareWithContact(contact)} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center disabled:opacity-50">
                  <span className="relative block h-14 w-14 overflow-hidden rounded-full border border-white/15 bg-white/10">
                    <img src={contact.avatar || '/nexora.svg'} alt="" className="h-full w-full object-cover"/>
                  </span>
                  <span className="w-full truncate text-[10px] font-medium text-white/85">{contact.displayName || `@${contact.username}`}</span>
                </button>)}
                {!shareContactsLoading && !shareContactsError && shareContacts.length === 0 && <p className="flex w-full items-center justify-center text-center text-xs text-white/55">{shareSearch ? 'Aucun contact trouvé.' : 'Aucun contact suivi pour le moment.'}</p>}
              </div>
            </div>

            <div className="border-t border-white/10 px-5 pb-2 pt-4">
              <div className="grid grid-cols-3 gap-x-3 gap-y-5">
                <button type="button" disabled={shareBusy} onClick={() => void republishFromSheet()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-pink-500 text-white shadow-lg"><Repeat size={21}/></span>
                  Republier
                </button>
                <button type="button" disabled={shareBusy} onClick={() => void copyShareLink()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg"><Copy size={20}/></span>
                  Copier le lien
                </button>
                <button type="button" disabled={shareBusy} onClick={() => void shareToWhatsApp()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-green-700 text-white shadow-lg"><MessageCircle size={21}/></span>
                  WhatsApp
                </button>
                <button type="button" disabled={shareBusy} onClick={() => void shareToStatus()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-teal-300 to-cyan-700 text-white shadow-lg"><CirclePlus size={21}/></span>
                  Status
                </button>
                <button type="button" disabled={shareBusy} onClick={() => void shareToFacebook()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-800 text-xl font-black text-white shadow-lg">f</span>
                  Facebook
                </button>
                <button type="button" disabled={shareBusy} onClick={() => void downloadPost()} className="flex flex-col items-center gap-2 text-[10px] font-medium text-white/85 disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-400 to-purple-700 text-white shadow-lg"><Download size={20}/></span>
                  Télécharger
                </button>
              </div>
            </div>
            {shareBusy && <p role="status" className="px-5 pb-1 pt-2 text-center text-xs text-white/55">Traitement en cours…</p>}
          </section>
        </div>
      </>}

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
