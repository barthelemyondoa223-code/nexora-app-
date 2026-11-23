import { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { countries, formatNumber } from '@/data';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import { getSocialUser, openConversation, setUserFollow, type SocialUser, type SocialPost } from '@/lib/socialApi';
import { ArrowLeft, Bookmark, CheckCircle2, Heart, MessageCircle, Settings, UserPlus, UserCheck, Video, Clapperboard } from 'lucide-react';

type ProfileTab = 'posts' | 'videos' | 'liked' | 'saved';

export default function Profile() {
  const { pageData, navigate, showToast, currentUser } = useApp();
  const viewedUserId = pageData?.userId || currentUser?.id || '';
  const isMe = viewedUserId === currentUser?.id;
  const [viewedUser, setViewedUser] = useState<SocialUser | null>(isMe && currentUser ? {
    ...currentUser,
    isFollowing: false,
  } : null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [userError, setUserError] = useState('');
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [followPending, setFollowPending] = useState(false);
  const posts = useSocialPosts({ authorId: viewedUserId });
  const videoPosts = useSocialPosts({ authorId: viewedUserId, mediaType: 'video' });
  const likedPosts = useSocialPosts({ liked: true, enabled: isMe });
  const savedPosts = useSocialPosts({ saved: true, enabled: isMe });

  useEffect(() => {
    if (!viewedUserId) return;
    let cancelled = false;
    setLoadingUser(true);
    setUserError('');
    void getSocialUser(viewedUserId)
      .then(({ user }) => { if (!cancelled) setViewedUser(user); })
      .catch((error: unknown) => {
        if (!cancelled) setUserError(error instanceof Error ? error.message : 'Profil indisponible.');
      })
      .finally(() => { if (!cancelled) setLoadingUser(false); });
    return () => { cancelled = true; };
  }, [viewedUserId]);

  async function toggleFollowing() {
    if (!viewedUser || followPending) return;
    const next = !viewedUser.isFollowing;
    setFollowPending(true);
    setViewedUser({ ...viewedUser, isFollowing: next });
    try {
      await setUserFollow(viewedUser.id, next);
      await posts.refresh();
    } catch (error) {
      setViewedUser({ ...viewedUser, isFollowing: !next });
      showToast(error instanceof Error ? error.message : 'Abonnement impossible.', 'error');
    } finally { setFollowPending(false); }
  }

  async function startConversation() {
    if (!viewedUser) return;
    try {
      const { id } = await openConversation(viewedUser.id);
      navigate('messages', { conversationId: id });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Conversation impossible à ouvrir.', 'error');
    }
  }

  if (loadingUser) return <div className="p-12 text-center text-ink-200" role="status">Chargement du profil…</div>;
  if (userError || !viewedUser) {
    return <div className="p-12 text-center text-ink-200"><p>{userError || 'Profil introuvable.'}</p><button onClick={() => navigate('home')} className="mt-4 underline">Retour au flux</button></div>;
  }

  const countryName = countries.find((item) => item.code === viewedUser.countryCode)?.nameFr || viewedUser.country || '';
  const selectedPosts = tab === 'posts' ? posts.posts : tab === 'videos' ? videoPosts.posts : tab === 'liked' ? likedPosts.posts : savedPosts.posts;
  const selectedLoading = tab === 'posts' ? posts.loading : tab === 'videos' ? videoPosts.loading : tab === 'liked' ? likedPosts.loading : savedPosts.loading;
  const selectedError = tab === 'posts' ? posts.error : tab === 'videos' ? videoPosts.error : tab === 'liked' ? likedPosts.error : savedPosts.error;

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 lg:px-6 lg:pb-6">
      <div className="relative mt-4 overflow-hidden rounded-3xl border border-nexora-500/15 bg-gradient-to-br from-ink-800 via-ink-900 to-nexora-900 p-6 md:p-8">
        {!isMe && <button onClick={() => navigate('home')} aria-label="Retour au flux" className="absolute left-4 top-4 rounded-full bg-black/30 p-2 text-white"><ArrowLeft size={18} /></button>}
        {isMe && <button onClick={() => navigate('settings')} aria-label="Modifier mon profil" className="absolute right-4 top-4 rounded-full bg-black/30 p-2 text-white"><Settings size={18} /></button>}
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <img src={viewedUser.avatar} alt="" className="h-20 w-20 rounded-3xl border-2 border-accent-blue/40 object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-bold text-white">{viewedUser.displayName}</h1>
              {viewedUser.isVerified && <CheckCircle2 size={18} className="text-accent-blue" />}
            </div>
            <p className="text-sm text-ink-300">@{viewedUser.username}</p>
            {countryName && <p className="mt-1 text-xs text-ink-200">{countryName}</p>}
          </div>
          {!isMe && (
            <div className="flex gap-2">
              <button onClick={() => void startConversation()} aria-label="Envoyer un message" className="rounded-full glass p-3 text-white"><MessageCircle size={18} /></button>
              <button disabled={followPending} onClick={() => void toggleFollowing()} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60 ${viewedUser.isFollowing ? 'glass text-white' : 'bg-gradient-accent text-white'}`}>
                {viewedUser.isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}
                {viewedUser.isFollowing ? 'Abonné' : 'Suivre'}
              </button>
            </div>
          )}
        </div>
        <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm text-ink-100">{viewedUser.bio || (isMe ? 'Ajoutez une biographie dans les paramètres de votre compte.' : '')}</p>
        <div className="mt-5 flex gap-6 text-sm text-ink-200">
          <span><strong className="text-white">{formatNumber(viewedUser.followers)}</strong> abonnés</span>
          <span><strong className="text-white">{formatNumber(viewedUser.following)}</strong> abonnements</span>
          <span><strong className="text-white">{formatNumber(viewedUser.postsCount ?? posts.posts.length)}</strong> publications</span>
        </div>
        {videoPosts.posts.length > 0 && <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-accent-blue/20 bg-accent-blue/5 px-3 py-1.5 text-xs text-accent-blue"><Video size={13} /> Créateur vidéo · {videoPosts.posts.length} vidéo{videoPosts.posts.length === 1 ? '' : 's'}</p>}
        {isMe && <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => navigate('settings')} className="rounded-xl border border-nexora-500/25 px-4 py-2 text-sm text-white">Modifier mon profil</button><button onClick={() => navigate('creator-studio')} className="inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold text-white"><Clapperboard size={15} /> Studio Créateur</button></div>}
      </div>

      <div className="mt-6 flex gap-2 border-b border-nexora-500/15">
        {([
          { key: 'posts', label: 'Publications' },
          ...(videoPosts.posts.length ? [{ key: 'videos', label: 'Vidéos' }] : []),
          ...(isMe ? [{ key: 'liked', label: "J’aime" }, { key: 'saved', label: 'Enregistrés' }] : []),
        ] as { key: ProfileTab; label: string }[]).map((item) => (
          <button key={item.key} onClick={() => setTab(item.key)} className={`px-4 py-3 text-sm ${tab === item.key ? 'border-b-2 border-accent-blue text-white' : 'text-ink-300'}`}>
            {item.key === 'liked' && <Heart size={14} className="mr-1 inline" />}
            {item.key === 'saved' && <Bookmark size={14} className="mr-1 inline" />}
            {item.key === 'videos' && <Video size={14} className="mr-1 inline" />}
            {item.label}
          </button>
        ))}
      </div>

      {selectedError && <div className="py-8 text-center text-sm text-red-300" role="alert">{selectedError}</div>}
      {selectedLoading && <div className="py-10 text-center text-sm text-ink-300" role="status">Chargement des publications…</div>}
      {!selectedLoading && !selectedError && selectedPosts.length === 0 && (
        <div className="py-16 text-center text-sm text-ink-300">{tab === 'posts' ? 'Aucune publication pour le moment.' : tab === 'videos' ? 'Aucune vidéo publiée.' : 'Aucun élément enregistré.'}</div>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {selectedPosts.map((post) => (
          <button key={post.id} onClick={() => post.mediaType === 'video' ? navigate('home', { postId: post.id }) : navigate('home', { postId: post.id })} className="card card-hover overflow-hidden rounded-2xl text-left">
            {post.mediaUrl ? (
              post.mediaType === 'video'
                ? <video src={post.mediaUrl} className="aspect-video w-full bg-black object-cover" muted />
                : <img src={post.mediaUrl} alt="" className="aspect-video w-full object-cover" />
            ) : <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-ink-800 to-nexora-900 px-4 text-center text-sm text-white">{post.caption}</div>}
            <div className="p-3">
              <p className="line-clamp-3 text-sm text-ink-100">{post.caption}</p>
              <div className="mt-2 flex gap-3 text-xs text-ink-300">
                <span><Heart size={12} className="mr-1 inline" />{formatNumber(post.likes)}</span>
                <span><MessageCircle size={12} className="mr-1 inline" />{formatNumber(post.commentsCount)}</span>
              </div>
            </div>
          </button>
        ))}
      </div>

    </div>
  );
}
