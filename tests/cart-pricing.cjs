const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function moduleLoader(mocks = {}) {
  const cache = new Map();
  function load(filename) {
    const resolved = path.resolve(filename);
    if (cache.has(resolved)) return cache.get(resolved);
    const exports = {};
    cache.set(resolved, exports);
    const code = ts.transpileModule(fs.readFileSync(resolved, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText;
    new Function("require", "exports", code)((name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
      return require(name);
    }, exports);
    return exports;
  }
  return load;
}
const load = moduleLoader();
const { priceCart, cardPackSize } = load("lib/cart-pricing.ts");
const { catalog, groupShopItems } = load("lib/catalog.ts");

test("three and five singles receive the matching pack price and delivery threshold", () => {
  for (const [quantity, sku, subtotal, savings, shipping] of [
    [3, "google-review-card-white-3-pack", 1799, 598, 480],
    [5, "google-review-card-white-5-pack", 2499, 1496, 0]
  ]) {
    const result = priceCart([{ productId: "google-review-card", quantity }]);
    assert.deepEqual(result.lines, [{ productId: sku, quantity: 1 }]);
    assert.equal(result.subtotal, subtotal);
    assert.equal(result.savings, savings);
    assert.equal(result.shippingAmount, shipping);
    assert.equal(result.total, subtotal + shipping);
    assert.equal(result.sourceLines[0].quantity, quantity);
  }
});

test("all four card types get the cheapest exact combination without extra cards", () => {
  for (const group of groupShopItems(catalog).filter((group) => group.items.length === 3)) {
    const single = group.items.find((item) => cardPackSize(item.id) === 1);
    const three = group.items.find((item) => cardPackSize(item.id) === 3);
    const five = group.items.find((item) => cardPackSize(item.id) === 5);
    for (let count = 1; count <= 20; count++) {
      let cheapest = Infinity;
      for (let fives = 0; fives * 5 <= count; fives++) {
        for (let threes = 0; threes * 3 + fives * 5 <= count; threes++) {
          const singles = count - threes * 3 - fives * 5;
          cheapest = Math.min(cheapest, singles * single.unitAmount + threes * three.unitAmount + fives * five.unitAmount);
        }
      }
      const result = priceCart([{ productId: single.id, quantity: count }]);
      assert.equal(result.subtotal, cheapest, `${single.id}: ${count}`);
      assert.equal(result.lines.reduce((sum, line) => sum + line.quantity * cardPackSize(line.productId), 0), count);
      assert.ok(result.lines.every((line) => group.items.some((item) => item.id === line.productId)));
    }
  }
});

test("matching packs and singles combine; colours, social types and stands stay separate", () => {
  const combined = priceCart([{ productId: "instagram-card-3-pack", quantity: 1 }, { productId: "instagram-card", quantity: 2 }]);
  assert.deepEqual(combined.lines, [{ productId: "instagram-card-5-pack", quantity: 1 }]);
  assert.equal(combined.groups[0].cardCount, 5);
  assert.equal(combined.savings, 898);
  const separate = priceCart([
    { productId: "google-review-card", quantity: 2 },
    { productId: "google-review-card-black", quantity: 1 },
    { productId: "instagram-card", quantity: 1 },
    { productId: "facebook-card", quantity: 1 },
    { productId: "google-review-stand", quantity: 3 },
    { productId: "starter-bundle", quantity: 1 }
  ]);
  assert.equal(separate.savings, 0);
  assert.equal(separate.groups.length, 6);
  assert.ok(!separate.lines.some((line) => line.productId.endsWith("-pack")));
});

test("removing singles reverses discounts; malformed and duplicate lines are bounded", () => {
  assert.equal(priceCart([{ productId: "facebook-card", quantity: 2 }]).savings, 0);
  assert.equal(priceCart([{ productId: "facebook-card", quantity: 3 }]).savings, 598);
  assert.equal(priceCart([]).total, 0);
  assert.equal(priceCart({}).total, 0);
  const result = priceCart([null, {}, { productId: "unknown", quantity: 3 }, { productId: "instagram-card", quantity: -1 }, { productId: "instagram-card", quantity: 1.5 }, { productId: "instagram-card", quantity: 100 }, { productId: "instagram-card", quantity: 20 }]);
  assert.deepEqual(result.sourceLines, [{ productId: "instagram-card", quantity: 20 }]);
  assert.deepEqual(result.lines, [{ productId: "instagram-card-5-pack", quantity: 4 }]);
});

function checkoutHarness(rest = false) {
  const orders = [], sessions = [], attached = [];
  const checkout = moduleLoader({
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    "next/headers": { cookies: async () => ({ get: () => undefined }) },
    "@/lib/user-repository": { getCurrentProfile: async () => null },
    "@/lib/stripe": {
      getStripeSecretKey: () => "test-key",
      createStripeClient: () => ({ checkout: { sessions: { create: async (params) => {
        sessions.push(params);
        if (rest) throw Error("connection to stripe");
        return { id: "test-session", url: "https://example.com/checkout" };
      } } } })
    },
    "@/lib/supabase/order-store": {
      createPendingCheckoutOrder: async (order) => { orders.push(order); return { id: "test-order" }; },
      attachStripeSessionToOrder: async (...args) => attached.push(args)
    }
  })("app/api/checkout/route.ts");
  return {
    orders, sessions, attached,
    run: (items) => checkout.POST(new Request("http://localhost/api/checkout", {
      method: "POST", body: JSON.stringify({ items, customerEmail: "test@example.com", subtotal: 1 })
    }))
  };
}

test("checkout recalculates bundle SKU, price and order total on the server", async () => {
  for (const [productId, quantity, expectedSku, subtotal, total] of [
    ["google-review-card", 3, "google-review-card-white-3-pack", 1799, 2279],
    ["google-review-card-black", 5, "google-review-card-black-5-pack", 2499, 2499]
  ]) {
    const harness = checkoutHarness();
    const response = await harness.run([{ productId, quantity, unitAmount: 1 }]);
    assert.equal(response.status, 200);
    const lines = harness.sessions[0].line_items;
    assert.equal(harness.sessions[0].success_url, 'http://localhost/checkout/complete?session_id={CHECKOUT_SESSION_ID}');
    assert.equal(lines.length, 1);
    assert.equal(lines[0].quantity, 1);
    assert.equal(lines[0].price_data.unit_amount, subtotal);
    assert.equal(lines[0].price_data.product_data.metadata.pulseTapProductId, expectedSku);
    assert.equal(harness.orders[0].amount, total);
    assert.equal(harness.orders[0].productId, expectedSku);
    assert.deepEqual(harness.attached, [["test-order", "test-session"]]);
  }
});

test("Stripe REST fallback uses the same bundle SKU and amount, without network calls", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, params: new URLSearchParams(init.body) });
    return { ok: true, json: async () => ({ id: "test-session", url: "https://example.com/checkout" }) };
  };
  try {
    const harness = checkoutHarness(true);
    const response = await harness.run([{ productId: "facebook-card", quantity: 5 }]);
    assert.equal(response.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].params.get('success_url'), 'http://localhost/checkout/complete?session_id={CHECKOUT_SESSION_ID}');
    assert.equal(calls[0].params.get("line_items[0][price_data][unit_amount]"), "2499");
    assert.equal(calls[0].params.get("line_items[0][quantity]"), "1");
    assert.equal(calls[0].params.get("line_items[0][price_data][product_data][metadata][pulseTapProductId]"), "facebook-card-5-pack");
    assert.equal(harness.orders[0].amount, 2499);
  } finally { global.fetch = originalFetch; }
});

test("invalid carts cannot create an order or a Stripe session", async () => {
  const harness = checkoutHarness();
  const response = await harness.run([{ productId: "google-review-card", quantity: 1.5 }, { productId: "unknown", quantity: 3 }]);
  assert.equal(response.status, 404);
  assert.equal(harness.orders.length, 0);
  assert.equal(harness.sessions.length, 0);
});
