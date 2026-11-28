import { NextResponse } from "next/server";
import { getReturnsAdmin } from "@/lib/returns-admin";
import { deliverReturnEmails } from "@/lib/return-email-worker";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ ok: false }, { status: 403, headers });
  try {
    if (!await getReturnsAdmin()) return NextResponse.json({ ok: false }, { status: 403, headers });
    const result = await deliverReturnEmails();
    return NextResponse.json({ ok: true, ...result }, { headers });
  } catch { return NextResponse.json({ ok: false, message: "Emails could not be retried. Please try later." }, { status: 503, headers }); }
}
