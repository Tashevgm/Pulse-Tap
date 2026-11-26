import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { catalog } from "@/lib/catalog";
import { formatPrice } from "@/lib/commerce";
import { productDetailUrl } from "@/lib/product-urls";
import { steps } from "@/lib/products";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "/",
  "NFC Review Cards, Stands & Social Cards",
  "Shop NFC Google review cards, NFC and QR review stands, and social follow cards. Simple setup, editable links and UK delivery."
);

const featuredIds = ["google-review-card", "google-review-stand", "instagram-card", "facebook-card"];
const featured = featuredIds.map((id) => catalog.find((item) => item.id === id)!);

export default function Home() {
  return (
    <main className="bg-ink">
      <section className="bg-premium-radial px-5 py-10 md:py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-sm font-semibold text-pulse">PulseTap for business</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">Google review cards &amp; stands.</h1>
            <p className="mt-5 max-w-xl text-lg leading-7 text-white/70">NFC cards for a quick tap. NFC + QR stands for your counter.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/products/google-review-card">Shop review cards</ButtonLink>
              <ButtonLink href="/products/google-review-stand" variant="secondary">Shop stands</ButtonLink>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/65">
              {["No app needed", "Editable links", "UK delivery"].map((item) => <span key={item} className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-pulse" />{item}</span>)}
            </div>
            <p className="mt-5 text-sm text-white/60">Already own one? <Link href="/activate" className="text-pulse underline underline-offset-4">Activate it</Link>.</p>
          </div>
          <div className="relative hidden h-80 overflow-hidden rounded-3xl bg-white lg:block">
            <Image src="/images/google-white-card.png" alt="White NFC Google review card" fill priority sizes="480px" quality={85} className="object-contain p-4" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 md:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-3xl font-semibold">Choose your product</h2>
          <Link href="/shop" className="text-sm font-semibold text-pulse underline underline-offset-4">View all products</Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5 xl:grid-cols-4">
          {featured.map((item) => <Link key={item.id} href={productDetailUrl(item) ?? `/shop#${item.id}`} className="focus-ring overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] hover:border-pulse/40">
            <div className="relative h-40 bg-white sm:h-56"><Image src={item.image} alt={item.title} fill sizes="(max-width: 1279px) calc((100vw - 60px) / 2), 290px" quality={85} className="object-contain p-2" /></div>
            <div className="p-4">
              <p className="text-xs font-semibold text-pulse">{item.hasQr ? "NFC + QR" : "NFC only"}</p>
              <h3 className="mt-2 text-base font-semibold sm:text-xl">{item.title}</h3>
              <p className="mt-3 font-semibold">{formatPrice(item.unitAmount)}</p>
            </div>
          </Link>)}
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.025] px-5 py-10">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-3xl font-semibold">Ready in three steps</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map((step) => <div key={step.title}><step.icon className="h-5 w-5 text-pulse" /><h3 className="mt-3 text-lg font-semibold">{step.title}</h3><p className="mt-2 leading-6 text-white/65">{step.copy}</p></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-10 md:py-14">
        <h2 className="text-3xl font-semibold">Quick answers</h2>
        <div className="mt-5 divide-y divide-white/10">
          {[
            ["Do customers need an app?", "No PulseTap app is needed. Customers need a Google account to leave a Google review."],
            ["Cards or stands?", "Cards work with an NFC tap. Stands work with an NFC tap or a QR scan."],
            ["Can I change the link later?", "Yes. Update it from your PulseTap account."]
          ].map(([question, answer]) => <details key={question} className="py-4"><summary className="focus-ring cursor-pointer rounded text-base font-semibold">{question}</summary><p className="mt-3 max-w-2xl leading-7 text-white/65">{answer}</p></details>)}
        </div>
        <p className="mt-7 text-sm text-white/60">Running a restaurant? <Link href="https://pulse-menu.com" className="text-pulse underline underline-offset-4">Explore PulseMenu</Link>.</p>
      </section>
    </main>
  );
}
