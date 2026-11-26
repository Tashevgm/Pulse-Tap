const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const loaded = new Map();
function load(filename) {
  const resolved = path.resolve(filename);
  if (loaded.has(resolved)) return loaded.get(resolved);
  const exports = {};
  loaded.set(resolved, exports);
  const code = ts.transpileModule(fs.readFileSync(resolved, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  new Function("require", "exports", code)((name) => {
    if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
    return require(name);
  }, exports);
  return exports;
}

const { catalog, productSlugs, productVariants, isProductSlug, groupShopItems } = load("lib/catalog.ts");
const { productDetailUrl } = load("lib/product-urls.ts");
const { productStructuredData } = load("lib/product-structured-data.ts");

test("shop shows one tile per finish with every purchasable pack retained", () => {
  const groups = groupShopItems(catalog);
  assert.equal(groups.length, 8);
  const groupedIds = groups.flatMap((group) => group.items.map((item) => item.id));
  assert.equal(new Set(groupedIds).size, catalog.length);
  assert.deepEqual(groupedIds.sort(), catalog.map((item) => item.id).sort());
  const byId = new Map(groups.map((group) => [group.id, group.items]));
  assert.deepEqual(byId.get("google-review-card").map((item) => item.id), ["google-review-card", "google-review-card-white-3-pack", "google-review-card-white-5-pack"]);
  assert.ok(byId.get("google-review-card-black").every((item) => item.id.includes("black")));
  assert.equal(byId.get("google-review-card-black").length, 3);
  assert.equal(byId.get("instagram-card").length, 3);
  assert.equal(byId.get("facebook-card").length, 3);
  assert.deepEqual(byId.get("starter-bundle").map((item) => item.id), ["starter-bundle"]);
});

test("every shop item has a valid product page and preserves its selected variant", () => {
  assert.equal(catalog.length, 16);
  assert.equal(productSlugs.length, 7);
  for (const item of catalog) {
    const url = new URL(productDetailUrl(item), "https://www.pulse-tap.com");
    const slug = url.pathname.split("/").pop();
    assert.ok(isProductSlug(slug), item.id);
    const variants = productVariants(slug);
    assert.ok(variants.some((variant) => variant.id === item.id), item.id);
    assert.equal(url.searchParams.get("variant"), variants.length > 1 ? item.id : null);
  }
  assert.equal(productDetailUrl({ id: "starter-bundle" }), "/products/starter-bundle");
  assert.equal(productDetailUrl({ id: "not-a-product" }), null);
  assert.equal(isProductSlug("not-a-product"), false);
  assert.equal(productVariants("google-review-card").length, 6);
  assert.equal(productVariants("instagram-card").length, 3);
  assert.equal(productVariants("facebook-card").length, 3);
});

test("all product pages appear in the sitemap with matching SKU offers and prices", () => {
  const urls = load("app/sitemap.ts").default().map((item) => item.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const slug of productSlugs) {
    const url = `https://www.pulse-tap.com/products/${slug}`;
    assert.ok(urls.includes(url));
    const variants = productVariants(slug);
    const schema = productStructuredData(slug)["@graph"][0];
    assert.equal(schema["@type"], variants.length > 1 ? "ProductGroup" : "Product");
    const offers = schema.hasVariant ?? [schema];
    assert.deepEqual(offers.map((item) => item.sku), variants.map((item) => item.id));
    for (const offer of offers) {
      const item = catalog.find((item) => item.id === offer.sku);
      assert.equal(offer.offers.price, (item.unitAmount / 100).toFixed(2));
      assert.equal(offer.offers.url, new URL(productDetailUrl(item), url).href);
    }
  }
});

test("cards remain NFC-only and only stands offer QR scanning", () => {
  for (const item of catalog) {
    assert.equal(item.hasQr, item.id.includes("stand"), item.id);
    if (!item.hasQr) assert.doesNotMatch(item.description, /\bQR\b|\bscan\b/i);
  }
});
