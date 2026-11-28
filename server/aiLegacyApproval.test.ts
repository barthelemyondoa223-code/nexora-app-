import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from './db.js';
import { decideMissionApproval } from './aiApprovals.js';

test('closing an old local-test approval never reports a simulated mission as real', async () => {
  const ownerId = `legacy_ai_test_${randomUUID()}`;
  const otherId = `legacy_ai_test_${randomUUID()}`;
  const originalFetch = globalThis.fetch;
  let outboundCalls = 0;
  globalThis.fetch = async () => {
    outboundCalls += 1;
    throw new Error('An archived local test must not call a provider.');
  };
  try {
    await pool.query(
      `INSERT INTO user_profiles (clerk_user_id, display_name)
       VALUES ($1, 'Temporary legacy test'), ($2, 'Temporary legacy test')`,
      [ownerId, otherId],
    );
    const mission = (await pool.query(
      `INSERT INTO ai_missions (owner_id, agent_id, title, description, status, execution_mode)
       VALUES ($1, 'creator', 'Archived test', 'Old simulated result', 'review', 'local_test')
       RETURNING id`,
      [ownerId],
    )).rows[0];
    const approval = (await pool.query(
      `INSERT INTO ai_approvals (owner_id, mission_id, action, detail)
       VALUES ($1, $2, 'Archived test', 'Must not execute') RETURNING id`,
      [ownerId, mission.id],
    )).rows[0];

    assert.equal(await decideMissionApproval(otherId, approval.id, 'approved'), null);
    const decision = await decideMissionApproval(ownerId, approval.id, 'approved');
    assert.equal(decision?.approval.status, 'approved');
    assert.match(decision?.message ?? '', /Ancien test local clôturé/);

    const stored = (await pool.query(
      'SELECT status, result, started_at, completed_at FROM ai_missions WHERE id=$1',
      [mission.id],
    )).rows[0];
    assert.equal(stored.status, 'blocked');
    assert.match(stored.result, /aucun fournisseur IA n’a été appelé/i);
    assert.doesNotMatch(stored.result, /SIMULATION LOCALE|Creator Agent/);
    assert.equal(stored.started_at, null);
    assert.ok(stored.completed_at);
    const logs = await pool.query('SELECT kind, action FROM ai_mission_logs WHERE mission_id=$1', [mission.id]);
    assert.equal(logs.rowCount, 1);
    assert.equal(logs.rows[0].kind, 'warning');
    assert.match(logs.rows[0].action, /Aucun fournisseur IA/);
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM ai_usage WHERE owner_id=$1', [ownerId])).rows[0].count, 0);
    assert.equal(outboundCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])', [[ownerId, otherId]]);
    await pool.end();
  }
});
