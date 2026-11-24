import { useCallback, useEffect, useMemo, useState } from 'react';
import './_group.css';
import './CreatorElite.css';
import { useApp } from './mockAdapters';
import { countries, formatNumber, formatPrice, useSocialPosts } from './mockAdapters';
import {
  addProfileHighlight, deleteProfileHighlight, getProfileHighlights, getSocialUser,
  openConversation, publishDraft, recordPostView, setRepost, setUserFollow,
  type ProfileHighlight, type SocialPost, type SocialUser,
} from './mockAdapters';
import {
  ArrowLeft, AudioLines, Bookmark, CheckCircle2, Clapperboard, Eye, FileText,
  Heart, Image as ImageIcon, LockKeyhole, MapPin, MessageCircle, Plus, Repeat,
  Share2, ShoppingBag, Sparkles, Store, UserCheck, UserPlus, Video, X,
} from 'lucide-react';

type ProfileTab = 'posts' | 'drafts' | 'reposts' | 'saved' | 'liked';
type MainTab = 'videos' | 'publications' | 'boutique' | 'about' | 'moments';
const feedFilters: Array<{ key: ProfileTab; label: string }> = [
  { key: 'posts', label: 'Tout' },
  { key: 'drafts', label: 'Brouillons' },
  { key: 'reposts', label: 'Reposts' },
  { key: 'saved', label: 'Favoris' },
  { key: 'liked', label: 'Aimés' },
];
const mainTabs: Array<{ key: MainTab; label: string }> = [
  { key: 'videos', label: 'Vidéos' },
  { key: 'publications', label: 'Publications' },
  { key: 'boutique', label: 'Boutique' },
  { key: 'about', label: 'À propos' },
  { key: 'moments', label: 'Moments' },
];

function cleanText(value: string) {
  return value.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s{2,}/g, ' ').trim();
}

