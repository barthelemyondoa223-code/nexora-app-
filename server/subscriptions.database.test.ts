import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { pool } from './db.js';

test('subscription defaults, interest persistence and ownership remain independent of roles', async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const firstId = `subscription_test_${randomUUID()}`;
    const secondId = `subscription_test_${randomUUID()}`;
    await client.query(
      `INSERT INTO user_profiles (clerk_user_id, display_name) VALUES ($1, 'Temporary test'), ($2, 'Temporary test')`,
      [firstId, secondId],
    );
    await client.query(`INSERT INTO user_subscriptions (user_id) VALUES ($1), ($2)`, [firstId, secondId]);
    const original = (await client.query('SELECT * FROM user_subscriptions WHERE user_id = $1', [firstId])).rows[0];
    assert.equal(original.plan_id, 'basic');
    assert.equal(original.status, 'none');
    assert.equal(original.interested_plan_id, null);
    assert.equal(original.current_period_end, null);
    assert.equal(original.cancel_at_period_end, false);
    await client.query(`UPDATE user_subscriptions SET interested_plan_id = 'pro' WHERE user_id = $1`, [firstId]);
    const saved = (await client.query(
      `SELECT s.plan_id, s.status, s.interested_plan_id, u.role
         FROM user_subscriptions s JOIN user_profiles u ON u.clerk_user_id = s.user_id
        WHERE s.user_id = $1`, [firstId],
    )).rows[0];
    assert.deepEqual(saved, { plan_id: 'basic', status: 'none', interested_plan_id: 'pro', role: 'member' });
    assert.equal((await client.query(
      'SELECT interested_plan_id FROM user_subscriptions WHERE user_id = $1', [secondId],
    )).rows[0].interested_plan_id, null);
    await client.query('UPDATE user_subscriptions SET interested_plan_id = NULL WHERE user_id = $1', [firstId]);
    assert.equal((await client.query(
      'SELECT interested_plan_id FROM user_subscriptions WHERE user_id = $1', [firstId],
    )).rows[0].interested_plan_id, null);
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
});
