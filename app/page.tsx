import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { productDetailUrl } from "@/lib/product-urls";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, ChartNoAxesCombined, Link2, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { categories, products, steps } from "@/lib/products";
import { ButtonLink, SectionHeading } from "@/components/ui";
export const metadata: Metadata = pageMetadata(
  "/",
  "NFC Review Cards, Stands & Social Cards",
  "Explore NFC Google review cards, review stands and social follow cards. Customers tap or scan to open your link. Shop PulseTap for UK delivery."
);

const testimonials = [
  {
    quote: "We put PulseTap cards at reception and reviews started coming in the same day.",
    name: "Maya",
    role: "Clinic owner"
  },
  {
    quote: "Customers understand it instantly. Tap, open, done. The QR backup is useful too.",
    name: "Jordan",
    role: "Cafe operator"
  },
  {
    quote: "The NFC card feels like a product, but the editable link behind it is the real win.",
    name: "Amir",
    role: "Creative director"
  }
];

const faqs = [
  {
    q: "Do customers need an app?",
    a: "No. PulseTap opens through the phone browser using NFC or QR."
  },
  {
    q: "Can I change where my card goes later?",
    a: "Yes. Manage the destination link behind your activated card or stand from your PulseTap account."
  },
  {
    q: "What happens if NFC is turned off?",
    a: "Every PulseTap product can include a QR backup, so the destination still opens from the camera."
  },
  {
    q: "Should I choose a review card or a stand?",
    a: "Choose cards for hand-held use or your team. Choose a stand for a regular review point at reception, on a counter or on a table."
  }
];

