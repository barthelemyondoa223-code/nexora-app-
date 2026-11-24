import { useCallback, useEffect, useState } from 'react';
import './_group.css';
import { useApp } from './mockAdapters';
import { countries, formatNumber, formatPrice } from './mockAdapters';
import { useSocialPosts } from './mockAdapters';
import {
  addProfileHighlight, deleteProfileHighlight, getProfileHighlights, getSocialUser,
  openConversation, publishDraft, recordPostView, setRepost, setUserFollow,
  type ProfileHighlight, type SocialPost, type SocialUser,
} from './mockAdapters';
import {
  ArrowLeft, AudioLines, Bookmark, CheckCircle2, Clapperboard, Eye, FileText,
  Heart, Image as ImageIcon, LockKeyhole, MessageCircle, Plus, Repeat, Settings,
  ShoppingBag, Store, UserCheck, UserPlus, Video, X,
} from 'lucide-react';

type ProfileTab='posts'|'drafts'|'reposts'|'saved'|'liked';

const tabItems:Array<{key:ProfileTab;label:string;icon:typeof FileText}>=[
  {key:'posts',label:'Publications',icon:FileText},
  {key:'drafts',label:'Brouillons / privé',icon:LockKeyhole},
  {key:'reposts',label:'Reposts',icon:Repeat},
  {key:'saved',label:'Favoris',icon:Bookmark},
  {key:'liked',label:'J’aime',icon:Heart},
];

