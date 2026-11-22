import type { AiAgent, AgentMission, AgentLogEntry, AgentApproval, AgentCollaboration, AiModelConnection } from '@/types';

export const agents: AiAgent[] = [
  { id: 'executive', name: 'Executive Agent', role: 'Coordination', description: 'Coordonne les agents, définit les priorités, planifie les missions et produit des rapports stratégiques.', icon: 'Crown', color: 'from-accent-blue to-nexora-500', status: 'active', activityLevel: 72, permissions: ['Planifier les missions', 'Assigner les tâches', 'Rédiger des rapports'], requiresApproval: ['Modification des priorités globales'], tasksDone: 342, successRate: 98, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'tech', name: 'Tech Agent', role: 'Technique', description: 'Analyse le code, détecte les bugs, améliore les performances, la sécurité et l\'architecture.', icon: 'Code2', color: 'from-accent-blue to-accent-green', status: 'active', activityLevel: 85, permissions: ['Analyser le code', 'Proposer des correctifs'], requiresApproval: ['Déploiement en production'], tasksDone: 218, successRate: 96, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'marketing', name: 'Marketing Agent', role: 'Croissance', description: 'Prépare les campagnes, stratégies de croissance, publicités et acquisition d\'utilisateurs.', icon: 'Megaphone', color: 'from-accent-orange to-accent-pink', status: 'active', activityLevel: 64, permissions: ['Créer des campagnes', 'Analyser les tendances'], requiresApproval: ['Lancement publicitaire payant'], tasksDone: 156, successRate: 94, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'support', name: 'Support Agent', role: 'Assistance', description: 'Répond aux utilisateurs, gère les questions et analyse les problèmes clients.', icon: 'Headphones', color: 'from-accent-green to-nexora-500', status: 'active', activityLevel: 91, permissions: ['Répondre aux questions fréquentes', 'Créer des tickets'], requiresApproval: ['Remboursement client'], tasksDone: 2841, successRate: 97, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'security', name: 'Security Agent', role: 'Sécurité', description: 'Détecte les fraudes, activités suspectes, spam et risques de sécurité.', icon: 'ShieldCheck', color: 'from-accent-red to-accent-purple', status: 'active', activityLevel: 78, permissions: ['Détecter les anomalies', 'Geler temporairement une session'], requiresApproval: ['Bannissement définitif', 'Suppression de compte'], tasksDone: 489, successRate: 99, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'finance', name: 'Finance Agent', role: 'Finances', description: 'Analyse revenus, dépenses, commissions, profits et prévisions en USD.', icon: 'DollarSign', color: 'from-accent-green to-accent-blue', status: 'active', activityLevel: 58, permissions: ['Générer des rapports financiers', 'Détecter des écarts'], requiresApproval: ['Virement', 'Paiement', 'Remboursement'], tasksDone: 127, successRate: 99, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'analytics', name: 'Analytics Agent', role: 'Analyse', description: 'Analyse utilisateurs, croissance, engagement, vidéos, statistiques et performances.', icon: 'BarChart3', color: 'from-nexora-500 to-accent-blue', status: 'active', activityLevel: 83, permissions: ['Analyser les métriques', 'Créer des tableaux de bord'], requiresApproval: ['Export de données sensibles'], tasksDone: 634, successRate: 98, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'moderation', name: 'Moderation Agent', role: 'Modération', description: 'Examine les signalements, contenus abusifs, commentaires et violations.', icon: 'Flag', color: 'from-accent-orange to-accent-red', status: 'active', activityLevel: 88, permissions: ['Masquer temporairement un contenu', 'Alerter la modération humaine'], requiresApproval: ['Suppression irréversible', 'Bannissement'], tasksDone: 1973, successRate: 95, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'commerce', name: 'Commerce Agent', role: 'Commerce', description: 'Gère l\'analyse des boutiques, produits, ventes, commandes et stratégies commerciales.', icon: 'ShoppingBag', color: 'from-accent-purple to-accent-pink', status: 'active', activityLevel: 69, permissions: ['Analyser les ventes', 'Suggérer des prix'], requiresApproval: ['Modification de prix en masse'], tasksDone: 512, successRate: 96, aiConnected: false, tokensUsed: 0, costUsd: 0 },
  { id: 'creator', name: 'Creator Agent', role: 'Création', description: 'Génère idées de vidéos, scripts, titres, hashtags, calendriers et stratégies créateurs.', icon: 'Lightbulb', color: 'from-accent-pink to-accent-purple', status: 'standby', activityLevel: 41, permissions: ['Générer des idées', 'Rédiger des scripts'], requiresApproval: ['Publication automatique'], tasksDone: 89, successRate: 93, aiConnected: false, tokensUsed: 0, costUsd: 0 },
];

