"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { returnReasons, returnReceiptText, type ReturnRequest } from "@/lib/returns";

const fieldClass = "focus-ring mt-2 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-base text-white placeholder:text-white/40";

export function ReturnRequestForm() {
  const requestId = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ submission: ReturnRequest; reference: string; receiptSent: boolean } | null>(null);

  useEffect(() => setReady(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    requestId.current ??= crypto.randomUUID();
    const submission = {
      requestId: requestId.current,
      name: String(form.get("name") || ""), email: String(form.get("email") || ""),
      orderReference: String(form.get("orderReference") || ""), items: String(form.get("items") || ""),
      reason: String(form.get("reason") || "return") as ReturnRequest["reason"], message: String(form.get("message") || "")
    };
    setPending(true);
    setError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    try {
      const response = await fetch("/api/returns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...submission, website: form.get("website") }), signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || "Your request could not be sent. Please try again.");
      setSent({ submission, reference: result.reference, receiptSent: result.receiptSent });
    } catch (failure) {
      setError(failure instanceof Error && failure.name !== "TimeoutError" && failure.name !== "AbortError"
        ? failure.message : "We could not confirm your request was sent. Please retry or email info@pulse-tap.com directly.");
    } finally {
      clearTimeout(timeout);
      setPending(false);
    }
  }

  function saveReceipt() {
    if (!sent) return;
    const url = URL.createObjectURL(new Blob([returnReceiptText(sent.submission, sent.reference)], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sent.reference}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (sent) return (
    <div role="status" className="rounded-3xl border border-pulse/25 bg-pulse/5 p-6 sm:p-8">
      <CheckCircle2 className="h-9 w-9 text-pulse" aria-hidden="true" />
      <h2 className="mt-5 text-2xl font-semibold">Your request has been sent.</h2>
      <p className="mt-3 text-base leading-7 text-white/70">Your reference: <strong className="break-all text-white">{sent.reference}</strong></p>
      <p className="mt-3 text-base leading-7 text-white/65">
        {sent.receiptSent ? "Check your email for confirmation. We will reply with the next steps." : "Your request reached our support team, but the confirmation email could not be sent. Please save a copy below."}
      </p>
      <p className="mt-3 text-sm leading-6 text-white/55">This confirms your request, not approval of a refund or replacement.</p>
      <button type="button" onClick={saveReceipt} className="focus-ring mt-6 rounded-full bg-white px-5 py-3 text-base font-semibold text-ink transition hover:bg-pulse">Save confirmation</button>
      <a href="#return-address" className="focus-ring mt-5 block w-fit text-base text-pulse underline underline-offset-4">View the return address</a>
    </div>
  );

  return (
    <form method="post" action="/api/returns" onSubmit={submit} aria-labelledby="return-form-heading" aria-busy={pending} className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 sm:p-8">
      <h2 id="return-form-heading" className="text-2xl font-semibold">Start your return</h2>
      <p className="mt-2 text-base leading-7 text-white/65">Tell us what you would like to return. No account needed.</p>
      <fieldset disabled={pending || !ready} className="mt-6 space-y-5 disabled:opacity-60">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-base font-medium" htmlFor="return-name">Your name<input id="return-name" name="name" autoComplete="name" required maxLength={120} className={fieldClass} /></label>
          <label className="block text-base font-medium" htmlFor="return-email">Order email<input id="return-email" name="email" type="email" autoComplete="email" required maxLength={254} className={fieldClass} /></label>
        </div>
        <label className="block text-base font-medium" htmlFor="return-order">Order reference <span className="font-normal text-white/50">(optional)</span><input id="return-order" name="orderReference" maxLength={120} className={fieldClass} /><span className="mt-2 block text-sm font-normal leading-6 text-white/55">No reference? We can look for your order using your email address.</span></label>
        <label className="block text-base font-medium" htmlFor="return-reason">How can we help?<select id="return-reason" name="reason" className={`${fieldClass} bg-ink`} defaultValue="return">{Object.entries(returnReasons).map(([value, label]) => <option key={value} value={value} className="bg-ink">{label}</option>)}</select></label>
        <label className="block text-base font-medium" htmlFor="return-items">What would you like to return?<textarea id="return-items" name="items" required rows={2} maxLength={1000} placeholder="For example: 1 white Google review card, or my whole order" className={fieldClass} /></label>
        <label className="block text-base font-medium" htmlFor="return-message">Anything else? <span className="font-normal text-white/50">(optional)</span><textarea id="return-message" name="message" rows={3} maxLength={2000} placeholder="If something is faulty or incorrect, tell us what happened." className={fieldClass} /></label>
        <div hidden aria-hidden="true"><label htmlFor="return-website">Leave this blank<input id="return-website" name="website" tabIndex={-1} autoComplete="off" /></label></div>
        <p className="text-sm leading-6 text-white/55">We use these details to handle your request and reply to you. Read our <Link href="/privacy" className="text-pulse underline underline-offset-4">privacy policy</Link>. Please do not include passwords or payment card details.</p>
        {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/10 p-4 text-base leading-7 text-red-100">{error} You can also <a href="mailto:info@pulse-tap.com" className="underline">email us</a>.</p>}
        <button type="submit" disabled={pending} className="focus-ring w-full rounded-full bg-white px-6 py-3.5 text-base font-semibold text-ink transition hover:bg-pulse disabled:cursor-wait disabled:opacity-60">{pending ? "Sending your request…" : "Send return request"}</button>
      </fieldset>
      <noscript><p className="mt-5 text-base leading-7">Please email <a href="mailto:info@pulse-tap.com" className="text-pulse underline">info@pulse-tap.com</a> with your order email and the items you want to return.</p></noscript>
    </form>
  );
}
