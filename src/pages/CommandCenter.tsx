import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import {
  createAiMission, decideAiApproval, getAiCommandCenter, setAiAgentStatus,
  type AiAgent, type AiApproval, type AiCommandCenter, type AiMission, type MissionPriority,
} from '@/lib/aiApi';
import {
  AlertTriangle, BarChart3, Bot, CheckCircle2, ChevronLeft, Clock, FileText,
  Flag, Headphones, Lightbulb, Megaphone, Pause, Play, Plus, RefreshCw,
  ShieldCheck, ShoppingBag, Sparkles, XCircle, Crown, Code2, DollarSign,
} from 'lucide-react';
import VideoCommandPanel from '@/components/VideoCommandPanel';

type Tab = 'overview' | 'missions' | 'logs' | 'approvals' | 'models';

const iconMap: Record<string, typeof Bot> = {
  Crown, Code2, Megaphone, Headphones, ShieldCheck, DollarSign, BarChart3, Flag, ShoppingBag, Lightbulb,
};
const toolLabels: Record<string, string> = {
  read_shopify_catalog: 'Catalogue Shopify · lecture seule',
  read_shopify_orders: 'Commandes Shopify · lecture seule',
  read_own_seller_catalog: 'Mon catalogue Nexora · lecture seule',
};

const missionLabels: Record<AiMission['status'], string> = {
  queued: 'En file', running: 'En cours', review: 'Validation humaine', done: 'Terminée', blocked: 'Bloquée',
};
const priorityLabels: Record<MissionPriority, string> = { low: 'Basse', medium: 'Moyenne', high: 'Haute' };

