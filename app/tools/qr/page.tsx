import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata, privateRobots } from "@/lib/seo";
import { cookies, headers } from "next/headers";
import { QrGenerator } from "@/components/qr-generator";
import { dynamicQrPublicUrl, listDynamicQrCodes } from "@/lib/dynamic-qr";
import { getCurrentProfile } from "@/lib/user-repository";

type Query = { mode?: string; code?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }): Promise<Metadata> {
  const query = await searchParams;
  return {
    ...pageMetadata("/tools/qr", "Free QR Code Generator: Static & Dynamic", "Create free static or dynamic QR codes without watermarks. Download PNG or SVG. Static codes need no account; manage editable links with a free account."),
    ...(query.code ? { robots: privateRobots } : {})
  };
}

export default async function QrToolPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const cookieStore = await cookies();
  const profile = await getCurrentProfile(cookieStore.get("pulsetap_user_id")?.value);
  const isAuthenticated = Boolean(profile?.isAuthenticated);
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "www.pulse-tap.com";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const origin = `${protocol}://${host}`;
  let databaseReady = true;
  let codes: Awaited<ReturnType<typeof listDynamicQrCodes>> = [];

  if (isAuthenticated && profile) {
    try {
      codes = await listDynamicQrCodes(profile.id);
    } catch (error) {
      databaseReady = false;
      console.warn("Dynamic QR storage unavailable.", error);
    }
  }

  return (
    <main className="min-h-screen bg-ink">
      <section className="bg-premium-radial px-5 pb-12 pt-14 md:pb-16 md:pt-20">
        <div className="mx-auto grid max-w-7xl items-end gap-8 lg:grid-cols-[1fr_0.62fr]">
          <div>
            <p className="text-xs font-semibold uppercase text-pulse">PulseTap Free Tools</p>
            <h1 className="mt-5 max-w-4xl text-4xl font-semibold md:text-7xl">Free QR Code Generator</h1>
          </div>
          <p className="max-w-2xl text-base leading-7 text-white/62">
            Generate high-resolution QR codes without subscriptions, watermarks or expiry dates. Use an account only when you want an editable dynamic link.
          </p>
        </div>
      </section>
      <QrGenerator
        key={`${query.mode ?? "static"}:${query.code ?? "new"}`}
        initialMode={query.mode === "dynamic" ? "dynamic" : "static"}
        initialSelectedId={query.code}
        isAuthenticated={isAuthenticated}
        databaseReady={databaseReady}
        initialCodes={codes.map((code) => ({ ...code, publicUrl: dynamicQrPublicUrl(code.slug, origin) }))}
      />
      <section className="mx-auto grid max-w-7xl gap-8 px-5 pb-20 md:grid-cols-2">
        <div>
          <h2 className="text-3xl font-semibold">Create a QR code for Google reviews</h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 leading-7 text-white/65">
            <li>Find your review-request link in your Google Business Profile.</li>
            <li>Paste that link into the Website field above.</li>
            <li>Download the PNG or SVG, then scan it with your phone to check the destination before printing.</li>
          </ol>
          <p className="mt-4 leading-7 text-white/65">For a ready-made review point, explore <Link href="/products/google-review-card" data-tool-product="google-review-card" data-tool-source="qr" className="text-pulse underline underline-offset-4">NFC Google review cards</Link> or <Link href="/products/google-review-stand" data-tool-product="google-review-stand" data-tool-source="qr" className="text-pulse underline underline-offset-4">Google review stands</Link>. Customers can tap with NFC or scan the QR code.</p>
          <a href="https://support.google.com/business/answer/3474122?hl=en" target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm text-pulse underline underline-offset-4">Google’s guide to sharing your review link</a>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-3xl font-semibold">Static or dynamic QR codes?</h2>
          <h3 className="mt-5 text-xl font-semibold">Static: your destination is fixed</h3>
          <p className="mt-3 leading-7 text-white/65">Generate a static QR code in your browser without an account. The code itself has no expiry, but the destination still needs to stay online. Changing the destination means printing a new code.</p>
          <h3 className="mt-5 text-xl font-semibold">Dynamic: change the destination later</h3>
          <p className="mt-3 leading-7 text-white/65">Use a free PulseTap account to manage the link and view scan counts. Your QR image stays the same when you update its destination. Dynamic links depend on the PulseTap redirect service remaining available.</p>
        </div>
      </section>
    </main>
  );
}
