const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loadModule(filename, mocks = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  new Function("require", "exports", code)((name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/")) return loadModule(path.resolve(`${name.slice(2)}.ts`), mocks);
    return require(name);
  }, exports);
  return exports;
}
const { aggregatePublicUsage } = loadModule("lib/public-stats.ts");
const row = (id, owner, taps = 1, url = "https://example.com/review") => ({
  id, owner_profile_id: owner, taps, redirect_url: url
});

test("public totals exclude demos and own destinations and deduplicate owners across products", () => {
  const result = aggregatePublicUsage([
    row("PTG1", "owner1", 10), row("PTG2", "owner1", 5), row("PTB1", "owner1", 3),
    row("PTG3", "owner2", 0), row("PTG4", null, 2),
    row("DEV001", "demo", 999), row("DEV004", "demo", 999),
    row("PTG5", "test", 999, "https://pulse-tap.com/"),
    row("PTG6", "test", 999, "https://www.pulse-tap.com/shop"),
    row("PTG7", "test", 999, "https://demo.pulse-tap.com/")
  ], "2026-11-26T23:28:50.744Z");
  assert.deepEqual(result, { products: 5, accounts: 2, taps: 20, checkedAt: "2026-11-26T23:28:50.744Z" });
  assert.deepEqual(Object.keys(result).sort(), ["accounts", "checkedAt", "products", "taps"]);
});

test("setup counts are distinct from destination validity and invalid counters never inflate totals", () => {
  const result = aggregatePublicUsage([
    row("A", null, null, "bad URL"), row("B", "owner", -5), row("C", "owner", NaN),
    row("D", "owner", Infinity), row("E", "owner", 1.5),
    row("F", "owner", 8, "https://pulse-tap.com.example.org/")
  ], "date");
  assert.equal(result.products, 6);
  assert.equal(result.accounts, 1);
  assert.equal(result.taps, 8);
  assert.equal(aggregatePublicUsage([], "date").products, 0);
});

function readerHarness(tables, failTable) {
  const calls = [];
  let cacheOptions;
  const server = loadModule("lib/supabase/public-stats.ts", {
    "server-only": {},
    "next/cache": { unstable_cache: (fn, key, options) => { cacheOptions = options; return fn; } },
    "@/lib/supabase/server": { createSupabaseAdminClient: () => ({ from: (table) => {
      const call = { table };
      const query = {
        select: (fields) => { call.fields = fields; return query; },
        eq: (field, value) => { call.filter = [field, value]; return query; },
        order: (field, options) => { call.order = [field, options]; return query; },
        limit: (limit) => { call.limit = limit; return query; },
        abortSignal: () => query,
        gt: (field, cursor) => { call.cursor = cursor; assert.equal(field, "id"); return query; },
        then: (resolve, reject) => {
          calls.push(call);
          // Simulate a project imposing a lower row cap than requested.
          const data = (tables[table] || []).filter(r => !call.cursor || r.id > call.cursor).slice(0, 137);
          return Promise.resolve(table === failTable ? { data: null, error: { message: "unavailable" } } : { data, error: null }).then(resolve, reject);
        }
      };
      return query;
    } }) }
  });
  return { read: server.getPublicUsageStats, calls, getCacheOptions: () => cacheOptions };
}

test("all activated rows are paginated across both tables, including more than 1000 products", async () => {
  const standard = Array.from({ length: 1201 }, (_, i) => row(`PTG${String(i).padStart(5, "0")}`, `owner${i % 10}`, 2));
  const reader = readerHarness({ cards: standard, b2b_customer_cards: [row("PTB1", "owner0", 7), row("PTB2", "ownerB", 0)] });
  const result = await reader.read();
  assert.equal(result.products, 1203);
  assert.equal(result.accounts, 11);
  assert.equal(result.taps, 2409);
  assert.equal(reader.getCacheOptions().revalidate, 3600);
  for (const call of reader.calls) {
    assert.equal(call.fields, "id,owner_profile_id,redirect_url,taps");
    assert.deepEqual(call.filter, ["activated", true]);
    assert.deepEqual(call.order, ["id", { ascending: true }]);
  }
});

test("a failed source hides counters rather than displaying partial or fabricated totals", async () => {
  const reader = readerHarness({ cards: [row("PTG1", "owner", 100)] }, "b2b_customer_cards");
  assert.equal(await reader.read(), null);
});
