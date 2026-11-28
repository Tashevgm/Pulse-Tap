// Local preview only. Every return POST is intercepted: no emails, orders or refunds.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.SHOP_TEST_ORIGIN || "http://127.0.0.1:3123";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Local server required");
const output = path.join(process.env.TEMP || "/tmp", "pulsetap-returns-check");
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.SEO_CHROME_PATH });
  try {
    const context = await browser.newContext();
    await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    let mode = "fail-once";
    const requests = [];
    await context.route("**/api/returns", async route => {
      assert.equal(route.request().method(), "POST");
      requests.push(route.request().postDataJSON());
      const failure = mode === "fail-once" && requests.length === 1;
      return route.fulfill({ status: failure ? 503 : mode === "receipt-failure" ? 202 : 200,
        contentType: "application/json", body: JSON.stringify(failure ? { ok: false, message: "Delivery unavailable. Please retry." } : { ok: true, reference: "PT-RET-TEST00000001", saved: !mode.startsWith("email-only"), receiptSent: mode !== "receipt-failure" && mode !== "email-only-receipt-failure" }) });
    });
    // The form must also work on phones that lack AbortSignal.timeout.
    await context.addInitScript(() => { AbortSignal.timeout = undefined; });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const response = await page.goto(`${origin}/returns`, { waitUntil: "networkidle" });
      assert.equal(response.status(), 200);
      const reject = page.getByRole("button", { name: "Reject optional", exact: true });
      if (await reject.count()) await reject.click();
      assert.equal(await page.locator("h1").textContent(), "Need to return something?");
      assert.ok((await page.locator("address").innerText()).includes("29 Ingestre Road"));
      assert.ok((await page.locator("address").innerText()).includes("ST17 4DJ"));
      assert.equal(await page.locator("#return-order").getAttribute("required"), null);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.ok(await page.locator('footer a[href="/returns"]').count());
      if (width === 1440) await page.screenshot({ path: path.join(output, "returns-desktop.png"), fullPage: true });
      if (width === 390) await page.locator('form').screenshot({ path: path.join(output, "return-form-mobile.png") });
      console.log(`PASS returns page at ${width}px: address, guest fields, footer entry and no horizontal overflow`);
    }
    const submit = page.getByRole("button", { name: "Send return request", exact: true });
    await submit.click();
    assert.equal(requests.length, 0, "Native required fields should stop incomplete submission");
    await page.locator("#return-name").fill("Return Test");
    await page.locator("#return-email").fill("return-test@example.com");
    await page.locator("#return-items").fill("My whole order");
    await submit.click();
    await page.locator("form").getByRole("alert").waitFor();
    assert.equal(await page.locator("#return-items").inputValue(), "My whole order");
    await submit.click();
    await page.getByRole("heading", { name: "Your request has been saved." }).waitFor();
    assert.equal(requests.length, 2);
    assert.equal(requests[0].requestId, requests[1].requestId, "Retry should keep its request ID");
    assert.equal(requests[1].orderReference, "");
    assert.equal(requests[1].message, "");
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save confirmation" }).click();
    const download = await downloadEvent;
    assert.ok(fs.readFileSync(await download.path(), "utf8").includes("My whole order"));
    assert.ok((await page.getByRole("status").innerText()).includes("not approval of a refund"));
    console.log("PASS guest cancellation, optional reason, preserved inputs, safe retry and downloadable confirmation");

    mode = "receipt-failure";
    await page.reload({ waitUntil: "networkidle" });
    await page.locator("#return-name").fill("Return Test");
    await page.locator("#return-email").fill("return-test@example.com");
    await page.locator("#return-items").fill("One review stand");
    await page.locator("#return-reason").selectOption("faulty");
    await submit.click();
    await page.getByRole("heading", { name: "Your request has been saved." }).waitFor();
    assert.ok((await page.getByRole("status").innerText()).includes("confirmation email is waiting to be sent"));
    assert.equal(requests.at(-1).reason, "faulty");
    assert.ok(await page.getByRole("button", { name: "Save confirmation" }).isVisible());
    assert.deepEqual(errors, []);
    console.log("PASS acknowledgement failure is explicit and customer can still save their request");

    for (const emailMode of ['email-only', 'email-only-receipt-failure']) {
      mode = emailMode;
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('#return-name').fill('Return Test');
      await page.locator('#return-email').fill('return-test@example.com');
      await page.locator('#return-items').fill('One review card');
      await submit.click();
      await page.getByRole('heading', { name: 'Your request has been sent.' }).waitFor();
      const message = await page.getByRole('status').innerText();
      assert.ok(!message.includes('request is saved'));
      assert.ok(!message.includes('waiting to be sent'));
      if (emailMode.endsWith('receipt-failure')) assert.ok(message.includes('confirmation email could not be sent'));
    }
    console.log('PASS email-only launch mode never claims database storage or queued delivery');

    const formResponse = await context.request.get(`${origin}/returns/cancellation-form.txt`);
    assert.equal(formResponse.status(), 200);
    assert.ok((await formResponse.text()).includes("Signature of consumer(s)"));
    const sitemap = await context.request.get(`${origin}/sitemap.xml`);
    assert.ok((await sitemap.text()).includes("https://www.pulse-tap.com/returns"));
    await page.goto(`${origin}/support`, { waitUntil: "networkidle" });
    assert.equal(await page.getByRole("link", { name: "Returns & order help", exact: true }).getAttribute("href"), "/returns");
    console.log("PASS support entry, cancellation download and sitemap");

    // These requests carry no Supabase session. Auth must reject before any write or email.
    const privatePage = await context.request.get(`${origin}/admin/returns`, { maxRedirects: 0 });
    assert.equal(privatePage.status(), 307);
    assert.ok(privatePage.headers().location.includes('/login?next='));
    assert.ok(privatePage.headers()['x-robots-tag'].includes('noindex'));
    assert.ok(privatePage.headers()['cache-control'].includes('no-store'));
    const denied = await context.request.post(`${origin}/api/admin/returns/11111111-2222-4333-8444-555555555555`, {
      headers: { origin, cookie: 'pulsetap_user_id=forged', 'content-type': 'application/json' }, data: {}
    });
    assert.equal(denied.status(), 403);
    const cron = await context.request.get(`${origin}/api/automations/emails`, { headers: { 'x-vercel-cron': '1' } });
    assert.equal(cron.status(), 401);
    const invalidLink = await context.request.get(`${origin}/returns/start/invalid`, { maxRedirects: 0 });
    assert.equal(invalidLink.status(), 303);
    assert.ok(invalidLink.headers().location.endsWith('/returns?link=unavailable'));
    assert.equal(invalidLink.headers()['referrer-policy'], 'no-referrer');
    console.log('PASS private page, forged legacy cookie rejection, protected cron and invalid order-link fallback');

    const noJs = await browser.newContext({ javaScriptEnabled: false });
    await noJs.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const fallback = await noJs.newPage();
    await fallback.goto(`${origin}/returns`);
    assert.equal(await fallback.getByRole("button", { name: "Send return request" }).isDisabled(), true);
    assert.equal(await fallback.locator('form a[href="mailto:info@pulse-tap.com"]').isVisible(), true);
    assert.equal(await fallback.locator("form").getAttribute("method"), "post");
    console.log("PASS without JavaScript: email fallback and no customer data submitted in a URL");
    await noJs.close();
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
