import { NextResponse } from "next/server";
import { returnOrderCookie } from "@/lib/return-order-links";

export function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/returns", request.url), 303);
  response.cookies.set(returnOrderCookie, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax" });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
