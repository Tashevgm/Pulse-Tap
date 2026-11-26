// Run against a local production build. External requests and checkout writes
// are intercepted; this test never places orders or contacts production APIs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.SEO_TEST_ORIGIN || "http://127.0.0.1:3123";
if (!["127.0.0.1", "localhost"].includes(new URL(origin).hostname)) throw Error("SEO smoke tests require a local server.");

(async () => {
  const browser = await chromium.launch(process.env.SEO_CHROME_PATH ? { executablePath: process.env.SEO_CHROME_PATH } : {});
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(15000);

    for (const route of ["/", "/shop?utm_source=test", "/products/google-review-card?variant=google-review-card-black-3-pack", "/products/google-review-stand", "/tools", "/tools/qr?mode=dynamic", "/tools/nfc-encoder", "/support", "/terms", "/privacy", "/cookies"]) {
      const response = await page.goto(`${origin}${route}`);
      assert.equal(response.status(), 200, route);
      const clean = route.split("?")[0];
      assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute("href")).href, new URL(clean, "https://www.pulse-tap.com").href);
      assert.equal(new URL(await page.locator('meta[property="og:url"]').getAttribute("content")).href, new URL(clean, "https://www.pulse-tap.com").href);
      assert.equal(await page.locator("h1").count(), 1, route);
      assert.match(await page.title(), /\| PulseTap$/, route);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route}: horizontal overflow`);
    }
    console.log("PASS public routes: canonical, social URL, H1, mobile width");

    await page.goto(`${origin}/products/google-review-card`);
    assert.ok((await page.locator("main").innerText()).includes("NFC only"));
    assert.doesNotMatch(await page.locator("main").textContent(), /\bQR\b|\bscan\b/i);
    assert.equal(await page.locator("main details[open]").count(), 0);
    const phoneHelp = page.locator("main details").filter({ hasText: "Phones & accounts" }).locator("summary");
    await phoneHelp.focus();
    await phoneHelp.press("Enter");
    assert.ok((await page.locator("main").innerText()).includes("NFC-enabled phone is required"));
    await page.goto(`${origin}/products/google-review-stand`);
    assert.ok((await page.locator("main").innerText()).includes("QR scan"));
    await page.goto(`${origin}/shop`);
    for (const id of ["google-review-card", "google-review-card-black", "instagram-card", "facebook-card", "starter-bundle"]) {
      assert.ok((await page.locator(`article[id="${id}"]`).innerText()).includes("NFC only"));
      assert.doesNotMatch(await page.locator(`article[id="${id}"]`).innerText(), /\bQR\b|\bscan\b/i);
    }
    assert.ok((await page.locator('article[id="google-review-stand"]').innerText()).includes("NFC + QR"));
    console.log("PASS NFC-only cards, QR-equipped stands and expandable details");

    for (const route of ["/login", "/signup", "/forgot-password", "/reset-password", "/dashboard", "/dashboard/b2b", "/activate", "/checkout/success", "/checkout/cancel", "/tools/qr?mode=dynamic&code=private-test-id"]) {
      await page.goto(`${origin}${route}`);
      assert.match(await page.locator('meta[name="robots"]').getAttribute("content"), /noindex/, route);
    }
    const redirect = await context.request.get(`${origin}/products`, { maxRedirects: 0 });
    assert.equal(redirect.status(), 308);
    assert.equal(new URL(redirect.headers().location, origin).pathname, "/shop");
    const missing = await context.request.get(`${origin}/products/not-a-product`);
    assert.equal(missing.status(), 404);
    const sitemap = await context.request.get(`${origin}/sitemap.xml`);
    assert.equal(sitemap.status(), 200);
    assert.ok((await sitemap.text()).includes("/products/google-review-card"));
    const robots = await context.request.get(`${origin}/robots.txt`);
    assert.equal(robots.status(), 200);
    assert.ok((await robots.text()).includes("Sitemap: https://www.pulse-tap.com/sitemap.xml"));
    const favicon = await context.request.get(`${origin}/icon.svg`);
    assert.ok((await favicon.body()).byteLength < 2048);
    const appleIcon = await context.request.get(`${origin}/apple-icon`);
    assert.equal(appleIcon.status(), 200);
    assert.ok((await appleIcon.body()).byteLength < 20000);
    console.log("PASS private routes, permanent redirect, 404, sitemap, robots and icons");

    await page.goto(`${origin}/`);
    const panel = page.getByRole("region", { name: "Cookie preferences" });
    await panel.waitFor();
    const panelHeight = (await panel.boundingBox()).height;
    assert.ok(panelHeight < 300, `cookie panel is ${panelHeight}px high`);
    await page.getByRole("button", { name: "Reject optional", exact: true }).click();
    await page.locator('summary[aria-label="Open navigation menu"]').click();
    await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Google review stands", exact: true }).click();
    await page.waitForURL("**/products/google-review-stand");
    assert.equal(await page.locator("header details").getAttribute("open"), null);
    console.log(`PASS cookie choices (${panelHeight}px) and mobile product navigation`);

    await page.goto(`${origin}/products/google-review-card?variant=google-review-card-black-3-pack`);
    await page.waitForFunction(() => document.querySelector("select") && Object.keys(document.querySelector("select")).some((key) => key.startsWith("__reactProps")));
    assert.equal(await page.locator("#review-product-option").inputValue(), "google-review-card-black-3-pack");
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await page.locator("#review-product-option").selectOption("google-review-card");
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await page.goto(`${origin}/products/google-review-stand`);
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await page.getByRole("button", { name: /Open cart with 3 items/ }).click();
    const cart = page.getByRole("dialog", { name: "Your shopping cart" });
    await cart.getByRole("button", { name: "Close cart", exact: true }).waitFor();
    assert.ok((await cart.innerText()).includes("Google Review Card 3 Pack - Black"));
    assert.ok((await cart.innerText()).includes("Google Review Stand"));
    assert.ok((await cart.innerText()).includes("£40.97"));

    const requests = [];
    await page.route("**/api/checkout", async (route) => {
      const payload = route.request().postDataJSON();
      requests.push(payload);
      return route.fulfill({ status: payload.customerEmail ? 200 : 400, contentType: "application/json", body: JSON.stringify(payload.customerEmail ? { ok: true, url: `${origin}/checkout/cancel` } : { ok: false, requiresEmail: true, message: "Enter your email so we can send your order receipt." }) });
    });
    await cart.getByRole("button", { name: "Checkout", exact: true }).click();
    await cart.getByRole("textbox", { name: "Email for receipt" }).fill("seo-test@example.com");
    await cart.getByRole("button", { name: "Checkout", exact: true }).click();
    await page.waitForURL("**/checkout/cancel");
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[1].items.map((line) => line.productId).sort(), ["google-review-card", "google-review-card-black-3-pack", "google-review-stand"].sort());
    assert.ok(requests[1].items.every((line) => line.quantity === 1));
    console.log("PASS variant selection, mixed cart persistence, total and mocked checkout payload");

    await page.goto(`${origin}/tools/qr`);
    await page.getByPlaceholder("https://www.pulse-tap.com").fill("https://example.com/reviews");
    await page.locator("#pulsetap-qr-canvas").waitFor();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG", exact: true }).click();
    assert.match((await download).suggestedFilename(), /\.svg$/);
    assert.ok(await page.locator('a[data-tool-product="google-review-card"]').count() >= 1);
    console.log("PASS free QR generation, download and contextual product links");

    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/", "/products/google-review-card", "/products/google-review-stand", "/shop"]) {
        await page.goto(`${origin}${route}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} at ${width}px`);
      }
    }
    if (process.env.SEO_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.SEO_SCREENSHOT_DIR, { recursive: true });
      await page.setViewportSize({ width: 390, height: 844 });
      for (const [name, route] of [["home", "/"], ["card", "/products/google-review-card"], ["stand", "/products/google-review-stand"], ["qr", "/tools/qr"]]) {
        await page.goto(`${origin}${route}`);
        await page.screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, `${name}-mobile.png`), fullPage: true });
      }
    }
    const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const nojsPage = await nojs.newPage();
    await nojsPage.goto(origin);
    assert.equal(await nojsPage.locator("h1").evaluate((element) => {
      for (let node = element; node; node = node.parentElement) if (getComputedStyle(node).opacity === "0") return false;
      return true;
    }), true);
    assert.ok(await nojsPage.locator('a[href="/products/google-review-card"]').count() > 0);
    assert.deepEqual(errors, []);
    console.log("PASS responsive templates, visible no-JS homepage and no page errors");
    await nojs.close();

    const analyticsContext = await browser.newContext();
    await analyticsContext.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await analyticsContext.addInitScript(() => {
      localStorage.setItem("pulsetap_cookie_consent", JSON.stringify({ analytics: true }));
      window.testCommerceCalls = [];
      window.clarity = (...args) => window.testCommerceCalls.push(args);
    });
    const analyticsPage = await analyticsContext.newPage();
    await analyticsPage.goto(`${origin}/tools/qr`);
    await analyticsPage.locator('a[data-tool-product="google-review-card"]').first().click();
    await analyticsPage.waitForURL("**/products/google-review-card");
    await analyticsPage.waitForFunction(() => window.testCommerceCalls.some((call) => call[0] === "event" && call[1] === "product_view"));
    const calls = await analyticsPage.evaluate(() => window.testCommerceCalls);
    assert.ok(calls.some((call) => call[0] === "event" && call[1] === "tool_product_click"));
    await analyticsPage.evaluate(() => localStorage.setItem("pulsetap_cookie_consent", JSON.stringify({ analytics: false })));
    const eventCount = calls.filter((call) => call[0] === "event").length;
    await analyticsPage.getByRole("button", { name: "Add to cart", exact: true }).click();
    assert.equal(await analyticsPage.evaluate(() => window.testCommerceCalls.filter((call) => call[0] === "event").length), eventCount);
    await analyticsContext.close();
    console.log("PASS consent-gated tool clicks and product views");
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
