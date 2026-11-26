import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, QrCode, Smartphone } from "lucide-react";
import { ShopCart } from "@/components/shop-cart";
import { JsonLd } from "@/components/json-ld";
import { catalog, groupShopItems, isProductSlug, productVariants } from "@/lib/catalog";
import { formatPrice } from "@/lib/commerce";
import { productContent } from "@/lib/product-content";
import { productStructuredData } from "@/lib/product-structured-data";
import { pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isProductSlug(slug)) return { title: "Product not found", robots: { index: false, follow: true } };
  const content = productContent[slug];
  return pageMetadata(`/products/${slug}`, content.title, content.description, productVariants(slug)[0].image);
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  if (!isProductSlug(slug)) notFound();
  const query = await searchParams;
  const content = productContent[slug];
  const allVariants = productVariants(slug);
  const selectedId = allVariants.find((item) => item.id === query.variant)?.id ?? allVariants[0].id;
  const variants = groupShopItems(allVariants).find((group) => group.items.some((item) => item.id === selectedId))?.items ?? allVariants;
  const colour = slug === "google-review-card" ? selectedId.includes("black") ? "Black" : "White" : null;
  const title = colour ? `${content.title} - ${colour}` : content.title;
  const hasQr = variants[0].hasQr;

  return (
    <main className="bg-ink">
      <JsonLd data={productStructuredData(slug)} />
      <section className="bg-premium-radial px-5 pb-8 pt-8 md:pt-12">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-sm text-white/60">
            <Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/shop">Shop</Link><span aria-hidden="true">/</span><span className="text-white">{title}</span>
          </nav>
          <h1 className="mt-7 max-w-4xl text-4xl font-semibold tracking-tight md:text-6xl">{title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/70">{content.intro}</p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/75">
            <span className="inline-flex items-center gap-2"><Smartphone className="h-4 w-4 text-pulse" />{hasQr ? "NFC tap" : "NFC only"}</span>
            {hasQr ? <span className="inline-flex items-center gap-2"><QrCode className="h-4 w-4 text-pulse" />QR scan</span> : null}
            <span className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-pulse" />Editable link</span>
          </div>
          <a href="#buy-options" className="focus-ring mt-6 inline-flex rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-pulse">{variants.length > 1 ? "Choose cards" : "Buy now"} · {variants.length > 1 ? "from " : ""}{formatPrice(Math.min(...variants.map((item) => item.unitAmount)))}</a>
        </div>
      </section>

      <ShopCart key={variants[0].id} items={catalog} variantIds={variants.map((item) => item.id)} initialVariantId={selectedId} optionLabel={content.optionLabel}>
        <section className="mt-6">
          <div className="divide-y divide-white/10 border-y border-white/10">
            <details className="py-4">
              <summary className="focus-ring cursor-pointer rounded text-base font-semibold">Setup</summary>
              <p className="mt-3 max-w-2xl leading-7 text-white/65">{hasQr ? "Tap or scan your stand" : "Tap your card"}, add {content.setupLink} and activate. Change the link later from your account. <Link href="/support" className="text-pulse underline underline-offset-4">Setup guide</Link>.</p>
            </details>
            <details className="py-4">
              <summary className="focus-ring cursor-pointer rounded text-base font-semibold">Phones &amp; accounts</summary>
              <p className="mt-3 max-w-2xl leading-7 text-white/65">{hasQr ? "Use an NFC-enabled phone to tap, or scan the QR code with the camera." : "An NFC-enabled phone is required. Enable NFC on Android if needed; tap the top edge of an iPhone."} No PulseTap app is needed.{content.accountHelp ? ` ${content.accountHelp}` : ""}</p>
            </details>
            <details className="py-4">
              <summary className="focus-ring cursor-pointer rounded text-base font-semibold">Delivery &amp; returns</summary>
              <p className="mt-3 max-w-2xl leading-7 text-white/65">Delivery and discounts are confirmed at checkout. <Link href="/terms" className="text-pulse underline underline-offset-4">Read our terms</Link> or <a href="mailto:info@pulse-tap.com" className="text-pulse underline underline-offset-4">contact us</a> for help with your order.</p>
            </details>
          </div>
          <p className="mt-6 text-sm text-white/65"><Link href={`/products/${content.relatedSlug}`} className="font-semibold text-pulse underline underline-offset-4">{content.relatedLabel}</Link>.</p>
        </section>
      </ShopCart>
    </main>
  );
}
