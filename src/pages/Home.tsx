import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { videoPosts, formatNumber, formatPrice } from '@/data';
import type { VideoPost } from '@/types';
import { Heart, MessageCircle, Share2, Bookmark, Music2, MapPin, ShoppingBag, Play, Volume2, VolumeX, ChevronUp, ChevronDown } from 'lucide-react';

export default function Home() {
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

  return (
    <div className="relative h-[calc(100vh-0px)] md:h-[calc(100vh-57px)] bg-black overflow-hidden">
      <div ref={containerRef} className="snap-y-feed h-full">
        {videoPosts.map((post, index) => (
          <VideoCard
            key={post.id}
            post={post}
            index={index}
            isActive={index === currentIndex}
            muted={muted}
            onToggleMute={() => setMuted(!muted)}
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
          disabled={currentIndex === videoPosts.length - 1}
          className="w-10 h-10 rounded-full glass-strong flex items-center justify-center disabled:opacity-30 hover:bg-ink-700 transition-colors"
        >
          <ChevronDown size={20} className="text-white" />
        </button>
      </div>
    </div>
  );
}

function VideoCard({ post, index, isActive, muted, onToggleMute }: {
  post: VideoPost; index: number; isActive: boolean; muted: boolean; onToggleMute: () => void;
}) {
  const { navigate, likedVideos, toggleVideoLike, savedVideos, toggleVideoSave, followingUsers, toggleFollow } = useApp();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [localComments, setLocalComments] = useState(post.comments);

  const liked = likedVideos.has(post.id);
  const saved = savedVideos.has(post.id);
  const isFollowing = followingUsers.has(post.userId);

  const handleLike = () => {
    toggleVideoLike(post.id);
  };

  const handleComment = () => {
    if (!commentText.trim()) return;
    setLocalComments([
      ...localComments,
      { id: `c_new_${Date.now()}`, userId: 'u_me', username: 'vous', avatar: 'https://i.pravatar.cc/300?img=12', text: commentText, likes: 0, createdAt: 'maintenant' },
    ]);
    setCommentText('');
  };

  return (
    <div className="snap-item h-full w-full relative flex items-center justify-center overflow-hidden" data-index={index}>
      <div className="relative w-full h-full max-w-[500px] mx-auto bg-ink-900">
        <img
          src={post.posterUrl}
          alt={post.caption}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70" />

        {isActive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center animate-scale-in">
              <Play size={28} className="text-white ml-1" fill="white" />
            </div>
          </div>
        )}

        <button
          onClick={onToggleMute}
          className="absolute top-4 right-4 w-9 h-9 rounded-full glass-strong flex items-center justify-center z-20"
        >
          {muted ? <VolumeX size={16} className="text-white" /> : <Volume2 size={16} className="text-white" />}
        </button>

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
              <div className="flex items-center gap-1 text-xs text-ink-200">
                <MapPin size={10} /> {post.country}
              </div>
            </div>
            <button
              onClick={() => toggleFollow(post.userId)}
              className={`ml-1 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                isFollowing
                  ? 'bg-white/10 text-white border border-white/20'
                  : 'bg-gradient-accent text-white'
              }`}
            >
              {isFollowing ? 'Abonné' : 'Suivre'}
            </button>
          </div>

          <p className="text-sm text-white/95 mb-2 leading-relaxed line-clamp-3">{post.caption}</p>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {post.hashtags.map((tag) => (
              <span key={tag} className="text-xs font-medium text-accent-blue">#{tag}</span>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-ink-200 mb-3">
            <Music2 size={12} className="animate-spin-slow" />
            <span className="truncate">{post.music}</span>
          </div>

          {post.products.length > 0 && (
            <div className="glass-strong rounded-2xl p-3 mb-2 max-w-xs">
              <div className="flex items-center gap-2.5">
                <img src={post.products[0].image} alt={post.products[0].name} className="w-12 h-12 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{post.products[0].name}</p>
                  <p className="text-sm font-bold text-accent-blue">{formatPrice(post.products[0].price)}</p>
                </div>
                <button
                  onClick={() => navigate('product', { productId: post.products[0].id })}
                  className="bg-gradient-accent text-white text-xs font-semibold px-3 py-2 rounded-xl whitespace-nowrap flex items-center gap-1"
                >
                  <ShoppingBag size={12} /> Acheter
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="absolute bottom-24 md:bottom-8 right-2 md:right-3 flex flex-col gap-4 items-center z-20">
          <button onClick={handleLike} className="flex flex-col items-center gap-1 group">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-hover:scale-110 ${liked ? 'bg-accent-pink/20' : 'glass-strong'}`}>
              <Heart size={26} className={liked ? 'text-accent-pink' : 'text-white'} fill={liked ? '#EC4899' : 'none'} />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.likes + (liked ? 1 : 0))}</span>
          </button>

          <button onClick={() => setShowComments(!showComments)} className="flex flex-col items-center gap-1 group">
            <div className="w-12 h-12 rounded-full glass-strong flex items-center justify-center transition-all group-hover:scale-110">
              <MessageCircle size={26} className="text-white" />
            </div>
            <span className="text-xs font-semibold text-white">{localComments.length}</span>
          </button>

          <button
            onClick={() => { toggleVideoSave(post.id); }}
            className="flex flex-col items-center gap-1 group"
          >
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-hover:scale-110 ${saved ? 'bg-accent-blue/20' : 'glass-strong'}`}>
              <Bookmark size={26} className={saved ? 'text-accent-blue' : 'text-white'} fill={saved ? '#00D4FF' : 'none'} />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.saves + (saved ? 1 : 0))}</span>
          </button>

          <button className="flex flex-col items-center gap-1 group">
            <div className="w-12 h-12 rounded-full glass-strong flex items-center justify-center transition-all group-hover:scale-110">
              <Share2 size={24} className="text-white" />
            </div>
            <span className="text-xs font-semibold text-white">{formatNumber(post.shares)}</span>
          </button>

          <button onClick={() => navigate('profile', { userId: post.userId })} className="w-10 h-10 rounded-full border-2 border-white/30 overflow-hidden mt-1 hover:ring-2 hover:ring-accent-blue/50 transition-all">
            <img src={post.avatar} alt="" className="w-full h-full object-cover" />
          </button>
        </div>

        {showComments && (
          <div className="absolute bottom-0 left-0 right-0 h-[60%] glass-strong rounded-t-3xl z-40 flex flex-col animate-slide-in-bottom">
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h3 className="font-semibold text-white">Commentaires ({localComments.length})</h3>
              <button onClick={() => setShowComments(false)} className="text-ink-200 hover:text-white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
              {localComments.map((c) => (
                <div key={c.id} className="flex gap-3">
                  <img src={c.avatar} alt={c.username} onClick={() => navigate('profile', { userId: c.userId })} className="w-8 h-8 rounded-full object-cover shrink-0 cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white cursor-pointer hover:text-accent-blue transition-colors" onClick={() => navigate('profile', { userId: c.userId })}>@{c.username}</span>
                      <span className="text-[10px] text-ink-300">{c.createdAt}</span>
                    </div>
                    <p className="text-sm text-ink-100 mt-0.5">{c.text}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <button className="flex items-center gap-1 text-xs text-ink-300 hover:text-accent-pink">
                        <Heart size={12} /> {formatNumber(c.likes)}
                      </button>
                      <button className="text-xs text-ink-300 hover:text-white">Répondre</button>
                    </div>
                  </div>
                </div>
              ))}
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
