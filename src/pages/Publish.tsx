import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { categories } from '@/data';
import { createPost } from '@/lib/socialApi';
import { generatePostText } from '@/lib/aiPostApi';
import { normalizeHashtag } from '../../shared/hashtags.js';
import { Video, Image as ImageIcon, FileText, Hash, MapPin, Music2, Sparkles, Clapperboard, LoaderCircle, X } from 'lucide-react';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import VideoWatermark from '@/components/VideoWatermark';
import GeneratePostImageModal from '@/components/GeneratePostImageModal';
import { isValidMediaUrl } from '@/lib/mediaUrl';
import { uploadGeneratedPostImage } from '@/lib/aiImageApi';

type PostType = 'video' | 'image' | 'text';

const postTypes: { key: PostType; label: string; icon: typeof Video }[] = [
  { key: 'video', label: 'Vidéo', icon: Video },
  { key: 'image', label: 'Photo', icon: ImageIcon },
  { key: 'text', label: 'Texte', icon: FileText },
];

export default function Publish() {
  const { navigate, showToast, currentUser } = useApp();
  const [type, setType] = useState<PostType>('text');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [category, setCategory] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [isReel, setIsReel] = useState(false);
  const [location, setLocation] = useState('');
  const [music, setMusic] = useState('');
  const [visibility,setVisibility]=useState<'public'|'followers'|'private'|'subscribers'>('public');
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [error, setError] = useState('');
  const [showAiModal, setShowAiModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [idea, setIdea] = useState('');
  const [aiError, setAiError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [previewFailed,setPreviewFailed]=useState(false);

  useEffect(()=>setPreviewFailed(false),[mediaUrl]);
  useEffect(() => {
    if (!showAiModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !generating) setShowAiModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAiModal, generating]);

  async function savePost(status:'published'|'draft') {
    if (publishingRef.current || showImageModal) return;
    setError('');
    if(!caption.trim()){setError('Ajoutez un texte avant d’enregistrer.');return;}
    if(type!=='text'&&/^data:(?:image|video)\//i.test(mediaUrl.trim())){
      setError('Les images Base64 ne sont pas enregistrées. Importez le fichier avec le bouton prévu ou utilisez son lien HTTPS.');
      return;
    }
    if(type!=='text'&&mediaUrl.trim().length>2048){
      setError('Le lien du média dépasse 2 048 caractères. Utilisez un lien plus court ou importez le fichier.');
      return;
    }
    if(type!=='text'&&!isValidMediaUrl(mediaUrl,type)){
      setError('Ajoutez un lien HTTPS direct ou importez un fichier compatible.');
      return;
    }
    publishingRef.current = true;
    setPublishing(true);
    try {
      const createdPost = await createPost({
        caption,
        type,
        isReel: type === 'video' && isReel,
        mediaUrl: type === 'text' ? undefined : mediaUrl,
        hashtags: hashtags.split(/[,\s]+/).filter(Boolean),
        category: category || undefined,
        location: location || undefined,
        music: music || undefined,
        status,
        visibility,
      });
      if (createdPost.status !== status) throw new Error('Le statut de la publication n’a pas été confirmé par le serveur.');
      showToast(status==='draft'?'Brouillon enregistré':'Publication enregistrée');
      if (status === 'published') {
        navigate('home');
        window.setTimeout(() => window.dispatchEvent(new CustomEvent('nexora:post-published', {
          detail: { postId: createdPost.id },
        })), 0);
      } else {
        navigate('profile');
      }
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : 'Le serveur n’a pas confirmé l’enregistrement.';
      const message = status === 'published'
        ? `Erreur lors de la publication. ${reason}`
        : `Erreur lors de l’enregistrement du brouillon. ${reason}`;
      setError(message);
      showToast(message, 'error');
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  }

  function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void savePost('published');
  }

  async function handleGeneratePost() {
    const prompt = idea.trim();
    if (prompt.length < 3) {
      setAiError('Décrivez votre idée en au moins 3 caractères.');
      return;
    }
    setGenerating(true);
    setAiError('');
    try {
      const generatedPost = await generatePostText(prompt);
      setCaption(generatedPost.text);
      const uniqueTags = new Map<string, string>();
      for (const tag of [...hashtags.split(/[,\s]+/), ...generatedPost.hashtags]) {
        const normalized = normalizeHashtag(tag);
        if (normalized) {
          const key = normalized.toLocaleLowerCase();
          if (!uniqueTags.has(key)) uniqueTags.set(key, normalized);
        }
      }
      setHashtags([...uniqueTags.values()].slice(0, 12).join(', '));
      setShowAiModal(false);
      setIdea('');
      showToast(
        generatedPost.hashtags.length
          ? 'Texte et hashtags générés. Relisez et modifiez-les avant de publier.'
          : 'Texte généré. Relisez-le et modifiez-le avant de publier.',
        'success',
      );
    } catch (failure) {
      setAiError(failure instanceof Error ? failure.message : 'La génération n’a pas abouti. Réessayez.');
    } finally {
      setGenerating(false);
    }
  }

  const fieldClass = 'w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none focus:border-accent-blue/40';

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <h1 className="mb-6 font-display text-2xl font-bold text-gradient">Créer une publication</h1>
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-accent-blue/20 bg-accent-blue/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-sm font-semibold text-white">Votre espace vidéo</p><p className="mt-1 text-xs text-ink-300">Gérez vos brouillons et vos vidéos publiées.</p></div>
        <button type="button" onClick={() => navigate('creator-studio')} className="inline-flex items-center justify-center gap-2 rounded-xl glass px-4 py-2.5 text-sm font-semibold text-white"><Clapperboard size={16} /> Ouvrir le Studio Créateur</button>
      </div>
      <form onSubmit={handlePublish}>
        <div className="mb-6 grid grid-cols-3 gap-2">
          {postTypes.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" onClick={() => { setType(key); if (key !== 'video') setIsReel(false); }} aria-pressed={type === key}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 ${type === key ? 'glass-strong border border-accent-blue/40 text-white' : 'card text-ink-300'}`}>
              <Icon size={20} /> <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>

        <div className="card mb-4 space-y-4 rounded-2xl p-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="post-caption" className="text-sm text-ink-200">Votre publication</label>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { setAiError(''); setShowAiModal(true); }}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-accent-blue/10 transition hover:brightness-110 sm:text-sm">
                  <Sparkles size={15} /> Générer avec l’IA
                </button>
                <button type="button" disabled={publishing} onClick={() => setShowImageModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-accent-blue/25 bg-accent-blue/5 px-3.5 py-2 text-xs font-bold text-accent-blue transition hover:bg-accent-blue/10 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm">
                  <Sparkles size={15} /> Générer une image
                </button>
              </div>
            </div>
            <textarea id="post-caption" required maxLength={2000} value={caption} onChange={event => setCaption(event.target.value)}
              placeholder="Qu’aimeriez-vous partager ?" rows={5} className={`${fieldClass} resize-y`} />
            <span className="mt-1 block text-right text-xs text-ink-400">{caption.length}/2 000</span>
          </div>

          {type !== 'text' && (
            <label className="block text-sm text-ink-200">
              Lien de la {type === 'video' ? 'vidéo' : 'photo'}
              <input required type="text" inputMode="url" value={mediaUrl} onChange={event => setMediaUrl(event.target.value)}
                placeholder="https://… ou importez depuis l’appareil" className={`${fieldClass} mt-2`} />
              <span className="mt-1 block text-xs text-ink-300">Les images générées sont enregistrées dans votre espace après confirmation. Pour un média externe, utilisez un lien HTTPS; pour un fichier local, importez-le ci-dessous.</span>
            </label>
          )}
          {type!=='text'&&<LocalMediaUpload
            kind={type}
            accept={type==='video'?'video/mp4,video/webm':'image/*'}
            disabled={publishing}
            onUploaded={media=>{setMediaUrl(media.url);setPreviewFailed(false);}}
          />}
          {type==='video'&&mediaUrl&&isValidMediaUrl(mediaUrl,'video')&&!previewFailed&&
            <div className="relative overflow-hidden rounded-xl bg-black"><video key={mediaUrl} src={mediaUrl} controls playsInline preload="metadata" onError={()=>setPreviewFailed(true)} className="max-h-80 w-full object-contain" aria-label="Aperçu de la vidéo"/><VideoWatermark username={currentUser?.username} compact className="left-2 top-2"/></div>}
          {type==='image'&&mediaUrl&&isValidMediaUrl(mediaUrl,'image')&&!previewFailed&&
            <img src={mediaUrl} alt="Aperçu de l’image importée" onError={()=>setPreviewFailed(true)} className="max-h-80 w-full rounded-xl bg-ink-900 object-contain"/>}
          {previewFailed&&<p className="rounded-lg border border-accent-orange/20 bg-accent-orange/5 p-3 text-xs text-ink-200" role="status">L’aperçu est indisponible pour ce lien. Vous pouvez quand même enregistrer la publication.</p>}
          {type === 'video' && <label className="flex items-start gap-3 rounded-xl border border-accent-blue/15 bg-accent-blue/[.035] p-3 text-xs text-ink-200">
            <input type="checkbox" checked={isReel} onChange={event => setIsReel(event.target.checked)} className="mt-0.5 accent-blue-500" />
            <span><strong className="block text-white">Classer cette vidéo comme Reel</strong>Le Reel restera un format vidéo distinct dans les publications du profil.</span>
          </label>}

          <label className="block text-sm text-ink-200">
            <span className="mb-2 flex items-center gap-2"><Hash size={15} className="text-accent-blue" /> Hashtags</span>
            <input value={hashtags} onChange={event => setHashtags(event.target.value)} placeholder="mode, créateur, tech"
              className={fieldClass} />
          </label>

          <label className="block text-sm text-ink-200">
            Catégorie
            <select value={category} onChange={event => setCategory(event.target.value)} className={`${fieldClass} mt-2`}>
              <option value="">Aucune</option>
              {categories.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>

          <label className="block text-sm text-ink-200">
            <span className="mb-2 flex items-center gap-2"><MapPin size={15} className="text-accent-blue" /> Localisation (facultatif)</span>
            <input value={location} onChange={event => setLocation(event.target.value)} maxLength={120} className={fieldClass} />
          </label>

          {type === 'video' && (
            <label className="block text-sm text-ink-200">
              <span className="mb-2 flex items-center gap-2"><Music2 size={15} className="text-accent-pink" /> Musique (facultatif)</span>
              <input value={music} onChange={event => setMusic(event.target.value)} maxLength={160} className={fieldClass} />
            </label>
          )}

          <label className="block text-sm text-ink-200">Qui peut voir cette publication ?
            <select value={visibility} onChange={event=>setVisibility(event.target.value as typeof visibility)} className={`${fieldClass} mt-2`}>
              <option value="public">Tout le monde</option>
              <option value="followers">Mes abonnés</option>
              {import.meta.env.DEV&&<option value="subscribers">Abonnés payants · simulation 29 $/mois</option>}
              <option value="private">Privé · moi uniquement</option>
            </select>
          </label>
        </div>

        {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => navigate('home')} className="rounded-2xl glass px-6 py-3.5 font-semibold text-ink-100">Annuler</button>
          <button type="button" onClick={()=>void savePost('draft')} disabled={publishing || !caption.trim()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-nexora-500/20 px-4 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none">
            <FileText size={16}/>{publishing ? 'Enregistrement…' : 'Enregistrer en brouillon'}
          </button>
          <button type="submit" disabled={publishing || !caption.trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-accent py-3.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
            <Sparkles size={18} /> {publishing ? 'Enregistrement…' : 'Publier'}
          </button>
        </div>
      </form>
      {showAiModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onMouseDown={event => { if (event.target === event.currentTarget && !generating) setShowAiModal(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="generate-post-title"
            className="w-full max-w-lg rounded-3xl border border-nexora-500/20 bg-ink-950 p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="generate-post-title" className="flex items-center gap-2 text-lg font-bold text-white"><Sparkles size={19} className="text-accent-blue" /> Générer une publication</h2>
                <p className="mt-1 text-sm text-ink-300">Décrivez votre idée en une ou deux phrases.</p>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} disabled={generating} aria-label="Fermer"
                className="rounded-lg p-2 text-ink-300 hover:bg-ink-800 hover:text-white disabled:opacity-50"><X size={18} /></button>
            </div>
            <label htmlFor="post-idea" className="mt-5 block text-sm text-ink-200">Votre idée</label>
            <textarea id="post-idea" autoFocus maxLength={500} value={idea} onChange={event => setIdea(event.target.value)}
              placeholder="Ex. Je lance une nouvelle collection de vêtements inspirée des tissus locaux…"
              rows={4} className={`${fieldClass} mt-2 resize-y`} />
            <div className="mt-1 flex justify-between text-xs text-ink-400"><span>500 caractères maximum</span><span>{idea.length}/500</span></div>
            {aiError && <p role="alert" className="mt-3 rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-200">{aiError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setShowAiModal(false)} disabled={generating}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-ink-100 disabled:opacity-50">Annuler</button>
              <button type="button" onClick={() => void handleGeneratePost()} disabled={generating || idea.trim().length < 3}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                {generating ? <><LoaderCircle size={16} className="animate-spin" /> Génération…</> : <><Sparkles size={16} /> Générer le texte</>}
              </button>
            </div>
          </section>
        </div>
      )}
      {showImageModal && (
        <GeneratePostImageModal
          hasExistingMedia={Boolean(mediaUrl)}
          type={type}
          onClose={() => setShowImageModal(false)}
          onUseImage={async (image, signal) => {
            const uploaded = await uploadGeneratedPostImage(image, signal);
            setType('image');
            setMediaUrl(uploaded.url);
            setPreviewFailed(false);
            showToast('Image ajoutée à votre brouillon. Relisez et modifiez votre publication avant de l’enregistrer.', 'success');
          }}
        />
      )}
    </div>
  );
}
