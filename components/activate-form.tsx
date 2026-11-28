"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Copy, Loader2, TriangleAlert } from "lucide-react";

import { validateAccount, validateDestination, type ActivationField } from "@/lib/activation-validation";
import { trackActivation } from "@/lib/activation-analytics";

type FormState = {
  activationCode: string;
  redirectUrl: string;
  name: string;
  email: string;
  password: string;
};

type ApiResponse = {
  ok: boolean;
  message: string;
  errors?: Partial<Record<ActivationField, string>>;
  card?: {
    id: string;
    redirectUrl: string;
    type: string;
  };
};

type ActivateFormProps = {
  claimToken?: string;
  initialRedirectUrl?: string;
  initialActivationCode?: string;
  isSignedIn?: boolean;
  detectedCard?: {
    id: string;
    label: string;
    database: string;
    activationCode: string;
    activated: boolean;
  } | null;
};

export function ActivateForm({
  claimToken = "",
  initialRedirectUrl = "",
  initialActivationCode = "",
  isSignedIn = false,
  detectedCard = null
}: ActivateFormProps) {
  const [form, setForm] = useState<FormState>({
    activationCode: initialActivationCode,
    redirectUrl: initialRedirectUrl,
    name: "",
    email: "",
    password: ""
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [manualEntry, setManualEntry] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [errors, setErrors] = useState<Partial<Record<ActivationField, string>>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result && !result.errors) {
      resultRef.current?.focus({ preventScroll: true });
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [result]);
  const submitting = useRef(false);
  const trackedCard = useRef<string | null>(null);
  const detectedCardId = detectedCard?.id;
  useEffect(() => {
    if (detectedCardId && trackedCard.current !== detectedCardId) {
      trackActivation("card_detected");
      trackedCard.current = detectedCardId;
    }
  }, [detectedCardId]);

  function showErrors(nextErrors: Partial<Record<ActivationField, string>>) {
    setErrors(nextErrors);
    if (nextErrors.activationCode) setManualEntry(true);
    const first = (["activationCode", "redirectUrl", "name", "email", "password"] as const).find((field) => nextErrors[field]);
    requestAnimationFrame(() => {
      const input = formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`);
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const googleNext = useMemo(() => {
    const params = new URLSearchParams();

    if (claimToken && !manualEntry) {
      params.set("claim", claimToken);
    }

    if (form.redirectUrl.trim()) {
      params.set("destination", form.redirectUrl.trim());
    }

    if (form.activationCode.trim()) params.set("activationCode", form.activationCode.trim());

    const next = `/activate${params.toString() ? `?${params.toString()}` : ""}`;
    return `/api/auth/google?next=${encodeURIComponent(next)}`;
  }, [claimToken, manualEntry, form.redirectUrl, form.activationCode]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || result?.ok) return;
    setResult(null);
    trackActivation("activation_attempted");
    const destination = validateDestination(form.redirectUrl);
    const nextErrors = isSignedIn ? {} : validateAccount(form);
    if ((!claimToken || manualEntry) && !form.activationCode.trim()) nextErrors.activationCode = "Enter the activation code supplied with your card, or tap your card.";
    if (destination.error) nextErrors.redirectUrl = destination.error;
    if (Object.keys(nextErrors).length) {
      showErrors(nextErrors);
      return;
    }
    setErrors({});
    submitting.current = true;
    setLoading(true);

    try {
      const response = await fetch("/api/activate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          activationCode: form.activationCode,
          redirectUrl: destination.url,
          claimToken: manualEntry ? "" : claimToken,
          account: {
            name: form.name,
            email: form.email,
            password: form.password
          }
        })
      });
      const payload = (await response.json()) as ApiResponse;
      setResult(payload);
      if (payload.errors) showErrors(payload.errors);
      if (response.ok && payload.ok && payload.card) trackActivation("activation_succeeded");
    } catch {
      setResult({
        ok: false,
        message: "Activation could not be completed. Check your connection and try again."
      });
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  async function copyActivationCode() {
    if (!detectedCard?.activationCode) {
      return;
    }

    await navigator.clipboard.writeText(detectedCard.activationCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  }

  return (
    <div className="glass rounded-[2rem] p-5 md:p-8">
      <div className="border-l-2 border-pulse/40 pl-4">
        <p className="text-sm font-semibold">{detectedCard ? "Card detected" : "Ready to activate?"}</p>
        <p className="mt-1 text-sm text-white/56">
          {detectedCard
            ? `${detectedCard.label} (${detectedCard.id}) is ready for activation.`
            : "Tap your card or enter the activation code supplied with it."}
        </p>
        {detectedCard?.activationCode ? (
          <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-pulse/30 bg-pulse/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pulse">Activation code</p>
              <p className="mt-1 font-mono text-lg font-semibold tracking-wide text-white">{detectedCard.activationCode}</p>
            </div>
            <button
              type="button"
              onClick={copyActivationCode}
              className="focus-ring inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:bg-pulse"
            >
              {copiedCode ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        ) : null}
      </div>

      {claimToken ? <button type="button" className="focus-ring mt-4 text-sm font-semibold text-pulse underline" onClick={() => setManualEntry((value) => !value)}>{manualEntry ? "Use detected card" : "Use a different activation code"}</button> : null}

      <form ref={formRef} noValidate onSubmit={onSubmit} className="mt-6 space-y-5">
        {!claimToken || manualEntry ? (
          <label className="block">
            <span id="activationCode-label" className="text-sm font-medium text-white/82">Activation code</span>
            <input
              name="activationCode"
                  aria-labelledby="activationCode-label"
                  aria-invalid={Boolean(errors.activationCode)}
                  aria-describedby={errors.activationCode ? "activationCode-error" : undefined}
                  value={form.activationCode}
              onChange={(event) => setForm((current) => ({ ...current, activationCode: event.target.value }))}
              className="focus-ring mt-2 w-full rounded-2xl border border-white/12 bg-white/8 px-4 py-4 text-base text-white placeholder:text-white/32"
              placeholder="Enter your activation code"
              autoComplete="off"
            />
            {errors.activationCode ? <span id="activationCode-error" role="alert" className="mt-2 block text-sm text-coral">{errors.activationCode}</span> : null}
          </label>
        ) : null}

        <label className="block">
          <span id="redirectUrl-label" className="text-sm font-medium text-white/82">Destination URL</span>
          <input
            name="redirectUrl"
                  aria-labelledby="redirectUrl-label"
                  aria-invalid={Boolean(errors.redirectUrl)}
                  aria-describedby={errors.redirectUrl ? "redirectUrl-error" : undefined}
                  value={form.redirectUrl}
            onChange={(event) => setForm((current) => ({ ...current, redirectUrl: event.target.value }))}
            className="focus-ring mt-2 w-full rounded-2xl border border-white/12 bg-white/8 px-4 py-4 text-base text-white placeholder:text-white/32"
            placeholder="https://your-website.com"
            inputMode="url"
          />
            {errors.redirectUrl ? <span id="redirectUrl-error" role="alert" className="mt-2 block text-sm text-coral">{errors.redirectUrl}</span> : null}
        </label>

        {isSignedIn ? (
          <div className="rounded-3xl border border-volt/25 bg-volt/10 p-4">
            <p className="text-sm font-semibold text-white/84">PulseTap account ready</p>
            <p className="mt-1 text-sm leading-6 text-white/56">
              This product will be connected to your PulseTap profile after activation.
            </p>
          </div>
        ) : (
          <div className="rounded-3xl border border-white/10 bg-white/[0.055] p-4">
            <p className="text-sm font-semibold text-white/84">Create your management account</p>
            <p className="mt-1 text-sm leading-6 text-white/56">
              This keeps the card connected to you so you can edit the link later.
            </p>

            <div className="mt-4 space-y-4">
              <label className="block">
                <span id="name-label" className="text-sm font-medium text-white/82">Full name</span>
                <input
                  name="name"
                  aria-labelledby="name-label"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  className="focus-ring mt-2 w-full rounded-2xl border border-white/12 bg-white/8 px-4 py-4 text-base text-white placeholder:text-white/32"
                  placeholder="Your name"
                  autoComplete="name"
                />
            {errors.name ? <span id="name-error" role="alert" className="mt-2 block text-sm text-coral">{errors.name}</span> : null}
              </label>

              <label className="block">
                <span id="email-label" className="text-sm font-medium text-white/82">Email</span>
                <input
                  name="email"
                  aria-labelledby="email-label"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  className="focus-ring mt-2 w-full rounded-2xl border border-white/12 bg-white/8 px-4 py-4 text-base text-white placeholder:text-white/32"
                  placeholder="you@example.com"
                  type="email"
                  autoComplete="email"
                />
            {errors.email ? <span id="email-error" role="alert" className="mt-2 block text-sm text-coral">{errors.email}</span> : null}
              </label>

              <label className="block">
                <span id="password-label" className="text-sm font-medium text-white/82">Password</span>
                <input
                  name="password"
                  aria-labelledby="password-label"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  value={form.password}
                  onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                  className="focus-ring mt-2 w-full rounded-2xl border border-white/12 bg-white/8 px-4 py-4 text-base text-white placeholder:text-white/32"
                  placeholder="At least 8 characters"
                  type="password"
                  autoComplete="new-password"
                />
            {errors.password ? <span id="password-error" role="alert" className="mt-2 block text-sm text-coral">{errors.password}</span> : null}
              </label>
            </div>

            <Link
              href={googleNext}
              className="focus-ring mt-4 flex w-full items-center justify-center gap-3 rounded-full border border-white/14 bg-white/8 px-5 py-4 text-sm font-semibold text-white transition hover:bg-white/14"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-base font-bold text-ink">G</span>
              Continue with Google
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || Boolean(result?.ok)}
          className="focus-ring inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-4 text-sm font-semibold text-ink transition hover:bg-pulse disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Activating
            </>
          ) : (
            result?.ok ? "Card activated" : "Activate Card"
          )}
        </button>
      </form>

      {result ? (
        <div ref={resultRef} tabIndex={-1} role="status" aria-live="polite" className={`mt-5 rounded-3xl border p-4 ${result.ok ? "border-volt/30 bg-volt/10" : "border-coral/35 bg-coral/10"}`}>
          <div className="flex gap-3">
            {result.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-volt" /> : <TriangleAlert className="mt-0.5 h-5 w-5 text-coral" />}
            <div>
              <p className="font-semibold">{result.ok ? "Activated" : "Needs attention"}</p>
              <p className="mt-1 text-sm leading-6 text-white/66">{result.message}</p>
              {result.card ? (
                <a className="mt-3 inline-flex text-sm font-semibold text-pulse" href={`/api/redirect?id=${encodeURIComponent(result.card.id)}`} target="_blank" rel="noreferrer">
                  Test redirect for {result.card.id}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
