import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from './db.js';
import { createLocalMission } from './aiSimulation.js';
import { decideMissionApproval } from './aiApprovals.js';
import { getAccountAccess } from './entitlements.js';

test('local missions and approval workflows persist without xAI calls, tokens or admin escalation', async () => {
  const ownerId = `local_ai_test_${randomUUID()}`;
  const other = `local_ai_test_${randomUUID()}`;
  const originalFetch = globalThis.fetch;
  let outbound = 0;
  // Any accidental provider request fails this test. PostgreSQL uses its own connection.
  globalThis.fetch = async () => { outbound++; throw new Error('No outbound HTTP allowed in a local mission'); };
  const create = (agentId: string, requireApproval = false, description = 'Tester le journal et le résultat local.') =>
    createLocalMission({ ownerId, agentId, requireApproval, title: 'Test local', description, priority: 'low' });
  try {
    await pool.query(`INSERT INTO user_profiles (clerk_user_id, display_name) VALUES ($1, 'Temporary local test'), ($2, 'Temporary local test')`, [ownerId, other]);
    await pool.query(`INSERT INTO user_subscriptions (user_id, test_plan_id) VALUES ($1, 'pro'), ($2, 'basic')`, [ownerId, other]);
    assert.equal((await getAccountAccess(ownerId)).access.commandCenter, true);
    assert.equal((await getAccountAccess(ownerId)).access.administration, false);
    assert.equal((await getAccountAccess(other)).access.commandCenter, false);
    const direct = await create('creator');
    assert.equal(direct.mission.status, 'done');
    assert.equal(direct.mission.execution_mode, 'local_test');
    assert.match(direct.mission.result, /SIMULATION LOCALE/);
    assert.match(direct.mission.result, /Creator Agent/);
    assert.equal(direct.mission.prompt_tokens, 0);
    assert.equal(direct.mission.completion_tokens, 0);
    assert.deepEqual(direct.mission.tools_used, []);
    assert.ok(direct.mission.started_at);
    assert.ok(direct.mission.completed_at);
    assert.equal(direct.approval, undefined);
    const logs = await pool.query('SELECT kind, action FROM ai_mission_logs WHERE mission_id = $1', [direct.mission.id]);
    assert.equal(logs.rowCount, 3);
    assert.ok(logs.rows.every(row => row.action.includes('SIMULATION LOCALE')));
    const review = await create('executive', true);
    assert.equal(review.mission.status, 'review');
    assert.ok(review.approval);
    const approvalId = String(review.approval!.id);
    assert.equal(await decideMissionApproval(other, approvalId, 'approved'), null);
    const accepted = await decideMissionApproval(ownerId, approvalId, 'approved');
    assert.equal(accepted?.approval.status, 'approved');
    assert.equal(accepted?.approval.execution_mode, 'local_test');
    assert.equal(await decideMissionApproval(ownerId, approvalId, 'approved'), null);
    const finished = (await pool.query('SELECT * FROM ai_missions WHERE id = $1', [review.mission.id])).rows[0];
    assert.equal(finished.status, 'done');
    assert.match(finished.result, /Executive Agent/);
    const reject = await create('creator', true);
    await decideMissionApproval(ownerId, String(reject.approval!.id), 'rejected');
    assert.equal((await pool.query('SELECT status FROM ai_missions WHERE id = $1', [reject.mission.id])).rows[0].status, 'blocked');
    const sensitive = await create('creator', false, 'Publier un texte dans mon flux.');
    assert.equal(sensitive.mission.status, 'review');
    assert.ok(sensitive.approval);
    await pool.query(`INSERT INTO ai_agent_settings (owner_id, agent_id, status) VALUES ($1, 'support', 'paused')`, [ownerId]);
    await assert.rejects(() => create('support'), /en pause/);
    // A real approval never becomes a successful local execution.
    const real = (await pool.query(
      `INSERT INTO ai_missions (owner_id, agent_id, title, description, status) VALUES ($1, 'creator', 'Real fixture', 'Not executed', 'review') RETURNING id`,
      [ownerId],
    )).rows[0];
    const realApproval = (await pool.query(
      `INSERT INTO ai_approvals (owner_id, mission_id, action, detail) VALUES ($1, $2, 'Real fixture', 'Not executed') RETURNING id`,
      [ownerId, real.id],
    )).rows[0];
    const realDecision = await decideMissionApproval(ownerId, realApproval.id, 'approved');
    assert.equal(realDecision?.approval.execution_mode, 'xai');
    assert.equal((await pool.query('SELECT status FROM ai_missions WHERE id = $1', [real.id])).rows[0].status, 'review');
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM ai_usage WHERE owner_id = $1', [ownerId])).rows[0].count, 0);
    assert.equal((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id = $1', [ownerId])).rows[0].role, 'member');
    assert.equal(outbound, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id = ANY($1::text[])', [[ownerId, other]]);
    await pool.end();
  }
});
