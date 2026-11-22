import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { formatNumber } from '@/data';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import { setUserFollow } from '@/lib/socialApi';
import type { SocialPost } from '@/lib/socialApi';
import { Heart, MessageCircle, Share2, Bookmark, MapPin, Play, Volume2, VolumeX, ChevronUp, ChevronDown, Plus } from 'lucide-react';

export default function Home() {
  const { pageData, navigate, showToast } = useApp();
  const requestedPostId = typeof pageData?.postId === 'string' ? pageData.postId : undefined;
  const { posts, setPosts, loading, error, refresh, toggleLike, toggleSave, comment } = useSocialPosts({ postId: requestedPostId });
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleScroll = () => {
      const items = el.querySelectorAll('[data-index]');
      let closest = 0;
      let minDist = Infinity;
      items.forEach((item) => {
        const idx = Number(item.getAttribute('data-index'));
        const rect = item.getBoundingClientRect();
        const dist = Math.abs(rect.top);
        if (dist < minDist) { minDist = dist; closest = idx; }
      });
      setCurrentIndex(closest);
    };
    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const postId = requestedPostId ?? '';
    if (!postId || loading) return;
    const index = posts.findIndex(post => post.id === postId);
    if (index < 0) {
      showToast('Cette publication n’est plus disponible.', 'info');
      navigate('home');
      return;
    }
    setCurrentIndex(index);
    requestAnimationFrame(() => {
      const container = containerRef.current;
      if (container) container.scrollTo({ top: index * container.clientHeight, behavior: 'smooth' });
    });
  }, [loading, navigate, posts, requestedPostId, showToast]);

  const toggleFollow = async (post: SocialPost) => {
    const following = !post.isFollowing;
    setPosts((items) => items.map((item) => item.userId === post.userId ? { ...item, isFollowing: following } : item));
    try {
      await setUserFollow(post.userId, following);
    } catch (failure) {
      setPosts((items) => items.map((item) => item.userId === post.userId ? { ...item, isFollowing: post.isFollowing } : item));
      showToast(failure instanceof Error ? failure.message : 'Abonnement impossible.', 'error');
    }
  };

  if (loading) return <div className="flex h-full items-center justify-center bg-ink-900 text-sm text-ink-200" role="status">Chargement du flux…</div>;
  if (error) return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-ink-900 px-6 text-center">
      <p className="text-sm text-ink-200">{error}</p>
      <button onClick={() => void refresh()} className="rounded-xl bg-gradient-accent px-4 py-2 text-sm text-white">Réessayer</button>
    </div>
  );
  if (posts.length === 0) return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-ink-900 px-6 text-center text-white">
      <h1 className="text-xl font-semibold">Votre flux commence ici</h1>
      <p className="max-w-sm text-sm text-ink-200">Aucune publication réelle pour le moment. Créez la première publication de votre communauté.</p>
      <button onClick={() => navigate('publish')} className="flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold"><Plus size={16} /> Créer une publication</button>
    </div>
  );

  return (
    <div className="relative h-[calc(100vh-0px)] md:h-[calc(100vh-57px)] bg-black overflow-hidden">
      <div ref={containerRef} className="snap-y-feed h-full">
        {posts.map((post, index) => (
          <VideoCard
            key={post.id}
            post={post}
            index={index}
            isActive={index === currentIndex}
            muted={muted}
            onToggleMute={() => setMuted(!muted)}
            onLike={() => toggleLike(post.id)}
            onSave={() => toggleSave(post.id)}
            onFollow={() => toggleFollow(post)}
            onComment={(content) => comment(post.id, content)}
            showToast={showToast}
          />
        ))}
      </div>

      <div className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 flex-col gap-2 z-30">
        <button
          onClick={() => {
            const el = containerRef.current;
            if (el) el.scrollTo({ top: (currentIndex - 1) * el.clientHeight, behavior: 'smooth' });
          }}
          disabled={currentIndex === 0}
          className="w-10 h-10 rounded-full glass-strong flex items-center justify-center disabled:opacity-30 hover:bg-ink-700 transition-colors"
        >
          <ChevronUp size={20} className="text-white" />
        </button>
        <button
          onClick={() => {
            const el = containerRef.current;
            if (el) el.scrollTo({ top: (currentIndex + 1) * el.clientHeight, behavior: 'smooth' });
          }}
          disabled={currentIndex === posts.length - 1}
          className="w-10 h-10 rounded-full glass-strong flex items-center justify-center disabled:opacity-30 hover:bg-ink-700 transition-colors"
        >
          <ChevronDown size={20} className="text-white" />
        </button>
      </div>
    </div>
  );
}

