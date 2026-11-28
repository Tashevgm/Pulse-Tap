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
function browser(initial, pathname = '/') {
  let stored = initial === undefined ? null : JSON.stringify(initial);
  const scripts = [], listeners = {}, documentListeners = {}, navigations = [];
  let reloads = 0;
  const window = {
    location: { pathname, origin: 'https://www.pulse-tap.com', href: 'https://www.pulse-tap.com' + pathname, reload: () => reloads++, assign: value => navigations.push(value) },
    addEventListener: (name, fn) => listeners[name] = fn
  };
  const document = { head: { appendChild: script => scripts.push(script) }, createElement: () => ({ remove() {} }), addEventListener: (name, fn) => documentListeners[name] = fn };
  class Element { closest() { return this; } }
  class HTMLAnchorElement extends Element { constructor(href) { super(); this.href = href; this.target = ''; } hasAttribute() { return false; } }
  const context = vm.createContext({ window, document, localStorage: { getItem: () => stored }, Date, URL, Element, HTMLAnchorElement });
  vm.runInContext(googleAdsBootstrap, context);
  return {
    window, scripts, navigations,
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