export const initialMissions: AgentMission[] = [
  { id: 'ms1', agentId: 'tech', title: 'Audit des performances du fil vidéo', description: 'Analyser le temps de chargement du feed et proposer 3 optimisations concrètes.', status: 'running', priority: 'high', createdAt: 'Aujourd\'hui, 09:12' },
  { id: 'ms2', agentId: 'security', title: 'Détection de comptes spam', description: 'Identifier les comportements suspects parmi les inscriptions des 7 derniers jours.', status: 'review', priority: 'high', createdAt: 'Aujourd\'hui, 08:40', result: '12 comptes suspects détectés — gel temporaire appliqué, bannissement soumis à approbation humaine.' },
  { id: 'ms3', agentId: 'finance', title: 'Rapport hebdomadaire des revenus', description: 'Consolider les revenus, commissions et dépenses de la semaine en USD.', status: 'done', priority: 'medium', createdAt: 'Hier, 17:05', result: 'Revenus: $11.5K · Commissions: $1.13K · Croissance: +18,3%.' },
  { id: 'ms4', agentId: 'marketing', title: 'Campagne acquisition francophone', description: 'Préparer une stratégie d\'acquisition pour les marchés CI, SN et CM.', status: 'queued', priority: 'medium', createdAt: 'Hier, 14:22' },
  { id: 'ms5', agentId: 'moderation', title: 'Traitement des signalements en attente', description: 'Examiner les 5 signalements ouverts et prioriser par gravité.', status: 'done', priority: 'high', createdAt: 'Hier, 11:30', result: '2 contenus masqués temporairement, 3 cas transmis à la modération humaine.' },
  { id: 'ms6', agentId: 'commerce', title: 'Analyse des produits hors stock', description: 'Identifier les produits à réapprovisionner en priorité selon les ventes.', status: 'done', priority: 'low', createdAt: '12 Nov, 16:45', result: '3 produits critiques identifiés dont Sneakers Air Jordan (stock: 3, forte demande).' },
];

export const initialLogs: AgentLogEntry[] = [
  { id: 'l1', agentId: 'security', action: 'Compte suspect gelé temporairement (au_sp5) — approbation demandée pour bannissement', time: '09:41', kind: 'warning' },
  { id: 'l2', agentId: 'analytics', action: 'Rapport d\'engagement généré: +12% sur le feed vidéo', time: '09:15', kind: 'success' },
  { id: 'l3', agentId: 'executive', action: 'Mission assignée au Tech Agent: audit des performances', time: '09:12', kind: 'info' },
  { id: 'l4', agentId: 'moderation', action: 'Contenu #v4521 masqué temporairement — en attente de validation humaine', time: '08:55', kind: 'warning' },
  { id: 'l5', agentId: 'support', action: '34 tickets traités automatiquement, 5 escaladés à un humain', time: '08:30', kind: 'success' },
  { id: 'l6', agentId: 'finance', action: 'Rapport hebdomadaire consolidé et archivé', time: 'Hier, 17:05', kind: 'success' },
];

export const initialApprovals: AgentApproval[] = [
  { id: 'ap1', agentId: 'security', action: 'Bannissement définitif', detail: 'Compte spam_bot_99 — 47 messages détectés comme spam', risk: 'high', status: 'pending', date: 'Aujourd\'hui, 09:41' },
  { id: 'ap2', agentId: 'moderation', action: 'Suppression irréversible', detail: 'Vidéo #v4521 — contenu inapproprié confirmé par analyse', risk: 'high', status: 'pending', date: 'Aujourd\'hui, 08:55' },
  { id: 'ap3', agentId: 'finance', action: 'Remboursement', detail: 'Commande #o882 — $54.99 — produit non livré sous 15 jours', risk: 'medium', status: 'pending', date: 'Hier, 19:20' },
  { id: 'ap4', agentId: 'marketing', action: 'Lancement publicitaire payant', detail: 'Campagne "Wax Premium" — budget $50.00 sur 7 jours', risk: 'medium', status: 'pending', date: 'Hier, 15:10' },
];

