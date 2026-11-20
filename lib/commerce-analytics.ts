type CommerceEvent = "product_view" | "tool_product_click" | "add_to_cart" | "begin_checkout";
type CommerceSource = "product" | "shop" | "qr" | "nfc";

// Only public product identifiers and fixed source labels are sent. Never include
// entered QR destinations, claim tokens, customer emails or query strings.
export function trackCommerce(event: CommerceEvent, source: CommerceSource, productId?: string) {
  try {
    const consent = JSON.parse(localStorage.getItem("pulsetap_cookie_consent") ?? "null");
    if (!consent?.analytics) return false;
    type Clarity = ((...args: unknown[]) => void) & { q?: unknown[][] };
    const target = window as unknown as { clarity?: Clarity };
    target.clarity = target.clarity || function (...args: unknown[]) {
      (target.clarity!.q = target.clarity!.q || []).push(args);
    };
    target.clarity("set", "commerce_source", source);
    if (productId) target.clarity("set", "commerce_product", productId);
    target.clarity("event", event);
    return true;
  } catch {
    // Optional analytics must never interrupt shopping or QR downloads.
    return false;
  }
}
