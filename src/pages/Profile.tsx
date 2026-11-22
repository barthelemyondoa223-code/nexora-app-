import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { users, videoPosts, products, shops, conversations, formatNumber, formatPrice } from '@/data';
import type { VideoPost } from '@/types';
import { CheckCircle2, MapPin, Settings, Video, Heart, BarChart3, Store, Crown, Edit3, Share2, UserPlus, UserCheck, Bell, Bookmark, MessageCircle, ChevronLeft, Play, Grid3x3 } from 'lucide-react';

type ProfileTab = 'videos' | 'posts' | 'shop' | 'liked' | 'saved';

export default function Profile() {
  const { pageData, navigate, followingUsers, toggleFollow, showToast, currentUser, savedVideos } = useApp();
  const [tab, setTab] = useState<ProfileTab>('videos');
  const [playingVideo, setPlayingVideo] = useState<VideoPost | null>(null);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-ink-200">
        Votre profil n’est pas disponible pour le moment.
      </div>
    );
  }

  const viewedUser = pageData?.userId
    ? users.find(u => u.id === pageData.userId) || currentUser
    : currentUser;

  const isMe = viewedUser.id === currentUser.id;
  const isFollowing = followingUsers.has(viewedUser.id);
  const userVideos = videoPosts.filter(v => v.userId === viewedUser.id);
  const userShop = isMe ? undefined : shops.find(s => s.avatar === viewedUser.avatar || s.name.toLowerCase().includes(viewedUser.displayName.split(' ')[0].toLowerCase()));
  const userProducts = userShop ? products.filter(p => p.shopId === userShop.id) : [];
  const savedPosts = videoPosts.filter(v => savedVideos.has(v.id));

  const handleMessage = () => {
    const conv = conversations.find(c => c.userId === viewedUser.id);
    if (conv) {
      navigate('messages', { messageUserId: viewedUser.id });
    } else {
      showToast('Conversation bientôt disponible', 'info');
    }
  };

  const followerCount = viewedUser.followers + (isFollowing && !viewedUser.isFollowing ? 1 : 0) - (!isFollowing && viewedUser.isFollowing ? 1 : 0);

  const tierColors: Record<string, string> = {
    none: 'from-ink-600 to-ink-700',
    basic: 'from-ink-600 to-ink-700',
    premium: 'from-accent-blue to-nexora-500',
    pro: 'from-nexora-500 to-accent-purple',
    vip: 'from-accent-purple to-accent-pink',
  };
  const tierLabels: Record<string, string> = {
    basic: 'SOCIAL BASIC', premium: 'SOCIAL PREMIUM', pro: 'PRO SELLER', vip: 'BUSINESS VIP', none: 'GRATUIT',
  };

  const tabs: { key: ProfileTab; label: string; icon: typeof Video; show: boolean }[] = [
    { key: 'videos', label: 'Vidéos', icon: Video, show: true },
    { key: 'posts', label: 'Publications', icon: Grid3x3, show: true },
    { key: 'shop', label: 'Boutique', icon: Store, show: viewedUser.isSeller && userProducts.length > 0 },
    { key: 'liked', label: "J'aime", icon: Heart, show: isMe },
    { key: 'saved', label: 'Favoris', icon: Bookmark, show: isMe },
  ];

  return (
    <div className="max-w-4xl mx-auto pb-24 lg:pb-6">
      <div className="relative h-40 md:h-56">
        <div className={`absolute inset-0 bg-gradient-to-br ${tierColors[viewedUser.subscriptionTier]}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'url(https://picsum.photos/seed/cover/1200/400)', backgroundSize: 'cover', backgroundPosition: 'center' }} />

        {!isMe && (
          <button onClick={() => navigate('home')} className="absolute top-4 left-4 w-9 h-9 rounded-full glass-strong flex items-center justify-center hover:bg-ink-700/60">
            <ChevronLeft size={18} className="text-white" />
          </button>
        )}

        <div className="absolute top-4 right-4 flex gap-2">
          {isMe ? (
            <>
              <button onClick={() => navigate('settings')} className="w-9 h-9 rounded-full glass-strong flex items-center justify-center hover:bg-ink-700/60">
                <Settings size={18} className="text-white" />
              </button>
              <button onClick={() => navigate('settings')} aria-label="Modifier mon profil" className="w-9 h-9 rounded-full glass-strong flex items-center justify-center hover:bg-ink-700/60">
                <Edit3 size={18} className="text-white" />
              </button>
            </>
          ) : (
            <>
              <button className="w-9 h-9 rounded-full glass-strong flex items-center justify-center hover:bg-ink-700/60">
                <Share2 size={18} className="text-white" />
              </button>
              <button className="w-9 h-9 rounded-full glass-strong flex items-center justify-center hover:bg-ink-700/60">
                <Bell size={18} className="text-white" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="px-4 lg:px-6 -mt-12 relative">
        <img
          src={viewedUser.avatar}
          alt={viewedUser.displayName}
          className="w-24 h-24 rounded-3xl border-4 border-ink-900 object-cover glow-blue"
        />

        <div className="mt-3 flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">{viewedUser.displayName}</h1>
              {viewedUser.isVerified && <CheckCircle2 size={18} className="text-accent-blue" />}
            </div>
            <p className="text-sm text-ink-300">@{viewedUser.username}</p>
            <div className="flex items-center gap-2 mt-1 text-xs text-ink-200">
              <MapPin size={12} /> {viewedUser.country}
            </div>
          </div>

          <div className="flex gap-2">
            {isMe ? (
              <button onClick={() => navigate('seller-studio')} className="bg-gradient-purple text-white text-sm font-semibold px-4 py-2.5 rounded-full flex items-center gap-1.5">
                <Store size={16} /> Mon Studio
              </button>
            ) : (
              <>
                <button
                  onClick={handleMessage}
                  className="w-11 h-11 rounded-full glass flex items-center justify-center hover:bg-ink-700/60 transition-colors"
                  title="Envoyer un message"
                >
                  <MessageCircle size={20} className="text-ink-100" />
                </button>
                <button
                  onClick={() => toggleFollow(viewedUser.id)}
                  className={`text-sm font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 transition-all ${
                    isFollowing ? 'glass text-white border border-white/20' : 'bg-gradient-accent text-white'
                  }`}
                >
                  {isFollowing ? <><UserCheck size={16} /> Abonné</> : <><UserPlus size={16} /> Suivre</>}
                </button>
              </>
            )}
          </div>
        </div>

        <p className="text-sm text-ink-100 mt-3">{viewedUser.bio}</p>

        <div className={`inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-full bg-gradient-to-r ${tierColors[viewedUser.subscriptionTier]} text-white text-xs font-bold`}>
          <Crown size={12} /> {tierLabels[viewedUser.subscriptionTier]}
        </div>

        <div className="grid grid-cols-4 gap-2 mt-5">
          {[
            { label: 'Abonnés', value: formatNumber(followerCount) },
            { label: 'Abonnements', value: formatNumber(viewedUser.following) },
            { label: 'Vidéos', value: userVideos.length.toString() },
            { label: "J'aime", value: formatNumber(userVideos.reduce((s, v) => s + v.likes, 0)) },
          ].map((stat) => (
            <div key={stat.label} className="card rounded-xl py-3 text-center">
              <p className="text-lg font-bold text-white">{stat.value}</p>
              <p className="text-[10px] text-ink-300">{stat.label}</p>
            </div>
          ))}
        </div>

        {isMe && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4">
            {[
              { label: 'Studio Vendeur', icon: Store, page: 'seller-studio' as const, color: 'text-accent-purple' },
              { label: 'NexWallet', icon: BarChart3, page: 'wallet' as const, color: 'text-accent-green' },
              { label: 'Abonnement', icon: Crown, page: 'subscriptions' as const, color: 'text-accent-orange' },
              { label: 'NEXORA AI', icon: Sparkles2, page: 'nexora-ai' as const, color: 'text-accent-blue' },
            ].map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <button
                  key={shortcut.label}
                  onClick={() => navigate(shortcut.page)}
                  className="card card-hover rounded-xl p-3 flex flex-col items-center gap-1.5"
                >
                  <Icon size={20} className={shortcut.color} />
                  <span className="text-xs text-ink-100 font-medium">{shortcut.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-1 mt-6 border-b border-nexora-500/15 overflow-x-auto scrollbar-hide">
          {tabs.filter(t => t.show).map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-all relative whitespace-nowrap ${
                  active ? 'text-white' : 'text-ink-300 hover:text-ink-100'
                }`}
              >
                <Icon size={16} /> {t.label}
                {active && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-accent rounded-full" />}
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {tab === 'videos' && (
            <div className="grid grid-cols-3 gap-2">
              {(isMe ? videoPosts : userVideos).map((v) => (
                <button
                  key={v.id}
                  onClick={() => setPlayingVideo(v)}
                  className="relative aspect-[9/16] rounded-xl overflow-hidden group"
                >
                  <img src={v.posterUrl} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                      <Play size={18} className="text-white ml-0.5" fill="white" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 left-2 right-2">
                    <p className="text-[10px] text-white line-clamp-2">{v.caption}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <Heart size={10} className="text-white" fill="white" />
                      <span className="text-[10px] text-white">{formatNumber(v.likes)}</span>
                    </div>
                  </div>
                </button>
              ))}
              {(isMe ? videoPosts : userVideos).length === 0 && (
                <div className="col-span-3 text-center py-12 text-ink-300 text-sm">Aucune vidéo publiée</div>
              )}
            </div>
          )}

          {tab === 'posts' && (
            <div className="space-y-3">
              {userVideos.length === 0 ? (
                <div className="text-center py-12 text-ink-300 text-sm">Aucune publication</div>
              ) : (
                userVideos.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setPlayingVideo(v)}
                    className="card card-hover rounded-2xl overflow-hidden flex w-full text-left"
                  >
                    <img src={v.posterUrl} alt="" className="w-28 h-40 object-cover shrink-0" />
                    <div className="flex-1 p-3 min-w-0">
                      <p className="text-sm text-white line-clamp-3">{v.caption}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {v.hashtags.slice(0, 3).map((tag) => (
                          <span key={tag} className="text-[10px] text-accent-blue">#{tag}</span>
                        ))}
                      </div>
                      <div className="flex items-center gap-4 mt-3 text-[10px] text-ink-300">
                        <span className="flex items-center gap-1"><Heart size={12} /> {formatNumber(v.likes)}</span>
                        <span className="flex items-center gap-1"><MessageCircle size={12} /> {formatNumber(v.comments.length)}</span>
                        <span className="flex items-center gap-1"><Play size={12} /> {formatNumber(v.views)}</span>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {tab === 'shop' && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {userProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => navigate('product', { productId: p.id })}
                  className="card card-hover rounded-2xl overflow-hidden text-left"
                >
                  <img src={p.images[0]} alt={p.name} className="w-full aspect-square object-cover" />
                  <div className="p-2">
                    <p className="text-xs text-white line-clamp-2">{p.name}</p>
                    <p className="text-sm font-bold text-gradient-blue mt-1">{formatPrice(p.price, p.currency)}</p>
                  </div>
                </button>
              ))}
              {userProducts.length > 0 && (
                <button
                  onClick={() => userShop && navigate('shop', { shopId: userShop.id })}
                  className="card card-hover rounded-2xl flex flex-col items-center justify-center aspect-square gap-2"
                >
                  <Store size={28} className="text-accent-purple" />
                  <span className="text-xs text-ink-200 text-center px-2">Voir la boutique complète</span>
                </button>
              )}
              {userProducts.length === 0 && (
                <div className="col-span-full text-center py-12 text-ink-300 text-sm">Aucun produit en vente</div>
              )}
            </div>
          )}

          {tab === 'liked' && (
            <div className="grid grid-cols-3 gap-2">
              {videoPosts.slice(0, 3).map((v) => (
                <button key={v.id} onClick={() => setPlayingVideo(v)} className="relative aspect-[9/16] rounded-xl overflow-hidden">
                  <img src={v.posterUrl} alt="" className="w-full h-full object-cover" />
                  <div className="absolute top-2 right-2">
                    <Heart size={16} className="text-accent-pink" fill="#EC4899" />
                  </div>
                </button>
              ))}
            </div>
          )}

          {tab === 'saved' && (
            <div className="grid grid-cols-3 gap-2">
              {savedPosts.map((v) => (
                <button key={v.id} onClick={() => setPlayingVideo(v)} className="relative aspect-[9/16] rounded-xl overflow-hidden">
                  <img src={v.posterUrl} alt="" className="w-full h-full object-cover" />
                  <div className="absolute top-2 right-2">
                    <Bookmark size={16} className="text-accent-blue" fill="#00D4FF" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {playingVideo && (
        <div className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center animate-fade-in" onClick={() => setPlayingVideo(null)}>
          <button className="absolute top-4 right-4 w-10 h-10 rounded-full glass-strong flex items-center justify-center z-10">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
          <div className="relative w-full max-w-[420px] aspect-[9/16] mx-auto" onClick={(e) => e.stopPropagation()}>
            <img src={playingVideo.posterUrl} alt={playingVideo.caption} className="w-full h-full object-cover rounded-2xl" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 rounded-2xl" />
            <div className="absolute bottom-0 left-0 right-0 p-4">
              <div className="flex items-center gap-2 mb-2">
                <img src={playingVideo.avatar} alt="" className="w-9 h-9 rounded-full border-2 border-accent-blue object-cover" />
                <div>
                  <p className="text-sm font-semibold text-white">@{playingVideo.username}</p>
                  <p className="text-[10px] text-ink-200">{playingVideo.country}</p>
                </div>
              </div>
              <p className="text-sm text-white/95 line-clamp-3">{playingVideo.caption}</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-ink-200">
                <span className="flex items-center gap-1"><Heart size={12} /> {formatNumber(playingVideo.likes)}</span>
                <span className="flex items-center gap-1"><MessageCircle size={12} /> {formatNumber(playingVideo.comments.length)}</span>
                <span className="flex items-center gap-1"><Play size={12} /> {formatNumber(playingVideo.views)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Sparkles2({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 11l1.5 4.5L15 17l-4.5 1.5L9 23l-1.5-4.5L3 17l4.5-1.5L9 11z"/>
      <path d="M19 1l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z"/>
    </svg>
  );
}
