import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, Bot, Check, Copy, FileText, Lightbulb, Languages, RefreshCw,
  Send, ShoppingBag, Sparkles, Tag, Video,
} from 'lucide-react';
import { getAiStatus, sendAiMessage, type AiMessage, type AiStatus } from '@/lib/aiApi';
import { useApp } from '@/context/AppContext';
import { aiAgentDefinitions } from '../../shared/aiAgents';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  fallbackFrom?: string;
}

const starterPrompts = [
  { id: 'desc', label: 'Description produit', icon: FileText, prompt: 'Aide-moi à rédiger une fiche produit. Demande d’abord les informations qui te manquent.' },
  { id: 'ads', label: 'Idées publicitaires', icon: Lightbulb, prompt: 'Propose cinq concepts de publicité. Demande-moi le produit, l’audience et le canal si ces informations manquent.' },
  { id: 'translate', label: 'Traduction', icon: Languages, prompt: 'Traduis ce texte en anglais en conservant son ton : [colle le texte ici].' },
  { id: 'hashtags', label: 'Hashtags', icon: Tag, prompt: 'Propose des hashtags pertinents pour cette publication, sans affirmer qu’ils sont tendance : [ajoute le sujet].' },
  { id: 'script', label: 'Script vidéo', icon: Video, prompt: 'Écris un script de vidéo de 30 secondes à partir de ce brief : [ajoute le brief].' },
  { id: 'recommend', label: 'Analyse commerce', icon: ShoppingBag, prompt: 'Analyse les informations commerciales que je vais fournir et sépare les faits des hypothèses.' },
];

const welcome: ChatMsg = {
  id: 'welcome',
  role: 'assistant',
  text: 'Bonjour. Je suis NEXORA AI. DeepSeek traite les demandes de code et de raisonnement; Gemini prend en charge la rédaction et sert de secours. Je ne réalise aucune action externe.',
};

