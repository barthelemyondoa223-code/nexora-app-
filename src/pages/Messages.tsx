import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useApp } from '@/context/AppContext';
import { getConversations, getMessages, sendMessage } from '@/lib/socialApi';
import type { Conversation } from '@/types';
import type { SocialMessage } from '@/lib/socialApi';
import AIReplySuggestions from '@/components/AIReplySuggestions';
import { AiReplyApiError, generateReplySuggestions, type ReplySuggestion } from '@/lib/aiReplyApi';
import { Search, Send, ArrowLeft, MessageCircle, UserRound, RefreshCw } from 'lucide-react';

function displayTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
}

export default function Messages() {
  const { pageData, currentUser, navigate, goBack, showToast } = useApp();
  const requestedConversationId = pageData?.conversationId as string | undefined;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(requestedConversationId || null);
  const [messages, setMessages] = useState<SocialMessage[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [messageReload, setMessageReload] = useState(0);
  const [replySuggestions, setReplySuggestions] = useState<ReplySuggestion[] | null>(null);
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [replyScope, setReplyScope] = useState('');
  const replyControllerRef = useRef<AbortController | null>(null);
  const composerRef = useRef<HTMLInputElement>(null);

  const refreshConversations = useCallback(async () => {
    setLoadingConversations(true);
    setError('');
    try {
      const result = await getConversations();
      setConversations(result.conversations);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Les conversations ne peuvent pas être chargées.');
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => { void refreshConversations(); }, [refreshConversations]);
  useEffect(() => {
    if (requestedConversationId) setActiveId(requestedConversationId);
  }, [requestedConversationId]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setError('');
    void getMessages(activeId)
      .then(result => { if (!cancelled) setMessages(result.messages); })
      .catch(failure => {
        if (!cancelled) {
          setError(failure instanceof Error ? failure.message : 'Les messages ne peuvent pas être chargés.');
          setMessages([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingMessages(false);
          void refreshConversations();
          window.dispatchEvent(new Event('nexora:messages-updated'));
        }
      });
    return () => { cancelled = true; };
  }, [activeId, refreshConversations, messageReload]);

  const visibleConversations = useMemo(() => conversations.filter(conversation => {
    const haystack = `${conversation.username} ${conversation.displayName || ''}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  }), [conversations, search]);
  const activeConversation = conversations.find(conversation => conversation.id === activeId);
  const draft = activeId ? drafts[activeId] || '' : '';
  const contextKey = useMemo(
    () => messages.slice(-12).map(message => `${message.id}:${message.senderId}:${message.time}:${message.text}`).join('\u001f'),
    [messages],
  );
  const activeIdRef = useRef(activeId);
  const contextKeyRef = useRef(contextKey);
  const currentReplyScope = `${activeId}:${contextKey}`;
  const isCurrentReplyScope = replyScope === currentReplyScope;
  activeIdRef.current = activeId;
  contextKeyRef.current = contextKey;

  useEffect(() => {
    replyControllerRef.current?.abort();
    replyControllerRef.current = null;
    setReplySuggestions(null);
    setReplyError('');
    setReplyLoading(false);
    return () => { replyControllerRef.current?.abort(); };
  }, [activeId, contextKey]);

  function stopReplyGeneration() {
    replyControllerRef.current?.abort();
    replyControllerRef.current = null;
    setReplySuggestions(null);
    setReplyError('');
    setReplyLoading(false);
  }

  async function handleGenerateReplies() {
    if (!activeId || !activeConversation || loadingMessages || sending || messages.length === 0 || replyControllerRef.current) return;
    const conversationId = activeId;
    const requestContext = contextKey;
    const controller = new AbortController();
    replyControllerRef.current = controller;
    setReplySuggestions(null);
    setReplyError('');
    setReplyLoading(true);
    setReplyScope(currentReplyScope);

    try {
      const result = await generateReplySuggestions(conversationId, controller.signal);
      if (controller.signal.aborted || activeIdRef.current !== conversationId || contextKeyRef.current !== requestContext) return;
      setReplySuggestions(result);
    } catch (failure) {
      if (controller.signal.aborted || activeIdRef.current !== conversationId || contextKeyRef.current !== requestContext) return;
      if (failure instanceof AiReplyApiError) {
        setReplyError(`${failure.message} Vous pouvez écrire votre message manuellement.`);
      } else {
        setReplyError('Impossible de préparer les suggestions. Vérifiez votre connexion, puis réessayez.');
      }
    } finally {
      if (replyControllerRef.current === controller) {
        replyControllerRef.current = null;
        setReplyLoading(false);
      }
    }
  }

  function chooseReplySuggestion(suggestion: ReplySuggestion) {
    if (!activeId || !isCurrentReplyScope || sending) return;
    const conversationId = activeId;
    const existing = drafts[conversationId] || '';
    const combined = `${existing.trim() ? `${existing.trimEnd()} ` : ''}${suggestion.text.replace(/\s*\n\s*/g, ' ')}`;
    if (combined.length > 4000) {
      showToast('Le brouillon dépasserait 4 000 caractères. Raccourcissez-le avant d’ajouter cette suggestion.', 'error');
      return;
    }
    setDrafts(current => ({ ...current, [conversationId]: combined }));
    setReplySuggestions(null);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    const conversationId = activeId;
    const draftAtSend = draft;
    const sentText = draft.trim();
    stopReplyGeneration();
    setSending(true);
    try {
      const result = await sendMessage(conversationId, sentText);
      if (activeIdRef.current === conversationId) setMessages(current => [...current, result.message]);
      setDrafts(current => current[conversationId] === draftAtSend
        ? { ...current, [conversationId]: '' }
        : current);
      await refreshConversations();
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : 'Message non envoyé.', 'error');
    } finally {
      setSending(false);
    }
  }

  const conversationList = (
    <div className={`flex h-full flex-col ${activeId ? 'hidden md:flex' : 'flex'}`}>
      <div className="p-4">
        <div className="mb-4 flex items-center gap-3">
          <button onClick={goBack} aria-label="Retour à la page précédente" title="Retour" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-100 transition hover:text-white"><ArrowLeft size={18}/></button>
          <h1 className="font-display text-xl font-bold text-white">Messages</h1>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher une conversation"
            className="w-full rounded-xl bg-ink-800 py-2.5 pl-9 pr-3 text-sm text-white outline-none" />
        </div>
      </div>
      {error && !activeId && <div role="alert" className="px-4 text-sm text-red-200">{error}<button onClick={() => void refreshConversations()} className="ml-2 underline">Réessayer</button></div>}
      <div className="flex-1 overflow-y-auto">
        {loadingConversations && <p className="p-6 text-center text-sm text-ink-300" role="status">Chargement…</p>}
        {!loadingConversations && !error && visibleConversations.length === 0 && (
          <div className="px-6 py-12 text-center">
            <MessageCircle size={26} className="mx-auto mb-3 text-ink-400" />
            <p className="text-sm text-ink-200">Aucune conversation enregistrée.</p>
            <p className="mt-1 text-xs text-ink-400">Ouvrez un profil et appuyez sur le bouton message pour commencer.</p>
            <button onClick={() => navigate('discover')} className="mt-4 text-sm text-accent-blue">Découvrir des créateurs</button>
          </div>
        )}
        {visibleConversations.map(conversation => (
          <div key={conversation.id} className={`flex w-full items-center gap-3 px-4 py-3 transition-colors ${activeId === conversation.id ? 'bg-accent-blue/10' : 'hover:bg-ink-800/50'}`}>
            <button onClick={()=>navigate('profile',{userId:conversation.userId})} aria-label={`Voir le profil de ${conversation.displayName||conversation.username}`} className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
              <img src={conversation.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
            </button>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <button onClick={()=>navigate('profile',{userId:conversation.userId})} className="truncate text-left text-sm font-medium text-white hover:text-accent-blue">{conversation.displayName || conversation.username}</button>
                <span className="shrink-0 text-[10px] text-ink-400">{displayTime(conversation.lastTime)}</span>
              </span>
              <button onClick={() => setActiveId(conversation.id)} className="mt-1 flex w-full items-center justify-between gap-2 text-left">
                <span className="truncate text-xs text-ink-300">{conversation.lastMessage || 'Démarrer la conversation'}</span>
                {conversation.unread > 0 && <span className="rounded-full bg-accent-blue px-2 py-0.5 text-[10px] text-white">{conversation.unread}</span>}
              </button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-64px)] max-w-6xl overflow-hidden rounded-2xl border border-nexora-500/10 lg:h-[calc(100dvh-48px)]">
      <aside className={`w-full border-r border-nexora-500/10 md:w-80 lg:w-96 ${activeId ? 'hidden md:block' : ''}`}>{conversationList}</aside>
      <main className={`flex min-w-0 flex-1 flex-col ${activeId ? 'flex' : 'hidden md:flex'}`}>
        {activeConversation ? (
          <>
            <header className="flex items-center gap-3 border-b border-nexora-500/10 p-4">
              <button onClick={() => setActiveId(null)} aria-label="Retour aux conversations" title="Retour aux conversations" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-100 transition hover:text-white"><ArrowLeft size={20} /></button>
              <button onClick={() => navigate('profile', { userId: activeConversation.userId })} className="flex min-w-0 items-center gap-3 text-left">
                <img src={activeConversation.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{activeConversation.displayName || activeConversation.username}</span><span className="block truncate text-xs text-ink-300">@{activeConversation.username}</span></span>
              </button>
            </header>
            <section className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {error && <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm text-red-200">{error}<button onClick={() => setMessageReload(value => value + 1)} className="ml-2 underline">Réessayer</button></div>}
              {loadingMessages && <p className="py-8 text-center text-sm text-ink-300" role="status">Chargement des messages…</p>}
              {!loadingMessages && !error && messages.length === 0 && <p className="py-12 text-center text-sm text-ink-300">Aucun message. Envoyez le premier.</p>}
              {messages.map(message => {
                const own = message.senderId === currentUser?.id;
                return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${own ? 'bg-accent-blue text-white' : 'bg-ink-800 text-ink-100'}`}>
                    <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                    <p className={`mt-1 text-right text-[10px] ${own ? 'text-white/70' : 'text-ink-400'}`}>{displayTime(message.time)}</p>
                  </div>
                </div>;
              })}
            </section>
            <form onSubmit={handleSend} className="flex shrink-0 flex-col gap-3 border-t border-nexora-500/10 p-3">
              <AIReplySuggestions
                suggestions={isCurrentReplyScope ? replySuggestions : null}
                loading={isCurrentReplyScope && replyLoading}
                error={isCurrentReplyScope ? replyError : ''}
                disabled={loadingMessages || sending || messages.length === 0}
                onGenerate={() => void handleGenerateReplies()}
                onChoose={chooseReplySuggestion}
                onDismiss={stopReplyGeneration}
              />
              <div className="flex min-w-0 items-center gap-2">
                <input ref={composerRef} value={draft} onChange={event => {
                  if (!activeId) return;
                  const value = event.target.value;
                  setDrafts(current => ({ ...current, [activeId]: value }));
                }} maxLength={4000} aria-label="Votre réponse" placeholder="Écrire un message…"
                  className="min-w-0 flex-1 rounded-full bg-ink-800 px-4 py-3 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/60" />
                <button type="submit" disabled={!draft.trim() || sending} aria-label="Envoyer" className="shrink-0 rounded-full bg-gradient-accent p-3 text-white transition-transform hover:scale-[1.03] disabled:opacity-50">
                  <Send size={17} />
                </button>
              </div>
            </form>
          </>
        ) : activeId && loadingConversations ? (
          <div className="flex flex-1 items-center justify-center text-sm text-ink-300" role="status">Chargement de la conversation…</div>
        ) : activeId && error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-red-200" role="alert">
            <p>{error}</p><button onClick={() => void refreshConversations()} className="underline">Réessayer</button>
          </div>
        ) : activeId ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-ink-300">
            <p>Cette conversation n’existe pas ou n’est pas accessible.</p>
            <button onClick={() => setActiveId(null)} className="underline">Retour aux conversations</button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center text-ink-300">
            {loadingConversations ? <RefreshCw size={24} className="animate-spin" /> : <UserRound size={32} className="mb-3" />}
            <p className="text-sm">{loadingConversations ? 'Chargement des conversations…' : 'Sélectionnez une conversation pour lire et envoyer des messages.'}</p>
          </div>
        )}
      </main>
    </div>
  );
}
