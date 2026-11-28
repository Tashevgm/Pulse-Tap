import Link from "next/link";
import { Mail, MapPin, PackageCheck } from "lucide-react";
import { ReturnRequestForm } from "@/components/return-request-form";
import { returnsAddress, returnsEmail } from "@/lib/returns";
import { pageMetadata } from "@/lib/seo";
import { getReturnOrderContext } from "@/lib/return-order-links";

export const metadata = pageMetadata("/returns", "Returns & Refunds", "Start a PulseTap return, report a faulty product or get help with your order. Find our return address and the next steps.");

const questions = [
  {
    q: "Can I return an item if I change my mind?",
    a: "For eligible UK consumer orders placed online, tell us within 14 days after delivery that you want to cancel. You then have another 14 days to send the items back. You do not need to give a reason. Business purchases and genuinely custom-made or personalised items may have different cancellation rights; contact us about your order."
  },
  {
    q: "What if my product is faulty, damaged or incorrect?",
    a: "Tell us what happened using the form or email us. UK consumers normally have a 30-day right to reject faulty goods, with further repair or replacement rights after that. Contact us before posting so we can arrange a suitable solution and cover reasonable return costs where required."
  },
  {
    q: "When will I receive my refund?",
    a: "For a UK consumer change-of-mind return, we issue your refund within 14 days after we receive your items or proof of postage, whichever arrives first. The refund goes back to the payment method you used at checkout."
  },
  {
    q: "Will you refund my original delivery cost?",
    a: "If you cancel your whole order under UK consumer cancellation rights, we also refund standard delivery. Any extra you paid for an upgraded delivery service is not refunded."
  },
  {
    q: "Can I open the packaging?",
    a: "Yes. You can unpack and inspect your items as you would in a shop. For a change-of-mind return, we may reduce your refund if extra use or damage reduces the item's value."
  },
  {
    q: "Who pays for return postage?",
    a: "Contact us before posting a faulty or incorrect item so we can arrange return postage. For a change-of-mind return, any return charge depends on the terms provided when you placed your order. We will confirm the arrangements with you."
  },
  {
    q: "Do I need an account or an order number?",
    a: "No account is needed, and the order reference is optional. Use the email address you ordered with and tell us which products you want to return. We may ask for another form of proof of purchase if we cannot locate the order."
  }
];

export default async function ReturnsPage() {
  let order = null;
  try { order = await getReturnOrderContext(); } catch { /* Keep the guest form available. */ }
  return (
    <main className="bg-ink">
      <section className="bg-premium-radial px-5 pb-12 pt-12 md:pt-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-pulse">Returns &amp; refunds</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-6xl">Need to return something?</h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-white/70">Let us know what you would like to return. We will help you with the next steps.</p>
          <ol className="mt-9 grid gap-4 md:grid-cols-3">
            {[
              ["Tell us about your order", "Use the form below or email us. You do not need to sign in."],
              ["Send your items back", "Pack them securely with your order details. For faulty or incorrect items, contact us before posting."],
              ["We arrange the next steps", "We check the return and arrange the appropriate refund or replacement."]
            ].map(([title, copy]) => <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-2 text-base leading-7 text-white/65">{copy}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="px-5 pb-16">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
          <ReturnRequestForm order={order} />
          <aside className="space-y-5">
            <div id="return-address" className="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.035] p-6 sm:p-8">
              <MapPin className="h-6 w-6 text-pulse" aria-hidden="true" />
              <h2 className="mt-4 text-2xl font-semibold">Where to send your return</h2>
              <address className="mt-4 text-lg not-italic leading-8 text-white/80">{returnsAddress.map(line => <span className="block" key={line}>{line}</span>)}</address>
              <p className="mt-5 text-base leading-7 text-white/65">For faulty or incorrect products, contact us before posting so we can arrange the right solution and return postage.</p>
              <p className="mt-3 text-base leading-7 text-white/65">For an eligible consumer cancellation, send the items back within 14 days of telling us. Keep proof of posting.</p>
            </div>
            <div className="rounded-3xl border border-white/10 p-6 sm:p-8">
              <Mail className="h-6 w-6 text-pulse" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold">Prefer to email?</h2>
              <a href={`mailto:${returnsEmail}`} className="focus-ring mt-3 inline-block break-all text-base text-pulse underline underline-offset-4">{returnsEmail}</a>
              <p className="mt-3 text-base leading-7 text-white/65">Include your order email and the products you want to return. You can send photos by email if something is damaged.</p>
            </div>
            <Link href="/support" className="focus-ring flex items-start gap-3 rounded-3xl border border-white/10 p-6 text-base leading-7 text-white/70 transition hover:border-pulse/40 hover:text-white"><PackageCheck className="mt-1 h-5 w-5 shrink-0 text-pulse" aria-hidden="true" /><span>Need help getting started? View our setup guides.</span></Link>
          </aside>
        </div>
      </section>

      <section aria-labelledby="returns-questions" className="border-t border-white/10 bg-white/[0.025] px-5 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 id="returns-questions" className="text-3xl font-semibold tracking-tight">Returns, explained.</h2>
          <div className="mt-7 divide-y divide-white/10 rounded-3xl border border-white/10 bg-white/[0.025]">
            {questions.map(({ q, a }) => <details key={q} className="p-5 sm:p-6"><summary className="focus-ring cursor-pointer rounded-sm text-base font-semibold">{q}</summary><p className="mt-3 text-base leading-7 text-white/65">{a}</p></details>)}
          </div>
          <p className="mt-6 text-sm leading-6 text-white/55">You can also use our <a href="/returns/cancellation-form.txt" download className="text-pulse underline underline-offset-4">cancellation form</a>, but it is not compulsory. A clear email telling us you wish to cancel is enough. Your statutory rights are unaffected.</p>
          <p className="mt-3 text-sm leading-6 text-white/55">Read our <Link href="/terms" className="text-pulse underline underline-offset-4">terms</Link> or the <a href="https://www.gov.uk/accepting-returns-and-giving-refunds" className="text-pulse underline underline-offset-4">UK returns guidance</a>. Consumer cancellation rights differ from business purchase terms.</p>
        </div>
      </section>
    </main>
  );
}
