import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { parseReturnRequest, returnReference, isMissingReturnsSetup, type ReturnRequest } from "@/lib/returns";
import { sendReturnRequestEmail, sendReturnReceiptEmail } from "@/lib/email";
import { getReturnOrderContext, selectedReturnItems } from "@/lib/return-order-links";
import { saveReturnRequest, returnEmailState } from "@/lib/supabase/return-store";
import { deliverReturnEmails } from "@/lib/return-email-worker";

export const runtime = "nodejs";
export const maxDuration = 30;

// Short-lived, per-instance protection; infrastructure rate limiting is still recommended.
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

// Launch safely before the additive migration is installed. Only a definite
// missing table/function permits this path; transient database failures do not.
async function sendEmailOnlyRequest(submission: ReturnRequest) {
  const reference = returnReference(submission.requestId);
  const digest = createHash("sha256").update(JSON.stringify(submission)).digest("hex");
  const key = `return-email-only/${submission.requestId}/${digest}`;
  try {
    await sendReturnRequestEmail({ submission, reference, idempotencyKey: `${key}/owner` });
  } catch {
    return reply({ ok: false, message: "We could not send your request. Please retry or email info@pulse-tap.com directly." }, 503);
  }
  let receiptSent = true;
  try { await sendReturnReceiptEmail({ submission, reference, idempotencyKey: `${key}/receipt` }); }
  catch { receiptSent = false; }
  return reply({ ok: true, reference, saved: false, ownerEmailSent: true, receiptSent, deliveryPending: false }, receiptSent ? 200 : 202);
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
  let orderId: string | null = null;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > 8000) return reply({ ok: false, message: "Please shorten your message." }, 413);
    const input = JSON.parse(body);
    if (input?.linkedOrder === true) {
      let order;
      try { order = await getReturnOrderContext(); }
      catch { return reply({ ok: false, message: "We could not load your order. Please try again or email info@pulse-tap.com." }, 503); }
      if (!order) return reply({ ok: false, message: "Your order link has expired. Refresh this page or use the standard returns form." }, 400);
      orderId = order.id;
      input.email = order.email;
      input.orderReference = order.id;
      if (order.items.length) input.items = selectedReturnItems(input.selectedItems, order);
    }
    submission = parseReturnRequest(input);
  } catch (error) {
    return reply({ ok: false, message: error instanceof SyntaxError ? "Please check your request and try again." : error instanceof Error ? error.message : "Please check your request." }, 400);
  }

  let saved;
  try {
    saved = await saveReturnRequest(submission, orderId);
  } catch (error) {
    if (isMissingReturnsSetup(error)) return sendEmailOnlyRequest(submission);
    if (typeof error === "object" && error && "message" in error && String(error.message).includes("RETURN_ID_CONFLICT")) {
      return reply({ ok: false, message: "This request was already saved with different details. Refresh to send a new request." }, 409);
    }
    return reply({ ok: false, message: "We could not save your request. Please retry or email info@pulse-tap.com directly." }, 503);
  }
  // The database and both email jobs are committed together before any delivery.
  let delivery = { receiptSent: false, ownerEmailSent: false };
  try {
    await deliverReturnEmails({ requestId: saved.id, limit: 2 });
    delivery = await returnEmailState(saved.id);
  } catch { /* A queued request remains saved even when delivery is unavailable. */ }
  return reply({ ok: true, reference: saved.reference, saved: true, ...delivery, deliveryPending: !delivery.receiptSent || !delivery.ownerEmailSent }, delivery.receiptSent && delivery.ownerEmailSent ? 200 : 202);
}
