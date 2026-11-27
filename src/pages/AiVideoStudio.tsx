import { useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import {
  ArrowUpRight, Check, Clapperboard, Copy, Film, LoaderCircle, Save, Sparkles, Video,
} from 'lucide-react';
import {
  generateAiVideoScript, saveAiVideoScript, type AiVideoDuration, type AiVideoPlatform,
  type AiVideoScript, type AiVideoTone,
} from '@/lib/aiVideoScriptsApi';

const platformOptions: { value: AiVideoPlatform; label: string }[] = [
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'instagram', label: 'Instagram' },
];
const durationOptions: { value: AiVideoDuration; label: string }[] = [
  { value: '15s', label: '15 secondes' },
  { value: '30s', label: '30 secondes' },
  { value: '60s', label: '1 minute' },
];
const toneOptions: { value: AiVideoTone; label: string }[] = [
  { value: 'educational', label: 'Éducatif' },
  { value: 'humorous', label: 'Humoristique' },
  { value: 'inspiring', label: 'Inspirant' },
];
const inputClass = 'mt-2 w-full rounded-xl border border-white/[.09] bg-[#080d19]/80 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-ink-400 focus:border-accent-blue/50';

export default function AiVideoStudio() {
  const { navigate, showToast } = useApp();
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<AiVideoPlatform>('tiktok');
  const [duration, setDuration] = useState<AiVideoDuration>('30s');
  const [tone, setTone] = useState<AiVideoTone>('educational');
  const [script, setScript] = useState<AiVideoScript | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setGenerating(true);
    setScript(null);
    try {
      const result = await generateAiVideoScript({ topic: topic.trim(), platform, duration, tone });
      setScript(result.script);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le script n’a pas pu être généré.');
    } finally {
      setGenerating(false);
    }
  }

  async function saveScript() {
    if (!script || script.id || saving) return;
    setSaving(true);
    setError('');
    try {
      const result = await saveAiVideoScript(script);
      setScript(result.script);
      showToast('Script ajouté à Mes Scripts IA.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le script n’a pas pu être sauvegardé.');
    } finally {
      setSaving(false);
    }
  }

  async function copyPrompt() {
    if (!script) return;
    try {
      await navigator.clipboard.writeText(script.visualPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Le prompt n’a pas pu être copié.', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-6 lg:pb-8">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-accent-purple"><Clapperboard size={15}/>Création vidéo assistée par IA</p>
          <h1 className="font-display text-2xl font-bold text-gradient sm:text-3xl">AI Video Studio</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-300">Transformez une idée en script prêt à tourner, avec une accroche, un déroulé scène par scène et un prompt visuel.</p>
        </div>
        <button type="button" onClick={()=>navigate('creator-studio',{studioTab:'scripts'})} className="inline-flex w-fit items-center gap-2 rounded-xl glass px-4 py-2.5 text-sm font-semibold text-white transition hover:border-accent-blue/30">
          <Film size={16}/>Mes Scripts IA<ArrowUpRight size={14}/>
        </button>
      </header>

      <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <form onSubmit={event=>void generate(event)} className="h-fit rounded-[1.6rem] border border-accent-blue/15 bg-[radial-gradient(ellipse_at_top_right,rgba(0,212,255,.10),transparent_42%),linear-gradient(145deg,rgba(14,22,42,.96),rgba(8,12,25,.98))] p-4 shadow-[0_24px_70px_-48px_rgba(0,212,255,.3)] sm:p-6">
          <div className="mb-5 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-blue/10 text-accent-blue"><Sparkles size={19}/></span>
            <div><h2 className="font-display text-lg font-semibold text-white">Votre prochain concept</h2><p className="mt-1 text-xs leading-5 text-ink-300">Décrivez l’idée centrale; Gemini prépare un brouillon à relire.</p></div>
          </div>

          <label className="block text-xs font-semibold text-ink-100" htmlFor="ai-video-topic">Décrivez le sujet de votre vidéo
            <textarea id="ai-video-topic" required minLength={3} maxLength={500} rows={5} value={topic} onChange={event=>setTopic(event.target.value)} placeholder="Ex. expliquer comment bien débuter la photographie avec un smartphone…" className={`${inputClass} resize-y leading-6`}/>
            <span className="mt-1 block text-right text-[10px] font-normal text-ink-400">{topic.length}/500</span>
          </label>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-ink-100">Réseau cible
              <select value={platform} onChange={event=>setPlatform(event.target.value as AiVideoPlatform)} className={inputClass}>{platformOptions.map(option=><option key={option.value} value={option.value} className="bg-ink-900">{option.label}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold text-ink-100">Durée
              <select value={duration} onChange={event=>setDuration(event.target.value as AiVideoDuration)} className={inputClass}>{durationOptions.map(option=><option key={option.value} value={option.value} className="bg-ink-900">{option.label}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold text-ink-100">Ton
              <select value={tone} onChange={event=>setTone(event.target.value as AiVideoTone)} className={inputClass}>{toneOptions.map(option=><option key={option.value} value={option.value} className="bg-ink-900">{option.label}</option>)}</select>
            </label>
          </div>

          {error&&<p role="alert" className="mt-4 rounded-xl border border-accent-red/20 bg-accent-red/5 px-3 py-2.5 text-xs leading-5 text-red-200">{error}</p>}
          <button type="submit" disabled={generating||topic.trim().length<3} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-accent px-5 py-3.5 text-sm font-bold text-white shadow-[0_12px_34px_rgba(0,212,255,.16)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50">
            {generating?<><LoaderCircle size={17} className="animate-spin"/>Génération du script…</>:<><Sparkles size={17}/>Générer le script</>}
          </button>
          <p className="mt-3 text-center text-[10px] leading-5 text-ink-400">Le script reste un brouillon. Rien n’est publié automatiquement.</p>
        </form>

        {generating&&!script?<div role="status" className="flex min-h-72 flex-col items-center justify-center rounded-[1.6rem] border border-white/[.07] bg-[#090f1d]/65 p-8 text-center"><LoaderCircle size={30} className="animate-spin text-accent-blue"/><p className="mt-4 text-sm font-semibold text-white">Votre scénario se prépare</p><p className="mt-1 text-xs text-ink-300">Les scènes et le prompt visuel arrivent dans quelques instants.</p></div>:
          script?<section aria-label="Script vidéo généré" className="space-y-4">
            <article className="rounded-[1.4rem] border border-accent-purple/20 bg-[radial-gradient(ellipse_at_top_right,rgba(129,87,255,.10),transparent_44%),#090f1d] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-accent-purple"><Video size={14}/>{platformOptions.find(option=>option.value===script.platform)?.label} · {durationOptions.find(option=>option.value===script.duration)?.label} · {toneOptions.find(option=>option.value===script.tone)?.label}</div>
              <h2 className="text-xs font-bold uppercase tracking-[.15em] text-accent-blue">Hook · les 3 premières secondes</h2>
              <p className="mt-2 font-display text-lg font-semibold leading-7 text-white">{script.hook}</p>
            </article>

            <article className="rounded-[1.4rem] border border-white/[.07] bg-[#090f1d]/75 p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white"><Clapperboard size={16} className="text-accent-blue"/>Le script · scène par scène</h2>
              <div className="mt-4 space-y-3">
                {script.scenes.map(scene=><div key={scene.scene} className="rounded-xl border border-white/[.06] bg-white/[.02] p-3.5">
                  <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold text-white">Scène {scene.scene}</h3><span className="rounded-full bg-accent-blue/10 px-2.5 py-1 text-[10px] font-medium text-accent-blue">{scene.timing}</span></div>
                  <p className="mt-2 text-xs leading-5 text-ink-100"><span className="font-semibold text-white">À dire : </span>{scene.dialogue}</p>
                  <p className="mt-1.5 text-xs leading-5 text-ink-300"><span className="font-semibold text-accent-purple">À l’écran : </span>{scene.screenAction}</p>
                </div>)}
              </div>
            </article>

            <article className="rounded-[1.4rem] border border-white/[.07] bg-[#090f1d]/75 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">Prompt visuel</h2>
                <button type="button" onClick={()=>void copyPrompt()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg glass px-2.5 py-1.5 text-[10px] font-semibold text-ink-100">
                  {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copié' : 'Copier'}
                </button>
              </div>
              <p className="mt-3 whitespace-pre-wrap rounded-xl border border-white/[.05] bg-black/20 p-3 text-xs leading-5 text-ink-200">{script.visualPrompt}</p>
            </article>

            <article className="rounded-[1.4rem] border border-white/[.07] bg-[#090f1d]/75 p-4 sm:p-5">
              <h2 className="text-sm font-semibold text-white">Hashtags · 5 suggestions</h2>
              <div className="mt-3 flex flex-wrap gap-2">{script.hashtags.map(tag=><span key={tag} className="rounded-full border border-accent-blue/20 bg-accent-blue/[.06] px-3 py-1.5 text-xs font-medium text-accent-blue">#{tag}</span>)}</div>
            </article>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={()=>void saveScript()} disabled={saving||Boolean(script.id)} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-60 ${script.id?'border border-accent-green/25 bg-accent-green/10 text-accent-green':'bg-gradient-accent text-white'}`}>
                {saving?<><LoaderCircle size={16} className="animate-spin"/>Sauvegarde…</>:script.id?<><Check size={16}/>Enregistré dans Mes Scripts IA</>:<><Save size={16}/>Sauvegarder dans mon Studio Créateur</>}
              </button>
              {script.id&&<button type="button" onClick={()=>navigate('creator-studio',{studioTab:'scripts'})} className="inline-flex items-center justify-center gap-2 rounded-xl glass px-4 py-3 text-sm font-semibold text-white">Ouvrir Mes Scripts IA<ArrowUpRight size={15}/></button>}
            </div>
          </section>
          :<div className="flex min-h-72 flex-col items-center justify-center rounded-[1.6rem] border border-dashed border-white/10 bg-[#090f1d]/45 p-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-purple/10 text-accent-purple"><Film size={23}/></span>
            <p className="mt-4 text-sm font-semibold text-white">Votre script apparaîtra ici</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-ink-300">Vous obtiendrez une accroche, des scènes avec dialogues et actions à l’écran, un prompt visuel et cinq hashtags.</p>
          </div>}
      </div>
    </div>
  );
}
