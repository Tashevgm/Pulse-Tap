import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, LockKeyhole, QrCode } from "lucide-react";

export const metadata: Metadata = pageMetadata(
  "/tools",
  "NFC & QR Tools for Your Business",
  "Create free static and dynamic QR codes, or enquire about NFC programming access for your business. Explore PulseTap tools and connected products."
);

export default function ToolsPage() {
  return (
    <main className="min-h-screen bg-ink">
      <section className="bg-premium-radial px-5 py-10 md:py-14">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl font-semibold md:text-5xl">Business tools</h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-white/62 md:text-lg">
            Free QR codes. NFC programming by enquiry.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-px border-y border-white/10 bg-white/10 md:grid-cols-2">
        <Link href="/tools/qr" className="group bg-ink p-7 transition hover:bg-white/[0.045] md:p-10">
          <QrCode className="h-7 w-7 text-pulse" />
          <p className="mt-10 text-xs font-semibold uppercase text-volt">Public and free</p>
          <h2 className="mt-3 text-3xl font-semibold">QR Code Generator</h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-white/56">Create and download free QR codes.</p>
          <span className="mt-8 inline-flex items-center text-sm font-semibold text-white">Open QR generator<ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1" /></span>
        </Link>

        <Link href="/tools/nfc-encoder" className="group bg-ink p-7 transition hover:bg-white/[0.045] md:p-10">
          <LockKeyhole className="h-7 w-7 text-pulse" />
          <p className="mt-10 text-xs font-semibold uppercase text-coral">Access by enquiry</p>
          <h2 className="mt-3 text-3xl font-semibold">NFC Programming</h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-white/56">Contact us about programming NFC products for your business.</p>
          <span className="mt-8 inline-flex items-center text-sm font-semibold text-white">Enquire about access<ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1" /></span>
        </Link>
      </section>

    </main>
  );
}
