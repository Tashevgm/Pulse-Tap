// All auth, storage, Stripe and email interfaces are mocked. No external requests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function loader(mocks = {}) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file);
    const exports = {}; cache.set(file, exports);
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('require', 'exports', code)(name => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith('@/')) return load(`${name.slice(2)}.ts`);
      return require(name);
    }, exports);
    return exports;
  }
  return load;
}
const id = '11111111-2222-4333-8444-555555555555';
test('order tokens are signed, expire and contain no customer identity', () => {
  const old = process.env.RETURNS_LINK_SECRET;
  process.env.RETURNS_LINK_SECRET = 'x'.repeat(43);
  try {
    const mod = loader({ 'next/headers': {}, '@/lib/supabase/server': {}, '@/lib/stripe': {} })('lib/return-order-links.ts');
    const token = mod.createReturnOrderToken(id, new Date().toISOString());
    assert.equal(mod.verifyReturnOrderToken(token), id);
    assert.equal(mod.verifyReturnOrderToken(token.replace('11111111', '21111111')), null);
    assert.equal(mod.verifyReturnOrderToken(token + '.extra'), null);
    assert.equal(mod.verifyReturnOrderToken('x'.repeat(201)), null);
    assert.equal(mod.createReturnOrderToken(id, '2020-01-01'), null);
    const order = { id, email: 'private@example.com', items: [{ id: 'li_1', name: '3 white cards', quantity: 2 }] };
    assert.equal(mod.selectedReturnItems([{ id: 'li_1', quantity: 1 }], order), '1 × 3 white cards');
    for (const selection of [[], [{ id: 'forged', quantity: 1 }], [{ id: 'li_1', quantity: 3 }], [{ id: 'li_1', quantity: -1 }], [{ id: 'li_1', quantity: 1.5 }], [{ id: 'li_1', quantity: 1 }, { id: 'li_1', quantity: 1 }]]) {
      assert.throws(() => mod.selectedReturnItems(selection, order));
    }
    delete process.env.RETURNS_LINK_SECRET;
    assert.equal(mod.verifyReturnOrderToken(token), null);
    assert.equal(mod.orderReturnUrl('https://example.com', { id, createdAt: new Date().toISOString() }), 'https://example.com/returns');
  } finally { if (old === undefined) delete process.env.RETURNS_LINK_SECRET; else process.env.RETURNS_LINK_SECRET = old; }
});

test('admin requires a server-verified, confirmed allowlisted account', async () => {
  const prior = process.env.RETURNS_ADMIN_EMAILS; process.env.RETURNS_ADMIN_EMAILS = 'info@pulse-tap.com';
  let user = null, error = null, reads = 0;
  try {
    const mod = loader({ '@/lib/supabase/server': { createSupabaseServerClient: async () => ({ auth: { getUser: async () => { reads++; return { data: { user }, error }; } } }) } })('lib/returns-admin.ts');
    assert.equal(await mod.getReturnsAdmin(), null);
    user = { id, email: 'info@pulse-tap.com', user_metadata: { returns_admin: true } };
    assert.equal(await mod.getReturnsAdmin(), null);
    user = { ...user, email: 'customer@example.com', email_confirmed_at: 'confirmed' };
    assert.equal(await mod.getReturnsAdmin(), null);
    user = { ...user, email: 'INFO@PULSE-TAP.COM' };
    assert.equal((await mod.getReturnsAdmin()).id, id);
    error = Error('invalid session'); assert.equal(await mod.getReturnsAdmin(), null);
    delete process.env.RETURNS_ADMIN_EMAILS; assert.equal(mod.isReturnsAdmin(user), false);
    assert.equal(reads, 5);
  } finally { if (prior === undefined) delete process.env.RETURNS_ADMIN_EMAILS; else process.env.RETURNS_ADMIN_EMAILS = prior; }
});

function updateHarness({ email = 'customer@example.com', refundStatus = 'succeeded', payment = 'pi_expected', currency = 'gbp' } = {}) {
  const chain = { select() { return chain; }, eq() { return chain; }, maybeSingle: async () => ({ data: { customer_email: email, stripe_payment_intent_id: 'pi_expected', currency: 'gbp' } }) };
  return loader({
    '@/lib/supabase/server': { createSupabaseAdminClient: () => ({ from: () => chain }) },
    '@/lib/stripe': { createStripeClient: () => ({ refunds: { retrieve: async () => ({ id: 're_test', payment_intent: payment, currency, status: refundStatus, amount: 799 }) } }) }
  })('lib/return-admin-update.ts');
}
const current = { id, version: 1, order_id: null, refund: null, submission: { email: 'customer@example.com' } };
const update = { version: 1, status: 'refunded', orderId: id, refundId: 're_test', notify: true };
test('refund status requires a succeeded Stripe refund tied to this order', async () => {
  const valid = await updateHarness().validateReturnUpdate(update, current);
  assert.equal(valid.refund.amount, 799);
  assert.equal(valid.refund.id, 're_test');
  for (const options of [{ refundStatus: 'pending' }, { refundStatus: 'failed' }, { payment: 'pi_other' }, { currency: 'eur' }, { email: 'other@example.com' }]) {
    await assert.rejects(updateHarness(options).validateReturnUpdate(update, current));
  }
  await assert.rejects(updateHarness().validateReturnUpdate({ ...update, orderId: '' }, current), /linked completed order/);
  await assert.rejects(updateHarness().validateReturnUpdate({ ...update, version: 0 }, current), /changed/);
  await assert.rejects(updateHarness().validateReturnUpdate({ ...update, status: 'invented' }, current));
});

