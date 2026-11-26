import type { Metadata } from "next";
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
            Free PNG and SVG downloads. Static codes need no account.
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
      <section className="mx-auto max-w-7xl px-5 pb-12">
        <details className="border-t border-white/10 py-4">
          <summary className="focus-ring cursor-pointer rounded text-lg font-semibold">Make a QR code for Google reviews</summary>
          <p className="mt-3 max-w-2xl leading-7 text-white/65">Copy your review link from Google Business Profile, paste it above and download your code. Test it with your phone before printing.</p>
          <a href="https://support.google.com/business/answer/3474122?hl=en" target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-pulse underline underline-offset-4">Find your Google review link</a>
        </details>
        <details className="border-y border-white/10 py-4">
          <summary className="focus-ring cursor-pointer rounded text-lg font-semibold">Static or dynamic?</summary>
          <p className="mt-3 max-w-2xl leading-7 text-white/65"><strong className="text-white">Static:</strong> no account needed. The destination is fixed, so changes need a new printed code.</p>
          <p className="mt-3 max-w-2xl leading-7 text-white/65"><strong className="text-white">Dynamic:</strong> a free account lets you change the link and view scan counts. The code depends on the PulseTap service staying available.</p>
        </details>
      </section>
    </main>
  );
}
