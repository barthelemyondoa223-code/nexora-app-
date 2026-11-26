import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image as ImageIcon, Link2, LoaderCircle, Upload, Video, X } from 'lucide-react';
import { uploadHighlightFile } from '@/lib/highlightUpload';
import type { SocialPost } from '@/lib/socialApi';
import type { UploadedMedia } from '@/components/LocalMediaUpload';

export type HighlightInput = { postId: string; title: string } | { mediaUrl: string; mediaType: 'image' | 'video'; title: string };
interface Props { posts: SocialPost[]; saving: boolean; serverError?: string; onClose: () => void; onSave: (input: HighlightInput) => Promise<void> }

export default function ProfileHighlightModal({ posts, saving, serverError, onClose, onSave }: Props) {
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState(0);
  const busy = saving || uploading || publishing;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<'upload' | 'post'>('upload');
  const [uploadKind, setUploadKind] = useState<'image' | 'video'>('image');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploaded, setUploaded] = useState<UploadedMedia | null>(null);
  const [postId, setPostId] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const uploadController = useRef<AbortController | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLElement>('input:not([type=file])')?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) { event.preventDefault(); closeRef.current(); }
      if (event.key === 'Tab' && dialogRef.current) {
        const elements = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)'));
        const first = elements[0], last = elements[elements.length - 1];
        if (!first) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = overflow;
      uploadController.current?.abort();
      previous?.focus();
    };
  }, []);

  function selectFile(selected: File) {
    setError('');
    const allowed = uploadKind === 'image'
      ? ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
      : ['video/mp4', 'video/webm'];
    if (!allowed.includes(selected.type)) { setError('Choisissez un fichier au format indiqué.'); return; }
    if (!selected.size || selected.size > (uploadKind === 'image' ? 15 : 100) * 1024 * 1024) {
      setError(uploadKind === 'image' ? 'Choisissez une image de 15 Mo maximum.' : 'Choisissez une vidéo de 100 Mo maximum.');
      return;
    }
    setUploaded(null);
    setFile(selected);
  }

  async function submit() {
    if (busyRef.current) return;
    if (!title.trim()) { setError('Donnez un nom à ce temps fort.'); return; }
    if (source === 'upload' && !file) { setError('Sélectionnez une image ou une vidéo courte.'); return; }
    if (source === 'post' && !postId) { setError('Choisissez une publication publique.'); return; }
    setError('');
    busyRef.current = true;
    setPublishing(true);
    try {
      if (source === 'post') {
        await onSave({ postId, title: title.trim() });
      } else if (file) {
        let media = uploaded;
        if (!media) {
          const controller = new AbortController();
          uploadController.current = controller;
          setUploading(true);
          setProgress(0);
          try {
            media = await uploadHighlightFile(file, setProgress, controller.signal);
            setUploaded(media);
          } finally {
            setUploading(false);
            uploadController.current = null;
          }
        }
        await onSave({ mediaUrl: media.url, mediaType: uploadKind, title: title.trim() });
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Publication impossible. Réessayez.');
    } finally {
      setPublishing(false);
      busyRef.current = false;
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#03060d]/85 p-3 backdrop-blur-md sm:p-5" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="highlight-dialog-title" className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-[1.75rem] border border-accent-blue/15 bg-ink-900 shadow-2xl sm:max-h-[90dvh]">
        <form className="flex min-h-0 flex-col" onSubmit={event => { event.preventDefault(); void submit(); }}>
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5">
            <div><p className="text-[9px] font-bold uppercase tracking-[.2em] text-accent-blue">Votre profil · collection publique</p><h2 id="highlight-dialog-title" className="mt-2 font-display text-xl font-semibold text-white">Ajouter un temps fort</h2></div>
            <button type="button" disabled={busy} onClick={onClose} aria-label="Fermer" className="rounded-full border border-white/10 p-2 text-ink-200 disabled:opacity-50"><X size={17} /></button>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-5">
            <label className="block text-xs font-medium text-ink-200">Nom du temps fort
              <input value={title} disabled={busy} onChange={event => { setTitle(event.target.value); setError(''); }} maxLength={32} placeholder="Ex. Coulisses, Escapades…" className="mt-2 w-full rounded-xl border border-white/10 bg-ink-800 px-3.5 py-3 text-sm text-white outline-none focus:border-accent-blue/45" />
            </label>
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-ink-800 p-1">
              <button type="button" disabled={busy} onClick={() => setSource('upload')} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs ${source === 'upload' ? 'bg-accent-blue/10 text-accent-blue' : 'text-ink-300'}`}><ImageIcon size={14} />Importer un média</button>
              <button type="button" disabled={busy} onClick={() => setSource('post')} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs ${source === 'post' ? 'bg-accent-blue/10 text-accent-blue' : 'text-ink-300'}`}><Link2 size={14} />Publication publique</button>
            </div>
            {source === 'upload' ? <div className="mt-4 rounded-2xl border border-dashed border-accent-blue/20 bg-accent-blue/[.025] p-4">
              <div className="mb-4 flex gap-2">
                {(['image', 'video'] as const).map(kind => <button key={kind} type="button" disabled={busy} onClick={() => { setUploadKind(kind); setFile(null); setUploaded(null); setError(''); }} className={`rounded-lg px-3 py-2 text-xs ${uploadKind === kind ? 'bg-white/10 text-white' : 'text-ink-400'}`}>{kind === 'image' ? 'Image' : 'Vidéo'}</button>)}
              </div>
              {previewUrl ? <div className="mb-4 overflow-hidden rounded-xl border border-white/10 bg-black">
                {uploadKind === 'video'
                  ? <video key={previewUrl} src={previewUrl} controls playsInline preload="metadata" onLoadedMetadata={event => { if (event.currentTarget.duration > 60) setError('Choisissez une vidéo de 60 secondes maximum.'); }} className="max-h-[28dvh] w-full object-contain" />
                  : <img src={previewUrl} alt="Aperçu du temps fort" className="max-h-[28dvh] w-full object-contain" />}
              </div> : <div className="mb-4 flex h-24 items-center justify-center gap-3 rounded-xl bg-ink-800 text-ink-400"><ImageIcon size={20} /><Video size={20} /></div>}
              <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-accent-blue/30 px-3 py-3 text-xs font-semibold text-white ${busy ? 'pointer-events-none opacity-50' : ''}`}>
                <Upload size={15} className="text-accent-blue" />{file ? 'Changer le fichier' : 'Choisir un fichier'}
                <input type="file" aria-label="Choisir le média du temps fort" disabled={busy} accept={uploadKind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif,image/avif' : 'video/mp4,video/webm'} className="sr-only" onChange={event => { const selected = event.currentTarget.files?.[0]; if (selected) selectFile(selected); event.currentTarget.value = ''; }} />
              </label>
              {file && <p className="mt-2 break-all text-xs text-accent-blue" role="status">Sélectionné : {file.name}</p>}
              <p className="mt-3 text-[10px] leading-4 text-ink-400">Images : 15 Mo max. Vidéos MP4/WebM : 100 Mo et 60 secondes max. Le fichier sera envoyé uniquement à la publication. Ce temps fort sera public.</p>
            </div> : <label className="mt-4 block text-xs text-ink-200">Choisir une publication publique
              <select value={postId} disabled={busy} onChange={event => { setPostId(event.target.value); setError(''); }} className="mt-2 w-full rounded-xl border border-white/10 bg-ink-800 px-3 py-3 text-sm text-white">
                <option value="">Sélectionner une publication</option>{posts.map(post => <option key={post.id} value={post.id}>{post.caption.slice(0,72) || 'Publication sans légende'}</option>)}
              </select>
              {!posts.length && <p className="mt-2 text-ink-400">Aucune publication publique disponible. Vous pouvez importer un média indépendant.</p>}
            </label>}
          </div>
          <footer className="shrink-0 border-t border-white/10 bg-ink-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {(error || serverError) && <p role="alert" className="mb-3 max-h-16 overflow-y-auto rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-200">{error || serverError}</p>}
            {uploading && <p role="status" className="mb-2 text-xs text-accent-blue">Envoi du média : {progress}%</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border border-white/10 px-4 py-3 text-sm text-ink-200 disabled:opacity-50">Annuler</button>
              <button type="submit" disabled={busy} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-blue px-3 py-3 text-sm font-bold text-white disabled:opacity-50">
                {busy && <LoaderCircle size={16} className="animate-spin" />}{uploading ? `Envoi… ${progress}%` : busy ? 'Enregistrement…' : 'Publier le temps fort'}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
