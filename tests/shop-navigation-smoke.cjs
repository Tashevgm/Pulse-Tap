// Local preview only. Checkout is mocked; no orders or production writes occur.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const origin = process.env.SHOP_TEST_ORIGIN || "http://127.0.0.1:3123";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Local server required");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.SEO_CHROME_PATH });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/shop`);
    await page.getByRole("button", { name: "Reject optional", exact: true }).click();
    const products = await page.locator("#shop-grid article").evaluateAll((articles) => articles.map((article) => ({
      id: article.id,
      title: article.querySelector("h2").textContent,
      imageHref: article.querySelector('a[aria-label^="View "]').getAttribute("href"),
      titleHref: article.querySelector("h2 a").getAttribute("href"),
      detailsHref: [...article.querySelectorAll("a")].find((link) => link.textContent === "View product").getAttribute("href")
    })));
    assert.equal(products.length, 16);
    for (const item of products) {
      assert.equal(item.imageHref, item.titleHref, item.id);
      assert.equal(item.imageHref, item.detailsHref, item.id);
      await page.goto(`${origin}/shop`);
      await page.locator(`article[id="${item.id}"]`).getByRole("link", { name: `View ${item.title}`, exact: true }).click();
      await page.waitForURL(`${origin}${item.imageHref}`);
      await page.waitForLoadState("networkidle");
      assert.equal(await page.locator("h1").count(), 1);
      const option = page.locator("#review-product-option");
      if (await option.count()) assert.equal(await option.inputValue(), item.id);
      const canonical = new URL(item.imageHref, "https://www.pulse-tap.com");
      canonical.search = "";
      await page.waitForFunction((expected) => {
        const links = document.querySelectorAll('link[rel="canonical"]');
        return links.length === 1 && links[0].href === expected;
      }, canonical.href).catch(async (error) => {
        throw Error(`${item.id}: ${await page.locator('link[rel="canonical"]').evaluateAll((links) => links.map((link) => link.href))}; expected ${canonical.href}. ${error.message}`);
      });
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), canonical.href);
      if (!item.id.includes("stand")) assert.doesNotMatch(await page.locator("main").textContent(), /\bQR\b|\bscan\b/i);
      if (item.id.startsWith("instagram")) assert.match(await page.locator("main").textContent(), /Instagram profile/);
    }
    console.log("PASS all 16 shop photos, titles and View product links; correct product and variant pages");

    await page.goto(`${origin}/products/google-review-card?variant=google-review-card-black`);
    await page.waitForLoadState("networkidle");
    await page.locator("#review-product-option").selectOption("google-review-card-white-5-pack");
    const selectedPack = page.locator('article[id="google-review-card-white-5-pack"]');
    await selectedPack.getByRole("heading", { name: "Google Review Card 5 Pack - White", exact: true }).waitFor();
    assert.ok((await selectedPack.innerText()).includes("£24.99"));
    await selectedPack.getByRole("button", { name: "Add to cart", exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("variant"), "google-review-card-white-5-pack");
    console.log("PASS colour/pack selection updates the product, price and URL inside the buying panel");

    // Product navigation must not consume cart controls or lose a mixed cart.
    for (const id of ["google-review-card-black-3-pack", "instagram-card-5-pack", "google-review-stand"]) {
      await page.goto(`${origin}/shop`);
      await page.locator(`article[id="${id}"]`).getByRole("button", { name: "Add to cart", exact: true }).click();
      assert.equal(new URL(page.url()).pathname, "/shop");
    }
    await page.reload();
    await page.getByRole("button", { name: /Open cart with 3 items/ }).click();
    const cart = page.getByRole("dialog", { name: "Your shopping cart" });
    assert.ok((await cart.innerText()).includes("£57.97"));
    let checkout;
    await page.route("**/api/checkout", (route) => {
      checkout = route.request().postDataJSON();
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, url: `${origin}/checkout/cancel` }) });
    });
    await cart.getByRole("button", { name: "Checkout", exact: true }).click();
    await page.waitForURL("**/checkout/cancel");
    assert.deepEqual(checkout.items.map((item) => item.productId).sort(), ["google-review-card-black-3-pack", "instagram-card-5-pack", "google-review-stand"].sort());
    console.log("PASS separate Add to cart controls, mixed cart persistence, total and mocked checkout");

    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/", "/shop", "/products/google-review-card?variant=google-review-card-black", "/products/instagram-card", "/products/google-review-stand"]) {
        await page.goto(`${origin}${route}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} at ${width}px`);
      }
      await page.goto(`${origin}/shop`);
      await page.locator('article[id="instagram-card"] h2 a').click();
      await page.waitForURL("**/products/instagram-card?variant=instagram-card");
    }
    const missing = await context.request.get(`${origin}/products/not-a-product`);
    assert.equal(missing.status(), 404);
    await page.goto(`${origin}/tools/qr`);
    await page.getByPlaceholder("https://www.pulse-tap.com").fill("https://example.com/reviews");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG", exact: true }).click();
    assert.match((await download).suggestedFilename(), /\.svg$/);
    assert.deepEqual(errors, []);
    console.log("PASS mobile/desktop layout and product titles, unknown-product 404 and free QR download");

    if (process.env.SEO_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.SEO_SCREENSHOT_DIR, { recursive: true });
      await page.evaluate(() => localStorage.removeItem("pulsetap_cart"));
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const [name, route] of [["home", "/"], ["shop", "/shop"], ["instagram", "/products/instagram-card"]]) {
          await page.goto(`${origin}${route}`);
          await page.screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, `${name}-${width}.png`), fullPage: true });
        }
        await page.goto(`${origin}/products/google-review-card?variant=google-review-card-black`);
        await page.locator("#buy-options > div").screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, `buy-panel-${width}.png`) });
      }
    }
    await context.close();
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
