import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { agents, initialMissions, initialLogs, initialApprovals, initialCollaborations, initialModelConnections } from '@/data/agents';
import { formatPrice } from '@/data';
import type { AiAgent, AgentMission, AgentLogEntry, AgentApproval, AgentCollaboration, AiModelConnection } from '@/types';
import {
  Crown, Code2, Megaphone, Headphones, ShieldCheck, DollarSign, BarChart3,
  Flag, ShoppingBag, Lightbulb, Bot, Activity, CheckCircle2, Clock, AlertTriangle,
  Play, Pause, Plus, History, BellRing, UserCheck, XCircle, Sparkles, ChevronLeft,
  Network, Send, Zap, Plug, Unplug, TrendingUp,
} from 'lucide-react';

const iconMap: Record<string, typeof Crown> = {
  Crown, Code2, Megaphone, Headphones, ShieldCheck, DollarSign, BarChart3, Flag, ShoppingBag, Lightbulb,
};

type Tab = 'overview' | 'missions' | 'logs' | 'approvals' | 'collaboration' | 'models';

const statusLabel: Record<AiAgent['status'], string> = {
  active: 'Actif', standby: 'En veille', paused: 'En pause',
};
const missionStatusLabel: Record<AgentMission['status'], string> = {
  queued: 'En file', running: 'En cours', review: 'Révision', done: 'Terminée', blocked: 'Bloquée',
};
const priorityLabel: Record<AgentMission['priority'], string> = {
  low: 'Basse', medium: 'Moyenne', high: 'Haute',
};
const collabStatusLabel: Record<AgentCollaboration['status'], string> = {
  proposed: 'Proposée', active: 'Active', completed: 'Terminée',
};
const providerLabel: Record<AiModelConnection['provider'], string> = {
  openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', mistral: 'Mistral AI', custom: 'Personnalisé',
};

