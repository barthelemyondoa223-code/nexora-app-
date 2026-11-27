import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import type { Product } from '@/types';
import { countries, formatNumber, formatPrice } from '@/data';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import {
  addProfileHighlight, addProfilePin, deleteProfileHighlight, getCreatorAnalytics, getProfileHighlights,
  getProfilePins, getProfileProducts, getSocialUser, openConversation, publishDraft,
  recordPostView, removeProfilePin, sendMessage, setRepost, setUserFollow,
  type CreatorAnalytics, type ProfileHighlight, type ProfilePin, type ProfileProduct, type SocialPost, type SocialUser,
} from '@/lib/socialApi';
import VideoWatermark from '@/components/VideoWatermark';
import ProfileHighlightModal, { type HighlightInput } from '@/components/ProfileHighlightModal';
import ProfileHighlightViewer from '@/components/ProfileHighlightViewer';
import ProfileHighlightCover from '@/components/ProfileHighlightCover';
import ProfileEditorModal from '@/components/ProfileEditorModal';
import CreatorFollowerTrendChart from '@/components/CreatorFollowerTrendChart';
import { getCreatorMembershipStatus, simulateCreatorCheckout, type CreatorMembershipStatus } from '@/lib/creatorSubscriptionsApi';
import {
  ArrowLeft, ArrowRight, AudioLines, Bookmark, CalendarDays, CheckCircle2,
  Camera, Clapperboard, CreditCard, Crown, Eye, FileText, Heart, Image as ImageIcon, LockKeyhole,
  Instagram, Linkedin, LoaderCircle, MapPin, MessageCircle, Pin, Plus, Repeat, Send, Settings, Share2, Globe2,
  ShoppingBag, Store, UserCheck, UserPlus, Video, X, ExternalLink, Pencil, Youtube,
} from 'lucide-react';

type ProfileTab='videos'|'posts'|'shop'|'about'|'moments'|'drafts'|'reposts'|'saved'|'liked';
type PublicationFilter='all'|'photos'|'videos'|'reels'|'liked';

const tabItems:Array<{key:ProfileTab;label:string;icon:typeof FileText}>=[
  {key:'videos',label:'Vidéos',icon:Video},
  {key:'posts',label:'Publications',icon:FileText},
  {key:'shop',label:'Boutique',icon:Store},
  {key:'about',label:'À propos',icon:ExternalLink},
  {key:'moments',label:'Moments',icon:Eye},
  {key:'drafts',label:'Brouillons / privé',icon:LockKeyhole},
  {key:'reposts',label:'Reposts',icon:Repeat},
  {key:'saved',label:'Favoris',icon:Bookmark},
  {key:'liked',label:'J’aime',icon:Heart},
];

const publicationFilters:Array<{key:PublicationFilter;label:string;icon:typeof FileText}>=[
  {key:'all',label:'Toutes les publications',icon:FileText},
  {key:'photos',label:'Photos',icon:ImageIcon},
  {key:'videos',label:'Vidéos',icon:Video},
  {key:'reels',label:'Reels',icon:Clapperboard},
  {key:'liked',label:'J’aime',icon:Heart},
];

function profileLinkIcon(link:{label:string;url:string}){
  const source=`${link.label} ${link.url}`.toLowerCase();
  if(source.includes('instagram'))return Instagram;
  if(source.includes('youtube')||source.includes('youtu.be'))return Youtube;
  if(source.includes('linkedin'))return Linkedin;
  return Globe2;
}

