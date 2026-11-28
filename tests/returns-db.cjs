// Isolated PostgreSQL/WASM only. No network or real customer records.
// RETURNS_TEST_PGLITE points to an external installation of @electric-sql/pglite.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require(process.env.RETURNS_TEST_PGLITE || '@electric-sql/pglite');

test('returns migration, idempotency, atomic queues, RLS, leases and audit history', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table checkout_orders(id uuid primary key);`);
    const sql = fs.readFileSync('supabase/returns-migration.sql', 'utf8');
    await db.exec(sql);
    await db.exec(sql); // Re-applying the additive migration is safe.
    const clientId = '11111111-2222-4333-8444-555555555555';
    const submission = JSON.stringify({ name: 'Isolated Test', email: 'test@example.com', items: '1 review card' });
    const create = (hash = 'hash') => db.query('select * from create_return_request($1,$2,$3::jsonb,null)', [clientId, hash, submission]);
    const r = (await create()).rows[0];
    assert.match(r.reference, /^PT-RET-[A-F0-9]{12}$/);
    assert.notEqual(r.reference, 'PT-RET-111111112222');
    assert.equal((await create()).rows[0].id, r.id);
    assert.equal((await db.query('select * from return_email_outbox')).rows.length, 2);
    assert.equal((await db.query('select * from return_request_events')).rows.length, 1);
    await assert.rejects(create('edited'), /RETURN_ID_CONFLICT/);

    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await assert.rejects(db.query('select * from return_requests'), /permission denied/);
      await assert.rejects(db.query('select * from return_request_events'), /permission denied/);
      await assert.rejects(db.query('select * from return_email_outbox'), /permission denied/);
      await assert.rejects(create(), /permission denied/);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    assert.equal((await db.query('select * from return_requests')).rows.length, 1);
    await db.exec('reset role');

    const job = (await db.query('select id from return_email_outbox limit 1')).rows[0];
    const first = (await db.query('select * from claim_return_email($1)', [job.id])).rows[0];
    assert.equal(first.attempts, 1);
    assert.equal((await db.query('select * from claim_return_email($1)', [job.id])).rows.length, 0);
    await db.query("update return_email_outbox set claimed_at = now() - interval '6 minutes' where id = $1", [job.id]);
    const second = (await db.query('select * from claim_return_email($1)', [job.id])).rows[0];
    assert.notEqual(first.lease_id, second.lease_id);
    assert.equal((await db.query("update return_email_outbox set state='sent' where id=$1 and lease_id=$2 returning id", [job.id, first.lease_id])).rows.length, 0);

    const update = (version, status = 'reviewing', refund = null) => db.query(
      'select * from update_return_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)',
      [r.id, version, clientId, status, 'TRACK123', 'SECRET PRIVATE NOTE', 'We are reviewing your request.', true, null, refund]);
    await assert.rejects(update(1, 'refunded'), /VERIFIED_REFUND_REQUIRED/);
    const changed = (await update(1)).rows[0];
    assert.equal(changed.version, 2);
    await assert.rejects(update(1), /RETURN_VERSION_CONFLICT/);
    const updates = (await db.query("select payload from return_email_outbox where kind='update'")).rows;
    assert.equal(updates.length, 1);
    assert.equal(updates[0].payload.message, 'We are reviewing your request.');
    assert.ok(!JSON.stringify(updates).includes('SECRET PRIVATE NOTE'));
    assert.equal((await db.query('select private_note from return_request_events order by created_at desc limit 1')).rows[0].private_note, 'SECRET PRIVATE NOTE');
    await assert.rejects(update(2, 'invalid'), /check constraint/);
    assert.equal((await db.query('select version from return_requests where id=$1', [r.id])).rows[0].version, 2);
  } finally { await db.close(); }
});
