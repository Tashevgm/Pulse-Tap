import { NextResponse } from "next/server";
import { returnOrderCookie, verifyReturnOrderToken } from "@/lib/return-order-links";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = Boolean(verifyReturnOrderToken(token));
  const response = NextResponse.redirect(new URL(valid ? "/returns" : "/returns?link=unavailable", request.url), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(returnOrderCookie, valid ? token : "", {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: valid ? 3600 : 0
  });
  return response;
}
