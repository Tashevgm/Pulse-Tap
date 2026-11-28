// All delivery is mocked. These checks never send email or modify orders.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function loader(mocks = {}) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function("require", "exports", code)((name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
      return require(name);
    }, exports);
    return exports;
  }
  return load;
}
const { parseReturnRequest, returnReference, returnReceiptText } = loader()("lib/returns.ts");
const valid = { requestId: "11111111-2222-4333-8444-555555555555", name: "Test Customer", email: "customer@example.com", orderReference: "", items: "My whole order", reason: "return", message: "" };

test("guest cancellations need no order ID, reason explanation or login", () => {
  const data = parseReturnRequest({ ...valid, name: " Test Customer ", email: " CUSTOMER@EXAMPLE.COM " });
  assert.equal(data.name, "Test Customer");
  assert.equal(data.email, "customer@example.com");
  assert.equal(data.orderReference, "");
  assert.equal(data.message, "");
  assert.equal(returnReference(data.requestId), "PT-RET-111111112222");
  const receipt = returnReceiptText(data, returnReference(data.requestId));
  assert.ok(receipt.includes("29 Ingestre Road"));
  assert.ok(receipt.includes("not yet been approved or processed"));
});

for (const [name, change] of [
  ["missing name", { name: "" }], ["email header injection", { email: "a@example.com\r\nBcc: b@example.com" }],
  ["multiple email recipients", { email: "a@example.com,b@example.com" }], ["malformed ID", { requestId: "test" }],
  ["empty items", { items: " " }], ["unknown request", { reason: "refund-now" }],
  ["oversize message", { message: "x".repeat(2001) }], ["name header injection", { name: "A\nB" }],
  ["honeypot", { website: "spam" }], ["non-text field", { message: { value: "bad" } }]
]) test(`rejects ${name}`, () => assert.throws(() => parseReturnRequest({ ...valid, ...change })));

function harness(options = {}) {
  const sent = [];
  const saved = [];
  const mail = [];
  const mod = loader({
    "next/server": { NextResponse: { json: (body, options) => ({ body, ...options }) } },
    "@/lib/return-order-links": { getReturnOrderContext: async () => null },
    "@/lib/email": {
      sendReturnRequestEmail: async args => { if (options.ownerFailure) throw Error("Unavailable"); mail.push({ kind: "owner", ...args }); },
      sendReturnReceiptEmail: async args => { if (options.receiptFailure) throw Error("Unavailable"); mail.push({ kind: "receipt", ...args }); }
    },
    "@/lib/supabase/return-store": {
      saveReturnRequest: async (submission, orderId) => {
        if (options.missingSetup) throw { code: options.missingSetup };
        if (options.storageFailure) throw Error("Unavailable");
        saved.push({ submission, orderId });
        return { id: "server-generated", reference: "PT-RET-SERVER123456" };
      },
      returnEmailState: async () => ({ receiptSent: !options.receiptFailure, ownerEmailSent: !options.ownerFailure })
    },
    "@/lib/return-email-worker": { deliverReturnEmails: async args => {
      assert.ok(saved.length, "Persistence must precede delivery");
      sent.push(args);
      if (options.workerFailure) throw Error("Unavailable");
    } }
  })("app/api/returns/route.ts");
  function run(body = valid, headers = {}) {
    return mod.POST(new Request("https://example.com/api/returns", {
      method: "POST", headers: { origin: "https://example.com", "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body)
    }));
  }
  return { run, sent, saved, mail };
}

test("success persists before sending and uses a server-generated reference", async () => {
  const h = harness();
  const result = await h.run();
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.receiptSent, true);
  assert.equal(h.sent.length, 1);
  assert.equal(h.saved.length, 1);
  assert.equal(result.body.reference, "PT-RET-SERVER123456");
  assert.equal(h.saved[0].orderId, null);
  assert.equal(result.headers["Cache-Control"], "no-store");
});

test("retries preserve the client key for database idempotency", async () => {
  const h = harness();
  await h.run(); await h.run();
  assert.equal(h.saved[0].submission.requestId, h.saved[1].submission.requestId);
});

test("storage failure never claims success or attempts email delivery", async () => {
  const h = harness({ storageFailure: true });
  const result = await h.run();
  assert.equal(result.status, 503);
  assert.equal(result.body.ok, false);
  assert.equal(h.sent.length, 0);
});

test("receipt failure preserves the submitted request and explicitly reports the missing email", async () => {
  const h = harness({ receiptFailure: true });
  const result = await h.run();
  assert.equal(result.status, 202);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.receiptSent, false);
  assert.equal(h.saved.length, 1);
  assert.equal(result.body.deliveryPending, true);
});

test("worker failure preserves the request and reports email delivery as pending", async () => {
  const h = harness({ workerFailure: true });
  const result = await h.run();
  assert.equal(result.status, 202);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.receiptSent, false);
  assert.equal(h.saved.length, 1);
});

