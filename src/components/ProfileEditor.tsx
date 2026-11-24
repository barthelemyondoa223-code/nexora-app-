import { useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { countries } from '@/data';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import type { ProfileLink } from '@/lib/socialApi';
import { Plus, X } from 'lucide-react';

export default function ProfileEditor({ onClose }: { onClose: () => void }) {
  const { currentUser, updateProfile, showToast } = useApp();
  const [username, setUsername] = useState(currentUser?.username || '');
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [countryCode, setCountryCode] = useState(currentUser?.countryCode || '');
  const [bannerUrl, setBannerUrl] = useState(currentUser?.bannerUrl || '');
  const [creatorCategory, setCreatorCategory] = useState(currentUser?.creatorCategory || '');
  const [profileLinks, setProfileLinks] = useState<ProfileLink[]>(currentUser?.profileLinks || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateProfile({
        username, displayName, bio, countryCode: countryCode || null,
        bannerUrl: bannerUrl.trim() || null,
        creatorCategory: creatorCategory.trim() || null,
        profileLinks: profileLinks.filter(link=>link.label.trim()&&link.url.trim()),
      });
      showToast('Profil enregistré');
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-xl border border-nexora-500/20 bg-ink-900 px-3 py-2 text-white';
  return (
    <section className="card mb-6 rounded-2xl p-5" aria-labelledby="profile-editor-title">
      <h2 id="profile-editor-title" className="mb-4 font-semibold text-white">Informations personnelles</h2>
      <form onSubmit={save} className="space-y-4">
        <label className="block text-sm text-ink-200">
          Nom affiché
          <input required maxLength={80} value={displayName} onChange={event => setDisplayName(event.target.value)} className={inputClass} autoComplete="name" />
        </label>
        <label className="block text-sm text-ink-200">
          Nom d’utilisateur
          <input required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_]{3,32}" value={username} onChange={event => setUsername(event.target.value)} className={inputClass} autoComplete="username" />
          <span className="mt-1 block text-xs text-ink-300">3 à 32 lettres, chiffres ou tirets bas.</span>
        </label>
        <label className="block text-sm text-ink-200">
          Biographie
          <textarea maxLength={500} value={bio} onChange={event => setBio(event.target.value)} className={inputClass} rows={3} />
        </label>
        <label className="block text-sm text-ink-200">
          Catégorie créateur
          <input maxLength={64} value={creatorCategory} onChange={event=>setCreatorCategory(event.target.value)} placeholder="Ex. Beauté, musique, culture" className={inputClass}/>
        </label>
        <div>
          <label htmlFor="profile-banner-url" className="block text-sm text-ink-200">Bannière de profil</label>
          <input id="profile-banner-url" type="url" inputMode="url" value={bannerUrl.startsWith('/uploads/')?'':bannerUrl} onChange={event=>setBannerUrl(event.target.value)} placeholder="https://…" className={inputClass}/>
          <div className="mt-2"><LocalMediaUpload kind="image" accept="image/jpeg,image/png,image/webp,image/avif" onUploaded={media=>setBannerUrl(media.url)}/></div>
          {bannerUrl.startsWith('/uploads/')&&<div className="mt-1 flex items-center gap-2 text-xs text-accent-green"><span>Bannière importée</span><button type="button" onClick={()=>setBannerUrl('')} aria-label="Retirer l’image de bannière"><X size={13}/></button></div>}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm text-ink-200">Liens publics</legend>
          {profileLinks.map((link,index)=><div key={index} className="grid grid-cols-[minmax(5rem,0.38fr)_minmax(0,1fr)_2rem] gap-2">
            <input aria-label={`Nom du lien ${index+1}`} maxLength={24} value={link.label} onChange={event=>setProfileLinks(items=>items.map((item,itemIndex)=>itemIndex===index?{...item,label:event.target.value}:item))} placeholder="Site" className={inputClass}/>
            <input aria-label={`URL du lien ${index+1}`} type="url" inputMode="url" maxLength={500} value={link.url} onChange={event=>setProfileLinks(items=>items.map((item,itemIndex)=>itemIndex===index?{...item,url:event.target.value}:item))} placeholder="https://…" className={inputClass}/>
            <button type="button" onClick={()=>setProfileLinks(items=>items.filter((_,itemIndex)=>itemIndex!==index))} aria-label={`Supprimer le lien ${index+1}`} className="mt-1 flex h-9 items-center justify-center rounded-lg text-ink-300 hover:text-white"><X size={15}/></button>
          </div>)}
          {profileLinks.length<4&&<button type="button" onClick={()=>setProfileLinks(items=>[...items,{label:'',url:''}])} className="inline-flex items-center gap-1 text-xs text-accent-blue"><Plus size={14}/>Ajouter un lien</button>}
        </fieldset>
        <label className="block text-sm text-ink-200">
          Pays
          <select value={countryCode} onChange={event => setCountryCode(event.target.value)} className={inputClass}>
            <option value="">Non renseigné</option>
            {countries.map(country => <option key={country.code} value={country.code}>{country.nameFr}</option>)}
          </select>
        </label>
        <p className="text-xs text-ink-300">Les informations de connexion se modifient dans « Sécurité & mot de passe ».</p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex gap-3">
          <button type="submit" disabled={saving} className="rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-nexora-500/20 px-4 py-2 text-sm text-ink-100">Annuler</button>
        </div>
      </form>
    </section>
  );
}
