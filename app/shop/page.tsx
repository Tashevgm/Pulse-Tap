import type { Metadata } from "next";
import Link from "next/link";
import { ShopCart } from "@/components/shop-cart";
import { catalog } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "/shop",
  "Shop NFC Cards & Review Stands",
  "Shop NFC-only review and social cards, plus NFC and QR stands. Choose single cards or multipacks. UK and Ireland delivery."
);

export default function ShopPage() {
  return (
    <main className="bg-ink">
      <section className="bg-premium-radial px-5 py-10 md:py-14">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Cards &amp; stands</h1>
          <p className="mt-4 text-lg leading-7 text-white/65">Cards: NFC tap. Stands: NFC tap or QR scan.</p>
          <nav aria-label="Shop by product" className="mt-6 flex flex-wrap gap-3">
            {[["/products/google-review-card", "Google review cards"], ["/products/google-review-stand", "Review stands"], ["#instagram-card", "Instagram"], ["#facebook-card", "Facebook"]].map(([href, label]) => <Link key={href} href={href} className="focus-ring rounded-full border border-white/20 px-4 py-2 text-sm font-semibold hover:border-pulse">{label}</Link>)}
          </nav>
        </div>
      </section>
      <ShopCart items={catalog} />
      <p className="mx-auto max-w-7xl px-5 pb-28 text-sm text-white/60 md:pb-12">Secure payment with Stripe. <Link href="/support" className="text-pulse underline underline-offset-4">Need help?</Link></p>
    </main>
  );
}
