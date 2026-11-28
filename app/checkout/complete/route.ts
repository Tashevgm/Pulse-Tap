import { NextResponse } from "next/server";
import { createReceiptToken, receiptCookieName, receiptLifetime } from "@/lib/checkout-receipt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  // Exchange Stripe's URL token for an HttpOnly cookie before rendering any
  // page or loading analytics. Payment is verified on the clean success page.
  const token = createReceiptToken(url.searchParams.get("session_id") || "");
  // A relative Location preserves the browser's host behind hosting proxies.
  const response = new NextResponse(null, { status: 303, headers: { Location: "/checkout/success" } });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(receiptCookieName, token || "", {
    httpOnly: true, secure: url.protocol === "https:", sameSite: "lax",
    path: "/checkout", maxAge: token ? receiptLifetime : 0
  });
  return response;
}