export function CreatorElite() {
  const { pageData, navigate, showToast, currentUser } = useApp();
  const viewedUserId = pageData?.userId || currentUser?.id || '';
  const isMe = viewedUserId === currentUser?.id;
  const [viewedUser, setViewedUser] = useState<SocialUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [userError, setUserError] = useState('');
  const [tab, setTab] = useState<MainTab>('videos');
  const [feedFilter, setFeedFilter] = useState<ProfileTab>('posts');
  const [followPending, setFollowPending] = useState(false);
  const [highlights, setHighlights] = useState<ProfileHighlight[]>([]);
  const [highlightsLoading, setHighlightsLoading] = useState(true);
  const [showHighlightForm, setShowHighlightForm] = useState(false);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [highlightPostId, setHighlightPostId] = useState('');
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [busyPostId, setBusyPostId] = useState('');
  const [shareFeedback, setShareFeedback] = useState(false);

  const posts = useSocialPosts({ authorId: viewedUserId });
  const drafts = useSocialPosts({ collection: 'drafts', authorId: viewedUserId, enabled: isMe });
  const reposts = useSocialPosts({ collection: 'reposts', authorId: viewedUserId });
  const likedPosts = useSocialPosts({ liked: true, enabled: isMe });
  const savedPosts = useSocialPosts({ saved: true, enabled: isMe });

  const refreshProfile = useCallback(async () => {
    if (!viewedUserId) return;
    try {
      const [{ user }, { highlights: items }] = await Promise.all([
        getSocialUser(viewedUserId), getProfileHighlights(viewedUserId),
      ]);
      setViewedUser(user);
      setHighlights(items);
      setUserError('');
    } catch (failure) {
      setUserError(failure instanceof Error ? failure.message : 'Le profil ne peut pas être chargé.');
    } finally {
      setLoadingUser(false);
      setHighlightsLoading(false);
    }
  }, [viewedUserId]);

  useEffect(() => {
    setLoadingUser(true);
    setHighlightsLoading(true);
    void refreshProfile();
    const refresh = () => void refreshProfile();
    window.addEventListener('nexora:profile-updated', refresh);
    return () => window.removeEventListener('nexora:profile-updated', refresh);
  }, [refreshProfile]);

  async function toggleFollowing() {
    if (!viewedUser || followPending) return;
    const previous = viewedUser;
    const next = !previous.isFollowing;
    setFollowPending(true);
    setViewedUser({ ...previous, isFollowing: next, followers: Math.max(0, previous.followers + (next ? 1 : -1)) });
    try {
      await setUserFollow(previous.id, next);
      window.dispatchEvent(new Event('nexora:profile-updated'));
    } catch (failure) {
      setViewedUser(previous);
      showToast(failure instanceof Error ? failure.message : 'Abonnement impossible.', 'error');
    } finally {
      setFollowPending(false);
    }
  }

  async function startConversation() {
    if (!viewedUser) return;
    try {
      const { id } = await openConversation(viewedUser.id);
      navigate('messages', { conversationId: id });
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Conversation impossible à ouvrir.', 'error');
    }
  }

  async function openPost(post: SocialPost) {
    try {
      if (post.status === 'published') await recordPostView(post.id);
      navigate('home', { postId: post.id });
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Publication indisponible.', 'error');
    }
  }

  async function shareProfile() {
    if (!viewedUser) return;
    const shareData = { title: `${viewedUser.displayName} · NEXORA`, text: `Découvrir le profil de ${viewedUser.displayName}` };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setShareFeedback(true);
        window.setTimeout(() => setShareFeedback(false), 1800);
      } else {
        showToast('Le partage n’est pas disponible dans ce navigateur.', 'error');
      }
    } catch (failure) {
      if (failure instanceof Error && failure.name !== 'AbortError') showToast('Impossible de partager ce profil.', 'error');
    }
  }

  async function saveHighlight() {
    if (!currentUser || !highlightPostId || !highlightTitle.trim() || savingHighlight) return;
    setSavingHighlight(true);
    try {
      await addProfileHighlight(currentUser.id, { postId: highlightPostId, title: highlightTitle.trim() });
      setHighlightTitle('');
      setHighlightPostId('');
      setShowHighlightForm(false);
      await refreshProfile();
      showToast('Moment ajouté au profil.');
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Impossible d’ajouter ce moment.', 'error');
    } finally {
      setSavingHighlight(false);
    }
  }

  async function removeHighlight(highlight: ProfileHighlight) {
    if (!currentUser || !window.confirm(`Retirer « ${highlight.title} » de vos moments ?`)) return;
    try {
      await deleteProfileHighlight(currentUser.id, highlight.id);
      setHighlights(items => items.filter(item => item.id !== highlight.id));
      showToast('Moment retiré.');
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Suppression impossible.', 'error');
    }
  }

  async function publishSelectedDraft(post: SocialPost) {
    setBusyPostId(post.id);
    try {
      await publishDraft(post.id, 'public');
      await Promise.all([drafts.refresh(), posts.refresh()]);
      showToast('Brouillon publié.');
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Publication impossible.', 'error');
    } finally {
      setBusyPostId('');
    }
  }

  async function toggleRepost(post: SocialPost) {
    setBusyPostId(post.id);
    try {
      await setRepost(post.id, !post.reposted);
      await reposts.refresh();
      showToast(post.reposted ? 'Repost retiré.' : 'Ajouté à vos reposts.');
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Repost impossible.', 'error');
    } finally {
      setBusyPostId('');
    }
  }

  const countryName = countries.find(item => item.code === viewedUser?.countryCode)?.nameFr || viewedUser?.country || '';
  const activeFeed = feedFilter === 'posts' ? posts : feedFilter === 'drafts' ? drafts : feedFilter === 'reposts' ? reposts : feedFilter === 'saved' ? savedPosts : likedPosts;
  const selectedPosts = useMemo(() => {
    const visible = activeFeed.posts;
    return tab === 'videos' ? visible.filter(post => post.mediaType === 'video') : visible;
  }, [activeFeed.posts, tab]);
  const highlightedPostIds = new Set(highlights.map(item => item.postId));
  const availableForHighlight = posts.posts.filter(post => post.visibility === 'public' && !highlightedPostIds.has(post.id));
  const bannerImage = posts.posts.find(post => post.mediaType === 'image' && post.mediaUrl)?.mediaUrl;

  if (loadingUser) return <div className="elite-loading" role="status"><span className="elite-skeleton elite-skeleton-banner" /><span className="elite-skeleton elite-skeleton-avatar" /><span className="elite-skeleton elite-skeleton-line" /><span className="elite-skeleton elite-skeleton-line short" /><span className="elite-skeleton elite-skeleton-content" /></div>;
  if (userError || !viewedUser) return <div className="elite-error"><p role="alert">{userError || 'Profil introuvable.'}</p><button onClick={() => void refreshProfile()}>Réessayer</button><button onClick={() => navigate('home')}>Retour au flux</button></div>;

  return <main className="creator-profile-mockup creator-elite min-h-screen">
    <div className="elite-shell">
      <div className="elite-topbar">
        {!isMe ? <button onClick={() => navigate('home')} className="elite-back"><ArrowLeft size={15} /> Retour</button> : <span className="elite-overline">NEXORA / CREATOR PROFILE</span>}
        <span className="elite-topbar-mark"><span /> CREATOR ELITE</span>
        <button onClick={() => void shareProfile()} className="elite-share" aria-label="Partager le profil"><Share2 size={16} /><span>{shareFeedback ? 'Copié' : 'Partager'}</span></button>
      </div>

      <section className="elite-hero">
        <div className="elite-banner">
          {bannerImage && <img src={bannerImage} alt="" />}
          <div className="elite-banner-wash" />
          <span className="elite-banner-kicker"><Sparkles size={12} /> CREATOR SPOTLIGHT</span>
          {isMe && <button onClick={() => navigate('settings')} className="elite-edit-banner">Modifier le profil</button>}
        </div>
        <div className="elite-profile-body">
          <div className="elite-identity-row">
            <div className="elite-avatar-wrap"><img className="elite-avatar" src={viewedUser.avatar || '/nexora.svg'} alt={`${viewedUser.displayName}, avatar`} /><span className="elite-avatar-status" /></div>
            <div className="elite-identity">
              <div className="elite-title-line">
                <h1>{viewedUser.displayName}</h1>
                {viewedUser.isVerified && <span className="elite-verified" title="Compte vérifié"><CheckCircle2 size={18} /></span>}
              </div>
              <p className="elite-handle">@{viewedUser.username}</p>
              <div className="elite-badges">
                {viewedUser.isCreator && <span className="elite-badge cyan"><Video size={12} /> Créatrice</span>}
                {viewedUser.isSeller && <span className="elite-badge violet"><Store size={12} /> Boutique active</span>}
                {viewedUser.isVerified && <span className="elite-verified-copy">IDENTITÉ VÉRIFIÉE</span>}
              </div>
            </div>
            {!isMe && <div className="elite-actions">
              <button onClick={() => void startConversation()} className="elite-action-secondary"><MessageCircle size={16} /><span>Message</span></button>
              <button disabled={followPending} onClick={() => void toggleFollowing()} className={`elite-follow ${viewedUser.isFollowing ? 'is-following' : ''}`}>
                {viewedUser.isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}{viewedUser.isFollowing ? 'Suivi' : 'Suivre'}
              </button>
              <button onClick={() => navigate('messages', { userId: viewedUser.id, intent: 'collaboration' })} className="elite-collab">Collaborer</button>
            </div>}
          </div>
          <div className="elite-profile-details">
            <div className="elite-bio-block">
              <p className="elite-bio">{viewedUser.bio ? cleanText(viewedUser.bio) : 'Un univers à découvrir.'}</p>
              <p className="elite-location"><MapPin size={13} /> {countryName || 'Communauté NEXORA'} <span className="elite-dot" /> Beauté & style</p>
            </div>
            <div className="elite-stats">
              <Stat value={viewedUser.followers} label="Followers" />
              <Stat value={viewedUser.following} label="Suivis" />
              <Stat value={viewedUser.likesCount ?? 0} label="J’aime" />
            </div>
          </div>
          {viewedUser.featuredProduct && <button onClick={() => navigate('local-product', { productId: viewedUser.featuredProduct!.id })} className="elite-featured-product">
            <span className="elite-featured-image">{viewedUser.featuredProduct.imageUrl ? <img src={viewedUser.featuredProduct.imageUrl} alt="" /> : <ShoppingBag size={21} />}</span>
            <span className="elite-featured-copy"><span className="elite-eyebrow">{viewedUser.featuredProduct.storeName} · À LA UNE</span><strong>{viewedUser.featuredProduct.name}</strong><span>{formatPrice(viewedUser.featuredProduct.priceCents / 100, 'USD')} <i>Découvrir la pièce</i></span></span>
            <span className="elite-featured-cta"><ShoppingBag size={15} /> Voir</span>
          </button>}
          {isMe && <div className="elite-owner-tools">
            <button onClick={() => navigate('marketplace')}><Store size={14} /> Gérer la boutique</button>
            <button onClick={() => navigate('settings')}>Modifier le profil</button>
            <button className="primary" onClick={() => navigate('creator-studio')}><Clapperboard size={14} /> Studio créateur</button>
          </div>}
        </div>
      </section>

      <section className="elite-moments-strip" aria-label="Moments à la une">
        <div className="elite-section-label"><div><span className="elite-eyebrow">SÉLECTION PERSONNELLE</span><h2>Moments</h2></div>
          {isMe && <button onClick={() => setShowHighlightForm(true)} disabled={highlights.length >= 12 || !availableForHighlight.length} className="elite-add-moment"><Plus size={14} /> Ajouter</button>}
        </div>
        {highlightsLoading ? <div className="elite-moment-skeleton" role="status">Chargement des moments…</div> : <div className="elite-moment-row">
          {highlights.map((item, index) => <div className="elite-moment" key={item.id}>
            <button onClick={() => navigate('home', { postId: item.postId })} className={`elite-moment-ring ring-${index % 3}`} aria-label={`Ouvrir le moment ${item.title}`}>
              <span>{item.coverUrl ? <img src={item.coverUrl} alt="" /> : <span className="elite-moment-text">{cleanText(item.caption)}</span>}</span>
            </button><span className="elite-moment-title">{item.title}</span>
            {isMe && <button onClick={() => void removeHighlight(item)} aria-label={`Supprimer le moment ${item.title}`} className="elite-remove-moment"><X size={12} /></button>}
          </div>)}
          {isMe && !highlights.length && <button onClick={() => setShowHighlightForm(true)} disabled={!availableForHighlight.length} className="elite-empty-moment"><span><Plus size={18} /></span><small>Créer un moment</small></button>}
          {!isMe && !highlights.length && <p className="elite-no-moments">Les temps forts apparaîtront ici.</p>}
        </div>}
      </section>

      <section className="elite-content-section">
        <nav className="elite-tabs" role="tablist" aria-label="Contenus du profil">
          {mainTabs.map(item => <button key={item.key} role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)} className={tab === item.key ? 'active' : ''}>{item.label}{item.key === 'videos' && <span>{posts.posts.filter(post => post.mediaType === 'video').length}</span>}</button>)}
        </nav>

        {tab === 'boutique' && <div className="elite-store-view">
          <div className="elite-store-intro"><span className="elite-eyebrow">NORA STUDIO · CURATED BY NORA</span><h2>Les pièces qui font partie de mon univers.</h2><p>Une sélection pensée avec soin, directement depuis ma boutique NEXORA.</p></div>
          {viewedUser.featuredProduct ? <article className="elite-product-card">
            <div className="elite-product-art">{viewedUser.featuredProduct.imageUrl && <img src={viewedUser.featuredProduct.imageUrl} alt={viewedUser.featuredProduct.name} />}<span className="elite-product-stamp">NORA<br />STUDIO</span></div>
            <div className="elite-product-info"><span className="elite-eyebrow">SOIN BOTANIQUE · ÉDITION SIGNATURE</span><h3>{viewedUser.featuredProduct.name}</h3><p>Un essentiel choisi pour accompagner votre rituel quotidien.</p><div><strong>{formatPrice(viewedUser.featuredProduct.priceCents / 100, 'USD')}</strong><button onClick={() => navigate('local-product', { productId: viewedUser.featuredProduct!.id })}>Découvrir <ArrowLeft size={14} /></button></div></div>
          </article> : <div className="elite-empty-state"><ShoppingBag size={22} /><p>Aucun article à la une pour le moment.</p></div>}
          <button className="elite-store-link" onClick={() => navigate('marketplace')}><Store size={15} /> Voir la boutique complète</button>
        </div>}

        {tab === 'about' && <div className="elite-about-view">
          <div><span className="elite-eyebrow">L’UNIVERS</span><h2>Créer avec intention.<br /><em>Partager sans filtre.</em></h2><p>{viewedUser.bio ? cleanText(viewedUser.bio) : 'Découvrez les idées, les coulisses et les inspirations de cette créatrice.'}</p></div>
          <dl><div><dt>Catégorie</dt><dd>Beauté, style & lifestyle</dd></div><div><dt>Basée à</dt><dd>{countryName || 'Communauté internationale'}</dd></div><div><dt>Communauté</dt><dd>{formatNumber(viewedUser.followers)} personnes</dd></div><div><dt>Sur NEXORA depuis</dt><dd>2024</dd></div></dl>
          {!isMe && <button onClick={() => void startConversation()} className="elite-about-contact"><MessageCircle size={15} /> Entrer en contact</button>}
        </div>}

        {(tab === 'videos' || tab === 'publications' || tab === 'moments') && <>
          <div className="elite-feed-heading"><div><span className="elite-eyebrow">{tab === 'videos' ? 'À REGARDER' : tab === 'moments' ? 'ARCHIVES DE CRÉATION' : 'LE JOURNAL'}</span><h2>{tab === 'videos' ? 'Vidéos' : tab === 'moments' ? 'Tous les moments' : 'Publications'}</h2></div>
            {isMe && tab !== 'moments' && <button className="elite-create-post" onClick={() => navigate('publish')}><Plus size={15} /> Créer</button>}
          </div>
          {tab === 'moments' && <div className="elite-moment-gallery">{highlights.map(item => <button key={item.id} onClick={() => navigate('home', { postId: item.postId })} className="elite-gallery-card">{item.coverUrl && <img src={item.coverUrl} alt="" />}<span>{item.title}</span></button>)}</div>}
          {isMe && tab !== 'moments' && <div className="elite-feed-filters" aria-label="Filtrer les publications">{feedFilters.filter(filter => filter.key === 'posts' || isMe).map(filter => <button key={filter.key} className={feedFilter === filter.key ? 'active' : ''} onClick={() => setFeedFilter(filter.key)}>{filter.label}</button>)}</div>}
          {activeFeed.error && <div className="elite-feed-error" role="alert">{activeFeed.error}<button onClick={() => void activeFeed.refresh()}>Réessayer</button></div>}
          {activeFeed.loading && <div className="elite-post-grid" role="status">{[0, 1, 2].map(item => <span className="elite-post-skeleton" key={item} />)}</div>}
          {!activeFeed.loading && !activeFeed.error && !selectedPosts.length && <div className="elite-empty-state"><div><FileText size={20} /></div><p>{emptyCopy(tab === 'videos' ? 'posts' : feedFilter, isMe, tab)}</p>{isMe && tab === 'publications' && feedFilter === 'posts' && <button onClick={() => navigate('publish')}><Plus size={14} /> Créer une publication</button>}</div>}
          {!activeFeed.loading && !!selectedPosts.length && <div className="elite-post-grid">
            {selectedPosts.map(post => <article key={post.id} className="elite-post-card">
              <button onClick={() => void openPost(post)} aria-label={`Ouvrir la publication : ${cleanText(post.caption).slice(0, 70)}`} className="elite-post-open">
                {post.mediaUrl ? post.mediaType === 'video' ? <video src={post.mediaUrl} poster={post.posterUrl || undefined} muted preload="metadata" /> : <img src={post.mediaUrl} alt="" /> : <div className="elite-text-post">{cleanText(post.caption)}</div>}
                <div className="elite-post-overlay"><p>{cleanText(post.caption)}</p><span><Heart size={13} /> {formatNumber(post.likes)} <i /><Eye size={13} /> {formatNumber(post.views)}</span></div>
                <span className="elite-media-type">{post.mediaType === 'video' ? <Video size={14} /> : post.mediaType === 'image' ? <ImageIcon size={14} /> : <FileText size={14} />}</span>
                {(post.status === 'draft' || post.visibility !== 'public') && <span className="elite-private-label">{post.status === 'draft' ? 'Brouillon' : <><LockKeyhole size={10} /> {post.visibility === 'private' ? 'Privé' : 'Abonnés'}</>}</span>}
                {post.mediaType === 'video' && <span className="elite-audio-label"><AudioLines size={11} /> {post.music ? 'Audio lié' : 'Vidéo'}</span>}
              </button>
              <div className="elite-post-meta"><span>{new Date(post.createdAt).toLocaleDateString('fr-FR')}</span>
                {feedFilter === 'drafts' && isMe && <button disabled={busyPostId === post.id} onClick={() => void publishSelectedDraft(post)}>{busyPostId === post.id ? '…' : 'Publier'}</button>}
                {feedFilter === 'reposts' && isMe && <button disabled={busyPostId === post.id} onClick={() => void toggleRepost(post)} aria-label="Retirer le repost"><Repeat size={14} /></button>}
              </div>
            </article>)}
          </div>}
        </>}
      </section>
      <footer className="elite-footer"><span>NEXORA SOCIAL</span><span>Créer. Connecter. Faire grandir.</span></footer>
    </div>

    {showHighlightForm && <div className="elite-dialog-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowHighlightForm(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="elite-highlight-title" className="elite-dialog">
        <div className="elite-dialog-heading"><div><span className="elite-eyebrow">CURATION DE PROFIL</span><h2 id="elite-highlight-title">Ajouter un moment</h2><p>Choisissez une publication publique déjà publiée.</p></div><button onClick={() => setShowHighlightForm(false)} aria-label="Fermer"><X size={17} /></button></div>
        <label>Nom du moment<input autoFocus value={highlightTitle} onChange={event => setHighlightTitle(event.target.value)} maxLength={32} placeholder="Ex. Studio, Looks…" /></label>
        <label>Publication à mettre en avant<select value={highlightPostId} onChange={event => setHighlightPostId(event.target.value)}><option value="">Choisir une publication</option>{availableForHighlight.map(post => <option key={post.id} value={post.id}>{cleanText(post.caption).slice(0, 70)}</option>)}</select></label>
        <div className="elite-dialog-actions"><button onClick={() => setShowHighlightForm(false)}>Annuler</button><button disabled={savingHighlight || !highlightPostId || !highlightTitle.trim()} onClick={() => void saveHighlight()}>{savingHighlight ? 'Enregistrement…' : 'Ajouter au profil'}</button></div>
      </section>
    </div>}
  </main>;
}

function Stat({ value, label }: { value: number; label: string }) {
  return <div><p>{formatNumber(value)}</p><span>{label}</span></div>;
}

function emptyCopy(filter: ProfileTab, isMe: boolean, tab: MainTab) {
  if (tab === 'videos') return 'Aucune vidéo à regarder pour le moment.';
  if (filter === 'drafts') return 'Vos brouillons et publications privées apparaîtront ici.';
  if (filter === 'reposts') return 'Aucun repost pour le moment.';
  if (filter === 'saved') return 'Vos favoris apparaîtront ici.';
  if (filter === 'liked') return 'Les publications aimées apparaîtront ici.';
  return isMe ? 'Votre prochaine publication commencera ici.' : 'Aucune publication publique pour le moment.';
}

export default CreatorElite;
