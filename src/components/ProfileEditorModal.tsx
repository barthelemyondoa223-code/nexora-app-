import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import LocalMediaUpload from '@/components/LocalMediaUpload';
import { Camera, Check, LoaderCircle, Pencil, X } from 'lucide-react';

interface Props {
  mode: 'bio' | 'banner';
  initialBio: string;
  initialBannerUrl?: string | null;
  onClose: () => void;
  onSaved: (value: string) => void;
}

export default function ProfileEditorModal({ mode, initialBio, initialBannerUrl, onClose, onSaved }: Props) {
  const { updateProfile, showToast } = useApp();
  const [bio, setBio] = useState(initialBio);
  const [bannerUrl, setBannerUrl] = useState(initialBannerUrl || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving && !uploading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving, uploading]);

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setError('');
    try {
      if (mode === 'bio') {
        const value = bio.trim();
        await updateProfile({ bio: value });
        onSaved(value);
        showToast('Biographie mise à jour.');
      } else {
        if (!bannerUrl) {
          setError('Importez une image avant de l’enregistrer.');
          return;
        }
        await updateProfile({ bannerUrl });
        onSaved(bannerUrl);
        showToast('Bannière mise à jour.');
      }
      window.dispatchEvent(new Event('nexora:profile-updated'));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Enregistrement impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  }

  const title = mode === 'bio' ? 'Modifier la biographie' : 'Modifier la bannière';

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-[#02040a]/80 p-2 backdrop-blur-md sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !saving && !uploading) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-editor-title"
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[1.75rem] border border-accent-blue/15 bg-[#0b1020] p-5 shadow-[0_28px_100px_-35px_rgba(0,212,255,.22)] sm:rounded-[1.75rem] sm:p-7"
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-accent-blue">
              {mode === 'bio' ? <Pencil size={13} /> : <Camera size={13} />} Profil NEXORA
            </p>
            <h2 id="profile-editor-title" className="mt-1 font-display text-xl font-semibold text-white">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-ink-300">
              {mode === 'bio'
                ? 'Votre texte sera enregistré sur votre profil.'
                : 'Importez une image, vérifiez l’aperçu, puis enregistrez.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label="Fermer"
            className="rounded-xl border border-white/10 bg-white/[.04] p-2 text-ink-200 transition hover:text-white disabled:opacity-50"
          >
            <X size={17} />
          </button>
        </header>

        {mode === 'bio' ? (
          <form onSubmit={event => void save(event)}>
            <label htmlFor="profile-bio" className="block text-xs font-medium text-ink-100">Biographie</label>
            <textarea
              id="profile-bio"
              autoFocus
              rows={5}
              maxLength={500}
              value={bio}
              onChange={event => setBio(event.target.value)}
              placeholder="Présentez votre univers et vos créations…"
              className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#070c17] px-3.5 py-3 text-sm leading-6 text-white outline-none placeholder:text-ink-500 focus:border-accent-blue/45"
            />
            <p className="mt-1 text-right text-[10px] text-ink-400">{bio.length}/500</p>
            {error && <p role="alert" className="mt-3 rounded-lg border border-red-400/20 bg-red-400/[.06] p-3 text-xs text-red-200">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-white/10 px-4 py-3 text-sm text-ink-100 disabled:opacity-50">Annuler</button>
              <button type="submit" disabled={saving || bio.trim() === initialBio.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="relative flex aspect-[3.5/1] min-h-28 items-center justify-center overflow-hidden rounded-2xl border border-white/[.08] bg-[#080d19]">
              {bannerUrl ? (
                <img src={bannerUrl} alt="Aperçu de la bannière sélectionnée" className="h-full w-full object-cover" />
              ) : (
                <div className="text-center text-ink-400">
                  <Camera size={22} className="mx-auto" />
                  <p className="mt-2 text-xs">Aucune image sélectionnée</p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
            </div>
            <div className="mt-4 rounded-xl border border-white/[.06] bg-white/[.02] p-3">
              <LocalMediaUpload
                kind="image"
                accept="image/*"
                disabled={saving}
                onUploadingChange={setUploading}
                onUploaded={media => {
                  setBannerUrl(media.url);
                  setError('');
                }}
              />
            </div>
            {error && <p role="alert" className="mt-3 rounded-lg border border-red-400/20 bg-red-400/[.06] p-3 text-xs text-red-200">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} disabled={saving || uploading} className="rounded-xl border border-white/10 px-4 py-3 text-sm text-ink-100 disabled:opacity-50">Annuler</button>
              <button type="button" onClick={() => void save()} disabled={saving || uploading || !bannerUrl || bannerUrl === initialBannerUrl} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} {saving ? 'Enregistrement…' : 'Enregistrer la bannière'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