export default function Profile() {
  const {pageData,navigate,showToast,currentUser,addToCart}=useApp();
  const viewedUserId=pageData?.userId||currentUser?.id||'';
  const isMe=viewedUserId===currentUser?.id;
  const [viewedUser,setViewedUser]=useState<SocialUser|null>(null);
  const [loadingUser,setLoadingUser]=useState(true);
  const [userError,setUserError]=useState('');
  const [creatorMembership,setCreatorMembership]=useState<CreatorMembershipStatus|null>(null);
  const [membershipLoading,setMembershipLoading]=useState(false);
  const [membershipError,setMembershipError]=useState('');
  const [subscribeModalOpen,setSubscribeModalOpen]=useState(false);
  const [subscriptionPending,setSubscriptionPending]=useState(false);
  const [tab,setTab]=useState<ProfileTab>('posts');
  const [publicationFilter,setPublicationFilter]=useState<PublicationFilter>('all');
  const [profileEditor,setProfileEditor]=useState<'bio'|'banner'|null>(null);
  const [followPending,setFollowPending]=useState(false);
  const [highlights,setHighlights]=useState<ProfileHighlight[]>([]);
  const [highlightsLoading,setHighlightsLoading]=useState(true);
  const [showHighlightForm,setShowHighlightForm]=useState(false);
  const [savingHighlight,setSavingHighlight]=useState(false);
  const [highlightError,setHighlightError]=useState('');
  const [highlightViewerIndex,setHighlightViewerIndex]=useState<number|null>(null);
  useEffect(()=>{
    setHighlightViewerIndex(null);
    setShowHighlightForm(false);
    setHighlightError('');
    setProfileEditor(null);
  },[viewedUserId]);
  const [busyPostId,setBusyPostId]=useState('');
  const [pins,setPins]=useState<ProfilePin[]>([]);
  const [products,setProducts]=useState<ProfileProduct[]>([]);
  const [productsLoading,setProductsLoading]=useState(true);
  const [productsError,setProductsError]=useState('');
  const [collabOpen,setCollabOpen]=useState(false);
  const [collabMessage,setCollabMessage]=useState('');
  const [collabSending,setCollabSending]=useState(false);
  const [analytics,setAnalytics]=useState<CreatorAnalytics|null>(null);
  const [analyticsLoading,setAnalyticsLoading]=useState(false);
  const [analyticsError,setAnalyticsError]=useState('');
  const [analyticsDetail,setAnalyticsDetail]=useState<'views'|'interactions'|'posts'|'audience'|null>(null);
  const analyticsRequest=useRef(0);

  const posts=useSocialPosts({authorId:viewedUserId});
  const videos=useSocialPosts({authorId:viewedUserId,mediaType:'video'});
  const photoPosts=useSocialPosts({authorId:viewedUserId,mediaType:'image'});
  const reelPosts=useSocialPosts({authorId:viewedUserId,mediaType:'reel'});
  const drafts=useSocialPosts({collection:'drafts',authorId:viewedUserId,enabled:isMe});
  const reposts=useSocialPosts({collection:'reposts',authorId:viewedUserId});
  const likedPosts=useSocialPosts({liked:true,enabled:isMe});
  const savedPosts=useSocialPosts({saved:true,enabled:isMe});
  const countryName=viewedUser?countries.find(item=>item.code===viewedUser.countryCode)?.nameFr||viewedUser.country||'':'';

  const loadAnalytics=useCallback(async()=>{
    if(!isMe||!viewedUserId)return;
    const requestId=++analyticsRequest.current;
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try{
      const result=await getCreatorAnalytics(viewedUserId);
      if(requestId===analyticsRequest.current)setAnalytics(result);
    }catch(failure){
      if(requestId===analyticsRequest.current){
        setAnalytics(null);
        setAnalyticsError(failure instanceof Error?failure.message:'Les statistiques ne peuvent pas être chargées.');
      }
    }finally{if(requestId===analyticsRequest.current)setAnalyticsLoading(false);}
  },[isMe,viewedUserId]);

  useEffect(()=>{if(isMe)void loadAnalytics();else{analyticsRequest.current++;setAnalytics(null);setAnalyticsError('');setAnalyticsLoading(false);setAnalyticsDetail(null);}},[isMe,loadAnalytics]);

  const refreshProfile=useCallback(async()=>{
    if(!viewedUserId)return;
    try {
      const [{user},{highlights:items},{pins:profilePins}]=await Promise.all([
        getSocialUser(viewedUserId),getProfileHighlights(viewedUserId),getProfilePins(viewedUserId),
      ]);
      setViewedUser(user);
      setHighlights(items);
      setPins(profilePins);
      setUserError('');
      try{
        const {products:profileProducts}=await getProfileProducts(viewedUserId);
        setProducts(profileProducts);
        setProductsError('');
      }catch(failure){
        setProducts([]);
        setProductsError(failure instanceof Error?failure.message:'La boutique ne peut pas être chargée.');
      }
    } catch(failure) {
      const message=failure instanceof Error?failure.message:'Le profil ne peut pas être chargé.';
      setUserError(message);
    } finally {setLoadingUser(false);setHighlightsLoading(false);setProductsLoading(false);}
  },[viewedUserId]);

  useEffect(()=>{
    setLoadingUser(true);
    setHighlightsLoading(true);
    setProductsLoading(true);
    void refreshProfile();
    const refresh=()=>void refreshProfile();
    window.addEventListener('nexora:profile-updated',refresh);
    return()=>window.removeEventListener('nexora:profile-updated',refresh);
  },[refreshProfile]);

  useEffect(()=>{
    let active=true;
    setCreatorMembership(null);
    setMembershipError('');
    setSubscribeModalOpen(false);
    if(isMe||!viewedUserId){setMembershipLoading(false);return;}
    setMembershipLoading(true);
    void getCreatorMembershipStatus(viewedUserId)
      .then(status=>{if(active)setCreatorMembership(status);})
      .catch(failure=>{if(active)setMembershipError(failure instanceof Error?failure.message:'L’abonnement test est indisponible.');})
      .finally(()=>{if(active)setMembershipLoading(false);});
    return()=>{active=false;};
  },[isMe,viewedUserId]);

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

  async function confirmSimulatedSubscription(){
    if(!viewedUser||!creatorMembership?.enabled||subscriptionPending)return;
    setSubscriptionPending(true);
    try{
      const result=await simulateCreatorCheckout(viewedUser.id);
      setCreatorMembership(current=>current
        ?{...current,isSubscribed:true}
        :{enabled:true,simulated:true,isSubscribed:true,priceCents:2900,currency:'USD'});
      setSubscribeModalOpen(false);
      await Promise.all([posts.refresh(),videos.refresh(),photoPosts.refresh(),reelPosts.refresh()]);
      showToast(result.message);
    }catch(failure){
      showToast(failure instanceof Error?failure.message:'La simulation du paiement a échoué.','error');
    }finally{setSubscriptionPending(false);}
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

  async function shareProfile(){
    const url=new URL(window.location.href);
    url.search='';
    url.searchParams.set('profile',viewedUser?.id||viewedUserId);
    try{
      await navigator.clipboard.writeText(url.toString());
      showToast('Lien du profil copié.');
    }catch(failure){
      showToast('Le lien du profil n’a pas pu être partagé.','error');
    }
  }

  function addSandboxProduct(product:ProfileProduct){
    if(product.stock<1){showToast('Cet article est en rupture de stock.','error');return;}
    const cartProduct:Product={
      id:product.id,source:'local',name:product.name,description:product.description,
      price:product.priceCents/100,currency:product.currency||'USD',
      images:product.imageUrl?[product.imageUrl]:[],category:'Boutique créateur',
      shopId:product.storeId,shopName:product.storeName,shopAvatar:'/nexora.svg',
      shopVerified:false,rating:0,reviewsCount:0,stock:product.stock,sold:0,
      tags:[],country:countryName||'',
    };
    addToCart(cartProduct,1);
    navigate('cart');
  }

  async function sendCollaborationRequest(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!viewedUser||!collabMessage.trim()||collabSending)return;
    setCollabSending(true);
    try{
      const {id}=await openConversation(viewedUser.id);
      await sendMessage(id,collabMessage.trim());
      setCollabMessage('');
      setCollabOpen(false);
      navigate('messages',{conversationId:id});
      showToast('Votre proposition de collaboration a été envoyée.');
    }catch(failure){
      showToast(failure instanceof Error?failure.message:'Proposition impossible à envoyer.','error');
    }finally{setCollabSending(false);}
  }

  async function openPost(post:SocialPost){
    try {
      if(post.status==='published')await recordPostView(post.id);
      navigate('home',{postId:post.id});
    } catch(failure) {
      showToast(failure instanceof Error?failure.message:'Publication indisponible.','error');
    }
  }

  async function saveHighlight(input:HighlightInput){
    if(!currentUser||savingHighlight||highlights.length>=12)return;
    setSavingHighlight(true);
    setHighlightError('');
    try {
      await addProfileHighlight(currentUser.id,input);
      setShowHighlightForm(false);
      await refreshProfile();
      showToast('Temps fort ajouté au profil.');
    } catch(failure) {
      setHighlightError(failure instanceof Error?failure.message:'Temps fort impossible à ajouter.');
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

  async function publishSelectedDraft(post:SocialPost,targetVisibility?:'public'|'subscribers'){
    setBusyPostId(post.id);
    try {
      const visibility=targetVisibility??(post.visibility==='subscribers'?'subscribers':'public');
      await publishDraft(post.id,visibility);
      await Promise.all([drafts.refresh(),posts.refresh()]);
      await loadAnalytics();
      showToast(visibility==='subscribers'?'Publication réservée aux abonnés payants.':'Brouillon publié.');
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

  async function togglePin(post:SocialPost){
    if(!currentUser||post.userId!==currentUser.id)return;
    const pinned=pins.some(item=>item.postId===post.id);
    setBusyPostId(post.id);
    try{
      if(pinned){
        await removeProfilePin(currentUser.id,post.id);
        setPins(items=>items.filter(item=>item.postId!==post.id));
        showToast('Publication retirée des épingles.');
      }else{
        const {pin}=await addProfilePin(currentUser.id,post.id);
        setPins(items=>[...items,pin].sort((a,b)=>a.position-b.position));
        showToast('Publication épinglée sur le profil.');
      }
    }catch(failure){
      showToast(failure instanceof Error?failure.message:'Impossible de modifier les épingles.','error');
    }finally{setBusyPostId('');}
  }

  if(loadingUser)return <div className="flex h-full items-center justify-center p-12 text-sm text-ink-200" role="status">Chargement du profil…</div>;
  if(userError||!viewedUser)return <div className="mx-auto max-w-xl p-12 text-center text-ink-200"><p role="alert">{userError||'Profil introuvable.'}</p><div className="mt-4 flex justify-center gap-3"><button onClick={()=>{setLoadingUser(true);void refreshProfile();}} className="rounded-xl border border-accent-blue/20 px-4 py-2 text-sm text-accent-blue transition hover:bg-accent-blue/10">Réessayer</button><button onClick={()=>navigate('home')} className="rounded-xl glass px-4 py-2 text-sm text-ink-100">Retour au flux</button></div></div>;

  const publicationFeed=publicationFilter==='photos'?photoPosts
    :publicationFilter==='videos'?videos
    :publicationFilter==='reels'?reelPosts
    :publicationFilter==='liked'?likedPosts
    :posts;
  const activeFeed=tab==='videos'?videos:tab==='posts'?publicationFeed:tab==='drafts'?drafts:tab==='reposts'?reposts:tab==='saved'?savedPosts:tab==='liked'?likedPosts:posts;
  const showingFeed=['videos','posts','drafts','reposts','saved','liked'].includes(tab);
  const sourcePosts=tab==='posts'?publicationFeed.posts:tab==='videos'?videos.posts:activeFeed.posts;
  const pinOrder=new Map(pins.map(pin=>[pin.postId,pin.position]));
  const selectedPosts=tab==='videos'||(tab==='posts'&&publicationFilter!=='liked')
    ?[...sourcePosts].sort((a,b)=>(pinOrder.get(a.id)??Number.MAX_SAFE_INTEGER)-(pinOrder.get(b.id)??Number.MAX_SAFE_INTEGER))
    :sourcePosts;
  const highlightedPostIds=new Set(highlights.map(item=>item.postId).filter((id):id is string=>!!id));
  const availableForHighlight=posts.posts.filter(post=>post.visibility==='public'&&!highlightedPostIds.has(post.id));
  const pinnedPostIds=new Set(pins.map(item=>item.postId));
  const joinedLabel=viewedUser.createdAt
    ?new Date(viewedUser.createdAt).toLocaleDateString('fr-FR',{month:'long',year:'numeric'})
    :'';

  return <div className="relative isolate mx-auto w-full min-w-0 max-w-6xl px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 animate-fade-in sm:px-5 lg:px-8 lg:pb-10">
    <div aria-hidden="true" className="pointer-events-none absolute -top-20 left-1/2 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-accent-blue/5 blur-3xl"/>
    <div aria-hidden="true" className="pointer-events-none absolute right-0 top-[28rem] -z-10 h-64 w-64 rounded-full bg-accent-purple/5 blur-3xl"/>
    <div className="mb-3 flex items-center justify-between">
      {!isMe?<button onClick={()=>navigate('home')} className="inline-flex items-center gap-2 rounded-full glass px-3 py-2 text-xs text-ink-100"><ArrowLeft size={15}/>Retour</button>:<span className="text-xs font-semibold uppercase tracking-[.18em] text-ink-400">Votre espace créateur</span>}
      {isMe&&<div className="flex items-center gap-2">
        <button onClick={()=>void shareProfile()} aria-label="Partager mon profil" title="Partager mon profil" className="rounded-full glass p-2.5 text-ink-100 transition hover:border-accent-blue/40 hover:text-white"><Share2 size={17}/></button>
        <button onClick={()=>navigate('settings')} aria-label="Modifier les paramètres du profil" title="Paramètres du profil" className="rounded-full glass p-2.5 text-ink-100 transition hover:border-accent-blue/40 hover:text-white"><Settings size={17}/></button>
      </div>}
    </div>

    <section className="relative isolate w-full min-w-0 overflow-hidden rounded-[1.65rem] border border-accent-blue/15 bg-gradient-to-br from-ink-850 via-ink-900 to-[#070d1b] shadow-[0_28px_90px_-42px_rgba(0,212,255,0.22)] animate-fade-in-up">
      <div className="relative aspect-[3/1] overflow-hidden">
        {viewedUser.bannerUrl
          ? <img src={viewedUser.bannerUrl} alt="" loading="eager" className="h-full w-full object-cover opacity-100"/>
          : <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[#111c31]">
            <div className="absolute -right-8 -top-28 h-72 w-[60%] rotate-[-17deg] border border-accent-blue/10 bg-accent-blue/[.035]"/>
            <div className="absolute right-[18%] -top-12 h-72 w-[26%] rotate-[-17deg] border border-accent-purple/10 bg-accent-purple/[.035]"/>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(0,212,255,.13),transparent_48%),linear-gradient(100deg,#0c1424_0%,transparent_75%)]"/>
          </div>}
        <div className="absolute inset-0 bg-gradient-to-b from-[#060b16]/5 via-[#080b14]/20 to-[#080b14]/80"/>
        <div className="absolute inset-0 bg-gradient-to-r from-accent-blue/15 via-transparent to-[#2563eb]/15 mix-blend-screen"/>
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-blue/50 to-transparent"/>
        {isMe&&<button type="button" onClick={()=>setProfileEditor('banner')} aria-label="Modifier la bannière" title="Modifier la bannière" className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-xl transition hover:border-accent-blue/50 hover:bg-black/70">
          <Camera size={17}/>
        </button>}
      </div>
      <div className="relative -mt-10 min-w-0 p-5 pt-0 sm:-mt-12 sm:p-8 sm:pt-0">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start">
          <div className="relative mx-auto shrink-0 sm:mx-0">
            <div className="relative rounded-full bg-gradient-to-br from-accent-blue via-[#2563eb] to-accent-purple p-[3px] shadow-[0_0_34px_rgba(0,212,255,0.32)]">
              <span aria-hidden="true" className="pointer-events-none absolute -inset-[7px] rounded-full border border-accent-blue/60 shadow-[0_0_18px_rgba(0,212,255,0.5),0_0_34px_rgba(168,85,247,0.22)] animate-pulse-glow motion-reduce:animate-none"/>
              <img src={viewedUser.avatar||'/nexora.svg'} alt={`${viewedUser.displayName}, avatar`} className="relative h-28 w-28 rounded-full border-[5px] border-ink-900 object-cover sm:h-32 sm:w-32"/>
            </div>
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-accent-blue/30 bg-[#08121f]/95 px-3 py-1 text-[9px] font-bold tracking-wide text-accent-blue shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-xl">
              {viewedUser.isCreator?'Créateur vidéo':viewedUser.isSeller?'Boutique active':'NEXORA'}
            </span>
          </div>
          <div className="min-w-0 flex-1 text-center sm:pt-1 sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="min-w-0 max-w-full break-words font-display text-2xl font-bold tracking-tight text-white [overflow-wrap:anywhere] sm:text-3xl">{viewedUser.displayName}</h1>
              {viewedUser.isVerified&&<span title="Badge vérifié NEXORA inclus dans le palier Créateur Pro" className="rounded-full border border-accent-blue/25 bg-accent-blue/10 p-1 text-accent-blue shadow-[0_0_18px_rgba(0,212,255,0.22)]"><CheckCircle2 size={18}/></span>}
              {viewedUser.isCreator&&<span className="rounded-full border border-accent-blue/20 bg-accent-blue/5 px-2.5 py-1 text-[10px] font-semibold text-accent-blue">Créateur de contenu</span>}
            </div>
            <p className="mt-1 break-words text-sm font-medium text-ink-200 [overflow-wrap:anywhere]">@{viewedUser.username}</p>
            {viewedUser.creatorCategory&&<p className="mt-2 break-words text-[10px] font-bold uppercase tracking-[.2em] text-accent-blue [overflow-wrap:anywhere]">{viewedUser.creatorCategory}</p>}
            {isMe&&<button type="button" onClick={()=>setProfileEditor('bio')} aria-label="Modifier la biographie" className={`mx-auto mt-4 flex w-full min-w-0 max-w-2xl items-start justify-center gap-2 whitespace-pre-line break-words text-center text-sm leading-6 [overflow-wrap:anywhere] transition hover:text-white sm:mx-0 sm:w-auto sm:justify-start sm:text-left ${viewedUser.bio?'text-ink-100':'text-ink-300 underline decoration-dotted underline-offset-4'}`}>
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">{viewedUser.bio||'Ajoutez une bio pour présenter votre univers'}</span><Pencil size={13} className="mt-1 shrink-0 text-accent-blue"/>
            </button>}
            {!isMe&&viewedUser.bio&&<p className="mx-auto mt-4 max-w-2xl whitespace-pre-line break-words text-center text-sm leading-6 text-ink-100 [overflow-wrap:anywhere] sm:mx-0 sm:text-left">{viewedUser.bio}</p>}
            <div className="mt-4 flex min-w-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-ink-300 sm:justify-start">
              {countryName&&<span className="inline-flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1.5 break-words [overflow-wrap:anywhere] sm:justify-start"><MapPin size={13} className="shrink-0 text-accent-blue"/>{countryName}</span>}
              {joinedLabel&&<span className="inline-flex min-w-0 max-w-full flex-wrap items-center justify-center gap-1.5 break-words [overflow-wrap:anywhere] sm:justify-start"><CalendarDays size={13} className="shrink-0 text-accent-blue"/>Membre depuis {joinedLabel}</span>}
            </div>
            <div className="mt-4 min-w-0">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-ink-400">Liens sociaux</p>
              {viewedUser.profileLinks?.length?<div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                {viewedUser.profileLinks.map(link=>{const Icon=profileLinkIcon(link);return <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-ink-900/55 px-3 py-1.5 text-xs text-ink-100 transition hover:border-accent-blue/40 hover:text-white"><Icon size={14} className="shrink-0 text-accent-blue"/><span className="min-w-0 break-words [overflow-wrap:anywhere]">{link.label}</span><ExternalLink size={11} className="shrink-0 text-ink-400"/></a>;})}
              </div>:<p className="text-xs text-ink-400">Aucun lien social ajouté.{isMe&&<button onClick={()=>navigate('settings')} className="ml-2 font-semibold text-accent-blue hover:text-white">Ajouter des liens</button>}</p>}
            </div>
            {!isMe&&creatorMembership?.enabled&&<div className="mx-auto mt-4 flex w-full max-w-[300px] flex-col items-center gap-2 sm:mx-0 sm:items-start">
              {creatorMembership.isSubscribed
                ?<span title="Abonnement simulé, aucun paiement réel" aria-label="Abonné, accès simulé" className="inline-flex items-center gap-2 rounded-xl border border-accent-green/25 bg-accent-green/10 px-4 py-3 text-sm font-semibold text-accent-green"><UserCheck size={16}/>Abonné ✓</span>
                :<button disabled={membershipLoading} onClick={()=>setSubscribeModalOpen(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-blue px-4 py-3 text-sm font-bold text-ink-950 shadow-[0_10px_30px_rgba(0,212,255,.22)] transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"><Crown size={16}/>{membershipLoading?'Chargement…':'S’abonner pour 29 $/mois'}</button>}
              {membershipError&&<p role="alert" className="text-center text-[11px] text-red-200 sm:text-left">{membershipError}</p>}
            </div>}
            {viewedUser.featuredProduct&&<button onClick={()=>navigate('local-product',{productId:viewedUser.featuredProduct!.id})} className="mx-auto mt-4 flex max-w-full items-center gap-3 rounded-2xl border border-accent-blue/20 bg-ink-800/70 p-2.5 text-left transition hover:border-accent-blue/45 sm:mx-0">
              {viewedUser.featuredProduct.imageUrl?<img src={viewedUser.featuredProduct.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover"/>:<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue"><ShoppingBag size={18}/></span>}
              <span className="min-w-0"><span className="block text-[10px] uppercase tracking-wider text-accent-blue">{viewedUser.featuredProduct.storeName}</span><span className="block truncate text-sm font-semibold text-white">{viewedUser.featuredProduct.name}</span><span className="text-xs text-ink-300">{formatPrice(viewedUser.featuredProduct.priceCents/100,'USD')} · Voir l’article</span></span>
              <ShoppingBag size={16} className="mr-1 shrink-0 text-ink-300"/>
            </button>}
          </div>
          {isMe&&<div className="mx-auto flex w-full max-w-[300px] shrink-0 flex-col gap-2 sm:mx-0 sm:w-auto sm:pt-1">
            <button onClick={()=>navigate('creator-studio')} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-blue px-4 py-3 text-xs font-bold text-ink-950 shadow-[0_10px_28px_rgba(0,212,255,.12)] transition hover:-translate-y-0.5 sm:w-auto">
              <Clapperboard size={15}/>Studio Créateur<ArrowRight size={14}/>
            </button>
          </div>}
          {!isMe&&<div className="flex flex-wrap justify-center gap-2 sm:pt-1">
            <button onClick={()=>void startConversation()} aria-label="Envoyer un message" title="Envoyer un message" className="rounded-xl glass p-3 text-white transition hover:border-accent-blue/45 hover:text-accent-blue"><MessageCircle size={18}/></button>
            <button onClick={()=>void shareProfile()} aria-label="Partager le profil" title="Partager le profil" className="inline-flex items-center gap-2 rounded-xl glass px-3 py-3 text-xs font-semibold text-white transition hover:border-accent-blue/45 hover:text-accent-blue"><Share2 size={17}/><span className="hidden sm:inline">Partager</span></button>
            <button onClick={()=>setCollabOpen(true)} className="rounded-xl border border-accent-blue/25 bg-accent-blue/5 px-3 py-3 text-xs font-semibold text-white transition hover:border-accent-blue/55 hover:bg-accent-blue/10">Collaborer</button>
            <button disabled={followPending} onClick={()=>void toggleFollowing()} className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition hover:-translate-y-0.5 disabled:opacity-50 ${viewedUser.isFollowing?'glass text-white':'bg-gradient-blue text-ink-950 shadow-[0_10px_30px_rgba(0,212,255,0.2)]'}`}>
              {viewedUser.isFollowing?<UserCheck size={16}/>:<UserPlus size={16}/>}
              {viewedUser.isFollowing?'Se désabonner':'Suivre'}
            </button>
          </div>}
        </div>

        <div className="mx-auto mt-7 grid w-full min-w-0 grid-cols-2 overflow-hidden rounded-2xl border border-white/[.07] bg-[#080d19]/65 lg:grid-cols-4">
          {isMe?<>
            <Stat className="border-b border-r border-white/[.06] lg:border-b-0" value={analytics?.summary.following??viewedUser.following} label="Abonnements" onClick={()=>setAnalyticsDetail('audience')} hint="Ouvrir l’audience"/>
            <Stat className="border-b border-white/[.06] lg:border-b-0 lg:border-r" value={analytics?.summary.followers??viewedUser.followers} label="Abonnés" onClick={()=>setAnalyticsDetail('audience')} hint="Ouvrir l’audience"/>
            <Stat className="border-r border-white/[.06]" value={analytics?formatNumber(analytics.summary.views):analyticsLoading?'…':'—'} label="Vues" onClick={()=>setAnalyticsDetail('views')} hint="Voir les vues"/>
            <Stat value={analytics?formatNumber(analytics.summary.engagements):analyticsLoading?'…':'—'} label="Interactions" onClick={()=>setAnalyticsDetail('interactions')} hint="Voir les interactions"/>
          </>:<>
            <Stat className="border-b border-r border-white/[.06] lg:border-b-0" value={viewedUser.following} label="Abonnements"/>
            <Stat className="border-b border-white/[.06] lg:border-b-0 lg:border-r" value={viewedUser.followers} label="Abonnés"/>
            <Stat className="border-r border-white/[.06]" value={viewedUser.likesCount??0} label="J’aime"/>
            <Stat value={viewedUser.postsCount??posts.posts.length} label="Publications"/>
          </>}
        </div>
        {isMe&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent-blue/10 bg-accent-blue/[.035] px-3 py-2">
          <p className="text-[11px] text-ink-300">{analyticsLoading?'Actualisation des statistiques privées…':analyticsError?'Les détails analytics sont momentanément indisponibles.':'Vos statistiques privées, visibles uniquement par vous.'}</p>
          <div className="flex gap-2">
            <button onClick={()=>setAnalyticsDetail('posts')} className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-accent-blue transition hover:bg-accent-blue/10">Publications</button>
            <button onClick={()=>setAnalyticsDetail('audience')} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-accent-purple transition hover:bg-accent-purple/10"><Globe2 size={13}/>Audience</button>
            {analyticsError&&<button onClick={()=>void loadAnalytics()} className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-ink-100 underline">Réessayer</button>}
          </div>
        </div>}
        {isMe&&<div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
          <button onClick={()=>void shareProfile()} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-xs font-semibold text-white transition hover:border-accent-blue/35 hover:text-accent-blue"><Share2 size={15}/>Partager le profil</button>
          <button onClick={()=>setTab('shop')} className="inline-flex items-center gap-2 rounded-xl border border-accent-blue/20 bg-accent-blue/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:border-accent-blue/45"><Store size={15}/>Voir la boutique</button>
          <button onClick={()=>navigate('marketplace')} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-ink-100 transition hover:-translate-y-0.5 hover:border-accent-blue/35 hover:bg-white/5">Gérer les produits</button>
          <button onClick={()=>navigate('settings')} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-ink-100 transition hover:-translate-y-0.5 hover:border-accent-blue/35 hover:bg-white/5">Modifier le profil</button>
        </div>}
        {!isMe&&(viewedUser.isSeller||viewedUser.featuredProduct)&&<button onClick={()=>setTab('shop')} className="mt-4 inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-xs font-semibold text-white"><Store size={15}/>Voir la boutique</button>}
      </div>
    </section>

    <section className="mt-6 animate-fade-in-up" aria-label="Temps forts">
      <div className="mb-3 flex items-center justify-between">
        <div><h2 className="font-display text-sm font-semibold text-white">Temps forts</h2><p className="mt-0.5 text-[11px] text-ink-400">Les moments à garder sur votre profil</p></div>
        {isMe&&<button onClick={()=>setShowHighlightForm(true)} disabled={highlights.length>=12} className="inline-flex items-center gap-1.5 rounded-full border border-accent-blue/25 px-3 py-2 text-xs font-semibold text-accent-blue transition hover:bg-accent-blue/10 disabled:opacity-40"><Plus size={14}/>Ajouter</button>}
      </div>
      {highlightsLoading?<p className="py-3 text-xs text-ink-400" role="status">Chargement des temps forts…</p>:
        <div className="flex gap-4 overflow-x-auto pb-2">
          {highlights.map((item,index)=><div key={item.id} className="relative w-[76px] shrink-0 text-center">
            <button onClick={()=>setHighlightViewerIndex(index)} aria-label={`Voir le temps fort ${item.title}`} className="mx-auto block rounded-full bg-gradient-accent p-[2px] transition duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
              <ProfileHighlightCover highlight={item} className="h-[68px] w-[68px] border-2 border-ink-900"/>
            </button>
            <span className="mt-1.5 block truncate text-[10px] text-ink-200">{item.title}</span>
            {isMe&&<button onClick={()=>void removeHighlight(item)} aria-label={`Supprimer le temps fort ${item.title}`} className="absolute right-0 top-0 rounded-full bg-ink-900 p-1 text-ink-200"><X size={11}/></button>}
          </div>)}
          {isMe&&!highlights.length&&<button onClick={()=>setShowHighlightForm(true)} disabled={highlights.length>=12} className="w-[76px] shrink-0 text-center disabled:opacity-50">
            <span className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full border border-dashed border-accent-blue/35 bg-ink-800/60 text-accent-blue transition hover:bg-accent-blue/10"><Plus size={22}/></span><span className="mt-1.5 block text-[10px] text-ink-300">Nouveau</span>
          </button>}
          {!isMe&&!highlights.length&&<p className="py-5 text-xs text-ink-400">Aucun temps fort pour le moment.</p>}
        </div>}
    </section>

    <section className="mt-7">
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-white/[.06] bg-ink-850/65 p-1.5 backdrop-blur-xl scrollbar-hide" role="tablist" aria-label="Contenus du profil">
        {tabItems.filter(item=>isMe||!['drafts','saved','liked'].includes(item.key)).map(item=>{
          const Icon=item.icon,selected=tab===item.key;
          return <button key={item.key} role="tab" aria-selected={selected} onClick={()=>setTab(item.key)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-300 sm:px-4 ${selected?'bg-gradient-to-r from-accent-blue/15 to-blue-600/10 text-white shadow-[inset_0_0_0_1px_rgba(0,212,255,0.12)]':'text-ink-400 hover:bg-white/[.04] hover:text-ink-100'}`}>
            <Icon size={15} className={selected?'text-accent-blue':'text-current'}/>{item.label}
            {item.key==='posts'&&<span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px]">{formatNumber(viewedUser.postsCount??posts.posts.length)}</span>}
          </button>;
        })}
      </div>

      {tab==='posts'&&<div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-hide" role="tablist" aria-label="Filtres des publications">
        {publicationFilters.filter(item=>isMe||item.key!=='liked').map(item=>{
          const Icon=item.icon,selected=publicationFilter===item.key;
          return <button key={item.key} type="button" role="tab" aria-selected={selected} onClick={()=>setPublicationFilter(item.key)} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition ${selected?'border-accent-blue/30 bg-accent-blue/10 text-accent-blue':'border-white/[.07] bg-white/[.02] text-ink-300 hover:text-white'}`}>
            <Icon size={13}/>{item.label}
          </button>;
        })}
      </div>}

      {showingFeed&&activeFeed.error&&<div className="py-8 text-center text-sm text-red-300" role="alert">{activeFeed.error}<button onClick={()=>void activeFeed.refresh()} className="ml-2 underline">Réessayer</button></div>}
      {showingFeed&&activeFeed.loading&&<div className="py-10 text-center text-sm text-ink-300" role="status">Chargement des contenus…</div>}
      {showingFeed&&!activeFeed.loading&&!activeFeed.error&&!selectedPosts.length&&<div className="py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-800 text-ink-300">{tab==='posts'?(()=>{const Icon=publicationFilters.find(item=>item.key===publicationFilter)?.icon||FileText;return <Icon size={20}/>;})():<EmptyIcon tab={tab}/>}</div>
        <p className="mt-3 text-sm font-medium text-ink-200">{tab==='posts'?emptyPublicationCopy(publicationFilter,isMe):emptyCopy(tab,isMe)}</p>
        {isMe&&(tab==='posts'||tab==='videos')&&<button onClick={()=>navigate('publish')} className="mt-4 rounded-xl bg-gradient-accent px-4 py-2.5 text-xs font-semibold text-white"><Plus size={14} className="mr-1 inline"/>Créer une publication</button>}
      </div>}

      {showingFeed&&<div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {selectedPosts.map(post=><article key={post.id} className="group relative overflow-hidden rounded-2xl border border-white/[.07] bg-ink-850/80 shadow-[0_12px_40px_-30px_rgba(0,0,0,0.9)] transition-all duration-300 hover:-translate-y-1 hover:border-accent-blue/25 hover:shadow-[0_18px_42px_-24px_rgba(0,212,255,0.2)]">
          <button onClick={()=>void openPost(post)} aria-label={`Ouvrir la publication : ${post.caption.slice(0,80)}`} className="relative block aspect-[4/5] w-full overflow-hidden text-left">
            {post.mediaUrl?post.mediaType==='video'?<video src={post.mediaUrl} poster={post.posterUrl||undefined} className="h-full w-full bg-black object-cover" muted preload="metadata"/>:<img src={post.mediaUrl} alt="" className="h-full w-full object-cover"/>:
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-700 via-ink-800 to-nexora-900 p-4 text-center text-xs leading-relaxed text-white">{post.caption}</div>}
            {post.mediaType==='video'&&post.mediaUrl&&<VideoWatermark username={post.username} compact className="left-2 top-11"/>}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3 pt-12">
              <p className="line-clamp-2 text-xs font-medium text-white">{post.caption}</p>
              <div className="mt-2 flex items-center gap-3 text-[10px] text-white/80">
                <span><Heart size={12} className="mr-1 inline"/>{formatNumber(post.likes)}</span>
                <span><MessageCircle size={12} className="mr-1 inline"/>{formatNumber(post.commentsCount)}</span>
                <span><Share2 size={12} className="mr-1 inline"/>{formatNumber(post.shares)}</span>
                <span><Eye size={12} className="mr-1 inline"/>{formatNumber(post.views)}</span>
              </div>
            </div>
            <span className="absolute right-2 top-2 rounded-lg bg-black/55 p-1.5 text-white">{post.mediaType==='video'?<Video size={14}/>:post.mediaType==='image'?<ImageIcon size={14}/>:<FileText size={14}/>}</span>
            {post.isFeatured&&<span className="absolute left-2 top-2 rounded-full border border-accent-purple/35 bg-black/70 px-2 py-1 text-[9px] font-semibold text-accent-purple">Mis en avant</span>}
            {pinnedPostIds.has(post.id)&&<span className="absolute right-2 top-11 rounded-full bg-accent-blue px-2 py-1 text-[9px] font-semibold text-ink-950"><Pin size={10} className="mr-1 inline"/>Épinglé</span>}
            {(post.status==='draft'||post.visibility!=='public')&&<div className="absolute left-2 top-2 flex flex-wrap gap-1">
              {post.status==='draft'&&<span className="rounded-full bg-accent-orange px-2 py-1 text-[9px] font-bold text-ink-900">Brouillon</span>}
              {post.visibility==='subscribers'
                ?<span className="inline-flex items-center gap-1 rounded-full border border-accent-purple/35 bg-accent-purple/25 px-2 py-1 text-[9px] font-bold text-white"><Crown size={10} className="text-accent-purple"/>Contenu Premium</span>
                :post.visibility!=='public'&&<span className="inline-flex items-center gap-1 rounded-full bg-ink-900/85 px-2 py-1 text-[9px] font-semibold text-white"><LockKeyhole size={10}/>{post.visibility==='private'?'Privé · moi uniquement':'Mes abonnés'}</span>}
            </div>}
            {post.mediaType==='video'&&<span className="absolute bottom-[4.8rem] left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[9px] text-white"><AudioLines size={11}/>{post.music?'Audio lié':'Sans audio'}</span>}
          </button>
          <div className="flex items-center justify-between gap-1 px-2.5 py-2">
            <span className="truncate text-[10px] text-ink-400">{new Date(post.createdAt).toLocaleDateString('fr-FR')}{post.isReel?' · Reel':''}</span>
            {tab==='drafts'&&isMe&&<div className="flex shrink-0 flex-wrap justify-end gap-1.5">
              <button disabled={busyPostId===post.id} onClick={()=>void publishSelectedDraft(post)} className="rounded-lg bg-accent-blue/10 px-2 py-1 text-[10px] font-semibold text-accent-blue disabled:opacity-50">{busyPostId===post.id?'…':'Publier'}</button>
              {post.visibility==='private'&&import.meta.env.DEV&&<button disabled={busyPostId===post.id} onClick={()=>void publishSelectedDraft(post,'subscribers')} className="inline-flex items-center gap-1 rounded-lg bg-accent-purple/10 px-2 py-1 text-[10px] font-semibold text-accent-purple disabled:opacity-50"><Crown size={11}/>Abonnés payants</button>}
            </div>}
            {tab==='reposts'&&isMe&&<button disabled={busyPostId===post.id} onClick={()=>void toggleRepost(post)} aria-label="Retirer le repost" className="shrink-0 rounded-lg p-1 text-ink-300 hover:text-white disabled:opacity-50"><Repeat size={14}/></button>}
            {isMe&&(tab==='videos'||tab==='posts')&&post.status==='published'&&post.visibility==='public'&&<button disabled={busyPostId===post.id} onClick={()=>void togglePin(post)} aria-label={pinnedPostIds.has(post.id)?'Désépingler cette publication':'Épingler cette publication'} className={`shrink-0 rounded-lg p-1.5 disabled:opacity-50 ${pinnedPostIds.has(post.id)?'text-accent-blue':'text-ink-400 hover:text-white'}`}><Pin size={14}/></button>}
          </div>
        </article>)}
      </div>}

      {tab==='shop'&&<div className="pt-5">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-accent-blue">{viewedUser.displayName}</p><h2 className="mt-1 font-display text-xl font-semibold text-white">Boutique du créateur</h2><p className="mt-1 text-xs text-ink-400">Articles réellement publiés · prix en USD</p></div>
          {isMe&&<button onClick={()=>navigate('marketplace')} className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-ink-100 transition hover:border-accent-blue/35 hover:bg-white/5">Gérer les produits</button>}
        </div>
        {import.meta.env.DEV&&<p className="mb-4 rounded-xl border border-accent-blue/10 bg-accent-blue/[.04] px-3 py-2 text-[11px] text-ink-300">Les boutons d’achat ajoutent au panier Sandbox de développement. Aucun paiement réel n’est déclenché.</p>}
        {productsLoading?<p className="py-10 text-center text-sm text-ink-300" role="status">Chargement de la boutique…</p>:
          productsError?<p className="py-8 text-center text-sm text-red-300" role="alert">{productsError}</p>:
          products.length?<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{products.map(product=><article key={product.id} className="group overflow-hidden rounded-3xl border border-white/[.07] bg-gradient-to-b from-ink-800/90 to-ink-900/95 shadow-[0_20px_55px_-42px_rgba(0,212,255,0.32)] transition-all duration-300 hover:-translate-y-1 hover:border-accent-blue/25">
            <button onClick={()=>navigate('local-product',{productId:product.id})} className="block w-full text-left">
              <div className="relative aspect-[16/10] overflow-hidden bg-ink-800">
                {product.imageUrl?<img src={product.imageUrl} alt={product.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"/>:<div className="flex h-full items-center justify-center bg-gradient-to-br from-accent-blue/10 via-ink-800 to-blue-950/50 text-accent-blue"><ShoppingBag size={32}/></div>}
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-transparent to-transparent"/>
                <span className="absolute bottom-3 left-3 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-md">{product.storeName}</span>
                <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[9px] font-bold ${product.stock>0?'border border-accent-blue/25 bg-ink-950/65 text-accent-blue':'border border-white/10 bg-ink-950/70 text-ink-300'}`}>{product.stock>0?'Disponible':'Rupture de stock'}</span>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3"><h3 className="line-clamp-1 font-display text-base font-semibold text-white">{product.name}</h3><span className="shrink-0 font-display text-sm font-bold text-accent-blue">{formatPrice(product.priceCents/100,product.currency||'USD')}</span></div>
                <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-ink-300">{product.description?.trim()||'Description non renseignée.'}</p>
              </div>
            </button>
            <div className="flex flex-wrap gap-2 px-4 pb-4">
              <button onClick={()=>navigate('local-product',{productId:product.id})} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-ink-100 transition hover:border-accent-blue/35 hover:text-white">Voir le produit<ArrowRight size={14}/></button>
              {import.meta.env.DEV&&<button disabled={product.stock<1} onClick={()=>addSandboxProduct(product)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-blue px-3 py-2.5 text-xs font-bold text-ink-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"><ShoppingBag size={14}/>Acheter</button>}
              {!isMe&&<button onClick={()=>void openConversation(product.ownerId).then(({id})=>navigate('messages',{conversationId:id})).catch(failure=>showToast(failure instanceof Error?failure.message:'Conversation impossible à ouvrir.','error'))} aria-label={`Contacter ${product.storeName}`} className="rounded-xl border border-white/10 px-3 py-2.5 text-xs text-ink-200 transition hover:border-accent-blue/35 hover:text-white"><MessageCircle size={15}/></button>}
            </div>
          </article>)}</div>:
          <div className="rounded-3xl border border-dashed border-white/10 bg-ink-900/35 py-14 text-center"><Store size={24} className="mx-auto text-ink-400"/><p className="mt-3 text-sm text-ink-200">Aucun produit publié pour le moment.</p>{isMe&&<button onClick={()=>navigate('marketplace')} className="mt-3 text-xs font-semibold text-accent-blue">Ouvrir la gestion de boutique</button>}</div>}
      </div>}

      {tab==='about'&&<div className="grid gap-4 pt-5 md:grid-cols-2">
        <article className="min-w-0 rounded-2xl border border-white/10 bg-ink-800/60 p-5"><h2 className="font-display text-base font-semibold text-white">À propos</h2><p className="mt-3 line-clamp-4 break-words whitespace-pre-line text-sm leading-6 text-ink-200 [overflow-wrap:anywhere]">{viewedUser.bio||'Aucune biographie renseignée.'}</p><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-3 border-t border-white/5 pt-3"><dt className="text-ink-400">Catégorie</dt><dd className="min-w-0 break-words text-right text-ink-100 [overflow-wrap:anywhere]">{viewedUser.creatorCategory||'Non renseignée'}</dd></div><div className="flex justify-between gap-3 border-t border-white/5 pt-3"><dt className="text-ink-400">Localisation</dt><dd className="min-w-0 break-words text-right text-ink-100 [overflow-wrap:anywhere]">{countryName||'Non renseignée'}</dd></div></dl></article>
        <article className="min-w-0 rounded-2xl border border-white/10 bg-ink-800/60 p-5"><h2 className="font-display text-base font-semibold text-white">Compétences</h2>{viewedUser.profileSkills?.length?<div className="mt-3 flex flex-wrap gap-2">{viewedUser.profileSkills.map((skill,index)=><span key={`${skill}-${index}`} className="max-w-full rounded-full border border-accent-blue/20 bg-accent-blue/[.07] px-3 py-1.5 text-xs font-medium text-accent-blue break-words [overflow-wrap:anywhere]">{skill}</span>)}</div>:<div className="mt-3"><p className="text-sm text-ink-400">Aucune compétence renseignée.</p>{isMe&&<button onClick={()=>navigate('settings')} className="mt-2 text-xs font-semibold text-accent-blue hover:text-white">Ajouter des compétences</button>}</div>}</article>
        <article className="min-w-0 rounded-2xl border border-white/10 bg-ink-800/60 p-5"><h2 className="font-display text-base font-semibold text-white">Liens sociaux</h2>{viewedUser.profileLinks?.length?<div className="mt-3 space-y-2">{viewedUser.profileLinks.map(link=>{const Icon=profileLinkIcon(link);return <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-3 rounded-xl border border-white/5 bg-ink-900/50 px-3 py-3 text-sm text-ink-100 hover:border-accent-blue/35"><Icon size={16} className="shrink-0 text-accent-blue"/><span className="min-w-0 flex-1 truncate">{link.label}</span><ExternalLink size={14} className="shrink-0 text-ink-400"/></a>;})}</div>:<p className="mt-3 text-sm text-ink-400">Aucun lien social ajouté.</p>}</article>
      </div>}

      {tab==='moments'&&<div className="grid grid-cols-2 gap-3 pt-5 sm:grid-cols-3 lg:grid-cols-4">
        {highlights.map(item=><article key={item.id} className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-ink-800">
          <button onClick={()=>setHighlightViewerIndex(highlights.findIndex(highlight=>highlight.id===item.id))} aria-label={`Voir le temps fort ${item.title}`} className="absolute inset-0 text-left">
            {item.mediaUrl&&item.mediaType==='video'?<video src={item.mediaUrl} poster={item.coverUrl||undefined} muted playsInline preload="metadata" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/>:
              item.coverUrl||item.mediaUrl?<img src={item.coverUrl||item.mediaUrl||''} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/>:
              <span className="flex h-full items-center justify-center bg-gradient-to-br from-accent-blue/20 via-ink-800 to-accent-purple/20 p-5 text-center text-sm text-white">{item.caption}</span>}
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-12"><span className="block text-sm font-semibold text-white">{item.title}</span><span className="mt-1 block line-clamp-2 text-xs text-white/75">{item.caption}</span></span>
          </button>
          {isMe&&<button onClick={()=>void removeHighlight(item)} aria-label={`Supprimer le moment ${item.title}`} className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-white"><X size={13}/></button>}
        </article>)}
        {!highlights.length&&<div className="col-span-full rounded-2xl border border-dashed border-white/10 py-14 text-center text-sm text-ink-400">Aucun moment mis en avant.</div>}
      </div>}
    </section>

    {analyticsDetail&&isMe&&<div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#02040a]/80 p-3 backdrop-blur-md sm:items-center sm:p-5" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setAnalyticsDetail(null);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="profile-analytics-title" className="w-full max-w-2xl overflow-hidden rounded-t-[1.75rem] border border-accent-blue/15 bg-[#0b1020]/95 shadow-[0_28px_100px_-35px_rgba(0,212,255,.22)] sm:rounded-[1.75rem]">
        <header className="flex items-start justify-between gap-4 border-b border-white/[.07] bg-gradient-to-r from-accent-blue/[.08] via-transparent to-accent-purple/[.08] px-5 py-5 sm:px-7">
          <div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-accent-blue">Votre espace privé</p><h2 id="profile-analytics-title" className="mt-1 font-display text-xl font-semibold text-white">{({views:'Vues',interactions:'Interactions',posts:'Publications',audience:'Audience'})[analyticsDetail]}</h2><p className="mt-1 text-xs text-ink-300">Données réelles de votre compte NEXORA.</p></div>
          <button onClick={()=>setAnalyticsDetail(null)} aria-label="Fermer les statistiques" className="rounded-xl border border-white/10 bg-white/[.04] p-2 text-ink-200 transition hover:text-white"><X size={17}/></button>
        </header>
        <div className="max-h-[70dvh] overflow-y-auto p-5 sm:p-7">
          {analyticsLoading&&!analytics?<div role="status" className="space-y-3"><div className="h-20 animate-pulse rounded-2xl bg-white/[.05]"/><div className="h-32 animate-pulse rounded-2xl bg-white/[.04]"/></div>:
            analyticsError||!analytics?<div role="alert" className="rounded-2xl border border-accent-red/20 bg-accent-red/5 p-5 text-sm text-ink-100"><p>{analyticsError||'Les statistiques ne sont pas disponibles.'}</p><button onClick={()=>void loadAnalytics()} className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white">Réessayer</button></div>:
            <AnalyticsDetail analytics={analytics} detail={analyticsDetail} onOpenPost={postId=>{setAnalyticsDetail(null);navigate('home',{postId});}}/>}
        </div>
      </section>
    </div>}

    {collabOpen&&<div className="fixed inset-0 z-[85] flex items-end justify-center bg-black/75 p-3 sm:items-center" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setCollabOpen(false);}}>
      <form onSubmit={sendCollaborationRequest} role="dialog" aria-modal="true" aria-labelledby="collab-dialog-title" className="card w-full max-w-lg rounded-3xl p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="collab-dialog-title" className="font-display text-lg font-semibold text-white">Proposer une collaboration</h2><p className="mt-1 text-xs text-ink-300">Votre proposition sera envoyée comme message à @{viewedUser.username}.</p></div><button type="button" onClick={()=>setCollabOpen(false)} aria-label="Fermer" className="rounded-full glass p-2 text-ink-200"><X size={16}/></button></div>
        <label className="block text-xs text-ink-200">Votre proposition<textarea autoFocus value={collabMessage} onChange={event=>setCollabMessage(event.target.value)} maxLength={2000} rows={5} required placeholder="Présentez votre idée, le format et vos disponibilités…" className="mt-1.5 w-full resize-y rounded-xl border border-nexora-500/20 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none focus:border-accent-blue/50"/></label>
        <div className="mt-5 flex gap-2"><button type="button" onClick={()=>setCollabOpen(false)} className="flex-1 rounded-xl glass px-4 py-2.5 text-sm text-ink-100">Annuler</button><button type="submit" disabled={collabSending||!collabMessage.trim()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{collabSending?'Envoi…':'Envoyer la proposition'}<Send size={14}/></button></div>
      </form>
    </div>}

    {subscribeModalOpen&&creatorMembership?.enabled&&<div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!subscriptionPending)setSubscribeModalOpen(false);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="creator-subscribe-title" className="w-full max-w-md overflow-hidden rounded-t-[1.75rem] border border-accent-purple/20 bg-[#0b1020]/95 shadow-[0_28px_100px_-35px_rgba(129,87,255,.28)] sm:rounded-[1.75rem]">
        <header className="flex items-start justify-between gap-4 border-b border-white/[.07] bg-gradient-to-r from-accent-purple/[.12] via-transparent to-accent-blue/[.10] px-5 py-5">
          <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-accent-green"><LockKeyhole size={13}/>Paiement sécurisé · mode test</p><h2 id="creator-subscribe-title" className="mt-1 font-display text-xl font-semibold text-white">S’abonner à {viewedUser.displayName}</h2></div>
          <button type="button" onClick={()=>setSubscribeModalOpen(false)} disabled={subscriptionPending} aria-label="Fermer" className="rounded-xl border border-white/10 bg-white/[.04] p-2 text-ink-200 transition hover:text-white disabled:opacity-50"><X size={17}/></button>
        </header>
        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4">
            <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-white">Abonnement mensuel</span><span className="font-display text-xl font-bold text-white">29 $<span className="text-xs font-medium text-ink-300"> / mois</span></span></div>
            <p className="mt-2 text-xs leading-5 text-ink-300">Débloquez les publications réservées aux abonnés payants de ce créateur.</p>
          </div>
          <p className="rounded-xl border border-accent-orange/20 bg-accent-orange/[.05] px-3 py-2.5 text-[11px] leading-5 text-ink-200">Mode test : aucun paiement réel ni renouvellement ne sera effectué. La simulation active l’accès immédiatement.</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={()=>setSubscribeModalOpen(false)} disabled={subscriptionPending} className="flex-1 rounded-xl glass px-4 py-3 text-sm text-ink-100 disabled:opacity-50">Annuler</button>
            <button type="button" onClick={()=>void confirmSimulatedSubscription()} disabled={subscriptionPending} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent-blue px-4 py-3 text-sm font-bold text-ink-950 transition hover:brightness-110 disabled:opacity-50">{subscriptionPending?<><LoaderCircle size={16} className="animate-spin"/>Activation…</>:<><CreditCard size={16}/>Payer 29 $ · simulation</>}</button>
          </div>
        </div>
      </section>
    </div>}

    {profileEditor==='bio'&&<ProfileEditorModal mode="bio" initialBio={viewedUser.bio} initialBannerUrl={viewedUser.bannerUrl} onClose={()=>setProfileEditor(null)} onSaved={value=>setViewedUser(current=>current?{...current,bio:value}:current)}/>}
    {profileEditor==='banner'&&<ProfileEditorModal mode="banner" initialBio={viewedUser.bio} initialBannerUrl={viewedUser.bannerUrl} onClose={()=>setProfileEditor(null)} onSaved={value=>setViewedUser(current=>current?{...current,bannerUrl:value}:current)}/>}
    {showHighlightForm&&<ProfileHighlightModal posts={availableForHighlight} saving={savingHighlight} serverError={highlightError} onClose={()=>{setShowHighlightForm(false);setHighlightError('');}} onSave={saveHighlight}/>}
    {highlightViewerIndex!==null&&<ProfileHighlightViewer items={highlights} index={highlightViewerIndex} onChange={setHighlightViewerIndex} onClose={()=>setHighlightViewerIndex(null)}/>}
  </div>;
}

function Stat({value,label,onClick,hint,className=''}:{value:number|string;label:string;onClick?:()=>void;hint?:string;className?:string}){
  const content=<><p className="font-display text-xl font-bold tracking-tight text-gradient-blue sm:text-2xl">{typeof value==='number'?formatNumber(value):value}</p><p className="mt-1 text-[9px] font-semibold uppercase tracking-[.16em] text-ink-300 sm:text-[10px]">{label}</p>{hint&&<span className="sr-only">{hint}</span>}</>;
  return onClick?<button type="button" onClick={onClick} aria-label={`${label} : ${value}. ${hint||'Ouvrir le détail'}`} className={`min-w-0 px-2 py-4 text-center transition hover:bg-white/[.035] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue sm:px-3 ${className}`}>{content}</button>:<div className={`min-w-0 px-2 py-4 text-center transition-colors hover:bg-white/[.025] sm:px-3 ${className}`}>{content}</div>;
}

function AnalyticsDetail({analytics,detail,onOpenPost}:{analytics:CreatorAnalytics;detail:'views'|'interactions'|'posts'|'audience';onOpenPost:(postId:string)=>void}){
  const {summary}=analytics;
  const tiles=detail==='views'?
    [{label:'Vues totales',value:summary.views},{label:'Sur 30 jours',value:summary.views30d}]:
    detail==='interactions'?
    [{label:'J’aime',value:summary.likes},{label:'Commentaires',value:summary.comments},{label:'Partages',value:summary.shares},{label:'Sur 30 jours',value:summary.likes30d+summary.comments30d+summary.shares30d}]:
    detail==='posts'?
    [{label:'Publications',value:summary.posts},{label:'Vidéos',value:summary.videos},{label:'Reels',value:summary.reels}]:
    [{label:'Abonnés',value:summary.followers},{label:'Abonnements',value:summary.following},{label:'Évolution nette · 30 jours',value:summary.followerChange30d}];
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{tiles.map(tile=><div key={tile.label} className="rounded-xl border border-white/[.07] bg-white/[.025] p-3"><p className="font-display text-xl font-semibold text-white">{formatNumber(tile.value)}</p><p className="mt-1 text-[10px] leading-4 text-ink-300">{tile.label}</p></div>)}</div>
    {detail==='views'&&<div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><p className="text-xs font-semibold text-white">Vues par publication</p>{analytics.topPosts.length?<div className="mt-3 space-y-2">{analytics.topPosts.slice().sort((a,b)=>b.views-a.views).map(post=><button key={post.id} onClick={()=>onOpenPost(post.id)} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/[.04]"><span className="min-w-0 truncate text-xs text-ink-200">{post.caption||'Publication sans légende'}</span><span className="shrink-0 text-xs font-semibold text-accent-blue">{formatNumber(post.views)} vues</span></button>)}</div>:<p className="mt-3 text-xs text-ink-400">Aucune publication à afficher pour le moment.</p>}</div>}
    {detail==='interactions'&&<div className="rounded-xl border border-accent-purple/15 bg-accent-purple/[.04] p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold text-white">Engagement par vue</p><p className="font-display text-lg font-semibold text-accent-purple">{summary.engagementRate===null?'—':`${(summary.engagementRate*100).toLocaleString('fr-FR',{maximumFractionDigits:2})} %`}</p></div><p className="mt-1 text-[11px] text-ink-300">{summary.views===0?'Aucune vue enregistrée : le taux reste indisponible.':'Calculé à partir des interactions et des vues réelles.'}</p></div>}
    {detail==='posts'&&<div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><p className="text-xs font-semibold text-white">Publications les plus consultées</p>{analytics.topPosts.length?<div className="mt-3 divide-y divide-white/[.06]">{analytics.topPosts.slice().sort((a,b)=>b.views-a.views).map((post,index)=><button key={post.id} onClick={()=>onOpenPost(post.id)} className="flex w-full items-center gap-3 py-3 text-left transition hover:bg-white/[.025]"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-blue/10 text-[10px] font-bold text-accent-blue">{String(index+1).padStart(2,'0')}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-ink-100">{post.caption||'Publication sans légende'}</span><span className="mt-1 block text-[10px] text-ink-400">{post.mediaType==='video'?'Vidéo':post.mediaType==='image'?'Image':'Publication'} · {post.visibility==='public'?'Public':post.visibility==='followers'?'Abonnés':post.visibility==='subscribers'?'Abonnés payants':'Privé'}</span></span><span className="shrink-0 text-right text-[10px] text-ink-300">{formatNumber(post.views)} vues<br/>{formatNumber(post.likes+post.comments+post.shares)} interactions</span></button>)}</div>:<p className="mt-3 text-xs text-ink-400">Aucune publication classée pour le moment.</p>}</div>}
     {detail==='audience'&&<div className="space-y-3">
       <div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><div className="mb-2"><p className="text-xs font-semibold text-white">Évolution des abonnés</p><p className="mt-1 text-[10px] text-ink-400">Le suivi commence au premier relevé réel.</p></div><CreatorFollowerTrendChart points={analytics.followerTrend} trackingStartedAt={analytics.trendTrackingStartedAt}/></div>
       <div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold text-white">Pays de votre audience</p><Globe2 size={15} className="text-accent-purple"/></div>{analytics.audienceCountries.length?<div className="mt-3 space-y-3">{analytics.audienceCountries.map(country=><div key={country.countryCode}><div className="mb-1 flex justify-between gap-3 text-xs"><span className="text-ink-200">{countries.find(item=>item.code===country.countryCode)?.nameFr||country.countryCode}</span><span className="font-mono text-ink-300">{formatNumber(country.followers)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-purple" style={{width:`${Math.max(4,Math.min(100,(country.followers/Math.max(...analytics.audienceCountries.map(item=>item.followers)))*100))}%`}}/></div></div>)}</div>:<p className="mt-3 text-xs leading-5 text-ink-400">Aucun pays ne franchit encore le seuil de visibilité de l’audience.</p>}<p className="mt-4 border-t border-white/[.06] pt-3 text-[10px] leading-4 text-ink-400">Les pays sont affichés uniquement lorsque l’audience compte au moins cinq abonnés dans la zone.</p></div>
     </div>}
  </div>;
}

function EmptyIcon({tab}:{tab:ProfileTab}){
  if(tab==='videos')return <Video size={20}/>;
  if(tab==='saved')return <Bookmark size={20}/>;
  if(tab==='liked')return <Heart size={20}/>;
  if(tab==='reposts')return <Repeat size={20}/>;
  return <FileText size={20}/>;
}

function emptyCopy(tab:ProfileTab,isMe:boolean){
  if(tab==='videos')return isMe?'Vos vidéos publiées apparaîtront ici.':'Aucune vidéo publique pour le moment.';
  if(tab==='drafts')return 'Vos brouillons et publications privées apparaîtront ici.';
  if(tab==='reposts')return 'Aucun repost pour le moment.';
  if(tab==='saved')return 'Vos favoris apparaîtront ici.';
  if(tab==='liked')return 'Les publications que vous aimez apparaîtront ici.';
  return isMe?'Votre prochaine publication commencera ici.':'Aucune publication publique pour le moment.';
}

function emptyPublicationCopy(filter:PublicationFilter,isMe:boolean){
  if(filter==='photos')return isMe?'Vos photos publiées apparaîtront ici.':'Aucune photo publique pour le moment.';
  if(filter==='videos')return isMe?'Vos vidéos publiées apparaîtront ici.':'Aucune vidéo publique pour le moment.';
  if(filter==='reels')return isMe?'Vos Reels apparaîtront ici.':'Aucun Reel public pour le moment.';
  if(filter==='liked')return 'Les publications que vous aimez apparaîtront ici.';
  return isMe?'Vos publications apparaîtront ici.':'Aucune publication publique pour le moment.';
}
