import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle, ArrowLeft, Check, Clapperboard, Film, LoaderCircle, Play, Sparkles, X,
} from 'lucide-react';
import {
  type AiVideoDuration, type AiVideoPlatform, type AiVideoScript, type AiVideoTone,
} from '@/lib/aiVideoScriptsApi';

interface Props {
  open: boolean;
  onClose: () => void;
  onGenerate: (input: {
    topic: string;
    platform: AiVideoPlatform;
    duration: AiVideoDuration;
    tone: AiVideoTone;
  }) => Promise<AiVideoScript>;
  onRender: (script: AiVideoScript, onProgress: (percent: number) => void) => Promise<Blob>;
  onPublish: (script: AiVideoScript, video: Blob) => Promise<void>;
}

const platforms: { value: AiVideoPlatform; label: string }[] = [
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'instagram', label: 'Instagram' },
];
const durations: { value: AiVideoDuration; label: string }[] = [
  { value: '15s', label: '15 secondes' },
  { value: '30s', label: '30 secondes' },
  { value: '60s', label: '1 minute' },
];
const tones: { value: AiVideoTone; label: string }[] = [
  { value: 'educational', label: 'Éducatif' },
  { value: 'humorous', label: 'Humoristique' },
  { value: 'inspiring', label: 'Inspirant' },
];

const fieldClass = 'mt-2 w-full rounded-xl border border-white/[.09] bg-[#080d19]/90 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-ink-400 focus:border-accent-blue/50 disabled:opacity-50';

