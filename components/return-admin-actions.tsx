"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { returnStatuses } from "@/lib/returns";
import type { SavedReturn } from "@/lib/supabase/return-store";

const field = "focus-ring mt-2 w-full rounded-xl border border-white/20 bg-ink px-4 py-3 text-base text-white";
export function ReturnEmailRetry() {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const router = useRouter();
  async function retry() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/returns/retry", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.message || "Email retry was unavailable.");
      setMessage(`${result.sent} sent, ${result.failed} failed. Emails still in their retry delay will be picked up later.`); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Retry unavailable."); }
    finally { setBusy(false); }
  }
  return <div><button onClick={retry} disabled={busy} className="focus-ring rounded-full border border-white/20 px-5 py-3 disabled:opacity-50">{busy ? "Retrying…" : "Retry queued emails"}</button><p role="status" className="mt-2 max-w-md text-sm text-white/60">{message}</p></div>;
}

export function ReturnAdminUpdate({ request }: { request: SavedReturn }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [status, setStatus] = useState(request.status);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const form = event.currentTarget, data = new FormData(form);
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/returns/${request.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
          version: request.version, status: data.get("status"), tracking: data.get("tracking"),
          note: data.get("note"), message: data.get("message"), notify: data.get("notify") === "on",
          orderId: data.get("orderId"), refundId: data.get("refundId") || ""
        })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.message || "The update could not be saved.");
      setMessage(result.deliveryPending ? "Saved. Customer email is queued for retry." : "Update saved.");
      form.querySelectorAll<HTMLTextAreaElement>("textarea").forEach(input => input.value = "");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Update unavailable."); }
    finally { setBusy(false); }
  }
  return <form method="post" action={`/api/admin/returns/${request.id}`} onSubmit={submit} className="h-fit rounded-3xl border border-white/15 p-6"><h2 className="text-xl font-semibold">Manage this return</h2>
    <p className="mt-3 text-sm leading-6 text-white/60">Arrange any postage label with Royal Mail and send it to the customer by email. Process refunds in Stripe, then confirm them here.</p>
    <fieldset disabled={busy} className="mt-6 space-y-5 disabled:opacity-60">
      <label className="block">Status<select name="status" className={field} value={status} onChange={event => setStatus(event.target.value as typeof status)}>{Object.entries(returnStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block">Linked checkout order ID<input name="orderId" defaultValue={request.order_id || ""} readOnly={Boolean(request.order_id)} maxLength={36} className={field} /><span className="mt-2 block text-sm leading-6 text-white/50">Optional until confirming a refund. The order email must match this request.</span></label>
      <label className="block">Postage tracking <span className="text-white/50">(optional)</span><input name="tracking" defaultValue={request.tracking_number} maxLength={120} className={field} /></label>
      {status === "refunded" && <label className="block">Stripe refund ID<input name="refundId" placeholder="re_…" defaultValue={request.refund?.id || ""} required maxLength={100} className={field} /><span className="mt-2 block text-sm leading-6 text-white/50">We check Stripe confirms this refund succeeded for the linked order. This page does not issue money.</span></label>}
      {request.refund && <p className="text-sm text-white/65">Verified Stripe refund: {new Intl.NumberFormat("en-GB", { style: "currency", currency: request.refund.currency }).format(request.refund.amount / 100)} ({request.refund.id}). This may be a partial refund.</p>}
      <label className="block">Private note<textarea name="note" maxLength={2000} rows={3} className={field} /><span className="mt-2 block text-sm text-white/50">Only visible in this private workspace.</span></label>
      <label className="block">Message to the customer<textarea name="message" maxLength={2000} rows={4} className={field} placeholder="Return instructions, postage arrangements or the next step." /></label>
      <label className="flex items-center gap-3"><input name="notify" type="checkbox" defaultChecked className="h-4 w-4 accent-cyan-300" />Email this update to the customer</label>
      <button className="focus-ring w-full rounded-full bg-white px-6 py-3 font-semibold text-ink disabled:opacity-50">{busy ? "Saving…" : "Save update"}</button>
    </fieldset><p role="status" className="mt-4 text-sm leading-6 text-pulse">{message}</p>
  </form>;
}