export default function CommandCenter() {
  const { navigate, showToast } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [agentsState, setAgentsState] = useState<AiAgent[]>(agents);
  const [missions, setMissions] = useState<AgentMission[]>(initialMissions);
  const [logs, setLogs] = useState<AgentLogEntry[]>(initialLogs);
  const [approvals, setApprovals] = useState<AgentApproval[]>(initialApprovals);
  const [collaborations, setCollaborations] = useState<AgentCollaboration[]>(initialCollaborations);
  const [models, setModels] = useState<AiModelConnection[]>(initialModelConnections);
  const [selectedAgent, setSelectedAgent] = useState<AiAgent | null>(null);
  const [showNewMission, setShowNewMission] = useState(false);
  const [missionAgentId, setMissionAgentId] = useState('executive');
  const [missionTitle, setMissionTitle] = useState('');
  const [missionDesc, setMissionDesc] = useState('');
  const [missionPriority, setMissionPriority] = useState<AgentMission['priority']>('medium');
  const [showNewCollab, setShowNewCollab] = useState(false);
  const [collabLead, setCollabLead] = useState('executive');
  const [collabParticipants, setCollabParticipants] = useState<string[]>([]);
  const [collabTopic, setCollabTopic] = useState('');
  const [collabSummary, setCollabSummary] = useState('');
  const [selectedCollabId, setSelectedCollabId] = useState<string | null>(null);
  const [collabReply, setCollabReply] = useState('');
  const [collabReplyAs, setCollabReplyAs] = useState('executive');

  const addLog = (agentId: string, action: string, kind: AgentLogEntry['kind'] = 'info') => {
    setLogs((prev) => [{
      id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      agentId,
      action,
      time: 'À l\'instant',
      kind,
    }, ...prev]);
  };

  const toggleAgent = (id: string) => {
    setAgentsState((prev) => prev.map((a) => {
      if (a.id !== id) return a;
      const next = a.status === 'active' ? 'paused' : 'active';
      addLog(id, `${a.name} ${next === 'active' ? 'réactivé' : 'mis en pause'} par l'opérateur humain`, 'info');
      return { ...a, status: next };
    }));
  };

  const handleApproval = (id: string, approved: boolean) => {
    const ap = approvals.find((a) => a.id === id);
    setApprovals((prev) => prev.map((a) => a.id === id ? { ...a, status: approved ? 'approved' : 'rejected' } : a));
    if (ap) {
      addLog(ap.agentId, `${ap.action} ${approved ? 'approuvé' : 'rejeté'} par autorisation humaine`, approved ? 'success' : 'warning');
    }
    showToast(approved ? 'Action approuvée — l\'agent peut procéder' : 'Action rejetée', approved ? 'success' : 'info');
  };

  const handleCreateMission = () => {
    if (!missionTitle.trim()) {
      showToast('Donnez un titre à la mission', 'error');
      return;
    }
    const agent = agentsState.find((a) => a.id === missionAgentId);
    setMissions((prev) => [{
      id: `ms_${Date.now()}`,
      agentId: missionAgentId,
      title: missionTitle,
      description: missionDesc,
      status: 'queued',
      priority: missionPriority,
      createdAt: 'À l\'instant',
    }, ...prev]);
    addLog(missionAgentId, `Mission assignée: "${missionTitle}"`, 'info');
    showToast(`Mission confiée à ${agent?.name ?? 'l\'agent'}`);
    setMissionTitle('');
    setMissionDesc('');
    setMissionPriority('medium');
    setShowNewMission(false);
  };

  const toggleModelConnection = (modelId: string) => {
    setModels((prev) => prev.map((m) => {
      if (m.modelId !== modelId) return m;
      const next = m.status === 'connected' ? 'disconnected' : 'connected';
      const agentNames = m.agentIds.map((id) => agentsState.find((a) => a.id === id)?.name).filter(Boolean).join(', ');
      addLog(m.agentIds[0] ?? 'executive', `Modèle ${m.modelName} ${next === 'connected' ? 'connecté' : 'déconnecté'} pour ${agentNames}`, next === 'connected' ? 'success' : 'info');
      if (next === 'connected') {
        showToast(`${m.modelName} connecté — le suivi de coûts est actif`);
      } else {
        showToast(`${m.modelName} déconnecté`);
      }
      return { ...m, status: next, lastConnectedAt: next === 'connected' ? 'À l\'instant' : m.lastConnectedAt };
    }));
    setAgentsState((prev) => prev.map((a) => {
      const isAssigned = models.find((m) => m.modelId === models.find(mm => mm.agentIds.includes(a.id))?.modelId);
      const connected = models.some((m) => m.agentIds.includes(a.id) && (m.status === 'connected' || (m.modelId === isAssigned?.modelId && m.status === 'connected')));
      return connected ? { ...a, aiConnected: true } : a;
    }));
  };

  const handleCreateCollab = () => {
    if (!collabTopic.trim()) {
      showToast('Donnez un sujet à la collaboration', 'error');
      return;
    }
    if (collabParticipants.length === 0) {
      showToast('Sélectionnez au moins un participant', 'error');
      return;
    }
    const lead = agentsState.find((a) => a.id === collabLead);
    setCollaborations((prev) => [{
      id: `col_${Date.now()}`,
      leadAgentId: collabLead,
      participantIds: collabParticipants,
      topic: collabTopic,
      summary: collabSummary,
      status: 'active',
      createdAt: 'À l\'instant',
      approvedBy: 'human',
      exchanges: [{
        id: `e_${Date.now()}`,
        agentId: collabLead,
        message: `Collaboration ouverte. Objectif: ${collabTopic}.`,
        time: 'À l\'instant',
      }],
    }, ...prev]);
    addLog(collabLead, `Collaboration lancée par ${lead?.name}: "${collabTopic}"`, 'info');
    showToast('Collaboration démarrée');
    setCollabTopic('');
    setCollabSummary('');
    setCollabParticipants([]);
    setShowNewCollab(false);
  };

  const toggleParticipant = (id: string) => {
    setCollabParticipants((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  };

  const sendCollabReply = (collabId: string) => {
    if (!collabReply.trim()) return;
    setCollaborations((prev) => prev.map((c) => c.id === collabId ? {
      ...c,
      exchanges: [...c.exchanges, {
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        agentId: collabReplyAs,
        message: collabReply,
        time: 'À l\'instant',
      }],
    } : c));
    addLog(collabReplyAs, `Message dans la collaboration: "${collabReply.slice(0, 50)}${collabReply.length > 50 ? '...' : ''}"`, 'info');
    setCollabReply('');
  };

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const activeAgents = agentsState.filter((a) => a.status === 'active').length;
  const runningMissions = missions.filter((m) => m.status === 'running' || m.status === 'queued').length;
  const totalCost = models.reduce((s, m) => s + m.costUsdThisMonth, 0);
  const connectedModels = models.filter((m) => m.status === 'connected').length;
  const activeCollabs = collaborations.filter((c) => c.status === 'active').length;

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'overview', label: 'Vue d\'ensemble' },
    { key: 'missions', label: 'Missions', count: runningMissions },
    { key: 'collaboration', label: 'Collaboration', count: activeCollabs },
    { key: 'logs', label: 'Journal' },
    { key: 'approvals', label: 'Approbations', count: pendingApprovals.length },
    { key: 'models', label: 'Connexions IA' },
  ];

  const selectedCollab = collaborations.find((c) => c.id === selectedCollabId);

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <button onClick={() => navigate('home')} className="flex items-center gap-2 text-ink-200 hover:text-white mb-4 text-sm">
        <ChevronLeft size={18} /> Retour
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-accent flex items-center justify-center glow-blue">
            <Bot size={26} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-gradient">NEXORA COMMAND CENTER</h1>
            <p className="text-sm text-ink-300">10 agents IA sous contrôle humain</p>
          </div>
        </div>
        <div className="glass rounded-2xl px-4 py-3 grid grid-cols-4 gap-4 text-center">
          <div>
            <p className="text-lg font-bold text-white">{activeAgents}/10</p>
            <p className="text-[10px] text-ink-300 uppercase tracking-wider">Actifs</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white">{runningMissions}</p>
            <p className="text-[10px] text-ink-300 uppercase tracking-wider">Missions</p>
          </div>
          <div>
            <p className="text-lg font-bold text-accent-blue">{connectedModels}/4</p>
            <p className="text-[10px] text-ink-300 uppercase tracking-wider">Modèles IA</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white">{formatPrice(totalCost)}</p>
            <p className="text-[10px] text-ink-300 uppercase tracking-wider">Coût IA</p>
          </div>
        </div>
      </div>

      <div className="glass rounded-xl p-3 mb-6 flex items-start gap-2">
        <AlertTriangle size={14} className="text-accent-orange mt-0.5 shrink-0" />
        <p className="text-xs text-ink-200">
          <strong className="text-accent-orange">Architecture préparatoire:</strong> les agents ne sont pas encore connectés à de véritables modèles d'IA. Aucune action sensible (paiement, suppression, bannissement) ne s'exécute sans autorisation humaine explicite.
        </p>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${
              tab === t.key ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'
            }`}
          >
            {t.label}
            {!!t.count && (
              <span className="bg-accent-pink text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {agentsState.map((agent) => {
            const Icon = iconMap[agent.icon] ?? Bot;
            const agentModel = models.find((m) => m.agentIds.includes(agent.id) && m.status === 'connected');
            return (
              <div key={agent.id} className="card card-hover rounded-2xl p-4 flex flex-col">
                <div className="flex items-start gap-3 mb-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${agent.color} flex items-center justify-center shrink-0`}>
                    <Icon size={18} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{agent.name}</p>
                    <p className="text-xs text-ink-300">{agent.role}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                    agent.status === 'active' ? 'bg-accent-green/15 text-accent-green' : agent.status === 'standby' ? 'bg-accent-orange/15 text-accent-orange' : 'bg-ink-700/40 text-ink-300'
                  }`}>
                    {statusLabel[agent.status]}
                  </span>
                </div>

                <p className="text-xs text-ink-300 line-clamp-2 mb-3">{agent.description}</p>

                <div className="mb-3">
                  <div className="flex justify-between text-[10px] text-ink-300 mb-1">
                    <span className="flex items-center gap-1"><Activity size={10} /> Activité</span>
                    <span>{agent.activityLevel}%</span>
                  </div>
                  <div className="h-1.5 bg-ink-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${agent.status === 'active' ? 'bg-gradient-accent' : 'bg-ink-500'}`} style={{ width: `${agent.status === 'paused' ? 0 : agent.activityLevel}%` }} />
                  </div>
                </div>

                {agentModel && (
                  <div className="flex items-center gap-1.5 mb-2 text-[10px] text-accent-green">
                    <Zap size={10} /> IA: {agentModel.modelName}
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-ink-300 mt-auto pt-2 border-t border-nexora-500/10">
                  <span>{agent.tasksDone} tâches · {agent.successRate}% réussite</span>
                  <button
                    onClick={() => toggleAgent(agent.id)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                      agent.status === 'active' ? 'bg-accent-orange/15 hover:bg-accent-orange/25' : 'bg-accent-green/15 hover:bg-accent-green/25'
                    }`}
                    title={agent.status === 'active' ? 'Mettre en pause' : 'Réactiver'}
                  >
                    {agent.status === 'active' ? <Pause size={12} className="text-accent-orange" /> : <Play size={12} className="text-accent-green" />}
                  </button>
                </div>

                <button
                  onClick={() => setSelectedAgent(agent)}
                  className="mt-2 text-xs text-accent-blue hover:text-white transition-colors text-left"
                >
                  Voir détails et permissions →
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'missions' && (
        <div>
          <button
            onClick={() => setShowNewMission(true)}
            className="mb-4 bg-gradient-accent text-white text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 hover:scale-[1.02] transition-transform"
          >
            <Plus size={16} /> Créer une mission
          </button>
          <div className="space-y-3">
            {missions.map((m) => {
              const agent = agentsState.find((a) => a.id === m.agentId);
              const Icon = iconMap[agent?.icon ?? 'Bot'] ?? Bot;
              return (
                <div key={m.id} className="card rounded-2xl p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${agent?.color ?? 'from-ink-600 to-ink-700'} flex items-center justify-center shrink-0`}>
                      <Icon size={16} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-white">{m.title}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                          m.status === 'done' ? 'bg-accent-green/15 text-accent-green'
                          : m.status === 'running' ? 'bg-accent-blue/15 text-accent-blue'
                          : m.status === 'review' ? 'bg-accent-orange/15 text-accent-orange'
                          : m.status === 'blocked' ? 'bg-accent-red/15 text-accent-red'
                          : 'bg-ink-700/40 text-ink-300'
                        }`}>
                          {missionStatusLabel[m.status]}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                          m.priority === 'high' ? 'bg-accent-pink/15 text-accent-pink' : m.priority === 'medium' ? 'bg-accent-blue/15 text-accent-blue' : 'bg-ink-700/40 text-ink-300'
                        }`}>
                          Priorité {priorityLabel[m.priority].toLowerCase()}
                        </span>
                      </div>
                      <p className="text-xs text-ink-300">{m.description}</p>
                      <p className="text-[10px] text-ink-400 mt-1">{agent?.name} · {m.createdAt}</p>
                      {m.result && (
                        <div className="glass rounded-xl p-2.5 mt-2">
                          <p className="text-xs text-ink-100"><strong className="text-accent-green">Résultat:</strong> {m.result}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'collaboration' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-ink-300 flex items-center gap-1.5">
              <Network size={14} className="text-accent-blue" /> Collaboration contrôlée entre agents — toute initiative sensible reste soumise à approbation humaine.
            </p>
            <button
              onClick={() => setShowNewCollab(true)}
              className="bg-gradient-accent text-white text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 hover:scale-[1.02] transition-transform"
            >
              <Plus size={16} /> Nouvelle collaboration
            </button>
          </div>
          <div className="space-y-3">
            {collaborations.map((c) => {
              const lead = agentsState.find((a) => a.id === c.leadAgentId);
              const LeadIcon = iconMap[lead?.icon ?? 'Bot'] ?? Bot;
              const allIds = [c.leadAgentId, ...c.participantIds];
              return (
                <div key={c.id} className="card rounded-2xl p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${lead?.color ?? 'from-ink-600 to-ink-700'} flex items-center justify-center shrink-0`}>
                      <LeadIcon size={16} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <p className="text-sm font-semibold text-white">{c.topic}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                          c.status === 'active' ? 'bg-accent-blue/15 text-accent-blue'
                          : c.status === 'completed' ? 'bg-accent-green/15 text-accent-green'
                          : 'bg-accent-orange/15 text-accent-orange'
                        }`}>
                          {collabStatusLabel[c.status]}
                        </span>
                        {c.approvedBy === 'human' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent-purple/15 text-accent-purple flex items-center gap-1">
                            <UserCheck size={10} /> Validé par humain
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-300">{c.summary}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[10px] text-ink-400">Participants:</span>
                        {allIds.map((id) => {
                          const a = agentsState.find((ag) => ag.id === id);
                          const Icon = iconMap[a?.icon ?? 'Bot'] ?? Bot;
                          const isLead = id === c.leadAgentId;
                          return (
                            <span key={id} className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full ${isLead ? 'bg-accent-purple/15 text-accent-purple' : 'bg-ink-700/40 text-ink-200'}`}>
                              <Icon size={10} /> {a?.role}
                            </span>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-2 border-t border-nexora-500/10">
                        <p className="text-[10px] text-ink-400">{c.exchanges.length} échanges · {c.createdAt}</p>
                        <button
                          onClick={() => setSelectedCollabId(c.id)}
                          className="text-xs text-accent-blue hover:text-white transition-colors"
                        >
                          Ouvrir la conversation →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <History size={16} className="text-accent-blue" /> Historique des actions
          </h3>
          <div className="space-y-3">
            {logs.map((l) => {
              const agent = agentsState.find((a) => a.id === l.agentId);
              const Icon = iconMap[agent?.icon ?? 'Bot'] ?? Bot;
              return (
                <div key={l.id} className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${agent?.color ?? 'from-ink-600 to-ink-700'} flex items-center justify-center shrink-0`}>
                    <Icon size={14} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-ink-100">{l.action}</p>
                    <p className="text-[10px] text-ink-400 mt-0.5">{agent?.name} · {l.time}</p>
                  </div>
                  <div className="shrink-0 pt-1">
                    {l.kind === 'success' && <CheckCircle2 size={14} className="text-accent-green" />}
                    {l.kind === 'warning' && <AlertTriangle size={14} className="text-accent-orange" />}
                    {l.kind === 'info' && <Clock size={14} className="text-ink-300" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-3">
          {approvals.map((ap) => {
            const agent = agentsState.find((a) => a.id === ap.agentId);
            const Icon = iconMap[agent?.icon ?? 'Bot'] ?? Bot;
            return (
              <div key={ap.id} className="card rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${agent?.color ?? 'from-ink-600 to-ink-700'} flex items-center justify-center shrink-0`}>
                    <Icon size={16} className="text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-white">{ap.action}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                        ap.risk === 'high' ? 'bg-accent-red/15 text-accent-red' : ap.risk === 'medium' ? 'bg-accent-orange/15 text-accent-orange' : 'bg-ink-700/40 text-ink-300'
                      }`}>
                        Risque {ap.risk === 'high' ? 'élevé' : ap.risk === 'medium' ? 'moyen' : 'faible'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-300">{ap.detail}</p>
                    <p className="text-[10px] text-ink-400 mt-1">{agent?.name} · {ap.date}</p>
                  </div>
                  <div className="shrink-0">
                    {ap.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApproval(ap.id, true)}
                          className="px-3 py-1.5 rounded-xl bg-accent-green/15 text-accent-green text-xs font-semibold hover:bg-accent-green/25 transition-colors"
                        >
                          Approuver
                        </button>
                        <button
                          onClick={() => handleApproval(ap.id, false)}
                          className="px-3 py-1.5 rounded-xl bg-accent-red/15 text-accent-red text-xs font-semibold hover:bg-accent-red/25 transition-colors"
                        >
                          Rejeter
                        </button>
                      </div>
                    ) : (
                      <span className={`text-xs px-3 py-1.5 rounded-full flex items-center gap-1 ${
                        ap.status === 'approved' ? 'bg-accent-green/15 text-accent-green' : 'bg-ink-700/40 text-ink-300'
                      }`}>
                        {ap.status === 'approved' ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {ap.status === 'approved' ? 'Approuvé' : 'Rejeté'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {approvals.length === 0 && (
            <div className="text-center py-16">
              <UserCheck size={40} className="text-ink-500 mx-auto mb-3" />
              <p className="text-ink-200">Aucune demande d'autorisation</p>
            </div>
          )}
        </div>
      )}

      {tab === 'models' && (
        <div className="space-y-4">
          <div className="glass rounded-xl p-3 flex items-start gap-2">
            <Zap size={14} className="text-accent-blue mt-0.5 shrink-0" />
            <p className="text-xs text-ink-200">
              <strong className="text-accent-blue">Connexion IA:</strong> connectez un modèle pour activer le suivi de consommation (tokens) et de coûts (USD) par agent. Chaque modèle reste dans son budget mensuel et toute action sensible requiert toujours l'autorisation humaine.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {models.map((m) => (
              <div key={m.modelId} className="card rounded-2xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${m.status === 'connected' ? 'bg-gradient-accent' : 'bg-ink-700/50'}`}>
                      <Bot size={18} className="text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{m.modelName}</p>
                      <p className="text-[10px] text-ink-300">{providerLabel[m.provider]}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                    m.status === 'connected' ? 'bg-accent-green/15 text-accent-green' : 'bg-ink-700/40 text-ink-300'
                  }`}>
                    {m.status === 'connected' ? 'Connecté' : m.status === 'error' ? 'Erreur' : 'Déconnecté'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {m.agentIds.map((id) => {
                    const a = agentsState.find((ag) => ag.id === id);
                    const Icon = iconMap[a?.icon ?? 'Bot'] ?? Bot;
                    return (
                      <span key={id} className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-ink-700/40 text-ink-200">
                        <Icon size={10} /> {a?.role}
                      </span>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center mb-3">
                  <div>
                    <p className="text-sm font-bold text-white">{(m.tokensThisMonth / 1000).toFixed(1)}K</p>
                    <p className="text-[9px] text-ink-300 uppercase tracking-wider">Tokens</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-accent-green">{formatPrice(m.costUsdThisMonth)}</p>
                    <p className="text-[9px] text-ink-300 uppercase tracking-wider">Coût</p>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{formatPrice(m.monthlyBudgetUsd)}</p>
                    <p className="text-[9px] text-ink-300 uppercase tracking-wider">Budget</p>
                  </div>
                </div>

                {m.status === 'connected' && m.monthlyBudgetUsd > 0 && (
                  <div className="mb-3">
                    <div className="flex justify-between text-[10px] text-ink-300 mb-1">
                      <span className="flex items-center gap-1"><TrendingUp size={10} /> Budget utilisé</span>
                      <span>{Math.round((m.costUsdThisMonth / m.monthlyBudgetUsd) * 100)}%</span>
                    </div>
                    <div className="h-1.5 bg-ink-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-accent" style={{ width: `${Math.min((m.costUsdThisMonth / m.monthlyBudgetUsd) * 100, 100)}%` }} />
                    </div>
                  </div>
                )}

                <button
                  onClick={() => toggleModelConnection(m.modelId)}
                  className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    m.status === 'connected'
                      ? 'bg-accent-red/15 text-accent-red hover:bg-accent-red/25'
                      : 'bg-gradient-accent text-white hover:scale-[1.01]'
                  }`}
                >
                  {m.status === 'connected' ? <><Unplug size={14} /> Déconnecter</> : <><Plug size={14} /> Connecter</>}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedAgent && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setSelectedAgent(null)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto scrollbar-thin p-6 animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${selectedAgent.color} flex items-center justify-center`}>
                {(() => { const Icon = iconMap[selectedAgent.icon] ?? Bot; return <Icon size={22} className="text-white" />; })()}
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-bold text-white">{selectedAgent.name}</h2>
                <p className="text-xs text-ink-300">{selectedAgent.role} · {statusLabel[selectedAgent.status]}</p>
              </div>
              <button onClick={() => setSelectedAgent(null)} className="text-ink-200 hover:text-white">
                <XCircle size={22} />
              </button>
            </div>

            <p className="text-sm text-ink-200 mb-4">{selectedAgent.description}</p>

            <div className="space-y-4 mb-4">
              <div>
                <h4 className="text-xs font-semibold text-ink-200 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <CheckCircle2 size={12} className="text-accent-green" /> Permissions autonomes
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedAgent.permissions.map((p) => (
                    <span key={p} className="text-[11px] px-2.5 py-1 rounded-full bg-accent-green/10 text-accent-green border border-accent-green/20">{p}</span>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-ink-200 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <BellRing size={12} className="text-accent-orange" /> Nécessite une autorisation humaine
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedAgent.requiresApproval.map((p) => (
                    <span key={p} className="text-[11px] px-2.5 py-1 rounded-full bg-accent-orange/10 text-accent-orange border border-accent-orange/20">{p}</span>
                  ))}
                </div>
              </div>
            </div>

            <div className="card rounded-2xl p-4 mb-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-lg font-bold text-white">{selectedAgent.tasksDone}</p>
                  <p className="text-[10px] text-ink-300">Tâches réalisées</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-accent-green">{selectedAgent.successRate}%</p>
                  <p className="text-[10px] text-ink-300">Réussite</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">{formatPrice(selectedAgent.costUsd)}</p>
                  <p className="text-[10px] text-ink-300">Coût IA</p>
                </div>
              </div>
            </div>

            <div className="glass rounded-xl p-3">
              <p className="text-xs text-ink-200">
                <strong className="text-accent-purple"><Sparkles size={11} className="inline mr-1" />Connexion IA:</strong> non connecté — les réponses sont préparatoires. Le suivi de consommation (tokens, coût en USD) s'activera à la connexion d'un véritable modèle depuis l'onglet Connexions IA.
              </p>
            </div>
          </div>
        </div>
      )}

      {showNewMission && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setShowNewMission(false)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-md p-6 animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Nouvelle mission</h2>

            <label className="text-xs text-ink-200 mb-1.5 block">Agent assigné</label>
            <select
              value={missionAgentId}
              onChange={(e) => setMissionAgentId(e.target.value)}
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white outline-none border border-nexora-500/10 mb-3"
            >
              {agentsState.map((a) => <option key={a.id} value={a.id} className="bg-ink-850">{a.name} — {a.role}</option>)}
            </select>

            <label className="text-xs text-ink-200 mb-1.5 block">Titre</label>
            <input
              value={missionTitle}
              onChange={(e) => setMissionTitle(e.target.value)}
              placeholder="ex: Analyser les ventes de la semaine"
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 mb-3"
            />

            <label className="text-xs text-ink-200 mb-1.5 block">Description</label>
            <textarea
              value={missionDesc}
              onChange={(e) => setMissionDesc(e.target.value)}
              rows={3}
              placeholder="Décrivez la mission..."
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 resize-none mb-3"
            />

            <label className="text-xs text-ink-200 mb-1.5 block">Priorité</label>
            <div className="flex gap-2 mb-5">
              {(['low', 'medium', 'high'] as AgentMission['priority'][]).map((p) => (
                <button
                  key={p}
                  onClick={() => setMissionPriority(p)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    missionPriority === p ? 'bg-gradient-accent text-white' : 'glass text-ink-200'
                  }`}
                >
                  {priorityLabel[p]}
                </button>
              ))}
            </div>

            <div className="glass rounded-xl p-3 mb-4">
              <p className="text-xs text-ink-200">
                <strong className="text-accent-orange">Mode préparatoire:</strong> sans IA connectée, la mission est enregistrée et suivie, mais aucune analyse réelle n'est produite.
              </p>
            </div>

            <button onClick={handleCreateMission} className="w-full bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl hover:scale-[1.01] transition-transform">
              Assigner la mission
            </button>
          </div>
        </div>
      )}

      {showNewCollab && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setShowNewCollab(false)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-md max-h-[85vh] overflow-y-auto scrollbar-thin p-6 animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Nouvelle collaboration</h2>

            <label className="text-xs text-ink-200 mb-1.5 block">Agent coordinateur (lead)</label>
            <select
              value={collabLead}
              onChange={(e) => setCollabLead(e.target.value)}
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white outline-none border border-nexora-500/10 mb-3"
            >
              {agentsState.map((a) => <option key={a.id} value={a.id} className="bg-ink-850">{a.name} — {a.role}</option>)}
            </select>

            <label className="text-xs text-ink-200 mb-2 block">Agents participants</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {agentsState.filter((a) => a.id !== collabLead).map((a) => {
                const Icon = iconMap[a.icon] ?? Bot;
                const selected = collabParticipants.includes(a.id);
                return (
                  <button
                    key={a.id}
                    onClick={() => toggleParticipant(a.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                      selected ? 'bg-gradient-accent text-white' : 'glass text-ink-200 hover:text-white'
                    }`}
                  >
                    <Icon size={12} /> {a.role}
                  </button>
                );
              })}
            </div>

            <label className="text-xs text-ink-200 mb-1.5 block">Sujet</label>
            <input
              value={collabTopic}
              onChange={(e) => setCollabTopic(e.target.value)}
              placeholder="ex: Stratégie d'acquisition Q1"
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 mb-3"
            />

            <label className="text-xs text-ink-200 mb-1.5 block">Objectif</label>
            <textarea
              value={collabSummary}
              onChange={(e) => setCollabSummary(e.target.value)}
              rows={3}
              placeholder="Décrivez l'objectif de la collaboration..."
              className="w-full bg-ink-800/60 rounded-xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 resize-none mb-4"
            />

            <div className="glass rounded-xl p-3 mb-4">
              <p className="text-xs text-ink-200">
                <strong className="text-accent-purple">Contrôle humain:</strong> la collaboration est tracée. Toute action sensible issue de la collaboration reste soumise à approbation humaine.
              </p>
            </div>

            <button onClick={handleCreateCollab} className="w-full bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl hover:scale-[1.01] transition-transform">
              Lancer la collaboration
            </button>
          </div>
        </div>
      )}

      {selectedCollab && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setSelectedCollabId(null)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-nexora-500/15">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Network size={18} className="text-accent-blue" />
                  <h2 className="text-lg font-bold text-white">{selectedCollab.topic}</h2>
                </div>
                <button onClick={() => setSelectedCollabId(null)} className="text-ink-200 hover:text-white">
                  <XCircle size={22} />
                </button>
              </div>
              <p className="text-xs text-ink-300">{selectedCollab.summary}</p>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-3">
              {selectedCollab.exchanges.map((ex) => {
                const a = agentsState.find((ag) => ag.id === ex.agentId);
                const Icon = iconMap[a?.icon ?? 'Bot'] ?? Bot;
                const isLead = ex.agentId === selectedCollab.leadAgentId;
                return (
                  <div key={ex.id} className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${a?.color ?? 'from-ink-600 to-ink-700'} flex items-center justify-center shrink-0`}>
                      <Icon size={14} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-white">{a?.name}</p>
                        {isLead && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-accent-purple/15 text-accent-purple">Lead</span>}
                        <span className="text-[10px] text-ink-400">{ex.time}</span>
                      </div>
                      <p className="text-xs text-ink-100 mt-0.5">{ex.message}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-nexora-500/15">
              <div className="flex items-center gap-2 mb-2">
                <select
                  value={collabReplyAs}
                  onChange={(e) => setCollabReplyAs(e.target.value)}
                  className="bg-ink-800/60 rounded-lg px-2 py-1.5 text-[11px] text-white outline-none border border-nexora-500/10"
                >
                  {selectedCollab && [selectedCollab.leadAgentId, ...selectedCollab.participantIds].map((id) => {
                    const a = agentsState.find((ag) => ag.id === id);
                    return <option key={id} value={id} className="bg-ink-850">{a?.role}</option>;
                  })}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={collabReply}
                  onChange={(e) => setCollabReply(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendCollabReply(selectedCollab.id); }}
                  placeholder="Message de l'agent..."
                  className="flex-1 bg-ink-800/60 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10"
                />
                <button
                  onClick={() => sendCollabReply(selectedCollab.id)}
                  className="bg-gradient-accent text-white px-4 rounded-xl flex items-center justify-center hover:scale-[1.02] transition-transform"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
