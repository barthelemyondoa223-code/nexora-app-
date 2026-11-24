import { useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { categories } from '@/data';
import { createPost } from '@/lib/socialApi';
import { Video, Image as ImageIcon, FileText, Hash, MapPin, Music2, Sparkles, Clapperboard } from 'lucide-react';

type PostType = 'video' | 'image' | 'text';

const postTypes: { key: PostType; label: string; icon: typeof Video }[] = [
  { key: 'video', label: 'Vidéo', icon: Video },
  { key: 'image', label: 'Photo', icon: ImageIcon },
  { key: 'text', label: 'Texte', icon: FileText },
];

export default function Publish() {
  const { navigate, showToast } = useApp();
  const [type, setType] = useState<PostType>('text');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [category, setCategory] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [location, setLocation] = useState('');
  const [music, setMusic] = useState('');
  const [visibility,setVisibility]=useState<'public'|'followers'|'private'>('public');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  async function savePost(status:'published'|'draft') {
    setError('');
    if(!caption.trim()){setError('Ajoutez un texte avant d’enregistrer.');return;}
    if(type!=='text'){
      try {
        const url=new URL(mediaUrl);
        if(url.protocol!=='https:'||url.username||url.password)throw new Error();
      }catch{setError('Ajoutez un lien HTTPS public valide pour le média.');return;}
    }
    setPublishing(true);
    try {
      await createPost({
        caption,
        type,
        mediaUrl: type === 'text' ? undefined : mediaUrl,
        hashtags: hashtags.split(/[,\s]+/).filter(Boolean),
        category: category || undefined,
        location: location || undefined,
        music: music || undefined,
        status,
        visibility,
      });
      showToast(status==='draft'?'Brouillon enregistré':'Publication enregistrée');
      navigate(status==='draft'?'profile':'home');
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'La publication n’a pas pu être enregistrée.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setPublishing(false);
    }
  }

  function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void savePost('published');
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
            <button key={key} type="button" onClick={() => setType(key)} aria-pressed={type === key}
              className={`flex flex-col items-center gap-2 rounded-2xl p-4 ${type === key ? 'glass-strong border border-accent-blue/40 text-white' : 'card text-ink-300'}`}>
              <Icon size={20} /> <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>

        <div className="card mb-4 space-y-4 rounded-2xl p-5">
          <label className="block text-sm text-ink-200">
            Votre publication
            <textarea required maxLength={2000} value={caption} onChange={event => setCaption(event.target.value)}
              placeholder="Qu’aimeriez-vous partager ?" rows={5} className={`${fieldClass} mt-2 resize-y`} />
            <span className="mt-1 block text-right text-xs text-ink-400">{caption.length}/2 000</span>
          </label>

          {type !== 'text' && (
            <label className="block text-sm text-ink-200">
              Lien public de la {type === 'video' ? 'vidéo' : 'photo'}
              <input required type="url" value={mediaUrl} onChange={event => setMediaUrl(event.target.value)}
                placeholder="https://…" className={`${fieldClass} mt-2`} />
              <span className="mt-1 block text-xs text-ink-300">Le média doit être accessible par un lien HTTPS public.</span>
            </label>
          )}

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
    </div>
  );
}
