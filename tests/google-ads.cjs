// Synthetic browser only. No requests to Google, Stripe, email or customer data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', code)(name => name.startsWith('@/') ? load(name.slice(2) + '.ts') : require(name), exports);
  return exports;
}
const { googleAdsBootstrap } = load('lib/google-ads.ts');
const { parseCookieConsent } = load('lib/cookie-consent.ts');
const consent = (changes = {}) => ({ version: 2, necessary: true, analytics: false, marketing: false, savedAt: '2026-11-28T12:00:00Z', ...changes });
function browser(initial, pathname = '/', previousIds = []) {
  let stored = initial === undefined ? null : JSON.stringify(initial);
  const scripts = [], listeners = {}, documentListeners = {}, navigations = [];
  let reloads = 0;
  let purchaseIds = JSON.stringify(previousIds);
  const url = new URL(pathname, 'https://www.pulse-tap.com');
  const window = {
    location: { pathname: url.pathname, search: url.search, hash: url.hash, origin: url.origin, href: url.href, reload: () => reloads++, assign: value => navigations.push(value) },
    addEventListener: (name, fn) => listeners[name] = fn
  };
  const document = { head: { appendChild: script => scripts.push(script) }, createElement: () => ({ remove() {} }), addEventListener: (name, fn) => documentListeners[name] = fn };
  class Element { closest() { return this; } }
  class HTMLAnchorElement extends Element { constructor(href) { super(); this.href = href; this.target = ''; } hasAttribute() { return false; } }
  const context = vm.createContext({ window, document, localStorage: {
    getItem: key => key === 'pulsetap_ads_purchase_ids' ? purchaseIds : stored,
    setItem: (key, value) => { if (key === 'pulsetap_ads_purchase_ids') purchaseIds = value; }
  }, Date, URL, Element, HTMLAnchorElement });
  vm.runInContext(googleAdsBootstrap, context);
  return {
    window, scripts, navigations,
    purchase(detail) { listeners['pulsetap-confirmed-purchase']({ detail }); },
    get purchaseIds() { return JSON.parse(purchaseIds); },
    update(value) { stored = JSON.stringify(value); listeners['pulsetap-cookie-consent-changed']({ detail: { marketing: true } }); },
    click(href) { let prevented = false; documentListeners.click({ target: new HTMLAnchorElement(href), button: 0, preventDefault: () => prevented = true }); return prevented; },
    runAgain: () => vm.runInContext(googleAdsBootstrap, context),
    commands: () => JSON.parse(JSON.stringify(Array.from(window.dataLayer || [], item => item.event ? item : Array.from(item)))),
    get reloads() { return reloads; }
  };
}
for (const [label, value] of [
  ['no choice', undefined], ['rejected', consent()], ['analytics only', consent({ analytics: true })],
  ['older policy', consent({ version: 1, marketing: true })], ['string flags', consent({ marketing: 'false' })],
  ['unvalidated object', { marketing: true }]
]) test(label + ' cannot load advertising', () => {
  const b = browser(value); assert.equal(b.scripts.length, 0); assert.equal(b.window.dataLayer, undefined);
});
test('explicit marketing consent sets controls before starting exactly one correct container', () => {
  const b = browser(consent({ marketing: true }));
  assert.equal(b.scripts.length, 1);
  assert.equal(b.scripts[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-PC7ZZ2KS');
  const commands = b.commands();
  assert.deepEqual(commands[0], ['consent', 'default', { analytics_storage: 'denied', ad_storage: 'granted', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  assert.ok(commands.some(command => command[0] === 'config' && command[1] === 'AW-18600673770' && command[2].send_page_view === false));
  assert.equal(commands.at(-1).event, 'gtm.js');
  b.runAgain(); b.update(consent({ marketing: true })); assert.equal(b.scripts.length, 1);
});
test('new consent is read from saved preferences, not an arbitrary event payload', () => {
  const b = browser();
  b.update(consent()); assert.equal(b.scripts.length, 0);
  b.update(consent({ marketing: true, analytics: true })); assert.equal(b.scripts.length, 1);
  assert.equal(b.commands()[0][2].analytics_storage, 'granted');
});
test('withdrawal denies consent and reloads to remove already loaded listeners', () => {
  const b = browser(consent({ marketing: true })); b.update(consent());
  assert.equal(b.reloads, 1);
  assert.deepEqual(b.commands().at(-1), ['consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
});
test('private pages and tool inputs do not load the advertising container', () => {
  for (const pathname of ['/returns', '/admin/returns', '/activate', '/login', '/signup', '/dashboard', '/checkout/success', '/t/PRIVATE-TOKEN', '/q/PRIVATE', '/tools/qr', '/tools/nfc-encoder']) {
    assert.equal(browser(consent({ marketing: true }), pathname).scripts.length, 0, pathname);
  }
});
test('navigation to private forms starts a fresh document instead of carrying advertising code', () => {
  const b = browser(consent({ marketing: true }));
  assert.equal(b.click('/returns'), true);
  assert.deepEqual(b.navigations, ['https://www.pulse-tap.com/returns']);
  assert.equal(b.click('/shop'), false);
  assert.equal(b.click('https://example.com/returns'), false);
  const privatePage = browser(consent({ marketing: true }), '/returns');
  assert.equal(privatePage.click('/shop'), true);
});
test('shared cookie parser rejects older or malformed preferences', () => {
  assert.equal(parseCookieConsent('{broken'), null);
  assert.equal(parseCookieConsent(JSON.stringify(consent({ version: 1 }))), null);
  assert.equal(parseCookieConsent(JSON.stringify(consent({ marketing: 'false' }))), null);
  assert.equal(parseCookieConsent(JSON.stringify(consent({ marketing: true }))).marketing, true);
});

const purchase = { transactionId: '11111111-2222-4333-8444-555555555555', value: 22.79, currency: 'GBP' };
const conversions = b => b.commands().filter(command => command[0] === 'event' && command[1] === 'conversion');
test('verified receipt waits for marketing consent and SDK load, then uses exact destination and real total', () => {
  const b = browser(undefined, '/checkout/success');
  b.purchase(purchase); assert.equal(b.scripts.length, 0);
  b.update(consent({ analytics: true })); assert.equal(b.scripts.length, 0);
  b.update(consent({ marketing: true })); assert.equal(b.scripts.length, 1);
  assert.equal(conversions(b).length, 0);
  b.scripts[0].onload();
  assert.deepEqual(conversions(b), [['event', 'conversion', {
    send_to: 'AW-18600673770/5CmQCMq2sMEdEOqDv6VF', value: 22.79,
    currency: 'GBP', transaction_id: purchase.transactionId
  }]]);
  assert.deepEqual(b.commands().find(c => c[0] === 'set' && typeof c[1] === 'object'), ['set', {
    page_location: 'https://www.pulse-tap.com/checkout/success', page_referrer: 'https://www.pulse-tap.com/shop'
  }]);
});
test('repeat events and refreshed receipt do not queue the same order again', () => {
  const b = browser(consent({ marketing: true }), '/checkout/success');
  b.purchase(purchase); b.scripts[0].onload(); b.purchase(purchase);
  assert.equal(conversions(b).length, 1);
  const refreshed = browser(consent({ marketing: true }), '/checkout/success', b.purchaseIds);
  refreshed.purchase(purchase); refreshed.scripts[0].onload();
  assert.equal(conversions(refreshed).length, 0);
  refreshed.purchase({ ...purchase, transactionId: 'aaaaaaaa-2222-4333-8444-555555555555' });
  assert.equal(conversions(refreshed).length, 1);
});
test('failed script load leaves purchase retryable without recording a sent order', () => {
  const b = browser(consent({ marketing: true }), '/checkout/success');
  b.purchase(purchase); b.scripts[0].onerror(); assert.deepEqual(b.purchaseIds, []);
  b.update(consent({ marketing: true })); b.scripts[1].onload();
  assert.equal(conversions(b).length, 1);
});
test('purchase bridge ignores other pages, private query URLs and malformed event values', () => {
  for (const pathname of ['/', '/returns', '/checkout/success?session_id=private', '/checkout/success#private', '/checkout/cancel']) {
    const b = browser(consent({ marketing: true }), pathname); b.purchase(purchase);
    if (b.scripts[0]) b.scripts[0].onload(); assert.equal(conversions(b).length, 0);
  }
  for (const changes of [{ value: -1 }, { value: Infinity }, { value: '7.99' }, { currency: 'USD' }, { transactionId: '' }]) {
    const b = browser(consent({ marketing: true }), '/checkout/success');
    b.purchase({ ...purchase, ...changes }); assert.equal(b.scripts.length, 0);
  }
});
test('withdrawal while SDK is loading cannot queue the pending purchase', () => {
  const b = browser(consent({ marketing: true }), '/checkout/success');
  b.purchase(purchase); b.update(consent()); b.scripts[0].onload();
  assert.equal(conversions(b).length, 0); assert.equal(b.reloads, 1);
});