test("expired order links never attach an unverified order", async () => {
  const h = harness();
  assert.equal((await h.run({ ...valid, linkedOrder: true, orderId: "forged" })).status, 400);
  assert.equal(h.saved.length, 0);
});

for (const code of ["PGRST205", "PGRST202"]) test(`missing setup ${code} sends emails without claiming database storage`, async () => {
  const h = harness({ missingSetup: code });
  const result = await h.run();
  assert.equal(result.status, 200);
  assert.equal(result.body.saved, false);
  assert.equal(result.body.ownerEmailSent, true);
  assert.equal(result.body.receiptSent, true);
  assert.deepEqual(h.mail.map(email => email.kind), ["owner", "receipt"]);
  assert.equal(h.saved.length, 0);
  assert.equal(h.sent.length, 0);
  await h.run();
  assert.equal(h.mail[0].idempotencyKey, h.mail[2].idempotencyKey);
});

test("email-only mode requires support delivery and reports a missing customer receipt truthfully", async () => {
  const failed = harness({ missingSetup: "PGRST205", ownerFailure: true });
  assert.equal((await failed.run()).status, 503);
  assert.equal(failed.mail.length, 0);
  const receipt = harness({ missingSetup: "PGRST205", receiptFailure: true });
  const result = await receipt.run();
  assert.equal(result.status, 202);
  assert.equal(result.body.saved, false);
  assert.equal(result.body.receiptSent, false);
  assert.equal(result.body.deliveryPending, false);
  assert.deepEqual(receipt.mail.map(email => email.kind), ["owner"]);
});

test("transient database errors never silently switch an existing returns system to email-only", async () => {
  const h = harness({ storageFailure: true });
  assert.equal((await h.run()).status, 503);
  assert.equal(h.mail.length, 0);
});

test("untrusted origins, malformed JSON, oversized content and invalid inputs send nothing", async () => {
  const h = harness();
  assert.equal((await h.run(valid, { origin: "https://other.example" })).status, 403);
  assert.equal((await h.run(valid, { "content-type": "text/plain" })).status, 415);
  assert.equal((await h.run(valid, { "content-length": "8001" })).status, 413);
  assert.equal((await h.run("{")).status, 400);
  assert.equal((await h.run({ ...valid, email: "bad" })).status, 400);
  assert.equal((await h.run(" ".repeat(8001))).status, 413);
  assert.equal(h.sent.length, 0);
});

test("the per-instance attempt limit provides email fallback rather than silently dropping a request", async () => {
  const h = harness({ storageFailure: true });
  for (let i = 0; i < 5; i++) assert.equal((await h.run()).status, 503);
  const result = await h.run();
  assert.equal(result.status, 429);
  assert.ok(result.body.message.includes("info@pulse-tap.com"));
  assert.equal(result.headers["Retry-After"], "900");
});

test("real email templates use fixed support routing, safe HTML, reply-to and idempotency", async () => {
  const sends = [];
  const priorKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "unit-test-never-sends";
  try {
    const email = loader({ resend: { Resend: class { emails = { send: async (body, options) => { sends.push({ body, options }); return { data: { id: "mock" }, error: null }; } }; } } })("lib/email.ts");
    const submission = { ...valid, name: '<img src=x onerror="alert(1)">', items: "<script>attack</script>", message: "A & B" };
    const args = { submission, reference: returnReference(valid.requestId), idempotencyKey: "test-owner" };
    await email.sendReturnRequestEmail(args);
    await email.sendReturnReceiptEmail({ ...args, idempotencyKey: "test-receipt" });
    assert.equal(sends[0].body.to, "info@pulse-tap.com");
    assert.equal(sends[0].body.replyTo, valid.email);
    assert.equal(sends[1].body.to, valid.email);
    assert.equal(sends[1].body.replyTo, "info@pulse-tap.com");
    assert.equal(sends[0].options.idempotencyKey, "test-owner");
    assert.equal(sends[1].options.idempotencyKey, "test-receipt");
    for (const { body } of sends) {
      assert.ok(!body.html.includes('<script>attack</script>'));
      assert.ok(!body.html.includes('<img src=x'));
      assert.ok(body.text.includes("29 Ingestre Road"));
      assert.ok(body.html.includes("https://www.pulse-tap.com/returns"));
    }
    assert.ok(sends[0].body.html.includes('&lt;script&gt;attack&lt;/script&gt;'));
    assert.ok(!sends[1].body.html.includes('attack'));
    assert.ok(!sends[1].body.text.includes('attack'));
    await email.sendOrderConfirmationEmail({ to: valid.email, productName: "Review card", amountTotal: 799, shippingAmount: 480, currency: "gbp", dashboardUrl: "https://www.pulse-tap.com/dashboard" });
    assert.ok(sends[2].body.html.includes("returns and refunds"));
  } finally {
    if (priorKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = priorKey;
  }
});
