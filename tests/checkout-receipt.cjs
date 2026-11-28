// No network, real payments, emails, database reads/writes or Google requests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function loader(mocks) {
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {}; cache.set(file, exports);
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX
    } }).outputText;
    new Function('require', 'exports', code)(name => Object.hasOwn(mocks, name) ? mocks[name]
      : name.startsWith('@/') ? load(name.slice(2) + (name.startsWith('@/components/') ? '.tsx' : '.ts')) : require(name), exports);
    return exports;
  }
  return load;
}
const sessionId = 'cs_live_SYNTHETICfixture0123456789';
const orderId = '11111111-2222-4333-8444-555555555555';
const paid = { id: sessionId, metadata: { pulseTapOrderId: orderId }, mode: 'payment',
  status: 'complete', payment_status: 'paid', amount_total: 1779, currency: 'gbp', livemode: true,
  customer_email: 'synthetic@example.com' };
function harness({ session = paid, order = { id: orderId, stripe_session_id: sessionId, currency: 'gbp', status: 'pending' }, dbError, stripeError } = {}) {
  const reads = []; let stripeReads = 0;
  const load = loader({
    '@/lib/stripe': {
      getStripeSecretKey: () => 'synthetic-test-secret-only',
      createStripeClient: () => ({ checkout: { sessions: { retrieve: async id => {
        stripeReads++; assert.equal(id, sessionId); if (stripeError) throw Error('synthetic'); return session;
      } } } })
    },
    '@/lib/supabase/server': { createSupabaseAdminClient: () => ({ from: table => {
      assert.equal(table, 'checkout_orders');
      return { select: fields => {
        assert.equal(fields, 'id,stripe_session_id,currency');
        return { eq: (field, value) => { reads.push([field, value]); return { maybeSingle: async () => ({ data: order, error: dbError }) }; } };
      } };
    } }) }
  });
  const receipt = load('lib/checkout-receipt.ts');
  return { load, receipt, reads, get stripeReads() { return stripeReads; }, token: () => receipt.createReceiptToken(sessionId) };
}
test('receipt reference is signed, bounded and expires; forged cookies never query providers', async () => {
  const h = harness(), now = Date.now();
  const token = h.receipt.createReceiptToken(sessionId, now);
  assert.equal(h.receipt.readReceiptSession(token, now), sessionId);
  assert.equal(h.receipt.readReceiptSession(token, now + 86400001), null);
  assert.equal(h.receipt.readReceiptSession(token + 'x', now), null);
  assert.equal(h.receipt.readReceiptSession('x'.repeat(1025)), null);
  assert.equal(h.receipt.createReceiptToken('anything'), null);
  assert.deepEqual(await h.receipt.verifyCheckoutReceipt('forged'), { status: 'unverified' });
  assert.equal(h.stripeReads, 0);
});
test('paid Stripe session wins over pre-promotion database amount and webhook lag; only minimal data returned', async () => {
  const h = harness();
  assert.deepEqual(await h.receipt.verifyCheckoutReceipt(h.token()), {
    status: 'confirmed', purchase: { transactionId: orderId, value: 17.79, currency: 'GBP' }, live: true
  });
  assert.deepEqual(h.reads, [['id', orderId]]);
});
test('unpaid sessions, expired sessions and invalid order/currency/amount cannot become conversions', async () => {
  for (const changes of [
    { status: 'expired' }, { status: 'open' }, { mode: 'subscription' }, { id: 'wrong' },
    { metadata: {} }, { metadata: { pulseTapOrderId: 'not-an-order' } }, { currency: 'eur' },
    { amount_total: null }, { amount_total: -1 }, { amount_total: 12.5 },
    { payment_status: 'no_payment_required', amount_total: 1779 }
  ]) {
    const h = harness({ session: { ...paid, ...changes } });
    assert.notEqual((await h.receipt.verifyCheckoutReceipt(h.token())).status, 'confirmed', JSON.stringify(changes));
  }
  const pending = harness({ session: { ...paid, payment_status: 'unpaid' } });
  assert.deepEqual(await pending.receipt.verifyCheckoutReceipt(pending.token()), { status: 'pending' });
});
test('session must belong to the matching local order; provider failures do not assert payment', async () => {
  for (const order of [null, { id: orderId, stripe_session_id: 'other', currency: 'gbp' }, { id: orderId, stripe_session_id: sessionId, currency: 'eur' }]) {
    const h = harness({ order }); assert.deepEqual(await h.receipt.verifyCheckoutReceipt(h.token()), { status: 'unverified' });
  }
  for (const opts of [{ dbError: { message: 'synthetic' } }, { stripeError: true }]) {
    const h = harness(opts); assert.deepEqual(await h.receipt.verifyCheckoutReceipt(h.token()), { status: 'unavailable' });
  }
});
test('valid zero-total completed order remains confirmed; test-mode is explicitly distinguished', async () => {
  const h = harness({ session: { ...paid, payment_status: 'no_payment_required', amount_total: 0, livemode: false } });
  assert.deepEqual(await h.receipt.verifyCheckoutReceipt(h.token()), {
    status: 'confirmed', purchase: { transactionId: orderId, value: 0, currency: 'GBP' }, live: false
  });
});
test('receipt exchange removes URL token, sets HttpOnly cookie and never asserts a paid order', async () => {
  const h = harness(), route = h.load('app/checkout/complete/route.ts');
  const result = await route.GET(new Request('https://www.pulse-tap.com/checkout/complete?session_id=' + sessionId));
  assert.equal(result.status, 303); assert.equal(result.headers.get('location'), '/checkout/success');
  const cookie = result.cookies.get(h.receipt.receiptCookieName);
  assert.equal(h.receipt.readReceiptSession(cookie.value), sessionId);
  const header = result.headers.get('set-cookie');
  for (const text of ['HttpOnly', 'Secure', 'SameSite=lax', 'Path=/checkout']) assert.ok(header.includes(text), text);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(h.stripeReads, 0);
  const bad = await route.GET(new Request('https://www.pulse-tap.com/checkout/complete?session_id=invalid'));
  assert.equal(bad.cookies.get(h.receipt.receiptCookieName).value, '');
});
test('success page only clears cart and emits purchase props for verified orders; test mode never emits tracking', async () => {
  const render = require('react-dom/server').renderToStaticMarkup;
  for (const result of [{ status: 'unverified' }, { status: 'pending' }, { status: 'unavailable' },
    { status: 'confirmed', purchase: { transactionId: orderId, value: 17.79, currency: 'GBP' }, live: false },
    { status: 'confirmed', purchase: { transactionId: orderId, value: 17.79, currency: 'GBP' }, live: true }]) {
    const React = require('react');
    const load = loader({
      'next/headers': { cookies: async () => ({ get: () => ({ value: 'synthetic' }) }) },
      'next/navigation': { redirect: url => { throw Error('REDIRECT:' + url); } },
      'next/link': { default: ({ children, ...props }) => React.createElement('a', props, children) },
      '@/lib/checkout-receipt': { receiptCookieName: 'synthetic', verifyCheckoutReceipt: async () => result },
      '@/components/clear-cart': { ClearCart: () => React.createElement('div', { 'data-clear-cart': true }) },
      '@/components/purchase-conversion': { PurchaseConversion: ({ purchase }) => React.createElement('div', { 'data-conversion': JSON.stringify(purchase) }) }
    });
    const page = load('app/checkout/success/page.tsx').default;
    const html = render(await page({ searchParams: Promise.resolve({}) }));
    assert.equal(html.includes('data-clear-cart'), result.status === 'confirmed');
    assert.equal(html.includes('data-conversion'), result.status === 'confirmed' && result.live);
    assert.equal(html.includes('Your PulseTap order is confirmed.'), result.status === 'confirmed');
    assert.equal(html.includes(sessionId), false);
    await assert.rejects(page({ searchParams: Promise.resolve({ session_id: sessionId }) }), /REDIRECT:\/checkout\/complete\?session_id=/);
  }
});
