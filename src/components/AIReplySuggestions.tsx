import { LoaderCircle, Sparkles, X } from 'lucide-react';
import type { ReplySuggestion } from '@/lib/aiReplyApi';

interface AIReplySuggestionsProps {
  suggestions: ReplySuggestion[] | null;
  loading: boolean;
  error: string;
  disabled?: boolean;
  onGenerate: () => void;
  onChoose: (suggestion: ReplySuggestion) => void;
  onDismiss: () => void;
}

export default function AIReplySuggestions({
  suggestions,
  loading,
  error,
  disabled = false,
  onGenerate,
  onChoose,
  onDismiss,
}: AIReplySuggestionsProps) {
  return (
    <div className="w-full min-w-0">
      {(suggestions || loading || error) && (
        <div className="mb-3 rounded-2xl border border-nexora-500/15 bg-ink-900/70 p-3 sm:p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-200">Pistes de réponse</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-400">Choisissez une piste pour l’ajouter à votre brouillon modifiable.</p>
            </div>
            <button type="button" onClick={onDismiss} aria-label="Fermer les suggestions"
              className="shrink-0 rounded-full p-1.5 text-ink-400 transition-colors hover:bg-ink-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
              <X size={16} />
            </button>
          </div>

          {loading && (
            <div className="flex items-center gap-2 rounded-xl bg-ink-800/70 px-3 py-3 text-sm text-ink-200" role="status" aria-live="polite">
              <LoaderCircle size={16} className="animate-spin text-accent-blue" />
              Préparation de trois pistes…
            </div>
          )}

          {error && !loading && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300/15 bg-red-400/5 px-3 py-3" role="alert">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-red-100">{error}</p>
              <button type="button" onClick={onGenerate}
                className="rounded-lg border border-red-200/20 px-3 py-1.5 text-xs font-semibold text-red-100 transition-colors hover:bg-red-200/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-200">
                Réessayer
              </button>
            </div>
          )}

          {suggestions && !loading && (
            <div className="flex max-h-[32dvh] flex-col gap-2 overflow-y-auto overscroll-contain pr-1">
              {suggestions.map(suggestion => (
                <button key={suggestion.tone} type="button" onClick={() => onChoose(suggestion)}
                  aria-label={`Ajouter la réponse ${suggestion.label} au brouillon`}
                  className="group w-full min-w-0 rounded-xl border border-nexora-500/10 bg-ink-800/65 px-3 py-2.5 text-left transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-accent-blue/35 hover:bg-ink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-blue">{suggestion.label} <span className="normal-case tracking-normal text-ink-400">· ajouter au brouillon</span></span>
                  <span className="block whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-100">{suggestion.text}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button type="button" onClick={onGenerate} disabled={disabled || loading}
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-accent-blue/25 bg-accent-blue/10 px-3.5 py-2 text-xs font-semibold text-blue-100 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent-blue/50 hover:bg-accent-blue/15 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
          {loading ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {loading ? 'Préparation…' : 'Aide à la réponse'}
        </button>
        <p className="text-[11px] leading-relaxed text-ink-400">
          Les derniers messages sont transmis à Google uniquement à votre demande.
        </p>
      </div>
    </div>
  );
}
