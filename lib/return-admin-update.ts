import { returnStatuses, type ReturnStatus } from "@/lib/returns";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { createStripeClient } from "@/lib/stripe";
import type { SavedReturn, VerifiedRefund } from "@/lib/supabase/return-store";

export class ReturnInputError extends Error {}
export async function validateReturnUpdate(input: unknown, current: SavedReturn) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new ReturnInputError("Check the update details.");
  const data = input as Record<string, unknown>;
  if (!Number.isSafeInteger(data.version) || data.version !== current.version) throw new ReturnInputError("This request changed. Refresh before saving.");
  if (typeof data.status !== "string" || !Object.hasOwn(returnStatuses, data.status)) throw new ReturnInputError("Choose a valid status.");
  function text(key: string, max: number) {
    const value = data[key] ?? "";
    if (typeof value !== "string" || value.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) throw new ReturnInputError("Check the update details and message lengths.");
    return value.trim();
  }
  const orderId = text("orderId", 36) || current.order_id;
  if (current.order_id && orderId !== current.order_id) throw new ReturnInputError("An existing order link cannot be changed.");
  if (orderId && !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(orderId)) throw new ReturnInputError("Use the full checkout order ID.");
  let order: { stripe_payment_intent_id: string | null; currency: string } | null = null;
  if (orderId) {
    const result = await createSupabaseAdminClient().from("checkout_orders").select("stripe_payment_intent_id,customer_email,currency")
      .eq("id", orderId).eq("status", "completed").maybeSingle();
    if (result.error) throw result.error;
    if (!result.data || result.data.customer_email.toLowerCase() !== current.submission.email.toLowerCase()) {
      throw new ReturnInputError("The completed order must match the customer's email. Verify the order before linking it.");
    }
    order = result.data;
  }
  let refund: VerifiedRefund | null = current.refund;
  if (data.status === "refunded") {
    const refundId = text("refundId", 100) || refund?.id;
    if (!order?.stripe_payment_intent_id || !refundId || !/^re_[A-Za-z0-9]+$/.test(refundId)) {
      throw new ReturnInputError("First issue the appropriate refund in Stripe, then enter its refund ID. A linked completed order is required.");
    }
    const result = await createStripeClient().refunds.retrieve(refundId);
    const paymentId = typeof result.payment_intent === "string" ? result.payment_intent : result.payment_intent?.id;
    if (result.status !== "succeeded" || paymentId !== order.stripe_payment_intent_id || result.currency !== order.currency.toLowerCase() || result.amount <= 0) {
      throw new ReturnInputError("Stripe has not confirmed a successful refund for this order. Check its status and payment.");
    }
    refund = { id: result.id, amount: result.amount, currency: result.currency, status: "succeeded", verifiedAt: new Date().toISOString() };
  }
  if (typeof data.notify !== "boolean") throw new ReturnInputError("Choose whether to email the customer.");
  return {
    id: current.id, version: current.version, status: data.status as ReturnStatus,
    tracking: text("tracking", 120), note: text("note", 2000), message: text("message", 2000),
    notify: data.notify, orderId: orderId || null, refund
  };
}
