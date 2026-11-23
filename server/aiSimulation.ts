import { pool } from './db.js';
import { internalTestEnabled } from './entitlements.js';
import { aiAgentDefinitions } from '../shared/aiAgents.js';
import { isSensitiveAction } from '../shared/aiMissionPolicy.js';

const label = '[SIMULATION LOCALE — PAS UNE RÉPONSE xAI]';

export function localMissionResult(agentId: string, title: string, description: string) {
  const agent = aiAgentDefinitions.find(agent => agent.id === agentId);
  const example = agentId === 'creator'
    ? 'Exemple de structure à vérifier : 1. Accroche · 2. Message principal · 3. Appel à l’action.'
    : agentId === 'executive'
      ? 'Exemple de coordination à vérifier : 1. Cadrer la demande · 2. Répartir les étapes · 3. Contrôler le résultat.'
      : 'Exemple de parcours à vérifier : demande reçue, traitement local de test, résultat enregistré.';
  return `${label}\nAgent : ${agent?.name ?? agentId}\nMission : ${title}\nConsigne fournie (non exécutée) :\n${description}\n\n${example}\n\nCeci est un résultat déterministe pour tester l’interface et la persistance PostgreSQL, pas une analyse IA. Aucun appel de génération xAI, outil externe, publication ou paiement n’a été effectué. Consommation xAI : 0 jeton. Le statut réel de xAI reste indépendant et peut être indisponible.`;
}

export async function createLocalMission(input: {
  ownerId: string; agentId: string; title: string; description: string;
  priority: 'low' | 'medium' | 'high'; requireApproval: boolean; creatorVideoId?: string;
}) {
  if (!internalTestEnabled) throw new Error('La simulation locale est désactivée en production.');
  const { ownerId, agentId, title, priority } = input;
  let description = input.description;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serializes simulation requests per owner, including parallel clicks.
    await client.query('SELECT clerk_user_id FROM user_profiles WHERE clerk_user_id = $1 FOR UPDATE', [ownerId]);
    if (input.creatorVideoId) {
      const video = (await client.query(
        'SELECT id,title,caption,media_url,post_id FROM creator_videos WHERE id=$1 AND owner_id=$2 FOR SHARE',
        [input.creatorVideoId, ownerId],
      )).rows[0];
      if (!video) throw new Error('Vidéo introuvable dans votre compte.');
      description += `\n\nInstantané vidéo du compte propriétaire :\nIdentifiant : ${video.id}\nTitre : ${video.title}\nLégende : ${video.caption}\nLien (non consulté) : ${video.media_url}\nÉtat au lancement : ${video.post_id ? 'publiée' : 'brouillon'}.`;
    }
    const review = input.requireApproval || isSensitiveAction(`${title}\n${description}`);
    const setting = await client.query('SELECT status FROM ai_agent_settings WHERE owner_id = $1 AND agent_id = $2', [ownerId, agentId]);
    if (setting.rows[0]?.status === 'paused') throw new Error('Cet agent est en pause. Réactivez-le avant de lancer le test.');
    const recent = await client.query(
      `SELECT count(*)::int AS count FROM ai_missions WHERE owner_id = $1 AND execution_mode = 'local_test' AND created_at > now() - interval '1 minute'`, [ownerId],
    );
    if (recent.rows[0].count >= 10) throw new Error('Limite de test local atteinte : 10 missions par minute.');
    const created = await client.query(
      `INSERT INTO ai_missions (owner_id, agent_id, title, description, priority, status, execution_mode, creator_video_id)
       VALUES ($1, $2, $3, $4, $5, 'queued', 'local_test', $6) RETURNING *`,
      [ownerId, agentId, title, description, priority, input.creatorVideoId ?? null],
    );
    const id = created.rows[0].id;
    await client.query(
      `INSERT INTO ai_mission_logs (owner_id, mission_id, agent_id, kind, action)
       VALUES ($1, $2, $3, 'info', $4)`,
      [ownerId, id, agentId, `${label} Mission de test créée. Aucun appel xAI ni outil externe.`],
    );
    let approval: Record<string, unknown> | undefined;
    if (review) {
      await client.query('UPDATE ai_missions SET status = $2, updated_at = now() WHERE id = $1', [id, 'review']);
      approval = (await client.query(
        `INSERT INTO ai_approvals (owner_id, mission_id, action, detail, risk)
         VALUES ($1, $2, $3, $4, 'low') RETURNING *, 'local_test' AS execution_mode`,
        [ownerId, id, `${label} ${title}`.slice(0, 200), 'Approbation de TEST LOCAL uniquement. Accepter termine le parcours simulé, rejeter le bloque. Aucune action externe ni requête xAI ne sera exécutée.'],
      )).rows[0];
      await client.query(
        `INSERT INTO ai_mission_logs (owner_id, mission_id, agent_id, kind, action) VALUES ($1, $2, $3, 'warning', $4)`,
        [ownerId, id, agentId, `${label} En attente d’une décision humaine de test.`],
      );
    } else {
      await client.query(`UPDATE ai_missions SET status = 'running', started_at = now(), updated_at = now() WHERE id = $1`, [id]);
      await client.query(
        `INSERT INTO ai_mission_logs (owner_id, mission_id, agent_id, kind, action) VALUES ($1, $2, $3, 'info', $4)`,
        [ownerId, id, agentId, `${label} Traitement local déterministe démarré.`],
      );
      await client.query(
        `UPDATE ai_missions SET status = 'done', result = $2, completed_at = now(), updated_at = now() WHERE id = $1`,
        [id, localMissionResult(agentId, title, description)],
      );
      await client.query(
        `INSERT INTO ai_mission_logs (owner_id, mission_id, agent_id, kind, action) VALUES ($1, $2, $3, 'success', $4)`,
        [ownerId, id, agentId, `${label} Test terminé et enregistré en PostgreSQL. Zéro jeton xAI consommé.`],
      );
    }
    const mission = (await client.query('SELECT * FROM ai_missions WHERE id = $1', [id])).rows[0];
    await client.query('COMMIT');
    return { mission, approval };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
