import Link from "next/link";
import { redirect } from "next/navigation";
import { getReturnsAdmin } from "@/lib/returns-admin";
import { readReturns } from "@/lib/supabase/return-store";
import { returnStatuses } from "@/lib/returns";
import { ReturnEmailRetry } from "@/components/return-admin-actions";

export default async function ReturnsAdmin({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  if (!await getReturnsAdmin()) redirect("/login?next=%2Fadmin%2Freturns");
  const params = await searchParams;
  const page = Math.min(10000, Math.max(1, Math.floor(Number(params.page) || 1)));
  const status = params.status && Object.hasOwn(returnStatuses, params.status) ? params.status : "";
  let result = null;
  try { result = await readReturns(page, status); } catch { /* Explain setup without exposing database errors or customer data. */ }
  const pageHref = (value: number) => `/admin/returns?page=${value}&status=${encodeURIComponent(status)}`;
  return <main className="min-h-screen bg-ink px-5 py-12"><div className="mx-auto max-w-6xl">
    <p className="text-sm font-semibold uppercase tracking-widest text-pulse">Private workspace</p>
    <h1 className="mt-3 text-4xl font-semibold">Returns</h1>
    <p className="mt-3 text-white/65">Review requests, arrange postage and keep customers updated.</p>
    <div className="mt-7 flex flex-wrap items-center justify-between gap-4"><form className="flex flex-wrap items-center gap-3"><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={status} className="focus-ring rounded-xl border border-white/20 bg-ink p-3"><option value="">All requests</option>{Object.entries(returnStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button className="focus-ring rounded-full border border-white/20 px-5 py-3">Filter</button></form><ReturnEmailRetry /></div>
    {!result ? <p role="alert" className="mt-8 rounded-2xl border border-amber-300/30 bg-amber-300/5 p-6">Returns storage is unavailable. Check that the returns migration has been applied. Customers can still contact info@pulse-tap.com.</p> : <>
      <p className="mt-6 text-sm text-white/60">{result.total} request{result.total === 1 ? "" : "s"}</p>
      <div className="mt-4 space-y-3">{result.requests.length ? result.requests.map(item => <Link key={item.id} href={`/admin/returns/${item.id}`} className="focus-ring flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 p-5 transition hover:border-pulse/50"><div className="min-w-0"><p className="font-semibold">{item.reference}</p><p className="mt-1 break-all text-sm text-white/65">{item.submission.name} · {item.submission.email}</p><p className="mt-1 text-sm text-white/50">{new Date(item.created_at).toLocaleDateString("en-GB", { timeZone: "Europe/London" })}</p></div><span className="rounded-full bg-white/10 px-4 py-2 text-sm">{returnStatuses[item.status]}</span></Link>) : <p className="rounded-2xl border border-white/15 p-6 text-white/65">No requests found.</p>}</div>
      <nav aria-label="Returns pages" className="mt-6 flex justify-between gap-5">{page > 1 ? <Link className="text-pulse underline" href={pageHref(page - 1)}>Previous</Link> : <span />}{page * 20 < result.total && <Link className="text-pulse underline" href={pageHref(page + 1)}>Next</Link>}</nav>
    </>}
  </div></main>;
}
