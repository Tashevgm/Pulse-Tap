import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { parseReturnRequest, returnReference } from "@/lib/returns";
import { sendReturnRequestEmail, sendReturnReceiptEmail } from "@/lib/email";

export const runtime = "nodejs";
export const maxDuration = 30;

// Short-lived, per-instance abuse protection. No order or customer database access.
const attempts = new Map<string, { count: number; expires: number }>();
const windowMs = 15 * 60 * 1000;
function allowRequest(request: Request) {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const key = createHash("sha256").update(ip).digest("hex");
  const previous = attempts.get(key);
  if (previous && previous.count >= 5) return false;
  if (!previous && attempts.size >= 10_000) return false;
  attempts.set(key, { count: (previous?.count || 0) + 1, expires: previous?.expires || now + windowMs });
  return true;
}

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "900" } : {}) } });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return reply({ ok: false, message: "Please use the returns form on this website." }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply({ ok: false, message: "Please use the returns form to send your request." }, 415);
  }
  if (Number(request.headers.get("content-length")) > 8000) return reply({ ok: false, message: "Please shorten your message." }, 413);
  if (!allowRequest(request)) return reply({ ok: false, message: "Too many attempts. Please try later or email info@pulse-tap.com directly." }, 429);

  let submission;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > 8000) return reply({ ok: false, message: "Please shorten your message." }, 413);
    submission = parseReturnRequest(JSON.parse(body));
  } catch (error) {
    return reply({ ok: false, message: error instanceof SyntaxError ? "Please check your request and try again." : error instanceof Error ? error.message : "Please check your request." }, 400);
  }

  const reference = returnReference(submission.requestId);
  // Stable for retries, but different edited submissions cannot suppress each other.
  const digest = createHash("sha256").update(JSON.stringify(submission)).digest("hex");
  const idempotencyKey = `return-v1/${submission.requestId}/${digest}`;
  try {
    await sendReturnRequestEmail({ submission, reference, idempotencyKey: `${idempotencyKey}/owner` });
  } catch {
    // No success acknowledgement before the support email is accepted.
    return reply({ ok: false, message: "We could not confirm your request was sent. Please retry or email info@pulse-tap.com directly." }, 503);
  }

  let receiptSent = true;
  try {
    await sendReturnReceiptEmail({ submission, reference, idempotencyKey: `${idempotencyKey}/receipt` });
  } catch {
    receiptSent = false;
  }
  return reply({ ok: true, reference, receiptSent }, receiptSent ? 200 : 202);
}
