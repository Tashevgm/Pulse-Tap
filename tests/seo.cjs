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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
  }).outputText;
  new Function("require", "exports", code)((name) => {
    if (name.startsWith("@/")) {
      const base = path.resolve(name.slice(2));
      return load(fs.existsSync(`${base}.ts`) ? `${base}.ts` : `${base}.tsx`);
    }
    return require(name);
  }, exports);
  return exports;
}

const { catalog, reviewVariants } = load("lib/catalog.ts");
const { pageMetadata, siteUrl } = load("lib/seo.ts");

test("sitemap lists unique clean canonical URLs and excludes customer task pages", () => {
  const urls = load("app/sitemap.ts").default().map((item) => item.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) {
    assert.equal(new URL(url).origin, siteUrl);
    assert.equal(new URL(url).search, "");
    assert.doesNotMatch(new URL(url).pathname, /^\/(activate|login|signup|dashboard|checkout|api|q|t)(\/|$)/);
  }
  assert.ok(urls.includes(`${siteUrl}/products/google-review-card`));
  assert.ok(urls.includes(`${siteUrl}/products/google-review-stand`));
  assert.ok(!urls.includes(`${siteUrl}/products`));
});

test("robots allows assets and noindex pages to be crawled", () => {
  const robots = load("app/robots.ts").default();
  assert.equal(robots.sitemap, `${siteUrl}/sitemap.xml`);
  for (const page of ["/login", "/dashboard", "/checkout/success", "/activate", "/_next/", "/images/"]) {
    assert.ok(!robots.rules.disallow.some((prefix) => page.startsWith(prefix)), page);
  }
});

test("metadata gives each page matching canonical and social URLs", () => {
  for (const route of ["/", "/shop", "/tools/qr", "/products/google-review-card"]) {
    const metadata = pageMetadata(route, "Example", "A useful description");
    assert.equal(metadata.alternates.canonical, new URL(route, siteUrl).href);
    assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
    assert.equal(metadata.openGraph.title, "Example | PulseTap");
    assert.equal(metadata.twitter.title, metadata.openGraph.title);
    if (route === "/") assert.deepEqual(metadata.title, { absolute: "Example | PulseTap" });
  }
});

test("review card family excludes the mixed starter bundle", () => {
  const variants = reviewVariants("google-review-card");
  assert.equal(variants.length, 6);
  assert.ok(!variants.some((item) => item.id === "starter-bundle"));
  assert.equal(reviewVariants("google-review-stand").length, 1);
  assert.equal(catalog.length, 16);
});

test("cards are NFC-only and QR capability belongs to stands", () => {
  for (const item of catalog) {
    assert.equal(item.hasQr, item.id.includes("stand"), item.id);
    if (!item.hasQr) assert.doesNotMatch(item.description, /\bQR\b|\bscan\b/i, item.id);
  }
  const { productStructuredData } = load("lib/product-structured-data.ts");
  const group = productStructuredData("google-review-card")["@graph"][0];
  assert.doesNotMatch(group.name + " " + group.description, /\bQR\b|\bscan\b/i);
  for (const variant of group.hasVariant) assert.doesNotMatch(variant.description, /\bQR\b|\bscan\b/i);
  const stand = productStructuredData("google-review-stand")["@graph"][0];
  assert.match(stand.description, /scan/i);
});

test("product offers use live catalog prices and selectable variant URLs", () => {
  const { productStructuredData } = load("lib/product-structured-data.ts");
  const item = catalog.find((item) => item.id === "google-review-card-black-3-pack");
  const original = item.unitAmount;
  try {
    item.unitAmount = 1899;
    const group = productStructuredData("google-review-card")["@graph"][0];
    const variant = group.hasVariant.find((product) => product.sku === item.id);
    assert.equal(variant.offers.price, "18.99");
    assert.equal(variant.offers.priceCurrency, "GBP");
    assert.equal(new URL(variant.offers.url).searchParams.get("variant"), item.id);
    assert.equal(variant.color, "Black");
    assert.equal(variant.size, "3 cards");
    assert.equal(variant.aggregateRating, undefined);
    assert.equal(variant.offers.availability, undefined);
  } finally {
    item.unitAmount = original;
  }
  const stand = productStructuredData("google-review-stand")["@graph"][0];
  assert.equal(stand["@type"], "Product");
  assert.equal(stand.offers.price, "14.99");
});

test("product detail links preserve the selected option without mislabelling bundles", () => {
  const { productDetailUrl } = load("lib/product-urls.ts");
  assert.equal(productDetailUrl({ id: "google-review-card-black" }), "/products/google-review-card?variant=google-review-card-black");
  assert.equal(productDetailUrl({ id: "starter-bundle" }), null);
});

test("JSON-LD cannot terminate its script element", () => {
  const { renderToStaticMarkup } = require("react-dom/server");
  const { JsonLd } = load("components/json-ld.tsx");
  const html = renderToStaticMarkup(JsonLd({ data: { name: "</script><script>alert(1)</script>" } }));
  assert.equal((html.match(/<script/g) || []).length, 1);
  assert.ok(html.includes("\\u003c/script>"));
});

test("commerce events require consent and analytics failures never break shopping", () => {
  const { trackCommerce } = load("lib/commerce-analytics.ts");
  const calls = [];
  global.window = { clarity: (...args) => calls.push(args) };
  global.localStorage = { getItem: () => JSON.stringify({ analytics: false }) };
  try {
    assert.equal(trackCommerce("add_to_cart", "shop", "google-review-card"), false);
    assert.equal(calls.length, 0);
    global.localStorage.getItem = () => JSON.stringify({ analytics: true });
    assert.equal(trackCommerce("add_to_cart", "shop", "google-review-card"), true);
    assert.deepEqual(calls.at(-1), ["event", "add_to_cart"]);
    global.localStorage.getItem = () => { throw Error("storage unavailable"); };
    assert.equal(trackCommerce("begin_checkout", "shop"), false);
  } finally {
    delete global.window;
    delete global.localStorage;
  }
});
