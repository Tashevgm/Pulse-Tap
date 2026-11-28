import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { ReturnRequest, ReturnStatus } from "@/lib/returns";

export type VerifiedRefund = { id: string; amount: number; currency: string; status: "succeeded"; verifiedAt: string };
export type SavedReturn = {
  id: string; reference: string; order_id: string | null; submission: ReturnRequest;
  status: ReturnStatus; tracking_number: string; refund: VerifiedRefund | null;
  version: number; created_at: string; updated_at: string;
};
export type ReturnEvent = { id: string; status: ReturnStatus; private_note: string; customer_message: string; created_at: string };
export type ReturnEmailJob = {
  id: string; request_id: string; kind: "owner" | "receipt" | "update";
  payload: { submission: ReturnRequest; reference: string; to: string; status: ReturnStatus; message: string; tracking: string; refund: VerifiedRefund | null };
  state: "pending" | "sending" | "sent" | "failed"; lease_id: string; attempts: number; created_at: string; sent_at: string | null;
};
function single<T>(value: T | T[]) { return Array.isArray(value) ? value[0] : value; }
export async function saveReturnRequest(submission: ReturnRequest, orderId: string | null) {
  const hash = createHash("sha256").update(JSON.stringify({ submission, orderId })).digest("hex");
  const { data, error } = await createSupabaseAdminClient().rpc("create_return_request", {
    p_client_id: submission.requestId, p_hash: hash, p_submission: submission, p_order_id: orderId
  });
  if (error) throw error;
  return single(data as SavedReturn | SavedReturn[]);
}
export async function returnEmailState(id: string) {
  const { data, error } = await createSupabaseAdminClient().from("return_email_outbox").select("kind,state").eq("request_id", id);
  if (error) throw error;
  return { receiptSent: data.some(row => row.kind === "receipt" && row.state === "sent"), ownerEmailSent: data.some(row => row.kind === "owner" && row.state === "sent") };
}
export async function returnUpdateEmailSent(id: string, version: number) {
  const { data, error } = await createSupabaseAdminClient().from("return_email_outbox").select("state")
    .eq("message_key", `${id}/update/${version}`).maybeSingle();
  if (error) throw error;
  return data?.state === "sent";
}
export async function readReturns(page: number, status: string) {
  let query = createSupabaseAdminClient().from("return_requests")
    .select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * 20, page * 20 - 1);
  if (status) query = query.eq("status", status);
  const { data, count, error } = await query;
  if (error) throw error;
  return { requests: data as SavedReturn[], total: count || 0 };
}
export async function readReturn(id: string) {
  const client = createSupabaseAdminClient();
  const [request, events, emails] = await Promise.all([
    client.from("return_requests").select("*").eq("id", id).maybeSingle(),
    client.from("return_request_events").select("*").eq("request_id", id).order("created_at"),
    client.from("return_email_outbox").select("id,kind,state,attempts,created_at,sent_at").eq("request_id", id).order("created_at")
  ]);
  if (request.error || events.error || emails.error) throw request.error || events.error || emails.error;
  return { request: request.data as SavedReturn | null, events: events.data as ReturnEvent[], emails: emails.data as ReturnEmailJob[] };
}
export async function updateReturn(input: {
  id: string; version: number; actor: string; status: ReturnStatus; tracking: string; note: string; message: string;
  notify: boolean; orderId: string | null; refund: VerifiedRefund | null;
}) {
  const { data, error } = await createSupabaseAdminClient().rpc("update_return_request", {
    p_id: input.id, p_version: input.version, p_actor: input.actor, p_status: input.status,
    p_tracking: input.tracking, p_note: input.note, p_message: input.message, p_notify: input.notify,
    p_order_id: input.orderId, p_refund: input.refund
  });
  if (error) throw error;
  return single(data as SavedReturn | SavedReturn[]);
}