test('private API rejects foreign origins and non-admins before reading returns', async () => {
  let reads = 0;
  const mod = loader({
    'next/server': { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    '@/lib/returns-admin': { getReturnsAdmin: async () => null },
    '@/lib/supabase/return-store': { readReturn: async () => { reads++; } },
    '@/lib/return-admin-update': { ReturnInputError: class extends Error {} },
    '@/lib/return-email-worker': {}
  })('app/api/admin/returns/[id]/route.ts');
  for (const origin of ['https://evil.example', 'https://example.com']) {
    const response = await mod.POST(new Request('https://example.com/api/admin/returns/' + id, { method: 'POST', headers: { origin, cookie: 'pulsetap_user_id=forged' } }), { params: Promise.resolve({ id }) });
    assert.equal(response.status, 403);
    assert.equal(response.headers['Cache-Control'], 'private, no-store');
  }
  assert.equal(reads, 0);
});

test('linked submissions use server order identity and validate purchased items', async () => {
  let stored;
  const realLinks = loader({ 'next/headers': {}, '@/lib/supabase/server': {}, '@/lib/stripe': {} })('lib/return-order-links.ts');
  const order = { id, email: 'actual@example.com', items: [{ id: 'li_bought', name: 'White card', quantity: 1 }] };
  const mod = loader({
    'next/server': { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    '@/lib/return-order-links': { getReturnOrderContext: async () => order, selectedReturnItems: realLinks.selectedReturnItems },
    '@/lib/supabase/return-store': {
      saveReturnRequest: async (submission, orderId) => { stored = { submission, orderId }; return { id, reference: 'PT-RET-SERVER' }; },
      returnEmailState: async () => ({ ownerEmailSent: true, receiptSent: true })
    },
    '@/lib/return-email-worker': { deliverReturnEmails: async () => {} }
  })('app/api/returns/route.ts');
  const input = { requestId: id, name: 'Customer', email: 'forged@example.com', orderReference: 'forged-order', items: 'forged-items', reason: 'return', linkedOrder: true, selectedItems: [{ id: 'li_bought', quantity: 1 }] };
  const run = value => mod.POST(new Request('https://example.com/api/returns', { method: 'POST', headers: { origin: 'https://example.com', 'content-type': 'application/json' }, body: JSON.stringify(value) }));
  assert.equal((await run(input)).status, 200);
  assert.equal(stored.submission.email, order.email);
  assert.equal(stored.submission.orderReference, order.id);
  assert.equal(stored.orderId, order.id);
  assert.equal(stored.submission.items, '1 × White card');
  stored = null;
  assert.equal((await run({ ...input, selectedItems: [{ id: 'li_other', quantity: 1 }] })).status, 400);
  assert.equal(stored, null);
});

test('email worker keeps failed jobs retryable, sends receipts independently and guards leases', async () => {
  const jobs = [
    { id: 'job-owner', request_id: id, kind: 'owner', lease_id: 'lease-a', attempts: 1, payload: { submission: { email: 'test@example.com' }, reference: 'PT-RET-TEST' } },
    { id: 'job-receipt', request_id: id, kind: 'receipt', lease_id: 'lease-b', attempts: 1, payload: { submission: { email: 'test@example.com' }, reference: 'PT-RET-TEST' } }
  ];
  const writes = [], sends = [];
  const db = {
    rpc: async (_, args) => ({ data: jobs.filter(job => job.id === args.p_id) }),
    from: () => {
      let change = null;
      const filters = [];
      const chain = {
        select() { return chain; }, neq() { return chain; }, lt() { return chain; }, lte() { return chain; }, order() { return chain; }, limit() { return chain; },
        eq(...args) { filters.push(args); return chain; }, update(value) { change = value; return chain; },
        then(resolve, reject) {
          if (change) writes.push({ change, filters });
          return Promise.resolve(change ? { error: null } : { data: jobs.map(job => ({ id: job.id })) }).then(resolve, reject);
        }
      };
      return chain;
    }
  };
  const mod = loader({
    '@/lib/supabase/server': { createSupabaseAdminClient: () => db },
    '@/lib/email': {
      sendReturnRequestEmail: async args => { sends.push(args); throw Error('Mock provider outage'); },
      sendReturnReceiptEmail: async args => { sends.push(args); }
    }
  })('lib/return-email-worker.ts');
  const result = await mod.deliverReturnEmails();
  assert.deepEqual(result, { sent: 1, failed: 1 });
  assert.equal(writes[0].change.state, 'failed');
  assert.equal(writes[1].change.state, 'sent');
  assert.ok(writes[0].filters.some(([key, value]) => key === 'lease_id' && value === 'lease-a'));
  assert.ok(writes[1].filters.some(([key, value]) => key === 'lease_id' && value === 'lease-b'));
  assert.equal(sends[0].idempotencyKey, 'return-mail/job-owner');
  assert.equal(sends[1].idempotencyKey, 'return-mail/job-receipt');
});
