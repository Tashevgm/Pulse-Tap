import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "/support",
  "NFC Card Setup & Support",
  "Set up your PulseTap NFC card or NFC and QR stand. Quick activation steps, phone help and troubleshooting."
);

export default function SupportPage() {
  return (
    <main className="bg-ink">
      <section className="bg-premium-radial px-5 py-10 md:py-14">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Setup &amp; support</h1>
          <p className="mt-4 text-lg text-white/65">Cards use NFC. Stands use NFC or QR.</p>
          <ol className="mt-6 list-decimal space-y-3 pl-5 leading-7 text-white/75">
            <li>Tap your card, or tap or scan your stand.</li>
            <li>Add the review, social or website link you want to open.</li>
            <li>Complete activation. Your product is ready.</li>
          </ol>
          <Link href="/activate" className="focus-ring mt-6 inline-flex rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-pulse">Activate your product</Link>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-5 pb-14">
        <div className="divide-y divide-white/10">
          {[
            ["Where do I tap my phone?", "Use the top edge of your iPhone. On Android, try the back of the phone and enable NFC in settings if needed. Cards require an NFC-enabled phone."],
            ["How do I scan a stand?", "Open your camera and point it at the QR code on the stand. Cards are NFC-only."],
            ["The tap is not working", "Check that NFC is enabled and remove thick or metal cases. If your product is a stand, you can also scan its QR code."],
            ["Can I change my link?", "Yes. Sign in to your PulseTap account to update the destination."]
          ].map(([question, answer]) => <details key={question} className="py-5"><summary className="focus-ring cursor-pointer rounded text-lg font-semibold">{question}</summary><p className="mt-3 leading-7 text-white/65">{answer}</p></details>)}
          <details className="py-5">
            <summary className="focus-ring cursor-pointer rounded text-lg font-semibold">Watch the setup video</summary>
            <div className="mx-auto mt-5 aspect-[9/16] max-w-[320px] overflow-hidden rounded-2xl">
              <iframe className="h-full w-full" src="https://player.vimeo.com/video/1195554609" title="How to activate your PulseTap card" loading="lazy" allow="fullscreen; picture-in-picture" allowFullScreen />
            </div>
          </details>
        </div>
        <p className="mt-6 text-sm text-white/65">Still need help? <a href="mailto:info@pulse-tap.com" className="text-pulse underline underline-offset-4">info@pulse-tap.com</a></p>
      </section>
    </main>
  );
}