function VideoCard({ post, index, isActive, muted, onToggleMute, onLike, onSave, onFollow, onComment, showToast }: {
  post: SocialPost; index: number; isActive: boolean; muted: boolean; onToggleMute: () => void;
  onLike: () => Promise<void>; onSave: () => Promise<void>; onFollow: () => Promise<void>;
  onComment: (content: string) => Promise<void>; showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const { navigate, currentUser } = useApp();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');

  const liked = Boolean(post.liked);
  const saved = Boolean(post.saved);
  const isFollowing = post.isFollowing;

  const handleLike = async () => {
    try { await onLike(); } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Réaction impossible.', 'error');
    }
  };

  const handleComment = async () => {
    if (!commentText.trim()) return;
    try {
      await onComment(commentText.trim());
      setCommentText('');
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Commentaire non envoyé.', 'error');
    }
  };

  const handleShare = async () => {
    const shareText = `${post.caption}\n${window.location.href}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Nexora Social', text: post.caption, url: window.location.href });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        showToast('Lien copié');
      } else {
        throw new Error('Le partage n’est pas disponible dans ce navigateur.');
      }
    } catch (failure) {
      if (failure instanceof Error && failure.name === 'AbortError') return;
      showToast(failure instanceof Error ? failure.message : 'Partage impossible.', 'error');
    }
  };

  return (
    <div className="snap-item h-full w-full relative flex items-center justify-center overflow-hidden" data-index={index}>
      <div className="relative w-full h-full max-w-[500px] mx-auto bg-ink-900">
        {post.mediaType === 'video' && post.mediaUrl ? (
          <video src={post.mediaUrl} poster={post.posterUrl} controls playsInline muted={muted} className="absolute inset-0 h-full w-full object-cover" aria-label={post.caption} />
        ) : post.mediaType === 'image' && post.mediaUrl ? (
          <img src={post.mediaUrl} alt={post.caption} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-ink-800 via-ink-900 to-nexora-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70" />

        {isActive && post.mediaType === 'video' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center animate-scale-in">
              <Play size={28} className="text-white ml-1" fill="white" />
            </div>
          </div>
        )}

        {post.mediaType === 'video' && <button
          onClick={onToggleMute}
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          className="absolute top-4 right-4 w-9 h-9 rounded-full glass-strong flex items-center justify-center z-20"
        >{muted ? <VolumeX size={16} className="text-white" /> : <Volume2 size={16} className="text-white" />}</button>}

        <div className="absolute bottom-0 left-0 right-16 p-4 z-20 bg-gradient-to-t from-black/80 to-transparent pt-20">
          <div className="flex items-center gap-3 mb-3">
            <img src={post.avatar} alt={post.displayName} onClick={() => navigate('profile', { userId: post.userId })} className="w-11 h-11 rounded-full border-2 border-accent-blue object-cover cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" />
            <div className="cursor-pointer" onClick={() => navigate('profile', { userId: post.userId })}>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-white text-sm hover:text-accent-blue transition-colors">@{post.username}</span>
                {post.isVerified && (
                  <span className="w-4 h-4 rounded-full bg-accent-blue flex items-center justify-center">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                )}
              </div>
              {post.country && <div className="flex items-center gap-1 text-xs text-ink-200"><MapPin size={10} /> {post.country}</div>}
            </div>
            {currentUser?.id !== post.userId && <button
              onClick={() => void onFollow()}
              className={`ml-1 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                isFollowing
                  ? 'bg-white/10 text-white border border-white/20'
                  : 'bg-gradient-accent text-white'
              }`}
            >
              {isFollowing ? 'Abonné' : 'Suivre'}
            </button>}
          </div>

          <p className="text-sm text-white/95 mb-2 leading-relaxed line-clamp-3">{post.caption}</p>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {post.hashtags.map((tag) => (
              <span key={tag} className="text-xs font-medium text-accent-blue">#{tag}</span>
            ))}
          </div>

          <p className="mb-3 text-[10px] text-ink-300">{post.createdAt ? new Date(post.createdAt).toLocaleString() : ''}</p>
        </div>

        <div className="absolute bottom-24 md:bottom-8 right-2 md:right-3 flex flex-col gap-4 items-center z-20">
          <button onClick={() => void handleLike()} className="flex flex-col items-center gap-1 group">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-hover:scale-110 ${liked ? 'bg-accent-pink/20' : 'glass-strong'}`}>
              <Heart size={26} className={liked ? 'text-accent-pink' : 'text-white'} fill={liked ? '#EC4899' : 'none'} />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.likes)}</span>
          </button>

          <button onClick={() => setShowComments(!showComments)} className="flex flex-col items-center gap-1 group">
            <div className="w-12 h-12 rounded-full glass-strong flex items-center justify-center transition-all group-hover:scale-110">
              <MessageCircle size={26} className="text-white" />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.commentsCount)}</span>
          </button>

          <button
            onClick={() => void onSave().catch(failure => showToast(failure instanceof Error ? failure.message : 'Favori impossible.', 'error'))}
            className="flex flex-col items-center gap-1 group"
          >
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-hover:scale-110 ${saved ? 'bg-accent-blue/20' : 'glass-strong'}`}>
              <Bookmark size={26} className={saved ? 'text-accent-blue' : 'text-white'} fill={saved ? '#00D4FF' : 'none'} />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.saves)}</span>
          </button>

          <button onClick={() => void handleShare()} className="flex flex-col items-center gap-1 group" aria-label="Partager cette publication">
            <div className="w-12 h-12 rounded-full glass-strong flex items-center justify-center transition-all group-hover:scale-110">
              <Share2 size={24} className="text-white" />
            </div>
            <span className="text-xs font-semibold text-white">Partager</span>
          </button>

          <button onClick={() => navigate('profile', { userId: post.userId })} className="w-10 h-10 rounded-full border-2 border-white/30 overflow-hidden mt-1 hover:ring-2 hover:ring-accent-blue/50 transition-all">
            <img src={post.avatar} alt="" className="w-full h-full object-cover" />
          </button>
        </div>

        {showComments && (
          <div className="absolute bottom-0 left-0 right-0 h-[60%] glass-strong rounded-t-3xl z-40 flex flex-col animate-slide-in-bottom">
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h3 className="font-semibold text-white">Commentaires ({formatNumber(post.commentsCount)})</h3>
              <button onClick={() => setShowComments(false)} className="text-ink-200 hover:text-white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
              {post.comments.map((c) => (
                <div key={c.id} className="flex gap-3">
                  <img src={c.avatar} alt={c.username} onClick={() => navigate('profile', { userId: c.userId })} className="w-8 h-8 rounded-full object-cover shrink-0 cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white cursor-pointer hover:text-accent-blue transition-colors" onClick={() => navigate('profile', { userId: c.userId })}>@{c.username}</span>
                      <span className="text-[10px] text-ink-300">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-ink-100 mt-0.5">{c.text}</p>
                  </div>
                </div>
              ))}
              {post.comments.length === 0 && <p className="py-8 text-center text-sm text-ink-300">Aucun commentaire. Soyez le premier à réagir.</p>}
            </div>
            <div className="p-3 border-t border-white/10 flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleComment()}
                placeholder="Ajouter un commentaire..."
                className="flex-1 bg-ink-800/60 rounded-full px-4 py-2.5 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10"
              />
              <button
                onClick={handleComment}
                className="bg-gradient-accent text-white px-4 py-2.5 rounded-full text-sm font-semibold"
              >
                Envoyer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
