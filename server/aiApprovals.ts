import { pool } from './db.js';
import { localMissionResult } from './aiSimulation.js';

export async function decideMissionApproval(owner: string, approvalId: string, decision: 'approved' | 'rejected') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE ai_approvals SET status = $3, reviewed_by = $2, decided_at = now()
       WHERE id = $1 AND owner_id = $2 AND status = 'pending'
       RETURNING id, mission_id, action, detail, risk, status, requested_at, decided_at,
         (SELECT execution_mode FROM ai_missions WHERE id = ai_approvals.mission_id) AS execution_mode`,
      [approvalId, owner, decision],
    );
    if (!updated.rowCount) { await client.query('ROLLBACK'); return null; }
    const approval = updated.rows[0];
    const simulated = approval.execution_mode === 'local_test';
    const stored = await client.query(
      'SELECT agent_id, title, description FROM ai_missions WHERE id = $1 AND owner_id = $2', [approval.mission_id, owner],
    );
    const source = stored.rows[0];
    const message = simulated
      ? decision === 'approved'
        ? '[SIMULATION LOCALE] Approbation de test enregistrée; parcours simulé terminé, sans appel xAI ni action externe.'
        : '[SIMULATION LOCALE] Test rejeté par son propriétaire; aucune action exécutée.'
      : decision === 'approved'
        ? 'Approbation enregistrée. Aucun outil d’écriture n’est disponible pour réaliser l’action.'
        : 'Demande rejetée par son propriétaire.';
    const result = simulated && decision === 'approved' && source
      ? `${localMissionResult(source.agent_id, source.title, source.description)}\n\n${message}` : message;
    const mission = await client.query(
      `UPDATE ai_missions SET status = $3::ai_mission_status, result = $4,
         started_at = CASE WHEN execution_mode = 'local_test' AND $3::ai_mission_status = 'done' THEN COALESCE(started_at, now()) ELSE started_at END,
         completed_at = now(), updated_at = now()
       WHERE id = $1 AND owner_id = $2 RETURNING agent_id`,
      [approval.mission_id, owner, decision === 'approved' ? (simulated ? 'done' : 'review') : 'blocked', result],
    );
    if (mission.rowCount) {
      await client.query(
        `INSERT INTO ai_mission_logs (owner_id, mission_id, agent_id, kind, action) VALUES ($1, $2, $3, $4, $5)`,
        [owner, approval.mission_id, mission.rows[0].agent_id,
          simulated && decision === 'approved' ? 'success' : decision === 'approved' ? 'warning' : 'info', message],
      );
    }
    await client.query('COMMIT');
    return { approval, message };
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
