import { useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { countries } from '@/data';

export default function ProfileEditor({ onClose }: { onClose: () => void }) {
  const { currentUser, updateProfile, showToast } = useApp();
  const [username, setUsername] = useState(currentUser?.username || '');
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [countryCode, setCountryCode] = useState(currentUser?.countryCode || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateProfile({ username, displayName, bio, countryCode: countryCode || null });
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
