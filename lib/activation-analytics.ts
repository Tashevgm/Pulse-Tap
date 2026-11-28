// No card tokens, URLs, or account details are sent to analytics.
export function trackActivation(event: "card_detected" | "activation_attempted" | "activation_succeeded") {
  try {
    const consent = JSON.parse(localStorage.getItem("pulsetap_cookie_consent") ?? "null");
    if (!consent?.analytics) return;
    type Clarity = ((...args: unknown[]) => void) & { q?: unknown[][] };
    const target = window as unknown as { clarity?: Clarity };
    target.clarity = target.clarity || function (...args: unknown[]) {
      (target.clarity!.q = target.clarity!.q || []).push(args);
    };
    target.clarity("event", event);
  } catch { /* Analytics must never interrupt activation. */ }
}
