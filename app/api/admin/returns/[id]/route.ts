import { NextResponse } from "next/server";
import { getReturnsAdmin } from "@/lib/returns-admin";
import { readReturn, updateReturn, returnUpdateEmailSent } from "@/lib/supabase/return-store";
import { ReturnInputError, validateReturnUpdate } from "@/lib/return-admin-update";
import { deliverReturnEmails } from "@/lib/return-email-worker";

export const runtime = "nodejs";
function reply(body: object, status: number) { return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } }); }
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ ok: false, message: "Use the private returns page." }, 403);
  try {
    const admin = await getReturnsAdmin();
    if (!admin) return reply({ ok: false, message: "Access denied." }, 403);
    const { id } = await params;
    if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return reply({ ok: false, message: "Return not found." }, 404);
    if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ ok: false, message: "Use the returns page." }, 415);
    if (Number(request.headers.get("content-length")) > 7000) return reply({ ok: false, message: "Please shorten your message." }, 413);
    const body = await request.text();
    if (Buffer.byteLength(body) > 7000) return reply({ ok: false, message: "Please shorten your message." }, 413);
    const current = await readReturn(id);
    if (!current.request) return reply({ ok: false, message: "Return not found." }, 404);
    const update = await validateReturnUpdate(JSON.parse(body), current.request);
    const saved = await updateReturn({ ...update, actor: admin.id });
    let deliveryPending = false;
    if (update.notify) {
      try { await deliverReturnEmails({ requestId: id }); deliveryPending = !await returnUpdateEmailSent(id, saved.version); }
      catch { deliveryPending = true; }
    }
    return reply({ ok: true, deliveryPending }, 200);
  } catch (error) {
    if (error instanceof ReturnInputError || error instanceof SyntaxError) return reply({ ok: false, message: error.message }, 400);
    if (typeof error === "object" && error && "message" in error && String(error.message).includes("RETURN_VERSION_CONFLICT")) {
      return reply({ ok: false, message: "This request changed. Refresh before saving." }, 409);
    }
    return reply({ ok: false, message: "The update could not be saved or verified. Refresh and try again." }, 503);
  }
}
