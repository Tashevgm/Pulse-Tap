import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { createStripeClient } from "@/lib/stripe";

export const returnOrderCookie = "pulsetap_return_order";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function secret() { const value = process.env.RETURNS_LINK_SECRET; return value && value.length >= 43 ? value : null; }
export function createReturnOrderToken(orderId: string, createdAt: string) {
  const key = secret();
  const expiry = Math.floor(new Date(createdAt).getTime() / 1000) + 365 * 86400;
  if (!key || !uuid.test(orderId) || !Number.isFinite(expiry) || expiry <= Date.now() / 1000) return null;
  const data = `1.${orderId}.${expiry}`;
  return `${data}.${createHmac("sha256", key).update(data).digest("base64url")}`;
}
export function verifyReturnOrderToken(token: string) {
  const key = secret();
  if (!key || token.length > 200) return null;
  const [version, id, expires, signature, extra] = token.split(".");
  if (extra || version !== "1" || !uuid.test(id || "") || !/^\d{10}$/.test(expires || "") || !/^[\w-]{43}$/.test(signature || "")) return null;
  const expected = createHmac("sha256", key).update(`${version}.${id}.${expires}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "base64url")) || Number(expires) <= Date.now() / 1000) return null;
  return id;
}
export function orderReturnUrl(origin: string, order: { id: string; createdAt: string }) {
  const token = createReturnOrderToken(order.id, order.createdAt);
  return new URL(token ? `/returns/start/${token}` : "/returns", origin).toString();
}

export type ReturnOrderContext = {
  id: string; email: string; name: string; summary: string;
  items: { id: string; name: string; quantity: number }[];
};
export async function getReturnOrderContext(): Promise<ReturnOrderContext | null> {
  const token = (await cookies()).get(returnOrderCookie)?.value;
  const id = token ? verifyReturnOrderToken(token) : null;
  if (!id) return null;
  const { data, error } = await createSupabaseAdminClient().from("checkout_orders")
    .select("id,customer_email,product_name,stripe_session_id").eq("id", id).eq("status", "completed").maybeSingle();
  if (error) throw error;
  if (!data) return null;
  let name = "";
  const items: ReturnOrderContext["items"] = [];
  if (data.stripe_session_id) {
    try {
      const stripe = createStripeClient();
      const session = await stripe.checkout.sessions.retrieve(data.stripe_session_id);
      name = session.customer_details?.name || "";
      // A purchased pack is one line item; no invented per-card refund allocation.
      for await (const line of stripe.checkout.sessions.listLineItems(data.stripe_session_id, { limit: 100 })) {
        items.push({ id: line.id, name: line.description || "Purchased product", quantity: line.quantity || 1 });
      }
    } catch { /* The guest form remains available if Stripe is temporarily unavailable. */ }
  }
  return { id: data.id, email: data.customer_email, name, summary: data.product_name, items };
}

export function selectedReturnItems(input: unknown, order: ReturnOrderContext) {
  if (!Array.isArray(input) || !input.length || input.length > 100) throw new Error("Please select the products you want to return.");
  const seen = new Set<string>();
  return input.map(value => {
    const item = order.items.find(line => line.id === value?.id);
    if (!item || seen.has(item.id) || !Number.isSafeInteger(value.quantity) || value.quantity < 1 || value.quantity > item.quantity) {
      throw new Error("Please check the selected products and quantities.");
    }
    seen.add(item.id);
    return `${value.quantity} × ${item.name}`;
  }).join("\n");
}
