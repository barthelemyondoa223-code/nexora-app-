import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { products, categories } from '@/data';
import { Video, Image, FileText, ShoppingBag, Megaphone, Hash, DollarSign, Check, Sparkles, MapPin, Music2, Upload, Tag } from 'lucide-react';

type PubType = 'video' | 'photo' | 'text' | 'product' | 'ad';

export default function Publish() {
  const { navigate, showToast } = useApp();
  const [type, setType] = useState<PubType>('video');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [published, setPublished] = useState(false);

  const handlePublish = () => {
    if (!caption.trim()) {
      showToast('Ajoutez une description', 'error');
      return;
    }
    setPublished(true);
    setTimeout(() => {
      setPublished(false);
      navigate('home');
      showToast('Publication réussie!');
    }, 1800);
  };

  const pubTypes: { key: PubType; label: string; icon: typeof Video; color: string }[] = [
    { key: 'video', label: 'Vidéo courte', icon: Video, color: 'from-accent-pink to-accent-purple' },
    { key: 'photo', label: 'Photo', icon: Image, color: 'from-accent-blue to-nexora-500' },
    { key: 'text', label: 'Texte', icon: FileText, color: 'from-accent-green to-accent-blue' },
    { key: 'product', label: 'Produit', icon: ShoppingBag, color: 'from-accent-orange to-accent-pink' },
    { key: 'ad', label: 'Publicité', icon: Megaphone, color: 'from-nexora-500 to-accent-purple' },
  ];

  if (published) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-accent-green/20 flex items-center justify-center mx-auto mb-4 animate-bounce-sm">
          <Check size={40} className="text-accent-green" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Publication en cours...</h1>
        <p className="text-ink-200">Votre contenu sera bientôt visible par la communauté</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <h1 className="text-2xl font-display font-bold text-gradient mb-6">Créer une publication</h1>

      <div className="grid grid-cols-5 gap-2 mb-6">
        {pubTypes.map((t) => {
          const Icon = t.icon;
          const active = type === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setType(t.key)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl transition-all ${
                active ? 'glass-strong border border-accent-blue/40' : 'card hover:border-nexora-500/30'
              }`}
            >
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${t.color} flex items-center justify-center ${active ? 'glow-blue' : ''}`}>
                <Icon size={18} className="text-white" />
              </div>
              <span className={`text-[9px] font-medium text-center ${active ? 'text-white' : 'text-ink-300'}`}>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="card rounded-2xl p-6 mb-4">
        {(type === 'video' || type === 'photo' || type === 'ad') && (
          <div className="mb-5">
            <div className={`relative rounded-2xl border-2 border-dashed border-nexora-500/30 hover:border-accent-blue/40 transition-colors cursor-pointer overflow-hidden ${type === 'video' ? 'aspect-[9/16] max-w-[200px] mx-auto' : 'aspect-video'}`}>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
                <div className="w-12 h-12 rounded-full bg-gradient-accent flex items-center justify-center">
                  <Upload size={22} className="text-white" />
                </div>
                <p className="text-sm text-white font-medium">
                  {type === 'video' ? 'Importer une vidéo' : 'Importer une image'}
                </p>
                <p className="text-xs text-ink-300 text-center">
                  {type === 'video' ? 'MP4, MOV — max 100MB' : 'JPG, PNG — max 10MB'}
                </p>
              </div>
            </div>
          </div>
        )}

        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={type === 'product' ? 'Décrivez votre produit...' : type === 'ad' ? 'Texte de votre publicité...' : 'Écrivez une description...'}
          rows={3}
          className="w-full bg-ink-800/60 rounded-2xl p-4 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40 resize-none mb-3"
        />

        <div className="space-y-3">
          <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
            <Hash size={16} className="text-accent-blue" />
            <input
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="Hashtags (mode, tech, beauté...)"
              className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-300 outline-none"
            />
          </div>

          <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
            <Tag size={16} className="text-accent-purple" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex-1 bg-transparent text-sm text-white outline-none cursor-pointer"
            >
              <option value="" className="bg-ink-850">Catégorie (optionnel)</option>
              {categories.map((c) => <option key={c} value={c} className="bg-ink-850">{c}</option>)}
            </select>
          </div>

          {(type === 'product' || type === 'ad') && (
            <>
              <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
                <DollarSign size={16} className="text-accent-green" />
                <input
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Prix ($)"
                  type="number"
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-300 outline-none"
                />
              </div>

              <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
                <ShoppingBag size={16} className="text-accent-orange" />
                <select className="flex-1 bg-transparent text-sm text-white outline-none cursor-pointer">
                  <option value="" className="bg-ink-850">Lier à un produit de ma boutique</option>
                  {products.slice(0, 6).map((p) => (
                    <option key={p.id} value={p.id} className="bg-ink-850">{p.name}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
            <Music2 size={16} className="text-accent-pink" />
            <input
              placeholder="Musique (optionnel)"
              className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-300 outline-none"
            />
          </div>

          <div className="flex items-center gap-2 bg-ink-800/60 rounded-xl px-4 py-3 border border-nexora-500/10">
            <MapPin size={16} className="text-accent-blue" />
            <input
              placeholder="Localisation (optionnel)"
              className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-300 outline-none"
            />
          </div>
        </div>

        {type === 'ad' && (
          <div className="glass rounded-xl p-3 mt-4 flex items-start gap-2">
            <Megaphone size={14} className="text-accent-orange mt-0.5 shrink-0" />
            <p className="text-xs text-ink-200">
              <strong className="text-accent-orange">Publicité commerciale:</strong> Votre publication sera promue auprès de votre audience cible. Budget minimum: $7.99.
            </p>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => navigate('home')}
          className="px-6 py-3.5 rounded-2xl glass text-ink-100 font-semibold hover:bg-ink-700/60"
        >
          Annuler
        </button>
        <button
          onClick={handlePublish}
          className="flex-1 bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl transition-all hover:scale-[1.01] glow-blue flex items-center justify-center gap-2"
        >
          <Sparkles size={18} /> Publier
        </button>
      </div>
    </div>
  );
}