export default function Home() {
  return (
    <main className="overflow-hidden bg-ink">
      <section className="relative bg-premium-radial px-5 pb-16 pt-12 md:pb-24 md:pt-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.02fr_0.98fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/7 px-3 py-2 text-xs font-medium text-white/72">
              <Sparkles className="h-4 w-4 text-pulse" />
              Smart NFC + QR Products
            </div>
            <h1 className="mt-6 max-w-4xl text-4xl font-semibold tracking-tight text-white md:text-6xl">
              NFC review cards, stands and social follow cards.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/68 md:text-xl">
              Help customers open your Google review page or social profile with a tap or scan. Choose cards for your team or a stand for your counter.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/products/google-review-card">Shop Google review cards</ButtonLink>
              <ButtonLink href="/products/google-review-stand" variant="secondary">Shop review stands</ButtonLink>
            </div>
            <p className="mt-5 text-sm text-white/60">Already have a PulseTap product? <Link href="/activate" className="text-pulse underline underline-offset-4">Activate your card</Link>.</p>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-3 text-sm text-white/58">
              {["No app required", "QR backup", "Editable links"].map((item) => (
                <div key={item} className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <BadgeCheck className="mb-2 h-4 w-4 text-volt" />
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="relative min-h-[480px]">
            <div className="absolute inset-x-4 top-8 h-[420px] rounded-[2rem] bg-pulse/10 blur-3xl" />
            <div className="glass relative mx-auto max-w-[520px] rounded-[2rem] p-4">
              <div className="relative h-[430px] overflow-hidden rounded-[1.5rem]">
                <Image
                  src="/images/google-white-card.png"
                  alt="White PulseTap NFC Google review card"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 520px"
                  quality={85}
                  className="object-contain p-4"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/25 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 rounded-3xl border border-white/12 bg-black/45 p-4 backdrop-blur-xl">
                  <p className="text-sm font-semibold">Google reviews with a tap or scan</p>
                  <p className="mt-1 text-sm text-white/58">Open your review link and keep the destination editable from your account.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-20">
        <SectionHeading
          eyebrow="Featured Products"
          title="Find the right product for your business."
          copy="Compare review cards, counter stands and social cards for your customer touchpoints."
        />
        <div className="mx-auto mt-12 grid max-w-7xl gap-5 md:grid-cols-3">
          {products.filter((product) => ["google-review-card", "google-review-stand", "instagram-card"].includes(product.id)).map((product) => (
            <Link key={product.id} href={productDetailUrl(product) ?? `/shop#${product.id}`} className="group overflow-hidden rounded-3xl border border-white/10 bg-white/[0.045]">
              <div className="relative h-64 overflow-hidden bg-white">
                <Image
                  src={product.image}
                  alt={product.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  quality={85}
                  className={`transition duration-500 group-hover:scale-105 ${
                    product.image.endsWith(".png") ? "object-contain p-3" : "object-cover"
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              </div>
              <div className="p-5">
                <p className="text-xs uppercase tracking-[0.24em] text-pulse">{product.category}</p>
                <h3 className="mt-3 text-xl font-semibold">{product.title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/60">{product.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-white/[0.035] px-5 py-20">
        <SectionHeading
          eyebrow="How It Works"
          title="From your counter to a customer's phone."
          copy="Activate your product, add your destination and invite customers to tap or scan."
        />
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <div key={step.title} className="glass rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <step.icon className="h-6 w-6 text-pulse" />
                <span className="text-sm text-white/38">0{index + 1}</span>
              </div>
              <h3 className="mt-8 text-xl font-semibold">{step.title}</h3>
              <p className="mt-3 text-sm leading-6 text-white/60">{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10">
            <Image
              src="/images/google-review-stand.jpg"
              alt="PulseTap Google review stand for a counter or table"
              width={1400}
              height={950}
              quality={85}
              className="h-[420px] w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5">
              <p className="text-3xl font-semibold">No app required.</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/68">NFC opens the browser. QR works as a fallback. The product feels simple because the software stays behind the scenes.</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-pulse">Product Categories</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">Choose your customer touchpoint.</h2>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {categories.filter((category) => ["Google Review", "Instagram", "Facebook"].includes(category.name)).map((category) => (
                <Link key={category.name} href={category.name === "Google Review" ? "/products/google-review-card" : category.name === "Instagram" ? "/shop#instagram-card" : "/shop#facebook-card"} className="focus-ring rounded-3xl border border-white/10 bg-white/[0.045] p-5 hover:border-pulse/40">
                  <category.icon className="h-5 w-5 text-volt" />
                  <h3 className="mt-4 font-semibold">{category.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/58">{category.copy}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white/[0.035] px-5 py-20">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-pulse">Manage your products</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">Cards, redirects and profiles that stay editable.</h2>
            <p className="mt-5 text-base leading-7 text-white/64">
              Manage your activated cards and stands from your PulseTap account. Keep destination links up to date and see how your products are being used.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: Link2, title: "Editable Links", copy: "Update the destination behind any card." },
              { icon: Smartphone, title: "Mobile First", copy: "Activation is designed for phone screens." },
              { icon: ChartNoAxesCombined, title: "Product Activity", copy: "See activity for your activated products." }
            ].map((item) => (
              <div key={item.title} className="glass rounded-3xl p-5">
                <item.icon className="h-5 w-5 text-pulse" />
                <h3 className="mt-6 font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-white/58">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-20">
        <SectionHeading eyebrow="Proof" title="Made for counters, tables and real workflows." copy="Simple enough for customers, flexible enough for the businesses using it every day." />
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3">
          {testimonials.map((testimonial) => (
            <figure key={testimonial.name} className="rounded-3xl border border-white/10 bg-white/[0.045] p-6">
              <ShieldCheck className="h-5 w-5 text-volt" />
              <blockquote className="mt-5 text-base leading-7 text-white/78">"{testimonial.quote}"</blockquote>
              <figcaption className="mt-6 text-sm text-white/50">
                <span className="font-semibold text-white">{testimonial.name}</span> · {testimonial.role}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="bg-white/[0.035] px-5 py-20">
        <SectionHeading eyebrow="FAQ" title="Questions before you order." copy="Choose a product that suits how your customers interact with your business." />
        <div className="mx-auto mt-10 max-w-4xl divide-y divide-white/10 rounded-3xl border border-white/10 bg-white/[0.045]">
          {faqs.map((faq) => (
            <div key={faq.q} className="p-6">
              <h3 className="font-semibold">{faq.q}</h3>
              <p className="mt-2 text-sm leading-6 text-white/60">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 py-20">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-premium-radial p-8 text-center md:p-14">
          <p className="text-sm uppercase tracking-[0.32em] text-pulse">Ready</p>
          <h2 className="mx-auto mt-4 max-w-3xl text-4xl font-semibold tracking-tight md:text-6xl">Make it easy for customers to find your review page.</h2>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/products/google-review-card">Shop Google review cards</ButtonLink>
            <ButtonLink href="/products/google-review-stand" variant="secondary">Shop review stands</ButtonLink>
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 pt-4">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] border border-volt/25 bg-[radial-gradient(ellipse_at_top_right,rgba(185,255,77,0.15),transparent_48%),linear-gradient(135deg,#111914,#0d1018)] p-7 shadow-[0_24px_80px_rgba(185,255,77,0.08)] sm:p-9 md:flex md:items-center md:justify-between md:gap-8 md:p-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-volt">For restaurant owners</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Running a restaurant?</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-white/70">We’ve got you. Give your guests a simple digital menu with PulseMenu.</p>
          </div>
          <Link href="https://pulse-menu.com" className="focus-ring mt-6 inline-flex shrink-0 items-center justify-center rounded-full bg-volt px-6 py-3.5 text-sm font-semibold text-ink transition hover:bg-white md:mt-0">
            Explore PulseMenu
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