export default function NexoraAI() {
  const { subscription, navigate } = useApp();
  const [agentId, setAgentId] = useState('creator');
  const availableAgents = aiAgentDefinitions.filter(agent => subscription?.access.advancedAgents || ['creator', 'support'].includes(agent.id));
  const isWritingTask = ['creator', 'marketing', 'support'].includes(agentId);
  const [messages, setMessages] = useState<ChatMsg[]>([welcome]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const refreshStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      setStatus(await getAiStatus());
    } catch (failure) {
      setStatus({ provider: 'DeepSeek + Gemini', status: 'unavailable', error: failure instanceof Error ? failure.message : 'Le statut des fournisseurs IA ne peut pas être vérifié.' });
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, thinking, error]);

  const handleSend = async (text?: string) => {
    const content = (text ?? input).trim();
    const selectedProviderReady = isWritingTask
      ? status?.providers?.geminiConfigured ?? status?.status === 'available'
      : (status?.providers?.deepseekConfigured || status?.providers?.geminiConfigured) ?? status?.status === 'available';
    if (!content || thinking || status?.status !== 'available' || !selectedProviderReady || !subscription?.access.basicAgents) return;
    if (content.length > 4_000) {
      setError('Votre message dépasse la limite de 4 000 caractères.');
      return;
    }
    const userMessage: ChatMsg = { id: `u_${crypto.randomUUID()}`, role: 'user', text: content };
    const previousMessages: AiMessage[] = messages
      .filter(message => message.id !== welcome.id)
      .map(({ role, text: messageText }) => ({ role, content: messageText }));
    const currentMessage: AiMessage = { role: 'user', content };
    const conversation = [...previousMessages, currentMessage].slice(-20);
    setMessages(previous => [...previous, userMessage]);
    setInput('');
    setError('');
    setThinking(true);
    try {
      const response = await sendAiMessage(conversation, agentId);
      setMessages(previous => [...previous, {
        id: `a_${crypto.randomUUID()}`, role: 'assistant', text: response.reply,
        provider: response.provider, fallbackFrom: response.fallbackFrom,
      }]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'La réponse IA n’a pas pu être générée.');
      void refreshStatus();
    } finally {
      setThinking(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError('La copie dans le presse-papiers n’est pas disponible dans ce navigateur.');
    }
  };

  const selectedProviderReady = isWritingTask
    ? status?.providers?.geminiConfigured ?? status?.status === 'available'
    : (status?.providers?.deepseekConfigured || status?.providers?.geminiConfigured) ?? status?.status === 'available';
  const canUseSelectedAgent = status?.status === 'available' && selectedProviderReady;
  const canSend = canUseSelectedAgent && !thinking && Boolean(input.trim());
  const missingSelectedProvider = isWritingTask ? 'GOOGLE_API_KEY manque pour les agents de rédaction.' : 'Configurez DEEPSEEK_API_KEY ou GOOGLE_API_KEY pour cet agent.';

  if (!subscription?.access.basicAgents) return <div className="mx-auto max-w-3xl px-4 py-10">
    <h1 className="text-2xl font-bold text-white">Agents NEXORA AI</h1>
    <p className="my-4 text-sm text-ink-300">Créateur Pro donne accès aux agents Creator et Support. Business Studio ouvre tous les agents avancés. Vous pouvez changer votre palier dans le sélecteur de test interne.</p>
    <button onClick={() => navigate('subscriptions')} className="rounded-xl bg-gradient-accent px-4 py-3 text-white">Choisir mon palier de test</button>
  </div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <label className="mb-5 block text-sm text-ink-200">Mon agent
        <select aria-label="Choisir mon agent IA" value={agentId} disabled={thinking} onChange={event => {
          setAgentId(event.target.value); setMessages([welcome]); setError('');
        }} className="mt-2 w-full rounded-xl border border-nexora-500/20 bg-ink-800 p-3 text-white">
          {availableAgents.map(agent => <option key={agent.id} value={agent.id}>{agent.name} · {agent.role}</option>)}
        </select>
      </label>
      <div className="mb-5 flex items-center gap-3">
        <div className="glow-purple flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-purple"><Bot size={25} className="text-white" /></div>
        <div>
          <h1 className="font-display text-2xl font-bold text-gradient">NEXORA AI</h1>
          <p className="text-sm text-ink-300">DeepSeek pour le raisonnement · Gemini pour la rédaction</p>
        </div>
      </div>

        <div className={`mb-5 flex items-start gap-3 rounded-2xl border p-4 ${canUseSelectedAgent ? 'border-accent-green/20 bg-accent-green/5' : 'border-accent-orange/20 bg-accent-orange/5'}`}>
        {canUseSelectedAgent ? <Sparkles size={17} className="mt-0.5 shrink-0 text-accent-green" /> : <AlertCircle size={17} className="mt-0.5 shrink-0 text-accent-orange" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">
            {statusLoading ? 'Vérification de la configuration…' : canUseSelectedAgent ? `${status?.provider} configurés · ${status.model}` : 'Fournisseur requis non configuré'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-200">
            {statusLoading ? 'Le serveur vérifie les Secrets sans appeler les fournisseurs.' : canUseSelectedAgent ? 'Les demandes sont routées côté serveur. Aucune action externe n’est exécutée.' : missingSelectedProvider}
          </p>
        </div>
        <button onClick={() => void refreshStatus()} disabled={statusLoading} aria-label="Actualiser les fournisseurs" className="rounded-lg p-2 text-ink-200 hover:bg-ink-700/40 disabled:opacity-50"><RefreshCw size={15} className={statusLoading ? 'animate-spin' : ''} /></button>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2 md:grid-cols-6">
        {starterPrompts.map(item => {
          const Icon = item.icon;
          return (
            <button key={item.id} onClick={() => void handleSend(item.prompt)} disabled={!canUseSelectedAgent || thinking}
              className="card card-hover flex flex-col items-center gap-2 rounded-2xl p-3 text-center disabled:cursor-not-allowed disabled:opacity-50">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-purple"><Icon size={16} className="text-white" /></span>
              <span className="text-[10px] font-medium text-ink-100">{item.label}</span>
            </button>
          );
        })}
      </div>

      <section className="card overflow-hidden rounded-3xl">
        <div className="h-[420px] space-y-4 overflow-y-auto bg-gradient-nexora p-4 scrollbar-thin" aria-live="polite">
          {messages.map(message => (
            <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {message.role === 'assistant' && <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-purple"><Sparkles size={15} className="text-white" /></div>}
              <div className={`relative max-w-[82%] rounded-2xl px-4 py-3 ${message.role === 'user' ? 'rounded-br-md bg-gradient-accent text-white' : 'rounded-bl-md glass text-ink-100'}`}>
                <p className="whitespace-pre-wrap pr-4 text-sm">{message.text}</p>
                {message.provider && <p className="mt-2 text-[10px] text-ink-400">{message.provider}{message.fallbackFrom ? ` · secours (${message.fallbackFrom})` : ''}</p>}
                {message.role === 'assistant' && message.id !== welcome.id && <button onClick={() => void handleCopy(message.id, message.text)} aria-label="Copier la réponse" className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg glass">{copiedId === message.id ? <Check size={12} className="text-accent-green" /> : <Copy size={12} className="text-ink-200" />}</button>}
              </div>
            </div>
          ))}

          {thinking && <div role="status" className="flex items-center gap-3 text-xs text-ink-200"><Sparkles size={16} className="animate-pulse text-accent-purple" />Réponse IA en cours…</div>}
          {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-xs text-red-200"><AlertCircle size={15} className="mt-0.5 shrink-0" />{error}</div>}
          <div ref={endRef} />
        </div>

        <div className="flex items-center gap-2 border-t border-nexora-500/15 p-3">
          <input value={input} maxLength={4000} onChange={event => setInput(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleSend(); } }}
            placeholder={canUseSelectedAgent ? 'Posez votre question à NEXORA AI…' : missingSelectedProvider}
            disabled={!canUseSelectedAgent || thinking}
            className="flex-1 rounded-full border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white outline-none placeholder:text-ink-300 focus:border-accent-blue/40 disabled:opacity-50" />
          <button onClick={() => void handleSend()} disabled={!canSend} aria-label="Envoyer le message" className="glow-purple flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-purple disabled:cursor-not-allowed disabled:opacity-40"><Send size={18} className="text-white" /></button>
        </div>
      </section>

      <div className="mt-4 flex items-start gap-2 rounded-xl glass p-3 text-xs text-ink-200">
        <FileText size={14} className="mt-0.5 shrink-0 text-accent-purple" />
        <p>Les conversations passent par le serveur vers DeepSeek ou Google AI selon l’agent. Les clés restent côté serveur. Évitez de transmettre des données sensibles.</p>
      </div>
    </div>
  );
}