function dateLabel(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function statusClass(status: string) {
  if (status === 'done' || status === 'approved' || status === 'active' || status === 'available') return 'bg-accent-green/15 text-accent-green';
  if (status === 'blocked' || status === 'rejected' || status === 'unavailable') return 'bg-accent-red/15 text-accent-red';
  if (status === 'review' || status === 'pending' || status === 'credits_required') return 'bg-accent-orange/15 text-accent-orange';
  if (status === 'running') return 'bg-accent-blue/15 text-accent-blue';
  return 'bg-ink-700/40 text-ink-300';
}

export default function CommandCenter() {
  const { navigate, showToast, currentUser } = useApp();
  const [dashboard, setDashboard] = useState<AiCommandCenter | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [showNewMission, setShowNewMission] = useState(false);
  const [missionAgentId, setMissionAgentId] = useState('creator');
  const [missionTitle, setMissionTitle] = useState('');
  const [missionDescription, setMissionDescription] = useState('');
  const [missionPriority, setMissionPriority] = useState<MissionPriority>('medium');
  const [useShopifyData, setUseShopifyData] = useState(false);
  const [executionMode, setExecutionMode] = useState<'xai' | 'local_test'>('xai');
  const [testApproval, setTestApproval] = useState(false);
  const [submittingMission, setSubmittingMission] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const refresh = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setDashboard(await getAiCommandCenter());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le Command Center ne peut pas charger ses données.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (import.meta.env.DEV && dashboard?.localSimulationAvailable) setExecutionMode('local_test');
  }, [dashboard?.localSimulationAvailable]);

  const agents = dashboard?.agents ?? [];
  const missions = dashboard?.missions ?? [];
  const logs = dashboard?.logs ?? [];
  const approvals = dashboard?.approvals ?? [];
  const pendingApprovals = approvals.filter(approval => approval.status === 'pending');
  const activeAgents = agents.filter(agent => agent.status === 'active').length;
  const activeMissions = missions.filter(mission => mission.status === 'running' || mission.status === 'queued').length;
  const agentsById = new Map(agents.map(agent => [agent.id, agent]));

  const changeAgentStatus = async (agent: AiAgent) => {
    setPendingAction(`agent:${agent.id}`);
    setActionError('');
    try {
      await setAiAgentStatus(agent.id, agent.status === 'paused' ? 'active' : 'paused');
      await refresh(true);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'L’état de l’agent n’a pas été enregistré.');
    } finally {
      setPendingAction(null);
    }
  };

  const submitMission = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmittingMission(true);
    setActionError('');
    try {
      const result = await createAiMission({
        agentId: missionAgentId,
        title: missionTitle.trim(),
        description: missionDescription.trim(),
        priority: missionPriority,
        useShopifyData,
        executionMode,
        requireApproval: executionMode === 'local_test' && testApproval,
      });
      setShowNewMission(false);
      setMissionTitle('');
      setMissionDescription('');
      showToast(result.approval
        ? result.mission.executionMode === 'local_test' ? 'Simulation locale en attente d’approbation de test.' : 'Mission mise en attente d’approbation humaine.'
        : result.mission.executionMode === 'local_test' ? 'Simulation locale terminée, sans appel xAI.' : 'Mission envoyée à xAI.');
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'La mission n’a pas pu être exécutée.');
    } finally {
      await refresh(true);
      setSubmittingMission(false);
    }
  };

  const decideApproval = async (approval: AiApproval, decision: 'approved' | 'rejected') => {
    setPendingAction(`approval:${approval.id}`);
    setActionError('');
    try {
      const result = await decideAiApproval(approval.id, decision);
      showToast(result.message, 'info');
      await refresh(true);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'La décision n’a pas été enregistrée.');
    } finally {
      setPendingAction(null);
    }
  };

  const tabs: Array<{ id: Tab; label: string; count?: number }> = [
    { id: 'overview', label: 'Vue d’ensemble' },
    { id: 'missions', label: 'Missions', count: activeMissions },
    { id: 'logs', label: 'Journal' },
    { id: 'approvals', label: 'Approbations', count: pendingApprovals.length },
    { id: 'models', label: 'Modèles IA' },
  ];

  if (loading) return <div role="status" className="mx-auto max-w-6xl px-4 py-20 text-center text-sm text-ink-300">Chargement du Command Center…</div>;

  if (error && !dashboard) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <button onClick={() => navigate('home')} className="mb-5 flex items-center gap-2 text-sm text-ink-200"><ChevronLeft size={17} /> Retour</button>
        <div role="alert" className="card rounded-2xl p-6 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div>
      </div>
    );
  }

  const modelStatus = dashboard?.model.status ?? 'unavailable';
  const modelStatusLabel = modelStatus === 'local_only'
    ? 'Mode local · xAI non vérifié'
    : modelStatus === 'available'
      ? 'Disponible'
      : modelStatus === 'credits_required'
        ? 'Crédits/licence requis'
        : 'Indisponible';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <button onClick={() => navigate('home')} className="mb-4 flex items-center gap-2 text-sm text-ink-200 hover:text-white"><ChevronLeft size={17} /> Retour</button>
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div className="glow-blue flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-accent"><Bot size={25} className="text-white" /></div>
          <div>
            <h1 className="font-display text-2xl font-bold text-gradient">NEXORA COMMAND CENTER</h1>
            <p className="text-sm text-ink-300">Missions et décisions humaines, conservées dans PostgreSQL</p>
          </div>
        </div>
        <button onClick={() => void refresh(true)} disabled={refreshing} className="inline-flex items-center justify-center gap-2 rounded-xl glass px-4 py-2.5 text-sm text-white disabled:opacity-50"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Actualiser</button>
      </div>

      {dashboard?.model.error && <div role="status" className="mb-5 flex items-start gap-2 rounded-2xl border border-accent-orange/20 bg-accent-orange/5 p-4 text-sm text-ink-100"><AlertTriangle size={17} className="mt-0.5 shrink-0 text-accent-orange" /><div><strong>{modelStatusLabel}</strong><p className="mt-1 text-xs leading-relaxed text-ink-200">{dashboard.model.error}</p></div></div>}
      <VideoCommandPanel onMissionCreated={() => refresh(true)} />
      {dashboard?.localSimulationAvailable && <section className="mb-5 rounded-2xl border border-accent-purple/30 bg-accent-purple/5 p-4">
        <h2 className="text-sm font-semibold text-white">Test local des missions · sans crédits xAI</h2>
        <p className="mt-2 text-xs leading-relaxed text-ink-200">Ce mode produit un résultat de test déterministe, pas une réponse IA réelle. Missions, journal et décisions sont enregistrés dans PostgreSQL. Aucun appel de génération xAI ni outil externe n’est exécuté. Le statut réel du fournisseur reste celui indiqué ci-dessus.</p>
        <button onClick={() => {
          setExecutionMode('local_test'); setUseShopifyData(false); setTestApproval(false);
          setMissionAgentId('creator'); setMissionTitle('Vérifier une mission locale Creator');
          setMissionDescription('Tester l’affichage du résultat et la persistance du journal sans utiliser xAI.');
          setShowNewMission(true);
        }} className="mt-3 rounded-xl glass px-4 py-2.5 text-sm text-white">Lancer une mission de test locale</button>
      </section>}
      {actionError && <div role="alert" className="mb-5 rounded-xl border border-red-400/20 p-3 text-sm text-red-200">{actionError}</div>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Agents disponibles" value={`${activeAgents}/${agents.length}`} />
        <StatCard label="Missions en attente/en cours" value={String(activeMissions)} />
        <StatCard label="Approbations requises" value={String(pendingApprovals.length)} />
        <StatCard label="Tokens ce mois" value={Number(dashboard?.usage.totalTokens ?? 0).toLocaleString('fr-FR')} />
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto scrollbar-hide">
        {tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm ${tab === item.id ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'}`}>{item.label}{item.count ? <span className="ml-2 rounded-full bg-accent-pink px-1.5 py-0.5 text-[10px] text-white">{item.count}</span> : null}</button>)}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <section>
            <h2 className="mb-3 text-sm font-semibold text-white">Agents et permissions</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {agents.map(agent => {
                const Icon = iconMap[agent.icon] ?? Bot;
                return (
                  <article key={agent.id} className="card rounded-2xl p-4">
                    <div className="mb-3 flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${agent.color}`}><Icon size={18} className="text-white" /></div>
                      <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-white">{agent.name}</h3><p className="text-xs text-ink-300">{agent.role}</p></div>
                      <span className={`rounded-full px-2 py-1 text-[10px] ${statusClass(agent.status)}`}>{agent.status === 'active' ? 'Actif' : agent.status === 'paused' ? 'En pause' : 'En veille'}</span>
                    </div>
                    <p className="mb-3 text-xs leading-relaxed text-ink-300">{agent.description}</p>
                    <div className="mb-3 flex flex-wrap gap-1.5">{agent.tools.length ? agent.tools.map(tool => <span key={tool} className="rounded-full bg-ink-700/50 px-2 py-1 text-[9px] text-ink-200">{toolLabels[tool] ?? tool}</span>) : <span className="text-[10px] text-ink-400">Aucun outil externe · analyse des informations fournies</span>}</div>
                    <p className="mb-3 text-[10px] text-ink-400">Autorisation requise : {agent.requiresApproval.join(' · ')}</p>
                    <button onClick={() => void changeAgentStatus(agent)} disabled={pendingAction === `agent:${agent.id}`} className="flex w-full items-center justify-center gap-2 rounded-xl glass py-2 text-xs text-white disabled:opacity-50">
                      {agent.status === 'paused' ? <><Play size={13} /> Réactiver</> : <><Pause size={13} /> Mettre en pause</>}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
          <aside className="space-y-5">
            <section className="card rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Connexion modèle</h2><span className={`rounded-full px-2 py-1 text-[10px] ${statusClass(modelStatus)}`}>{modelStatusLabel}</span></div>
              <p className="text-sm font-medium text-white">{dashboard?.model.provider}</p>
              {dashboard?.model.model && <p className="mt-1 text-xs text-ink-300">Modèle utilisé : {dashboard.model.model}</p>}
              <p className="mt-2 text-xs text-ink-300">{modelStatus === 'local_only' ? 'Mode local actif. Aucun modèle ni statut fournisseur n’a été vérifié.' : modelStatus === 'available' ? `${dashboard?.model.models?.length ?? 0} modèle(s) détecté(s) via l’API xAI.` : dashboard?.model.error || 'Aucun modèle vérifié.'}</p>
            </section>
            <section className="card rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Activité récente</h2><button onClick={() => setTab('logs')} className="text-xs text-accent-blue">Journal</button></div>
              {logs.slice(0, 5).length ? <div className="space-y-3">{logs.slice(0, 5).map(log => <LogRow key={log.id} log={log} agent={agentsById.get(log.agentId)} />)}</div> : <EmptyState text="Aucune exécution enregistrée." />}
            </section>
          </aside>
        </div>
      )}

      {tab === 'missions' && (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold text-white">Missions persistantes</h2><p className="mt-1 text-xs text-ink-300">Les missions xAI et les simulations locales sont distinctes et étiquetées. Les demandes sensibles attendent une approbation.</p></div>
            <button onClick={() => { setUseShopifyData(false); setShowNewMission(true); }} className="inline-flex items-center gap-2 rounded-xl bg-gradient-accent px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Nouvelle mission</button>
          </div>
          {missions.length ? <div className="space-y-3">{missions.map(mission => <MissionCard key={mission.id} mission={mission} agent={agentsById.get(mission.agentId)} />)}</div> : <EmptyState text="Aucune mission n’a encore été exécutée." />}
        </section>
      )}

      {tab === 'logs' && (
        <section className="card rounded-2xl p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white"><FileText size={16} className="text-accent-blue" /> Journal des exécutions</h2>
          {logs.length ? <div className="space-y-4">{logs.map(log => <LogRow key={log.id} log={log} agent={agentsById.get(log.agentId)} />)}</div> : <EmptyState text="Le journal est vide." />}
        </section>
      )}

      {tab === 'approvals' && (
        <section className="space-y-3">
          <div className="mb-3"><h2 className="text-sm font-semibold text-white">Approbations humaines</h2><p className="mt-1 text-xs text-ink-300">Pour une simulation locale, approuver termine le test et rejeter le bloque. Aucune décision ne déclenche d’action externe ou d’appel xAI.</p></div>
          {approvals.length ? approvals.map(approval => {
            const agent = agentsById.get(approval.agentId || '');
            return (
              <article key={approval.id} className="card rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{approval.action}</h3>
                      {approval.executionMode === 'local_test' && <span className="rounded-full border border-accent-purple/30 px-2 py-1 text-[10px] text-ink-100">Simulation locale · sans xAI</span>}
                      <span className={`rounded-full px-2 py-1 text-[10px] ${statusClass(approval.status)}`}>{approval.status === 'pending' ? 'En attente' : approval.status === 'approved' ? 'Approuvée' : 'Rejetée'}</span>
                    </div>
                    <p className="text-xs text-ink-200">{approval.detail}</p>
                    <p className="mt-2 text-[10px] text-ink-400">{agent?.name ?? 'Agent'} · {approval.missionTitle || 'Mission'} · {dateLabel(approval.requestedAt)}</p>
                  </div>
                  {approval.status === 'pending' && <div className="flex gap-2">
                    <button onClick={() => void decideApproval(approval, 'approved')} disabled={pendingAction === `approval:${approval.id}`} className="rounded-lg bg-accent-green/15 px-3 py-2 text-xs font-semibold text-accent-green disabled:opacity-50">Approuver</button>
                    <button onClick={() => void decideApproval(approval, 'rejected')} disabled={pendingAction === `approval:${approval.id}`} className="rounded-lg bg-accent-red/15 px-3 py-2 text-xs font-semibold text-accent-red disabled:opacity-50">Rejeter</button>
                  </div>}
                </div>
              </article>
            );
          }) : <EmptyState text="Aucune approbation enregistrée." />}
        </section>
      )}

      {tab === 'models' && (
        <section className="card rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
             <div><h2 className="text-sm font-semibold text-white">Modèles xAI détectés</h2><p className="mt-1 text-xs text-ink-300">{modelStatus === 'local_only' ? 'Aucune requête fournisseur n’est effectuée en mode local.' : 'La liste provient de l’API xAI; aucune connexion fictive n’est préremplie.'}</p></div>
            <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] ${statusClass(modelStatus)}`}>{modelStatusLabel}</span>
          </div>
          {dashboard?.model.models?.length ? <div className="grid gap-3 sm:grid-cols-2">{dashboard.model.models.map(model => <div key={model} className="rounded-xl border border-nexora-500/10 p-4"><p className="text-sm font-medium text-white">{model}</p><p className="mt-1 text-xs text-ink-400">{model === dashboard.model.model ? 'Sélectionné automatiquement par le serveur' : 'Disponible via l’intégration'}</p></div>)}</div> : <div role="status" className="rounded-xl border border-accent-orange/15 p-4 text-sm text-ink-200">{modelStatus === 'local_only' ? 'Mode local actif : xAI n’a pas été contacté et aucun modèle n’a été vérifié.' : dashboard?.model.error || 'Aucun modèle retourné par xAI.'}</div>}
          <button onClick={() => void refresh(true)} disabled={refreshing} className="mt-4 inline-flex items-center gap-2 rounded-xl glass px-4 py-2 text-xs text-white disabled:opacity-50"><RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Actualiser les modèles</button>
        </section>
      )}

      {showNewMission && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm md:items-center md:p-4" onClick={() => setShowNewMission(false)}>
          <form onSubmit={submitMission} className="glass-strong w-full max-w-lg space-y-3 rounded-t-3xl p-6 md:rounded-3xl" onClick={event => event.stopPropagation()}>
            <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-bold text-white">{executionMode === 'local_test' ? 'Mission de test locale' : 'Lancer une mission xAI'}</h2><button type="button" onClick={() => setShowNewMission(false)} aria-label="Fermer" className="text-ink-300"><XCircle size={21} /></button></div>
            {dashboard?.localSimulationAvailable && <label className="block text-xs text-ink-200">Mode d’exécution<select value={executionMode} onChange={event => { setExecutionMode(event.target.value as 'xai' | 'local_test'); setUseShopifyData(false); }} className="mt-1.5 w-full rounded-xl border border-nexora-500/10 bg-ink-800 px-4 py-3 text-sm text-white">
              <option value="xai">xAI réel · crédits du fournisseur requis</option>
              <option value="local_test">Simulation locale · aucun crédit xAI</option>
            </select></label>}
            <p className="text-xs leading-relaxed text-ink-300">{executionMode === 'local_test' ? 'SIMULATION : résultat déterministe de test, sans génération IA, sans lecture de catalogue ni action externe. Le fournisseur xAI peut rester indisponible.' : 'Les agents rédigent des réponses via xAI. Le catalogue est lu uniquement par Commerce selon vos autorisations.'}</p>
            {executionMode === 'local_test' && <label className="flex items-start gap-3 text-xs text-ink-200"><input type="checkbox" checked={testApproval} onChange={event => setTestApproval(event.target.checked)} /> Tester aussi le parcours d’approbation humaine avant de terminer la simulation</label>}
            <label className="block text-xs text-ink-200">Agent<select value={missionAgentId} onChange={event => { setMissionAgentId(event.target.value); setUseShopifyData(false); }} className="mt-1.5 w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white">
              {agents.map(agent => <option key={agent.id} value={agent.id} className="bg-ink-850">{agent.name} — {agent.role}</option>)}
            </select></label>
            <label className="block text-xs text-ink-200">Titre<input required maxLength={160} value={missionTitle} onChange={event => setMissionTitle(event.target.value)} placeholder="Ex. Préparer une fiche produit" className="mt-1.5 w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white placeholder:text-ink-400" /></label>
            <label className="block text-xs text-ink-200">Consigne<textarea required maxLength={4000} rows={4} value={missionDescription} onChange={event => setMissionDescription(event.target.value)} placeholder="Décrivez le résultat attendu et les informations disponibles…" className="mt-1.5 w-full resize-none rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white placeholder:text-ink-400" /></label>
            <label className="block text-xs text-ink-200">Priorité<select value={missionPriority} onChange={event => setMissionPriority(event.target.value as MissionPriority)} className="mt-1.5 w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white"><option value="low">Basse</option><option value="medium">Moyenne</option><option value="high">Haute</option></select></label>
            {executionMode === 'xai' && missionAgentId === 'commerce' && (currentUser?.isAdmin || currentUser?.isSeller) && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-accent-blue/15 p-3 text-xs text-ink-200"><input type="checkbox" checked={useShopifyData} onChange={event => setUseShopifyData(event.target.checked)} className="mt-0.5 accent-blue-500" /><span>J’autorise cette mission à lire jusqu’à 20 produits et 20 commandes Shopify (sans nom, e-mail ni coordonnées client) et à transmettre ces données à xAI pour analyse.</span></label>}
            {executionMode === 'xai' && missionAgentId === 'commerce' && <p className="text-xs text-ink-300">Sans lecture Shopify, l’agent Commerce analyse uniquement votre catalogue vendeur Nexora. Ces données seront transmises à xAI pour cette mission.</p>}
            <div className="flex items-start gap-2 rounded-xl border border-accent-orange/15 p-3 text-xs text-ink-200"><AlertTriangle size={14} className="mt-0.5 shrink-0 text-accent-orange" />Les demandes de publication, paiement, suppression, envoi ou modification sont mises en attente d’approbation; l’approbation n’exécute pas d’action externe.</div>
            <button type="submit" disabled={submittingMission || !missionTitle.trim() || !missionDescription.trim()} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-accent py-3.5 font-semibold text-white disabled:opacity-50">{submittingMission ? <><RefreshCw size={15} className="animate-spin" /> Exécution en cours…</> : <><Sparkles size={16} /> Exécuter la mission</>}</button>
          </form>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return <div className="card rounded-2xl p-4"><p className="text-xs text-ink-300">{label}</p><p className="mt-2 text-xl font-bold text-white">{value}</p></div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-nexora-500/15 py-10 text-center text-sm text-ink-300">{text}</div>;
}

function MissionCard({ mission, agent }: { mission: AiMission; agent?: AiAgent }) {
  const Icon = agent ? iconMap[agent.icon] ?? Bot : Bot;
  return (
    <article className="card rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${agent?.color ?? 'from-ink-600 to-ink-700'}`}><Icon size={16} className="text-white" /></div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-white">{mission.title}</h3><span className={`rounded-full px-2 py-1 text-[10px] ${statusClass(mission.status)}`}>{missionLabels[mission.status]}</span><span className="rounded-full bg-ink-700/40 px-2 py-1 text-[10px] text-ink-300">Priorité {priorityLabels[mission.priority]}</span></div>
          <span className={`mb-2 inline-flex rounded-full border px-2 py-1 text-[10px] ${mission.executionMode === 'local_test' ? 'border-accent-purple/40 text-ink-100' : 'border-accent-blue/30 text-accent-blue'}`}>{mission.executionMode === 'local_test' ? 'SIMULATION LOCALE · 0 jeton xAI' : 'Mission xAI réelle'}</span>
          {mission.creatorVideoId && <span title={`Identifiant vidéo : ${mission.creatorVideoId}`} className="mb-2 ml-2 inline-flex rounded-full border border-accent-blue/20 bg-accent-blue/5 px-2 py-1 text-[10px] text-accent-blue">Vidéo liée · {mission.creatorVideoId.slice(-8)}</span>}
          <p className="text-xs text-ink-300">{mission.description}</p>
          <p className="mt-1 text-[10px] text-ink-400">{agent?.name ?? 'Agent'} · {dateLabel(mission.createdAt)}{mission.promptTokens + mission.completionTokens > 0 ? ` · ${mission.promptTokens + mission.completionTokens} tokens` : ''}</p>
          {mission.toolsUsed.length > 0 && <p className="mt-2 text-[10px] text-accent-blue">Outils utilisés : {mission.toolsUsed.map(tool => toolLabels[tool] ?? tool).join(' · ')}</p>}
          {mission.result && <div className="mt-3 whitespace-pre-wrap rounded-xl glass p-3 text-xs leading-relaxed text-ink-100">{mission.result}</div>}
          {mission.errorMessage && <div role="alert" className="mt-3 rounded-xl border border-red-400/15 p-3 text-xs text-red-200">{mission.errorMessage}</div>}
        </div>
      </div>
    </article>
  );
}

function LogRow({ log, agent }: { log: AiCommandCenter['logs'][number]; agent?: AiAgent }) {
  const Icon = log.kind === 'success' ? CheckCircle2 : log.kind === 'warning' || log.kind === 'error' ? AlertTriangle : Clock;
  const color = log.kind === 'success' ? 'text-accent-green' : log.kind === 'warning' || log.kind === 'error' ? 'text-accent-orange' : 'text-ink-400';
  return <div className="flex items-start gap-3"><Icon size={15} className={`mt-0.5 shrink-0 ${color}`} /><div className="min-w-0 flex-1"><p className="text-xs text-ink-100">{log.action}</p><p className="mt-1 text-[10px] text-ink-400">{agent?.name ?? 'Agent'} · {dateLabel(log.createdAt)}</p></div></div>;
}
