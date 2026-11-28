import { createHmac, timingSafeEqual } from "node:crypto";
import { createStripeClient, getStripeSecretKey } from "@/lib/stripe";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const receiptCookieName = "pulsetap_checkout_receipt";
export const receiptLifetime = 24 * 60 * 60;
const sessionPattern = /^cs_(live|test)_[A-Za-z0-9]{10,240}$/;
const orderPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type VerifiedPurchase = { transactionId: string; value: number; currency: "GBP" };

function signature(payload: string) {
  // Domain separation keeps this cookie key independent of Stripe's API use.
  // Rotation of STRIPE_SECRET_KEY also expires outstanding receipt cookies.
  const key = createHmac("sha256", getStripeSecretKey()).update("pulsetap/checkout-receipt/v1").digest();
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function createReceiptToken(sessionId: string, now = Date.now()) {
  if (!sessionPattern.test(sessionId)) return null;
  const payload = Buffer.from(JSON.stringify({ sessionId, expires: Math.floor(now / 1000) + receiptLifetime })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readReceiptSession(token: string | undefined, now = Date.now()): string | null {
  if (!token || token.length > 1024) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const expected = Buffer.from(signature(parts[0]));
    const supplied = Buffer.from(parts[1]);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const parsed = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const seconds = Math.floor(now / 1000);
    return typeof parsed.sessionId === "string" && sessionPattern.test(parsed.sessionId) &&
      Number.isInteger(parsed.expires) && parsed.expires > seconds && parsed.expires <= seconds + receiptLifetime
      ? parsed.sessionId : null;
  } catch { return null; }
}

// Read-only: fulfilment and order emails remain owned by the Stripe webhook.
// The cookie carries a session reference, never proof of payment by itself.
export async function verifyCheckoutReceipt(token: string | undefined): Promise<
  | { status: "confirmed"; purchase: VerifiedPurchase; live: boolean }
  | { status: "unverified" | "pending" | "unavailable" }
> {
  const sessionId = readReceiptSession(token);
  if (!sessionId) return { status: "unverified" };
  try {
    const stripe = createStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.pulseTapOrderId;
    if (session.id !== sessionId || session.mode !== "payment" || !orderId || !orderPattern.test(orderId)) return { status: "unverified" };
    const { data: order, error } = await createSupabaseAdminClient().from("checkout_orders")
      .select("id,stripe_session_id,currency").eq("id", orderId).maybeSingle();
    if (error) return { status: "unavailable" };
    if (!order || order.stripe_session_id !== sessionId || session.currency !== "gbp" || order.currency !== "gbp") return { status: "unverified" };
    if (session.status !== "complete") return { status: "unverified" };
    const total = session.amount_total;
    if (total === null || !Number.isSafeInteger(total) || total < 0) return { status: "unverified" };
    if (session.payment_status !== "paid" && !(session.payment_status === "no_payment_required" && total === 0)) return { status: "pending" };
    // Stripe's final total includes promotions, shipping and tax. The pending
    // database amount can predate promotions; its status can lag the webhook.
    return { status: "confirmed", purchase: { transactionId: order.id, value: total / 100, currency: "GBP" }, live: session.livemode === true };
  } catch {
    // Avoid logging a Stripe session capability or customer information.
    return { status: "unavailable" };
  }
}
