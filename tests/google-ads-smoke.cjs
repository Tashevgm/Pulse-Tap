// Uses the real published container JS, but intercepts all measurement traffic.
// No advertising events, conversions, form submissions or payments reach a provider.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.GOOGLE_ADS_TEST_ORIGIN || 'http://127.0.0.1:3123';
if (!['localhost', '127.0.0.1', 'www.pulse-tap.com'].includes(new URL(origin).hostname)) throw Error('Unexpected test origin');
const id = 'GTM-PC7ZZ2KS';
const key = 'pulsetap_cookie_consent';
const choice = changes => ({ version: 2, necessary: true, analytics: false, marketing: false, savedAt: '2026-11-28T12:00:00Z', ...changes });

(async () => {
  const response = await fetch(`https://www.googletagmanager.com/gtm.js?id=${id}`);
  assert.equal(response.status, 200);
  const container = await response.text();
  assert.ok(container.includes('AW-18600673770'));
  const browser = await chromium.launch({ executablePath: process.env.SEO_CHROME_PATH });
  const contexts = [];
  async function setup(stored) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); contexts.push(context);
    if (stored) await context.addInitScript(({ key, stored }) => {
      // Seed only once so a reload can verify persisted withdrawal.
      if (!sessionStorage.getItem('ads-test-seeded')) { localStorage.setItem(key, JSON.stringify(stored)); sessionStorage.setItem('ads-test-seeded', 'yes'); }
    }, { key, stored });
    let loads = 0, clarity = 0;
    const errors = [];
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (!['GET', 'HEAD'].includes(request.method())) return route.fulfill({ status: 204 });
      if (url.origin === origin) return route.continue();
      if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtm.js' && url.searchParams.get('id') === id) {
        loads++; return route.fulfill({ status: 200, contentType: 'application/javascript', body: container });
      }
      if (url.hostname.endsWith('clarity.ms')) clarity++;
      if (request.resourceType() === 'script') return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* measurement blocked by test */' });
      return route.fulfill({ status: 204 });
    });
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    return { page, errors, get loads() { return loads; }, get clarity() { return clarity; } };
  }
  async function openSettings(page) { await page.getByRole('button', { name: 'Cookie settings', exact: true }).click(); }
  async function marketingOnly(page) {
    await page.getByRole('button', { name: 'Manage choices', exact: true }).click();
    await page.getByRole('checkbox', { name: /Marketing cookies/ }).check();
    await page.getByRole('button', { name: 'Save choices', exact: true }).click();
  }
  try {
    const none = await setup();
    await none.page.goto(origin + '/', { waitUntil: 'networkidle' });
    assert.ok((await none.page.content()).includes(id));
    assert.equal(none.loads, 0);
    await none.page.getByRole('button', { name: 'Reject optional', exact: true }).click();
    assert.equal(none.loads, 0); assert.equal(none.clarity, 0);
    assert.equal(await none.page.locator('noscript iframe[src*="googletagmanager"]').count(), 0);
    console.log('PASS bootstrap present; no Google advertising request before consent or after rejection');

    const analytics = await setup(choice({ analytics: true }));
    await analytics.page.goto(origin + '/', { waitUntil: 'networkidle' });
    assert.equal(analytics.loads, 0); assert.ok(analytics.clarity > 0);
    console.log('PASS analytics-only choice starts Clarity without advertising');

    const ads = await setup();
    await ads.page.goto(origin + '/', { waitUntil: 'networkidle' });
    await marketingOnly(ads.page);
    await ads.page.waitForFunction(id => Boolean(window.google_tag_manager?.[id]), id);
    assert.equal(ads.loads, 1); assert.equal(ads.clarity, 0);
    const commands = await ads.page.evaluate(() => window.dataLayer.map(entry => entry.event ? entry : Array.from(entry)));
    const initial = commands.find(entry => entry[0] === 'consent' && entry[1] === 'default');
    assert.equal(initial[2].ad_storage, 'granted'); assert.equal(initial[2].analytics_storage, 'denied');
    assert.equal(initial[2].ad_user_data, 'denied'); assert.equal(initial[2].ad_personalization, 'denied');
    assert.deepEqual(ads.errors, []);
    console.log('PASS published Ads container executes once after marketing consent, with customer-data and personalisation controls');

    await ads.page.evaluate(() => window.__adsNavigationCheck = true);
    await ads.page.locator('footer a[href="/returns"]').click();
    await ads.page.waitForURL(origin + '/returns'); await ads.page.waitForLoadState('networkidle');
    assert.equal(await ads.page.evaluate(() => window.__adsNavigationCheck), undefined);
    assert.equal(await ads.page.evaluate(id => Boolean(window.google_tag_manager?.[id]), id), false);
    assert.equal(ads.loads, 1);
    console.log('PASS navigating to returns removes advertising code using a full document navigation');

    await ads.page.locator('header a[href="/"]').click();
    await ads.page.waitForURL(origin + '/');
    await ads.page.waitForFunction(id => Boolean(window.google_tag_manager?.[id]), id);
    assert.equal(ads.loads, 2);
    console.log('PASS returning to public pages restores consented advertising in a fresh document');

    const old = await setup(choice({ version: 1, marketing: true }));
    await old.page.goto(origin + '/', { waitUntil: 'networkidle' });
    assert.equal(old.loads, 0);
    assert.ok(await old.page.getByRole('heading', { name: 'Cookies on PulseTap', exact: true }).isVisible());
    console.log('PASS existing visitors must make a fresh choice for the new advertising use');

    const revoke = await setup(choice({ marketing: true }));
    await revoke.page.goto(origin + '/', { waitUntil: 'networkidle' });
    await revoke.page.waitForFunction(id => Boolean(window.google_tag_manager?.[id]), id);
    await openSettings(revoke.page);
    await revoke.page.getByRole('checkbox', { name: /Marketing cookies/ }).uncheck();
    await Promise.all([revoke.page.waitForEvent('load'), revoke.page.getByRole('button', { name: 'Save choices', exact: true }).click()]);
    await revoke.page.waitForLoadState('networkidle');
    assert.equal(revoke.loads, 1);
    assert.equal(await revoke.page.evaluate(id => Boolean(window.google_tag_manager?.[id]), id), false);
    assert.equal(await revoke.page.evaluate(key => JSON.parse(localStorage.getItem(key)).marketing, key), false);
    console.log('PASS consent withdrawal reloads safely and does not reload the advertising container');
  } finally { await Promise.all(contexts.map(context => context.close())); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