export const initialCollaborations: AgentCollaboration[] = [
  {
    id: 'col1',
    leadAgentId: 'executive',
    participantIds: ['analytics', 'marketing', 'commerce'],
    topic: 'Stratégie de croissance Q1',
    summary: 'Coordonner analyse d\'engagement, campagne marketing et optimisation des ventes pour le premier trimestre.',
    status: 'active',
    createdAt: 'Aujourd\'hui, 08:00',
    approvedBy: 'human',
    exchanges: [
      { id: 'e1', agentId: 'executive', message: 'Priorité: augmenter l\'acquisition francophone de 20%. Analytics, fournis les données d\'engagement. Marketing, prépare la campagne. Commerce, optimise les prix.', time: '08:00' },
      { id: 'e2', agentId: 'analytics', message: 'Engagement feed vidéo +12% cette semaine. Créneaux 18h-21h les plus performants. Cible recommandée: 18-34 ans, CI/SN/CM.', time: '08:15' },
      { id: 'e3', agentId: 'marketing', message: 'Campagne brouillon prête. Budget proposé: $50/7 jours. Format vidéo court, 3 créateurs ambassadeurs identifiés.', time: '08:32' },
      { id: 'e4', agentId: 'commerce', message: '3 produits à marge haute identifiés pour featured placement: Sneakers, Wax Premium, Écouteurs Bluetooth. Optimisation prix suggérée: +5%. Soumis à approbation.', time: '08:45' },
    ],
  },
  {
    id: 'col2',
    leadAgentId: 'security',
    participantIds: ['moderation', 'support'],
    topic: 'Vague de spam détectée',
    summary: 'Examiner une vague de comptes suspects, coordonner modération et support utilisateur.',
    status: 'proposed',
    createdAt: 'Hier, 16:30',
    approvedBy: 'auto',
    exchanges: [
      { id: 'e5', agentId: 'security', message: '12 comptes suspects détectés via pattern d\'inscription. Gel temporaire appliqué. Bannissement soumis à approbation humaine.', time: 'Hier, 16:30' },
      { id: 'e6', agentId: 'moderation', message: 'Analyse contenu en cours. 2 vidéos suspectes signalées pour examen. Réponse sous 2h.', time: 'Hier, 16:45' },
    ],
  },
  {
    id: 'col3',
    leadAgentId: 'finance',
    participantIds: ['analytics', 'commerce'],
    topic: 'Rapport mensuel consolidé',
    summary: 'Consolider données financières, analytiques et commerciales pour le rapport mensuel.',
    status: 'completed',
    createdAt: '10 Nov, 10:00',
    approvedBy: 'auto',
    exchanges: [
      { id: 'e7', agentId: 'finance', message: 'Rapport mensuel consolidé et archivé. Revenus: $11.5K · Commissions: $1.13K · Croissance: +18.3%.', time: '10 Nov, 10:00' },
      { id: 'e8', agentId: 'analytics', message: 'Contribution analytique fournie: 48.2K utilisateurs actifs, rétention 67%.', time: '10 Nov, 09:30' },
      { id: 'e9', agentId: 'commerce', message: 'Contribution commerce: 1.2K commandes, panier moyen $9.58.', time: '10 Nov, 09:15' },
    ],
  },
];

export const initialModelConnections: AiModelConnection[] = [
  { modelId: 'gpt4o', modelName: 'GPT-4o', provider: 'openai', agentIds: ['executive', 'support', 'creator'], status: 'disconnected', tokensThisMonth: 0, costUsdThisMonth: 0, monthlyBudgetUsd: 100 },
  { modelId: 'claude37', modelName: 'Claude 3.7 Sonnet', provider: 'anthropic', agentIds: ['tech', 'moderation', 'analytics'], status: 'disconnected', tokensThisMonth: 0, costUsdThisMonth: 0, monthlyBudgetUsd: 80 },
  { modelId: 'gemini15', modelName: 'Gemini 1.5 Pro', provider: 'google', agentIds: ['marketing', 'commerce'], status: 'disconnected', tokensThisMonth: 0, costUsdThisMonth: 0, monthlyBudgetUsd: 60 },
  { modelId: 'mistralL', modelName: 'Mistral Large', provider: 'mistral', agentIds: ['security', 'finance'], status: 'disconnected', tokensThisMonth: 0, costUsdThisMonth: 0, monthlyBudgetUsd: 50 },
];
