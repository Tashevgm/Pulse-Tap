import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, PackageCheck } from "lucide-react";
import { ClearCart } from "@/components/clear-cart";

export const metadata: Metadata = {
  title: "Order Complete",
  description: "Your PulseTap checkout is complete."
};

export default function CheckoutSuccessPage() {
  return (
    <main className="min-h-screen bg-premium-radial px-5 py-16">
      <ClearCart />
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-white/10 bg-white/[0.055] p-6 text-center md:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-volt/15 text-volt">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.34em] text-pulse">Checkout Complete</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">Your PulseTap order is confirmed.</h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/62">
          Payment has been received. We will prepare your PulseTap product for delivery and send the order details by email.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/activate"
            className="focus-ring inline-flex items-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-pulse"
          >
            Activate a card
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <Link
            href="/shop"
            className="focus-ring inline-flex items-center rounded-full border border-white/14 px-5 py-3 text-sm font-semibold text-white/78 transition hover:text-white"
          >
            <PackageCheck className="mr-2 h-4 w-4" />
            Back to shop
          </Link>
        </div>
        <p className="mt-7 text-base text-white/60">Need help with your order? <Link href="/returns" className="text-pulse underline underline-offset-4">Returns &amp; refunds</Link></p>
      </section>
    </main>
  );
}
