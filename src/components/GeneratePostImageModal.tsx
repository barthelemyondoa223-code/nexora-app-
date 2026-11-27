import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, Image as ImageIcon, LoaderCircle, Sparkles, X } from 'lucide-react';
import { createLocalGradientImage, generatePostImage, type GeneratedPostImage } from '@/lib/aiImageApi';

interface Props {
  hasExistingMedia: boolean;
  type: 'video' | 'image' | 'text';
  onClose: () => void;
  onUseImage: (image: GeneratedPostImage, signal: AbortSignal) => Promise<void>;
}

export default function GeneratePostImageModal({ hasExistingMedia, type, onClose, onUseImage }: Props) {
  const [prompt, setPrompt] = useState('');
  const [generated, setGenerated] = useState<GeneratedPostImage | null>(null);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef(onClose);
  const useImageRef = useRef(onUseImage);
  const busyRef = useRef(false);
  const generationController = useRef<AbortController | null>(null);
  const busy = generating || imageLoading || uploading;
  busyRef.current = busy;
  closeRef.current = onClose;
  useImageRef.current = onUseImage;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    promptRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled),textarea:not(:disabled)',
        ));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      generationController.current?.abort();
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    if (!generated || !imageLoading) return;
    const timeout = window.setTimeout(() => {
      setImageLoading(false);
      setImageReady(false);
      setGenerated(null);
      setError('Le chargement de l’aperçu a expiré. Relancez la génération.');
    }, 120_000);
    return () => window.clearTimeout(timeout);
  }, [generated, imageLoading]);

  function close() {
    generationController.current?.abort();
    closeRef.current();
  }

  async function generate() {
    if (busyRef.current) return;
    const trimmed = prompt.trim();
    if (trimmed.length < 3 || trimmed.length > 1000) {
      setError('Décrivez l’image en 3 à 1 000 caractères.');
      return;
    }
    busyRef.current = true;
    setGenerating(true);
    setGenerated(null);
    setImageReady(false);
    setError('');
    const controller = new AbortController();
    generationController.current = controller;
    try {
      const result = await generatePostImage(trimmed, controller.signal);
      if (!controller.signal.aborted) {
        setImageLoading(true);
        setGenerated(result);
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'La génération n’a pas abouti. Vérifiez votre connexion puis réessayez.');
      }
    } finally {
      if (generationController.current === controller) generationController.current = null;
      if (!controller.signal.aborted) {
        busyRef.current = false;
        setGenerating(false);
      }
    }
  }

  async function attachImage() {
    if (busyRef.current || !generated || !imageReady) return;
    busyRef.current = true;
    setUploading(true);
    setError('');
    const controller = new AbortController();
    generationController.current = controller;
    try {
      await useImageRef.current(generated, controller.signal);
      if (!controller.signal.aborted) closeRef.current();
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : 'L’image générée n’a pas pu être enregistrée. Réessayez.');
      }
    } finally {
      if (generationController.current === controller) generationController.current = null;
      if (!controller.signal.aborted) {
        busyRef.current = false;
        setUploading(false);
      }
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#03060d]/85 p-3 backdrop-blur-md sm:p-5"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) close(); }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="generate-image-title"
        aria-describedby="generate-image-description"
        aria-busy={busy}
        className="post-image-dialog flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-[1.75rem] border border-accent-blue/15 bg-ink-900 shadow-2xl sm:max-h-[90dvh]"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 p-5">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.2em] text-accent-blue">Atelier NEXORA · création assistée</p>
            <h2 id="generate-image-title" className="mt-2 flex items-center gap-2 font-display text-xl font-semibold text-white">
              <Sparkles size={19} className="text-accent-blue" /> Générer une image
            </h2>
            <p id="generate-image-description" className="mt-1 max-w-md text-sm leading-5 text-ink-300">
              Décrivez l’image que vous souhaitez créer. Rien ne sera ajouté sans votre confirmation.
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Fermer" className="rounded-full border border-white/10 p-2 text-ink-200 transition hover:bg-white/5 hover:text-white">
            <X size={17} />
          </button>
        </header>

        <div className="post-image-dialog-content min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          <label htmlFor="post-image-prompt" className="block text-xs font-medium text-ink-200">Votre description</label>
          <textarea
            ref={promptRef}
            id="post-image-prompt"
            value={prompt}
            maxLength={1000}
            disabled={busy}
            onChange={event => { setPrompt(event.target.value); setGenerated(null); setError(''); }}
            placeholder="Ex. Une composition éditoriale lumineuse pour annoncer une collection de céramiques artisanales…"
            rows={4}
            className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-ink-800 px-3.5 py-3 text-sm leading-6 text-white outline-none placeholder:text-ink-400 focus:border-accent-blue/45 disabled:opacity-60"
          />
          <div className="mt-1 flex justify-between text-[11px] text-ink-400">
            <span>3 caractères minimum · 1 000 maximum</span><span>{prompt.length}/1 000</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-ink-400">Gemini d’abord, puis Openverse sans clé (images CC0 ou domaine public). Si la recherche échoue, Pixabay peut être activé avec PIXABAY_API_KEY; le visuel local reste le dernier recours.</p>

          {hasExistingMedia && (
            <div className="mt-4 flex gap-3 rounded-xl border border-accent-orange/20 bg-accent-orange/5 p-3.5 text-xs leading-5 text-ink-200">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-accent-orange" />
              <p>
                {type === 'video'
                  ? 'Confirmer remplacera votre vidéo par cette image et changera le type de publication en Photo.'
                  : 'Confirmer remplacera le média actuellement associé à cette publication.'}
              </p>
            </div>
          )}
          {!hasExistingMedia && type === 'video' && (
            <p className="mt-3 rounded-xl border border-accent-orange/20 bg-accent-orange/5 px-3.5 py-3 text-xs leading-5 text-ink-200">
              Confirmer ajoutera cette image et changera le type de publication en Photo.
            </p>
          )}

          {busy && (
            <div className="mt-5 flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-accent-blue/15 bg-ink-800/70 text-center" role="status" aria-live="polite">
              <LoaderCircle size={24} className="animate-spin text-accent-blue" />
              <div><p className="text-sm font-semibold text-white">{uploading ? 'Enregistrement de votre image…' : 'Génération de votre image en cours...'}</p><p className="mt-1 text-xs text-ink-300">Cela peut prendre quelques instants.</p></div>
            </div>
          )}

          {!generating && generated && (
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-ink-800">
              <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-2.5 text-xs font-medium text-ink-200">
                <ImageIcon size={14} className="text-accent-blue" />
                {generated.provider === 'gemini-image'
                  ? 'Aperçu Gemini · non ajouté'
                  : `${generated.fallbackLabel || 'Visuel de secours'} · non ajouté`}
              </div>
              <div className="flex max-h-[38dvh] min-h-36 items-center justify-center bg-[#080d18] p-2">
                <img key={generated.imageDataUrl.slice(0, 64)} src={generated.imageDataUrl}
                  alt="Aperçu du visuel généré ou de secours"
                  onLoad={() => { setImageLoading(false); setImageReady(true); setError(''); }}
                  onError={() => {
                    if (generated.provider === 'css-gradient') {
                      setImageLoading(false);
                      setImageReady(false);
                      setGenerated(null);
                      setError('Le visuel de secours ne peut pas être affiché dans ce navigateur.');
                      return;
                    }
                    try {
                      setImageLoading(true);
                      setImageReady(false);
                      setGenerated(createLocalGradientImage(prompt));
                      setError('');
                    } catch {
                      setImageLoading(false);
                      setImageReady(false);
                      setGenerated(null);
                      setError('Le visuel de secours ne peut pas être affiché dans ce navigateur.');
                    }
                  }}
                  className={`max-h-[34dvh] max-w-full rounded-lg object-contain ${imageReady ? '' : 'invisible'}`} />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm leading-5 text-red-200">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />{error}
            </p>
          )}
        </div>

        <footer className="shrink-0 border-t border-white/10 bg-ink-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="post-image-dialog-actions flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={close} className="rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-ink-200 transition hover:bg-white/5">
              Annuler
            </button>
            {generated ? (
              <>
                <button type="button" onClick={() => void generate()} disabled={busy || prompt.trim().length < 3} className="inline-flex items-center justify-center gap-2 rounded-xl border border-accent-blue/25 px-4 py-3 text-sm font-semibold text-accent-blue transition hover:bg-accent-blue/10 disabled:cursor-not-allowed disabled:opacity-50">
                  {generating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  Générer une autre image
                </button>
                <button type="button" onClick={attachImage} disabled={busy || !imageReady} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-4 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                  {imageLoading || uploading ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}
                  {uploading ? 'Enregistrement…' : imageLoading ? 'Chargement de l’image…' : 'Confirmer et ajouter'}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => void generate()} disabled={busy || prompt.trim().length < 3} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-4 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                {generating ? <><LoaderCircle size={16} className="animate-spin" /> Génération…</> : <><Sparkles size={16} /> Générer l’image</>}
              </button>
            )}
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
