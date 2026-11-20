import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, QrCode, Smartphone } from "lucide-react";
import { ShopCart } from "@/components/shop-cart";
import { JsonLd } from "@/components/json-ld";
import { catalog, isReviewProductSlug, reviewVariants } from "@/lib/catalog";
import { deliveryAmount, formatPrice, freeShippingThreshold } from "@/lib/commerce";
import { reviewProductContent } from "@/lib/review-product-content";
import { productStructuredData } from "@/lib/product-structured-data";
import { pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isReviewProductSlug(slug)) return { title: "Product not found", robots: { index: false, follow: true } };
  const content = reviewProductContent[slug];
  return pageMetadata(`/products/${slug}`, content.title, content.description, reviewVariants(slug)[0].image);
}

export default async function ReviewProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!isReviewProductSlug(slug)) notFound();
  const query = await searchParams;
  const content = reviewProductContent[slug];
  const variants = reviewVariants(slug);
  const selectedId = variants.find((item) => item.id === query.variant)?.id ?? variants[0].id;

  return (
    <main className="bg-ink">
      <JsonLd data={productStructuredData(slug)} />
      <section className="bg-premium-radial px-5 pb-8 pt-8 md:pt-12">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm text-white/60">
            <Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/shop">Shop</Link><span aria-hidden="true">/</span><span className="text-white">{slug === "google-review-card" ? "Google review cards" : "Google review stands"}</span>
          </nav>
          <h1 className="mt-7 max-w-4xl text-4xl font-semibold tracking-tight md:text-6xl">{content.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/70">{content.intro}</p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/75">
            <span className="inline-flex items-center gap-2"><Smartphone className="h-4 w-4 text-pulse" />Tap with NFC</span>
            <span className="inline-flex items-center gap-2"><QrCode className="h-4 w-4 text-pulse" />QR backup</span>
            <span className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-pulse" />Editable destination</span>
          </div>
          <a href="#buy-options" className="focus-ring mt-6 inline-flex rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-pulse">{slug === "google-review-card" ? "Choose your review cards" : "Buy your review stand"} · {slug === "google-review-card" ? "from " : ""}{formatPrice(Math.min(...variants.map((item) => item.unitAmount)))}</a>
        </div>
      </section>

      <ShopCart key={slug} items={catalog} variantIds={variants.map((item) => item.id)} initialVariantId={selectedId} optionLabel={content.optionLabel} />

      <section className="mx-auto grid max-w-7xl gap-8 px-5 pb-16 md:grid-cols-2">
        <div>
          <h2 className="text-3xl font-semibold">{slug === "google-review-card" ? "Review cards for your counter and your team" : "A review point for your counter or table"}</h2>
          <p className="mt-4 leading-7 text-white/65">{content.use}</p>
          <h3 className="mt-6 text-xl font-semibold">What you get</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-white/65">
            <li>{slug === "google-review-card" ? "Your chosen colour and quantity of Google review cards." : "One Google review stand for a counter, reception desk or table."}</li>
            <li>NFC and a QR code to open your destination link.</li>
            <li>Activation and an account to manage your destination later.</li>
          </ul>
          <p className="mt-4 text-sm leading-6 text-white/60">Need exact dimensions or material details for your setup? <a href={`mailto:info@pulse-tap.com?subject=${encodeURIComponent(content.title)}`} className="text-pulse underline underline-offset-4">Ask our team before ordering</a>.</p>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-3xl font-semibold">How to set it up</h2>
          <ol className="mt-5 list-decimal space-y-4 pl-5 leading-7 text-white/65">
            <li>Tap or scan your PulseTap product to open its activation link.</li>
            <li>Paste your business&apos;s Google review link and complete activation.</li>
            <li>Invite customers to tap or scan. Manage the destination from your PulseTap account.</li>
          </ol>
          <Link href="/support" className="mt-5 inline-block text-pulse underline underline-offset-4">Read the activation and phone compatibility guide</Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-16">
        <h2 className="text-3xl font-semibold">Before you order</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {[
            ["Will it work with my customers' phones?", "A compatible NFC-enabled phone can open the link with a tap. On iPhone, hold the top edge near the product; on Android, enable NFC if needed. Customers can scan the QR code with their camera when NFC is unavailable."],
            ["Do customers need an app or an account?", "They do not need a PulseTap app to open the link. Google requires customers to sign in to a Google account to submit a review. The business owner uses a PulseTap account to manage the product."],
            ["Can I change the review link?", "Yes. The destination behind your PulseTap product is editable from your account, so you can update the link without replacing the product."],
            ["What does delivery cost?", `We ship to the UK and Ireland. Delivery is ${formatPrice(deliveryAmount)}, with free delivery on orders of ${formatPrice(freeShippingThreshold)} or more. Delivery details and any applicable discounts are confirmed at checkout.`]
          ].map(([question, answer]) => <div key={question} className="rounded-3xl border border-white/10 p-6"><h3 className="text-lg font-semibold">{question}</h3><p className="mt-3 leading-7 text-white/65">{answer}</p></div>)}
        </div>
        <p className="mt-5 text-sm text-white/60">For returns or an issue with your order, <a href="mailto:info@pulse-tap.com" className="text-pulse underline underline-offset-4">contact our team</a>. Read our <Link href="/terms" className="text-pulse underline underline-offset-4">delivery and returns terms</Link>.</p>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-32 md:pb-20">
        <div className="rounded-3xl border border-pulse/20 bg-pulse/5 p-6">
          <h2 className="text-2xl font-semibold">Choose the right review product</h2>
          <p className="mt-3 leading-7 text-white/65">Cards are useful for hand-held use and team members. A stand gives customers a regular review point on a counter or table.</p>
          <Link href={`/products/${content.relatedSlug}`} className="mt-4 inline-block font-semibold text-pulse underline underline-offset-4">Explore {content.relatedLabel}</Link>
          <p className="mt-4 text-sm text-white/60">Making your own printed sign? <Link href="/tools/qr" className="text-pulse underline underline-offset-4">Try the free QR code generator</Link>.</p>
        </div>
      </section>
    </main>
  );
}
