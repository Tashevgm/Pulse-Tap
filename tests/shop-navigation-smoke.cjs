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
      variants: article.querySelector("select") ? [...article.querySelector("select").options].map((option) => option.value) : [article.dataset.variantId]
    })));
    assert.equal(products.length, 8);
    assert.equal(products.flatMap((product) => product.variants).length, 16);
    for (const product of products) {
      for (const variantId of product.variants) {
        await page.goto(`${origin}/shop`);
        await page.waitForLoadState("networkidle");
        const tile = page.locator(`article[id="${product.id}"]`);
        if (await tile.locator("select").count()) await tile.getByLabel("Pack size").selectOption(variantId);
        await page.waitForFunction(({ id, variant }) => document.getElementById(id)?.dataset.variantId === variant, { id: product.id, variant: variantId });
        if (variantId.endsWith("-3-pack")) assert.ok((await tile.innerText()).includes("£17.99"));
        if (variantId.endsWith("-5-pack")) assert.ok((await tile.innerText()).includes("£24.99"));
        const imageLink = tile.locator('a[aria-label^="View "]');
        const detailUrl = await imageLink.getAttribute("href");
        assert.equal(await tile.locator("h2 a").getAttribute("href"), detailUrl);
        assert.equal(await tile.getByRole("link", { name: "View product", exact: true }).getAttribute("href"), detailUrl);
        await imageLink.click();
        await page.waitForURL(`${origin}${detailUrl}`);
        await page.waitForLoadState("networkidle");
        assert.equal(await page.locator("h1").count(), 1);
        const option = page.locator("#review-product-option");
        if (await option.count()) assert.equal(await option.inputValue(), variantId);
        if (variantId.startsWith("google-review-card")) {
          const choices = await option.locator("option").evaluateAll((options) => options.map((option) => option.value));
          assert.equal(choices.length, 3);
          assert.ok(choices.every((id) => id.includes("black") === variantId.includes("black")));
          assert.ok((await page.locator("h1").innerText()).endsWith(variantId.includes("black") ? "Black" : "White"));
        }
        const canonical = new URL(detailUrl, "https://www.pulse-tap.com");
        canonical.search = "";
        await page.waitForFunction((expected) => {
          const links = document.querySelectorAll('link[rel="canonical"]');
          return links.length === 1 && links[0].href === expected;
        }, canonical.href).catch(async (error) => {
          throw Error(`${variantId}: ${await page.locator('link[rel="canonical"]').evaluateAll((links) => links.map((link) => link.href))}; expected ${canonical.href}. ${error.message}`);
        });
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), canonical.href);
        if (!variantId.includes("stand")) assert.doesNotMatch(await page.locator("main").textContent(), /\bQR\b|\bscan\b/i);
        if (variantId.startsWith("instagram")) assert.match(await page.locator("main").textContent(), /Instagram profile/);
      }
    }
    console.log("PASS 8 shop tiles with all 16 purchasable options and matching photo, title and product links");

    await page.goto(`${origin}/products/google-review-card?variant=google-review-card-black`);
    await page.waitForLoadState("networkidle");
    await page.locator("#review-product-option").selectOption("google-review-card-black-5-pack");
    const selectedPack = page.locator('article[id="google-review-card-black-5-pack"]');
    await selectedPack.getByRole("heading", { name: "Google Review Card 5 Pack - Black", exact: true }).waitFor();
    assert.ok((await selectedPack.innerText()).includes("£24.99"));
    await selectedPack.getByRole("button", { name: "Add to cart", exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("variant"), "google-review-card-black-5-pack");
    console.log("PASS colours stay separate and pack selection updates the product, price and URL");

    await page.goto(`${origin}/products/google-review-card`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    const addSingle = page.getByRole("button", { name: "Add one Google Review Card", exact: true });
    await addSingle.click();
    await addSingle.click();
    await page.getByRole("button", { name: /Open cart with 3 items/ }).click();
    const autoCart = page.getByRole("dialog", { name: "Your shopping cart" });
    assert.ok((await autoCart.innerText()).includes("Bundle pricing applied"));
    for (const amount of ["£17.99", "£5.98", "£4.80", "£22.79"]) assert.ok((await autoCart.innerText()).includes(amount), amount);
    await autoCart.getByRole("button", { name: "Close cart", exact: true }).click();
    await addSingle.click();
    await addSingle.click();
    await page.reload();
    await page.getByRole("button", { name: /Open cart with 5 items/ }).click();
    for (const amount of ["£24.99", "£14.96"]) assert.ok((await autoCart.innerText()).includes(amount), amount);
    assert.ok((await autoCart.innerText()).includes("Free Shipping"));
    if (process.env.SEO_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.SEO_SCREENSHOT_DIR, { recursive: true });
      await autoCart.screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, "automatic-five-card-bundle.png") });
    }
    await autoCart.getByRole("button", { name: "Close cart", exact: true }).click();
    const removeSingle = page.getByRole("button", { name: "Remove one Google Review Card", exact: true });
    await removeSingle.click();
    await removeSingle.click();
    await removeSingle.click();
    await page.getByRole("button", { name: /Open cart with 2 items/ }).click();
    assert.doesNotMatch(await autoCart.innerText(), /Bundle pricing applied|Bundle saving/);
    assert.ok((await autoCart.innerText()).includes("£15.98"));
    await autoCart.getByRole("button", { name: "Remove Google Review Card - White", exact: true }).click();
    await autoCart.getByText("Add products to your cart, then checkout once with one delivery fee.", { exact: true }).waitFor();
    await autoCart.getByRole("button", { name: "Close cart", exact: true }).click();
    console.log("PASS automatic 3/5-card prices, savings, shipping, persistence, quantity reductions and removal");

    // Product navigation must not consume cart controls or lose a mixed cart.
    for (const [id, variant] of [["google-review-card-black", "google-review-card-black-3-pack"], ["instagram-card", "instagram-card-5-pack"], ["google-review-stand", "google-review-stand"]]) {
      await page.goto(`${origin}/shop`);
      await page.waitForLoadState("networkidle");
      const tile = page.locator(`article[id="${id}"]`);
      if (await tile.locator("select").count()) await tile.getByLabel("Pack size").selectOption(variant);
      await tile.getByRole("button", { name: "Add to cart", exact: true }).click();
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
          if (name === "shop") {
            const whiteCard = page.locator('article[id="google-review-card"]');
            await whiteCard.getByLabel("Pack size").selectOption("google-review-card-white-5-pack");
            await whiteCard.screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, `white-card-5-pack-${width}.png`) });
          }
        }
        await page.goto(`${origin}/products/google-review-card?variant=google-review-card-black`);
        await page.locator("#buy-options > div").screenshot({ path: path.join(process.env.SEO_SCREENSHOT_DIR, `buy-panel-${width}.png`) });
      }
    }
    await context.close();
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
