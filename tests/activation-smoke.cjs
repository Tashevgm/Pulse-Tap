// Run only against an isolated dev server with seeded local JSON storage (no Supabase env).
// PLAYWRIGHT_MODULE can point to a separately installed playwright package.
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const origin = process.env.ACTIVATION_TEST_ORIGIN || 'http://127.0.0.1:3107';
// Real Get more reviews URL shown in BTM's published Business Profile guide:
// https://btmarketing.com.au/wp-content/uploads/2024/07/BTM-Retail-Google-My-Business-2024-V2.pdf
const destination = 'https://g.page/r/CTGvdgjystgaEBM/review';
(async () => {
  for (const [engine, device, number] of [[webkit, 'iPhone 13', '007'], [chromium, 'Pixel 5', '008']]) {
    const browser = await engine.launch();
    // Each context has fresh cookies/storage, like a private browser session.
    const context = await browser.newContext({ ...devices[device] });
    await context.addInitScript(() => {
      localStorage.setItem('pulsetap_cookie_consent', JSON.stringify({ version: 1, necessary: true, analytics: true, marketing: false }));
      window.activationEvents = [];
      window.clarity = (...args) => { if (args[0] === 'event') window.activationEvents.push(args[1]); };
    });
    await context.route('**/*clarity.ms/**', route => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    async function go(url) {
      await page.goto(url);
      await page.waitForFunction(() => {
        const input = document.querySelector('[name=redirectUrl]');
        return input && Object.keys(input).some(key => key.startsWith('__reactProps'));
      });
    }
    try {
      await go(`${origin}/activate`);
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'activationCode');
      await page.getByRole('textbox', { name: 'Activation code', exact: true }).fill(`GOOGLE-${number}`);
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'redirectUrl');
      await page.getByRole('textbox', { name: 'Destination URL' }).fill('not a url');
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      assert.match(await page.locator('#redirectUrl-error').innerText(), /complete website/);
      await page.getByRole('textbox', { name: 'Destination URL' }).fill(`  ${destination}  `);
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'name');
      await page.getByRole('textbox', { name: 'Full name' }).fill('Mobile Test');
      await page.getByRole('textbox', { name: 'Email', exact: true }).fill('bad-email');
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'email');
      await page.getByRole('textbox', { name: 'Email', exact: true }).fill('mobile@example.com');
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'password');
      const google = new URL(await page.getByRole('link', { name: 'Continue with Google' }).getAttribute('href'), origin);
      const next = new URL(google.searchParams.get('next'), origin);
      assert.equal(next.searchParams.get('activationCode'), `GOOGLE-${number}`);
      assert.equal(next.searchParams.get('destination'), destination);
      // Exercise the actual OAuth error callback without a Google account.
      await go(`${origin}/api/auth/callback?error=access_denied&next=${encodeURIComponent(next.pathname + next.search)}`);
      assert.equal(await page.locator('[name=redirectUrl]').inputValue(), destination);
      assert.equal(await page.locator('[name=activationCode]').inputValue(), `GOOGLE-${number}`);
      const claim = `google-claim-${number}-ptg`;
      await go(`${origin}/t/${claim}`);
      assert.equal(new URL(page.url()).searchParams.get('claim'), claim);
      await page.waitForFunction(() => { const input = document.querySelector('[name=redirectUrl]'); return input && Object.keys(input).some(key => key.startsWith('__reactProps')); });
      await page.locator('[name=redirectUrl]').fill(`  ${destination}  `);
      await page.waitForFunction(() => document.querySelector('a[href^="/api/auth/google"]')?.getAttribute('href')?.includes('destination'));
      const claimGoogle = new URL(await page.getByRole('link', { name: 'Continue with Google' }).getAttribute('href'), origin);
      const claimNext = new URL(claimGoogle.searchParams.get('next'), origin);
      assert.equal(claimNext.searchParams.get('claim'), claim);
      assert.equal(claimNext.searchParams.get('destination'), destination);
      await page.locator('[name=name]').fill('Mobile Test');
      await page.locator('[name=email]').fill('mobile@example.com');
      await page.locator('[name=password]').fill('test-password-123');
      for (const invalid of ['', 'broken link', 'javascript:alert(1)']) {
        const response = await context.request.post(`${origin}/api/activate`, { data: { claimToken: claim, redirectUrl: invalid } });
        assert.equal(response.status(), 400);
        assert.ok((await response.json()).errors.redirectUrl);
      }
      const responsePromise = page.waitForResponse(r => r.url().endsWith('/api/activate') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      const response = await responsePromise;
      const payload = await response.json();
      assert.equal(payload.ok, true, JSON.stringify(payload));
      assert.equal(payload.card.redirectUrl, destination);
      await page.getByRole('button', { name: 'Card activated', exact: true }).waitFor();
      const events = await page.evaluate(() => window.activationEvents);
      assert.deepEqual(events.slice(-3), ['card_detected', 'activation_attempted', 'activation_succeeded']);
      for (const path of [`/t/${claim}`, `/api/redirect?id=PTG${number}`]) {
        const redirect = await context.request.get(origin + path, { maxRedirects: 0 });
        assert.equal(redirect.headers().location, destination);
      }
      // Successful manual entry uses a second unused seeded card.
      const manualNumber = String(Number(number) + 2).padStart(3, "0");
      await go(`${origin}/activate`);
      await page.locator('[name=activationCode]').fill(`GOOGLE-${manualNumber}`);
      await page.waitForFunction(() => { const input = document.querySelector('[name=redirectUrl]'); return input && Object.keys(input).some(key => key.startsWith('__reactProps')); });
      await page.locator('[name=redirectUrl]').fill(`  ${destination}  `);
      await page.locator('[name=name]').fill('Manual Test');
      await page.locator('[name=email]').fill('manual@example.com');
      await page.locator('[name=password]').fill('test-password-123');
      const manualResponsePromise = page.waitForResponse(r => r.url().endsWith('/api/activate') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Activate Card', exact: true }).click();
      const manualPayload = await (await manualResponsePromise).json();
      assert.equal(manualPayload.ok, true, JSON.stringify(manualPayload));
      assert.equal(manualPayload.card.redirectUrl, destination);
      const manualRedirect = await context.request.get(`${origin}/api/redirect?id=PTG${manualNumber}`, { maxRedirects: 0 });
      assert.equal(manualRedirect.headers().location, destination);
      console.log(`${device}: private context, direct/claim flows, field focus, OAuth state/error return, saved destination, repeat tap and analytics passed.`);
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

