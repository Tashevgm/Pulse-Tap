import Script from "next/script";
import { googleAdsBootstrap } from "@/lib/google-ads";

export function GoogleTagManager() {
  // No noscript advertising iframe: it would bypass the visitor's cookie choice.
  return <Script id="pulsetap-google-ads" strategy="beforeInteractive">{googleAdsBootstrap}</Script>;
}
