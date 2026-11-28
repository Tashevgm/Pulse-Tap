import { sendReturnReceiptEmail, sendReturnRequestEmail, sendReturnStatusEmail } from "@/lib/email";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { ReturnEmailJob } from "@/lib/supabase/return-store";

export async function deliverReturnEmails({ requestId, limit = 10 }: { requestId?: string; limit?: number } = {}) {
  const client = createSupabaseAdminClient();
  let query = client.from("return_email_outbox").select("id").neq("state", "sent").lt("attempts", 8)
    .lte("next_attempt_at", new Date().toISOString()).order("created_at").limit(limit);
  if (requestId) query = query.eq("request_id", requestId);
  const { data: candidates, error } = await query;
  if (error) throw error;
  let sent = 0, failed = 0;
  for (const candidate of candidates) {
    const claimed = await client.rpc("claim_return_email", { p_id: candidate.id });
    if (claimed.error) throw claimed.error;
    const job = (Array.isArray(claimed.data) ? claimed.data[0] : claimed.data) as ReturnEmailJob | undefined;
    if (!job) continue;
    let delivered = false;
    try {
      const idempotencyKey = `return-mail/${job.id}`;
      if (job.kind === "update") await sendReturnStatusEmail({ ...job.payload, idempotencyKey });
      else await (job.kind === "owner" ? sendReturnRequestEmail : sendReturnReceiptEmail)({
        submission: job.payload.submission, reference: job.payload.reference, idempotencyKey
      });
      delivered = true;
    } catch { /* Keep customer content and provider errors out of server logs. */ }
    const finished = await client.from("return_email_outbox").update({
      state: delivered ? "sent" : "failed", sent_at: delivered ? new Date().toISOString() : null,
      next_attempt_at: new Date(Date.now() + Math.min(3600, 60 * 2 ** job.attempts) * 1000).toISOString()
    }).eq("id", job.id).eq("lease_id", job.lease_id).eq("state", "sending");
    if (finished.error) throw finished.error;
    if (delivered) sent++; else failed++;
  }
  return { sent, failed };
}