export default function Profile() {
  const {pageData,navigate,showToast,currentUser}=useApp();
  const viewedUserId=pageData?.userId||currentUser?.id||'';
  const isMe=viewedUserId===currentUser?.id;
  const [viewedUser,setViewedUser]=useState<SocialUser|null>(null);
  const [loadingUser,setLoadingUser]=useState(true);
  const [userError,setUserError]=useState('');
  const [tab,setTab]=useState<ProfileTab>('posts');
  const [followPending,setFollowPending]=useState(false);
  const [highlights,setHighlights]=useState<ProfileHighlight[]>([]);
  const [highlightsLoading,setHighlightsLoading]=useState(true);
  const [showHighlightForm,setShowHighlightForm]=useState(false);
  const [highlightTitle,setHighlightTitle]=useState('');
  const [highlightPostId,setHighlightPostId]=useState('');
  const [savingHighlight,setSavingHighlight]=useState(false);
  const [busyPostId,setBusyPostId]=useState('');

  const posts=useSocialPosts({authorId:viewedUserId});
  const drafts=useSocialPosts({collection:'drafts',authorId:viewedUserId,enabled:isMe});
  const reposts=useSocialPosts({collection:'reposts',authorId:viewedUserId});
  const likedPosts=useSocialPosts({liked:true,enabled:isMe});
  const savedPosts=useSocialPosts({saved:true,enabled:isMe});

  const refreshProfile=useCallback(async()=>{
    if(!viewedUserId)return;
    try {
      const [{user},{highlights:items}]=await Promise.all([
        getSocialUser(viewedUserId),getProfileHighlights(viewedUserId),
      ]);
      setViewedUser(user);
      setHighlights(items);
      setUserError('');
    } catch(failure) {
      const message=failure instanceof Error?failure.message:'Le profil ne peut pas être chargé.';
      setUserError(message);
    } finally {setLoadingUser(false);setHighlightsLoading(false);}
  },[viewedUserId]);

  useEffect(()=>{
    setLoadingUser(true);
    setHighlightsLoading(true);
    void refreshProfile();
    const refresh=()=>void refreshProfile();
    window.addEventListener('nexora:profile-updated',refresh);
    return()=>window.removeEventListener('nexora:profile-updated',refresh);
  },[refreshProfile]);

  async function toggleFollowing(){
    if(!viewedUser||followPending)return;
    const previous=viewedUser;
    const next=!previous.isFollowing;
    setFollowPending(true);
    setViewedUser({...previous,isFollowing:next,followers:Math.max(0,previous.followers+(next?1:-1))});
    try {
      await setUserFollow(previous.id,next);
      window.dispatchEvent(new Event('nexora:profile-updated'));
    } catch(failure) {
      setViewedUser(previous);
      showToast(failure instanceof Error?failure.message:'Abonnement impossible.','error');
    } finally {setFollowPending(false);}
  }

  async function startConversation(){
    if(!viewedUser)return;
    try {
      const {id}=await openConversation(viewedUser.id);
      navigate('messages',{conversationId:id});
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Conversation impossible à ouvrir.','error');
    }
  }

  async function openPost(post:SocialPost){
    try {
      if(post.status==='published')await recordPostView(post.id);
      navigate('home',{postId:post.id});
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Publication indisponible.','error');
    }
  }

  async function saveHighlight(){
    if(!currentUser||!highlightPostId||!highlightTitle.trim()||savingHighlight)return;
    setSavingHighlight(true);
    try {
      await addProfileHighlight(currentUser.id,{postId:highlightPostId,title:highlightTitle.trim()});
      setHighlightTitle('');
      setHighlightPostId('');
      setShowHighlightForm(false);
      await refreshProfile();
      showToast('Temps fort ajouté au profil.');
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Temps fort impossible à ajouter.','error');
    } finally {setSavingHighlight(false);}
  }

  async function removeHighlight(highlight:ProfileHighlight){
    if(!currentUser||!window.confirm(`Retirer « ${highlight.title} » de vos temps forts ?`))return;
    try {
      await deleteProfileHighlight(currentUser.id,highlight.id);
      setHighlights(items=>items.filter(item=>item.id!==highlight.id));
      showToast('Temps fort retiré.');
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Suppression impossible.','error');
    }
  }

  async function publishSelectedDraft(post:SocialPost){
    setBusyPostId(post.id);
    try {
      await publishDraft(post.id,'public');
      await Promise.all([drafts.refresh(),posts.refresh()]);
      showToast('Brouillon publié.');
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Publication impossible.','error');
    } finally {setBusyPostId('');}
  }

  async function toggleRepost(post:SocialPost){
    setBusyPostId(post.id);
    try {
      await setRepost(post.id,!post.reposted);
      await reposts.refresh();
      showToast(post.reposted?'Repost retiré.':'Ajouté à vos reposts.');
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Repost impossible.','error');
    } finally {setBusyPostId('');}
  }

  if(loadingUser)return <div className="flex h-full items-center justify-center p-12 text-sm text-ink-200" role="status">Chargement du profil…</div>;
  if(userError||!viewedUser)return <div className="mx-auto max-w-xl p-12 text-center text-ink-200"><p role="alert">{userError||'Profil introuvable.'}</p><button onClick={()=>navigate('home')} className="mt-4 underline">Retour au flux</button></div>;

  const countryName=countries.find(item=>item.code===viewedUser.countryCode)?.nameFr||viewedUser.country||'';
  const activeFeed=tab==='posts'?posts:tab==='drafts'?drafts:tab==='reposts'?reposts:tab==='saved'?savedPosts:likedPosts;
  const selectedPosts=activeFeed.posts;
  const highlightedPostIds=new Set(highlights.map(item=>item.postId));
  const availableForHighlight=posts.posts.filter(post=>post.visibility==='public'&&!highlightedPostIds.has(post.id));

  return <div className="creator-profile-mockup min-h-screen mx-auto max-w-6xl px-3 pb-28 pt-4 sm:px-5 lg:px-8 lg:pb-10">
    <div className="mb-3 flex items-center justify-between">
      {!isMe?<button onClick={()=>navigate('home')} className="inline-flex items-center gap-2 rounded-full glass px-3 py-2 text-xs text-ink-100"><ArrowLeft size={15}/>Retour</button>:<span className="text-xs font-semibold uppercase tracking-[.18em] text-ink-400">Votre espace créateur</span>}
      {isMe&&<button onClick={()=>navigate('settings')} aria-label="Modifier les paramètres du profil" className="rounded-full glass p-2.5 text-ink-100"><Settings size={17}/></button>}
    </div>

    <section className="relative overflow-hidden rounded-[2rem] border border-nexora-500/20 bg-gradient-to-br from-ink-800 via-ink-900 to-nexora-900 shadow-2xl shadow-black/20">
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-r from-accent-blue/15 via-accent-purple/10 to-transparent"/>
      <div className="relative p-5 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="relative mx-auto shrink-0 sm:mx-0">
            <div className="rounded-full bg-gradient-accent p-[3px] shadow-lg shadow-accent-blue/15">
              <img src={viewedUser.avatar||'/nexora.svg'} alt={`${viewedUser.displayName}, avatar`} className="h-24 w-24 rounded-full border-4 border-ink-900 object-cover sm:h-28 sm:w-28"/>
            </div>
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-accent-blue/25 bg-ink-800 px-2.5 py-1 text-[9px] font-semibold text-accent-blue shadow-lg">
              {viewedUser.isCreator?'Créateur vidéo':viewedUser.isSeller?'Boutique active':'NEXORA'}
            </span>
          </div>
          <div className="min-w-0 flex-1 text-center sm:pt-1 sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="max-w-full truncate font-display text-2xl font-bold text-white sm:text-3xl">{viewedUser.displayName}</h1>
              {viewedUser.isVerified&&<span title="Badge de palier" className="rounded-full bg-accent-blue/10 p-1 text-accent-blue"><CheckCircle2 size={17}/></span>}
              {viewedUser.isCreator&&<span className="rounded-full border border-accent-purple/20 bg-accent-purple/10 px-2.5 py-1 text-[10px] font-semibold text-accent-purple">Créateur</span>}
            </div>
            <p className="mt-1 text-sm text-ink-300">@{viewedUser.username}</p>
            {viewedUser.bio?<p className="mx-auto mt-4 max-w-2xl whitespace-pre-line text-sm leading-6 text-ink-100 sm:mx-0">{viewedUser.bio}</p>:
              isMe&&<button onClick={()=>navigate('settings')} className="mt-4 text-sm text-ink-300 underline decoration-dotted underline-offset-4">Ajoutez une bio pour présenter votre univers</button>}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-ink-300 sm:justify-start">
              {countryName&&<span>{countryName}</span>}
              <span>Rejoint NEXORA</span>
            </div>
            {viewedUser.featuredProduct&&<button onClick={()=>navigate('local-product',{productId:viewedUser.featuredProduct!.id})} className="mx-auto mt-4 flex max-w-full items-center gap-3 rounded-2xl border border-accent-blue/20 bg-ink-800/70 p-2.5 text-left transition hover:border-accent-blue/45 sm:mx-0">
              {viewedUser.featuredProduct.imageUrl?<img src={viewedUser.featuredProduct.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover"/>:<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue"><ShoppingBag size={18}/></span>}
              <span className="min-w-0"><span className="block text-[10px] uppercase tracking-wider text-accent-blue">{viewedUser.featuredProduct.storeName}</span><span className="block truncate text-sm font-semibold text-white">{viewedUser.featuredProduct.name}</span><span className="text-xs text-ink-300">{formatPrice(viewedUser.featuredProduct.priceCents/100,'USD')} · Voir l’article</span></span>
              <ShoppingBag size={16} className="mr-1 shrink-0 text-ink-300"/>
            </button>}
          </div>
          {!isMe&&<div className="flex justify-center gap-2 sm:pt-1">
            <button onClick={()=>void startConversation()} aria-label="Envoyer un message" className="rounded-xl glass p-3 text-white"><MessageCircle size={18}/></button>
            <button disabled={followPending} onClick={()=>void toggleFollowing()} className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-50 ${viewedUser.isFollowing?'glass text-white':'bg-gradient-accent text-white'}`}>
              {viewedUser.isFollowing?<UserCheck size={16}/>:<UserPlus size={16}/>}
              {viewedUser.isFollowing?'Suivi':'Suivre'}
            </button>
          </div>}
        </div>

        <div className="mt-7 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/5 bg-black/10 py-4 text-center">
          <Stat value={viewedUser.following} label="Suivis"/>
          <Stat value={viewedUser.followers} label="Followers"/>
          <Stat value={viewedUser.likesCount??0} label="J’aime"/>
        </div>
        {isMe&&<div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
          <button onClick={()=>navigate('marketplace')} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-xs font-semibold text-white"><Store size={15}/>Voir la boutique</button>
          <button onClick={()=>navigate('settings')} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-ink-100 hover:bg-white/5">Modifier le profil</button>
          <button onClick={()=>navigate('creator-studio')} className="inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2.5 text-xs font-semibold text-white"><Clapperboard size={15}/>Studio Créateur</button>
        </div>}
        {!isMe&&(viewedUser.isSeller||viewedUser.featuredProduct)&&<button onClick={()=>navigate('marketplace')} className="mt-4 inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-xs font-semibold text-white"><Store size={15}/>Voir la boutique</button>}
      </div>
    </section>

    <section className="mt-6" aria-label="Temps forts">
      <div className="mb-3 flex items-center justify-between">
        <div><h2 className="font-display text-sm font-semibold text-white">Temps forts</h2><p className="mt-0.5 text-[11px] text-ink-400">Les moments à garder sur votre profil</p></div>
        {isMe&&<button onClick={()=>setShowHighlightForm(true)} disabled={highlights.length>=12||!availableForHighlight.length} className="inline-flex items-center gap-1.5 rounded-full border border-accent-blue/25 px-3 py-2 text-xs font-semibold text-accent-blue disabled:opacity-40"><Plus size={14}/>Ajouter</button>}
      </div>
      {highlightsLoading?<p className="py-3 text-xs text-ink-400" role="status">Chargement des temps forts…</p>:
        <div className="flex gap-4 overflow-x-auto pb-2">
          {highlights.map(item=><div key={item.id} className="relative w-[76px] shrink-0 text-center">
            <button onClick={()=>navigate('home',{postId:item.postId})} className="mx-auto block rounded-full bg-gradient-accent p-[2px]">
              <span className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-full border-2 border-ink-900 bg-ink-800">
                {item.coverUrl?<img src={item.coverUrl} alt="" className="h-full w-full object-cover"/>:<span className="line-clamp-2 px-2 text-[10px] text-white">{item.caption}</span>}
              </span>
            </button>
            <span className="mt-1.5 block truncate text-[10px] text-ink-200">{item.title}</span>
            {isMe&&<button onClick={()=>void removeHighlight(item)} aria-label={`Supprimer le temps fort ${item.title}`} className="absolute right-0 top-0 rounded-full bg-ink-900 p-1 text-ink-200"><X size={11}/></button>}
          </div>)}
          {isMe&&!highlights.length&&<button onClick={()=>setShowHighlightForm(true)} disabled={!availableForHighlight.length} className="w-[76px] shrink-0 text-center disabled:opacity-50">
            <span className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full border border-dashed border-ink-500 bg-ink-800/60 text-ink-300"><Plus size={22}/></span><span className="mt-1.5 block text-[10px] text-ink-300">Nouveau</span>
          </button>}
          {!isMe&&!highlights.length&&<p className="py-5 text-xs text-ink-400">Aucun temps fort pour le moment.</p>}
        </div>}
    </section>

    <section className="mt-7">
      <div className="flex gap-1 overflow-x-auto border-b border-white/10" role="tablist" aria-label="Contenus du profil">
        {tabItems.filter(item=>isMe||!['drafts','saved','liked'].includes(item.key)).map(item=>{
          const Icon=item.icon,selected=tab===item.key;
          return <button key={item.key} role="tab" aria-selected={selected} onClick={()=>setTab(item.key)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs font-semibold transition sm:px-4 ${selected?'border-accent-blue text-white':'border-transparent text-ink-400 hover:text-ink-100'}`}>
            <Icon size={15}/>{item.label}
            {item.key==='posts'&&<span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px]">{formatNumber(viewedUser.postsCount??posts.posts.length)}</span>}
          </button>;
        })}
      </div>

      {activeFeed.error&&<div className="py-8 text-center text-sm text-red-300" role="alert">{activeFeed.error}<button onClick={()=>void activeFeed.refresh()} className="ml-2 underline">Réessayer</button></div>}
      {activeFeed.loading&&<div className="py-10 text-center text-sm text-ink-300" role="status">Chargement des contenus…</div>}
      {!activeFeed.loading&&!activeFeed.error&&!selectedPosts.length&&<div className="py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-800 text-ink-300"><EmptyIcon tab={tab}/></div>
        <p className="mt-3 text-sm font-medium text-ink-200">{emptyCopy(tab,isMe)}</p>
        {isMe&&tab==='posts'&&<button onClick={()=>navigate('publish')} className="mt-4 rounded-xl bg-gradient-accent px-4 py-2.5 text-xs font-semibold text-white"><Plus size={14} className="mr-1 inline"/>Créer une publication</button>}
      </div>}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
        {selectedPosts.map(post=><article key={post.id} className="group relative overflow-hidden rounded-2xl border border-white/5 bg-ink-800/70">
          <button onClick={()=>void openPost(post)} aria-label={`Ouvrir la publication : ${post.caption.slice(0,80)}`} className="relative block aspect-[4/5] w-full overflow-hidden text-left">
            {post.mediaUrl?post.mediaType==='video'?<video src={post.mediaUrl} poster={post.posterUrl||undefined} className="h-full w-full bg-black object-cover" muted preload="metadata"/>:<img src={post.mediaUrl} alt="" className="h-full w-full object-cover"/>:
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-700 via-ink-800 to-nexora-900 p-4 text-center text-xs leading-relaxed text-white">{post.caption}</div>}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3 pt-12">
              <p className="line-clamp-2 text-xs font-medium text-white">{post.caption}</p>
              <div className="mt-2 flex items-center gap-3 text-[10px] text-white/80">
                <span><Heart size={12} className="mr-1 inline"/>{formatNumber(post.likes)}</span>
                <span><Eye size={12} className="mr-1 inline"/>{formatNumber(post.views)}</span>
              </div>
            </div>
            <span className="absolute right-2 top-2 rounded-lg bg-black/55 p-1.5 text-white">{post.mediaType==='video'?<Video size={14}/>:post.mediaType==='image'?<ImageIcon size={14}/>:<FileText size={14}/>}</span>
            {(post.status==='draft'||post.visibility!=='public')&&<div className="absolute left-2 top-2 flex flex-wrap gap-1">
              {post.status==='draft'&&<span className="rounded-full bg-accent-orange px-2 py-1 text-[9px] font-bold text-ink-900">Brouillon</span>}
              {post.visibility!=='public'&&<span className="inline-flex items-center gap-1 rounded-full bg-ink-900/85 px-2 py-1 text-[9px] font-semibold text-white"><LockKeyhole size={10}/>{post.visibility==='private'?'Privé':'Amis'}</span>}
            </div>}
            {post.mediaType==='video'&&<span className="absolute bottom-[4.8rem] left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[9px] text-white"><AudioLines size={11}/>{post.music?'Audio lié':'Sans audio'}</span>}
          </button>
          <div className="flex items-center justify-between gap-1 px-2.5 py-2">
            <span className="truncate text-[10px] text-ink-400">{new Date(post.createdAt).toLocaleDateString('fr-FR')}</span>
            {tab==='drafts'&&isMe&&<button disabled={busyPostId===post.id} onClick={()=>void publishSelectedDraft(post)} className="shrink-0 rounded-lg bg-accent-blue/10 px-2 py-1 text-[10px] font-semibold text-accent-blue disabled:opacity-50">{busyPostId===post.id?'…':'Publier'}</button>}
            {tab==='reposts'&&isMe&&<button disabled={busyPostId===post.id} onClick={()=>void toggleRepost(post)} aria-label="Retirer le repost" className="shrink-0 rounded-lg p-1 text-ink-300 hover:text-white disabled:opacity-50"><Repeat size={14}/></button>}
          </div>
        </article>)}
      </div>
    </section>

    {showHighlightForm&&<div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3 sm:items-center" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShowHighlightForm(false);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="highlight-dialog-title" className="card w-full max-w-md rounded-3xl p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between"><div><h2 id="highlight-dialog-title" className="font-display text-lg font-semibold text-white">Nouveau temps fort</h2><p className="mt-1 text-xs text-ink-300">Choisissez une publication publique déjà publiée.</p></div><button onClick={()=>setShowHighlightForm(false)} aria-label="Fermer" className="rounded-full glass p-2 text-ink-200"><X size={16}/></button></div>
        <label className="block text-xs text-ink-200">Nom du temps fort<input autoFocus value={highlightTitle} onChange={event=>setHighlightTitle(event.target.value)} maxLength={32} placeholder="Ex. Nouveau, Créations…" className="mt-1.5 w-full rounded-xl border border-nexora-500/20 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none focus:border-accent-blue/50"/></label>
        <label className="mt-4 block text-xs text-ink-200">Publication à mettre en avant<select value={highlightPostId} onChange={event=>setHighlightPostId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-nexora-500/20 bg-ink-900 px-3 py-2.5 text-sm text-white">
          <option value="">Choisir une publication</option>{availableForHighlight.map(post=><option key={post.id} value={post.id}>{post.caption.slice(0,70)}</option>)}
        </select></label>
        <div className="mt-5 flex gap-2"><button onClick={()=>setShowHighlightForm(false)} className="flex-1 rounded-xl glass px-4 py-2.5 text-sm text-ink-100">Annuler</button><button onClick={()=>void saveHighlight()} disabled={savingHighlight||!highlightPostId||!highlightTitle.trim()} className="flex-1 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{savingHighlight?'Enregistrement…':'Ajouter au profil'}</button></div>
      </section>
    </div>}
  </div>;
}

function Stat({value,label}:{value:number;label:string}){
  return <div><p className="font-display text-lg font-bold text-white">{formatNumber(value)}</p><p className="mt-0.5 text-[10px] uppercase tracking-wider text-ink-400 sm:text-xs">{label}</p></div>;
}

function EmptyIcon({tab}:{tab:ProfileTab}){
  if(tab==='saved')return <Bookmark size={20}/>;
  if(tab==='liked')return <Heart size={20}/>;
  if(tab==='reposts')return <Repeat size={20}/>;
  return <FileText size={20}/>;
}

function emptyCopy(tab:ProfileTab,isMe:boolean){
  if(tab==='drafts')return 'Vos brouillons et publications privées apparaîtront ici.';
  if(tab==='reposts')return 'Aucun repost pour le moment.';
  if(tab==='saved')return 'Vos favoris apparaîtront ici.';
  if(tab==='liked')return 'Les publications que vous aimez apparaîtront ici.';
  return isMe?'Votre prochaine publication commencera ici.':'Aucune publication publique pour le moment.';
}