export default function AiReelComposer({ open, onClose, onGenerate, onRender, onPublish }: Props) {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<AiVideoPlatform>('tiktok');
  const [duration, setDuration] = useState<AiVideoDuration>('15s');
  const [tone, setTone] = useState<AiVideoTone>('educational');
  const [script, setScript] = useState<AiVideoScript | null>(null);
  const [video, setVideo] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [stage, setStage] = useState<'compose' | 'review'>('compose');
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const topicRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(false);
  const urlRef = useRef('');
  const mountedRef = useRef(true);
  const onGenerateRef = useRef(onGenerate);
  const onRenderRef = useRef(onRender);
  const onPublishRef = useRef(onPublish);
  closeRef.current = onClose;
  onGenerateRef.current = onGenerate;
  onRenderRef.current = onRender;
  onPublishRef.current = onPublish;
  const busy = generating || rendering || publishing;
  busyRef.current = busy;

  function releasePreview() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = '';
    setPreviewUrl('');
    setVideo(null);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
    };
  }, []);

  useEffect(() => {
    if (!open) {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
      setPreviewUrl('');
      setVideo(null);
      setScript(null);
      setStage('compose');
      setError('');
      setProgress(0);
      setGenerating(false);
      setRendering(false);
      setPublishing(false);
      busyRef.current = false;
      return;
    }

    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => topicRef.current?.focus(), 0);

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),video[controls]',
        ));
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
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
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || topic.trim().length < 3) return;
    busyRef.current = true;
    setGenerating(true);
    setError('');
    releasePreview();
    setScript(null);
    try {
      const result = await onGenerateRef.current({ topic: topic.trim(), platform, duration, tone });
      if (!mountedRef.current) return;
      setScript(result);
      setStage('review');
    } catch (failure) {
      if (mountedRef.current) setError(failure instanceof Error ? failure.message : 'Le script n’a pas pu être généré.');
    } finally {
      if (mountedRef.current) {
        setGenerating(false);
        busyRef.current = false;
      }
    }
  }

  async function renderVideo() {
    if (!script || busyRef.current) return;
    busyRef.current = true;
    setRendering(true);
    setProgress(0);
    setError('');
    releasePreview();
    try {
      const rendered = await onRenderRef.current(script, percent => {
        if (mountedRef.current) setProgress(Math.max(0, Math.min(100, Math.round(percent))));
      });
      if (!mountedRef.current) return;
      const nextUrl = URL.createObjectURL(rendered);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = nextUrl;
      setVideo(rendered);
      setPreviewUrl(nextUrl);
      setProgress(100);
    } catch (failure) {
      if (mountedRef.current) setError(failure instanceof Error ? failure.message : 'Le rendu vidéo a échoué. Réessayez.');
    } finally {
      if (mountedRef.current) {
        setRendering(false);
        busyRef.current = false;
      }
    }
  }

  async function publish() {
    if (!script || !video || busyRef.current) return;
    busyRef.current = true;
    setPublishing(true);
    setError('');
    try {
      await onPublishRef.current(script, video);
      if (mountedRef.current) closeRef.current();
    } catch (failure) {
      if (mountedRef.current) setError(failure instanceof Error ? failure.message : 'La publication a échoué. Votre vidéo reste prête à réessayer.');
    } finally {
      if (mountedRef.current) {
        setPublishing(false);
        busyRef.current = false;
      }
    }
  }

  function backToCompose() {
    if (busyRef.current) return;
    releasePreview();
    setScript(null);
    setStage('compose');
    setError('');
  }

  const platformLabel = platforms.find(option => option.value === script?.platform)?.label ?? '';
  const durationLabel = durations.find(option => option.value === script?.duration)?.label ?? '';
  const toneLabel = tones.find(option => option.value === script?.tone)?.label ?? '';

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-[#03060d]/85 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busyRef.current) closeRef.current();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-reel-title"
        aria-describedby="ai-reel-description"
        aria-busy={busy}
        className="flex max-h-[100dvh] min-h-[min(38rem,100dvh)] w-full flex-col overflow-hidden rounded-t-[1.6rem] border border-accent-blue/15 bg-[#090f1d] shadow-2xl sm:min-h-0 sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-[1.6rem]"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[.08] bg-[radial-gradient(ellipse_at_top_right,rgba(0,212,255,.09),transparent_52%),#0a1020] px-4 py-3.5 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <p className="mb-1 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.2em] text-accent-blue">
              <Sparkles size={13} /> NEXORA · Atelier vidéo
            </p>
            <h2 id="ai-reel-title" className="font-display text-lg font-bold text-white sm:text-xl">
              {stage === 'compose' ? 'Composer un Reel' : 'Votre Reel prend forme'}
            </h2>
            <p id="ai-reel-description" className="mt-1 max-w-lg text-xs leading-5 text-ink-300 sm:text-sm">
              {stage === 'compose'
                ? 'Une idée, un script éditable, puis un aperçu vidéo avant publication.'
                : 'Relisez le scénario, générez votre vidéo verticale, puis décidez si elle mérite de sortir.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => { if (!busyRef.current) closeRef.current(); }}
            disabled={busy}
            aria-label="Fermer le compositeur"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-ink-200 transition hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X size={17} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          {stage === 'compose' ? (
            <form id="ai-reel-composer-form" onSubmit={event => void generate(event)} className="mx-auto max-w-xl">
              <div className="mb-4 flex items-start gap-3 rounded-2xl border border-accent-blue/15 bg-accent-blue/[.045] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue"><Clapperboard size={17} /></span>
                <div>
                  <p className="text-sm font-semibold text-white">Quel sujet mérite les 30 prochaines secondes ?</p>
                  <p className="mt-1 text-xs leading-5 text-ink-300">Gemini prépare une accroche et un déroulé. Vous gardez la main sur la suite.</p>
                </div>
              </div>
              <label htmlFor="ai-reel-topic" className="block text-xs font-semibold text-ink-100">
                Votre idée
                <textarea
                  ref={topicRef}
                  id="ai-reel-topic"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  value={topic}
                  disabled={busy}
                  onChange={event => { setTopic(event.target.value); setError(''); }}
                  placeholder="Ex. trois astuces pour mieux raconter son quotidien en vidéo…"
                  className={`${fieldClass} resize-y leading-6`}
                />
                <span className="mt-1 block text-right text-[10px] font-normal text-ink-400">{topic.length}/500</span>
              </label>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-ink-100">Plateforme
                  <select value={platform} disabled={busy} onChange={event => setPlatform(event.target.value as AiVideoPlatform)} className={fieldClass}>
                    {platforms.map(option => <option key={option.value} value={option.value} className="bg-[#080d19]">{option.label}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-ink-100">Durée
                  <select value={duration} disabled={busy} onChange={event => setDuration(event.target.value as AiVideoDuration)} className={fieldClass}>
                    {durations.map(option => <option key={option.value} value={option.value} className="bg-[#080d19]">{option.label}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-ink-100">Ton
                  <select value={tone} disabled={busy} onChange={event => setTone(event.target.value as AiVideoTone)} className={fieldClass}>
                    {tones.map(option => <option key={option.value} value={option.value} className="bg-[#080d19]">{option.label}</option>)}
                  </select>
                </label>
              </div>
            </form>
          ) : script ? (
            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_11rem]">
              <div className="min-w-0 space-y-3">
                <article className="rounded-2xl border border-accent-blue/20 bg-[radial-gradient(ellipse_at_top_right,rgba(0,212,255,.08),transparent_55%),#0b1222] p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-[9px] font-bold uppercase tracking-[.15em] text-accent-blue">
                    <Film size={13} /> {platformLabel} <span className="text-white/25">/</span> {durationLabel} <span className="text-white/25">/</span> {toneLabel}
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-accent-purple">Accroche · les 3 premières secondes</p>
                  <p className="mt-2 font-display text-base font-semibold leading-6 text-white sm:text-lg">{script.hook}</p>
                </article>
                <article className="rounded-2xl border border-white/[.07] bg-[#0b1222]/90 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white"><Clapperboard size={15} className="text-accent-blue" /> Le déroulé</h3>
                  <div className="mt-3 space-y-2.5">
                    {script.scenes.map(scene => (
                      <div key={scene.scene} className="rounded-xl border border-white/[.06] bg-white/[.025] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-white">Scène {scene.scene}</p>
                          <span className="rounded-full bg-accent-blue/10 px-2.5 py-1 text-[10px] font-medium text-accent-blue">{scene.timing}</span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-ink-100"><span className="font-semibold text-white">À dire · </span>{scene.dialogue}</p>
                        <p className="mt-1 text-xs leading-5 text-ink-300"><span className="font-semibold text-accent-purple">À l’écran · </span>{scene.screenAction}</p>
                      </div>
                    ))}
                  </div>
                </article>
                {script.hashtags.length > 0 && (
                  <article className="rounded-2xl border border-white/[.07] bg-[#0b1222]/90 p-4">
                    <h3 className="text-xs font-semibold text-white">À retrouver dans la légende</h3>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {script.hashtags.map(tag => <span key={tag} className="rounded-full border border-accent-blue/20 bg-accent-blue/[.06] px-2.5 py-1 text-[11px] font-medium text-accent-blue">#{tag.replace(/^#/, '')}</span>)}
                    </div>
                  </article>
                )}
              </div>

              <aside className="flex flex-col gap-3 md:sticky md:top-0 md:self-start">
                <div className="relative mx-auto aspect-[9/16] w-full max-w-[11rem] overflow-hidden rounded-[1.2rem] border border-white/10 bg-[radial-gradient(ellipse_at_48%_24%,rgba(0,212,255,.17),transparent_47%),linear-gradient(160deg,#121d36,#070a12_72%)] shadow-xl">
                  {previewUrl ? (
                    <video key={previewUrl} src={previewUrl} controls playsInline className="h-full w-full object-contain" aria-label="Aperçu de la vidéo verticale" />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-accent-blue/20 bg-accent-blue/10 text-accent-blue"><Play size={19} /></span>
                      <p className="mt-3 text-xs font-semibold text-white">Aperçu vertical</p>
                      <p className="mt-1 text-[10px] leading-4 text-ink-300">Format 9:16 avec sous-titres</p>
                    </div>
                  )}
                  <span className="pointer-events-none absolute left-2 top-2 rounded-full border border-white/10 bg-black/45 px-2 py-1 text-[8px] font-bold uppercase tracking-[.14em] text-white/75">9:16</span>
                </div>
                <p className="text-center text-[10px] leading-4 text-ink-300">Dégradé animé et script intégrés localement; la vidéo reste visuelle sans service d’image. Bande-son originale incluse.</p>
                {rendering && (
                  <div className="rounded-xl border border-accent-blue/15 bg-accent-blue/[.05] p-3" role="status" aria-live="polite">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-ink-100"><span>Rendu en cours</span><span>{progress}%</span></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-accent-blue transition-[width] duration-300" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                )}
                {previewUrl && !rendering && <p className="text-center text-[10px] leading-4 text-accent-green">Aperçu prêt · rien n’est publié</p>}
              </aside>
            </div>
          ) : null}

          {error && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-400/[.06] p-3 text-xs leading-5 text-red-200">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />{error}
            </p>
          )}
        </div>

        <footer className="shrink-0 border-t border-white/[.08] bg-[#090f1d]/95 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {stage === 'compose' ? (
              <>
                <button type="button" onClick={() => { if (!busyRef.current) closeRef.current(); }} disabled={busy} className="rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-ink-200 transition hover:bg-white/5 disabled:opacity-40">Annuler</button>
                <button type="submit" form="ai-reel-composer-form" disabled={busy || topic.trim().length < 3} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-bold text-white shadow-[0_10px_28px_rgba(0,212,255,.14)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
                  {generating ? <><LoaderCircle size={16} className="animate-spin" /> Préparation du script…</> : <><Sparkles size={16} /> Générer mon script</>}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={backToCompose} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-ink-200 transition hover:bg-white/5 disabled:opacity-40"><ArrowLeft size={15} /> Modifier mon idée</button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => void renderVideo()} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-accent-blue/30 bg-accent-blue/[.08] px-4 py-3 text-sm font-semibold text-accent-blue transition hover:bg-accent-blue/[.14] disabled:cursor-not-allowed disabled:opacity-50">
                    {rendering ? <><LoaderCircle size={16} className="animate-spin" /> Création · {progress}%</> : <><Film size={16} /> {previewUrl ? 'Régénérer l’aperçu' : 'Créer la vidéo 9:16'}</>}
                  </button>
                  <button type="button" onClick={() => void publish()} disabled={busy || !video} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3 text-sm font-bold text-white shadow-[0_10px_28px_rgba(0,212,255,.14)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45">
                    {publishing ? <><LoaderCircle size={16} className="animate-spin" /> Publication…</> : <><Check size={16} /> Publier le Reel</>}
                  </button>
                </div>
              </>
            )}
          </div>
          <p className="mt-2 text-center text-[9px] leading-4 text-ink-400">
            {stage === 'compose' ? 'Votre brouillon reste privé jusqu’à votre confirmation.' : video ? 'Aperçu prêt à publier · la publication reste toujours manuelle.' : 'Aucune publication sans aperçu et confirmation.'}
          </p>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
