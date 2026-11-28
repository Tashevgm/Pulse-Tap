import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getReturnsAdmin } from "@/lib/returns-admin";
import { readReturn } from "@/lib/supabase/return-store";
import { returnReasons, returnStatuses } from "@/lib/returns";
import { ReturnAdminUpdate } from "@/components/return-admin-actions";

export default async function ReturnDetail({ params }: { params: Promise<{ id: string }> }) {
  if (!await getReturnsAdmin()) redirect("/login?next=%2Fadmin%2Freturns");
  const { id } = await params;
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) notFound();
  let result;
  try { result = await readReturn(id); } catch { return <main className="p-10">Return could not be loaded. <Link href="/admin/returns" className="text-pulse underline">Back to returns</Link></main>; }
  const { request, events, emails } = result;
  if (!request) notFound();
  const submission = request.submission;
  return <main className="min-h-screen bg-ink px-5 py-12"><div className="mx-auto max-w-6xl">
    <Link href="/admin/returns" className="text-pulse underline">Back to returns</Link>
    <h1 className="mt-6 break-all text-3xl font-semibold">{request.reference}</h1>
    <p className="mt-2 text-white/60">{returnStatuses[request.status]}</p>
    <div className="mt-8 grid gap-6 lg:grid-cols-2"><div className="space-y-6">
      <section className="rounded-3xl border border-white/15 p-6"><h2 className="text-xl font-semibold">Customer request</h2><dl className="mt-5 space-y-4">{[["Name", submission.name], ["Email", submission.email], ["Order reference", submission.orderReference || "Not provided"], ["Request", returnReasons[submission.reason]], ["Products", submission.items], ["Message", submission.message || "None"]].map(([label, value]) => <div key={label}><dt className="text-sm text-white/50">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd></div>)}</dl></section>
      <section className="rounded-3xl border border-white/15 p-6"><h2 className="text-xl font-semibold">Email delivery</h2><p className="mt-2 text-sm leading-6 text-white/55">Sent means accepted by the email provider. It does not confirm inbox delivery.</p><ul className="mt-4 space-y-2">{emails.map(email => <li key={email.id} className="text-sm">{email.kind === "owner" ? "Support notification" : email.kind === "receipt" ? "Customer confirmation" : "Customer update"}: <strong>{email.state}</strong> · {email.attempts}/8 attempts</li>)}</ul></section>
      <section className="rounded-3xl border border-white/15 p-6"><h2 className="text-xl font-semibold">History &amp; private notes</h2><ol className="mt-4 space-y-5">{events.map(event => <li key={event.id} className="border-l border-white/20 pl-4"><p className="font-medium">{returnStatuses[event.status]}</p><p className="mt-1 text-xs text-white/50">{new Date(event.created_at).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p>{event.private_note && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/70">Private: {event.private_note}</p>}{event.customer_message && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/70">Customer message: {event.customer_message}</p>}</li>)}</ol></section>
    </div><ReturnAdminUpdate request={request} /></div>
  </div></main>;
}
