"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackCommerce } from "@/lib/commerce-analytics";

export function CommerceAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    const product = pathname === "/products/google-review-card" ? "google-review-card"
      : pathname === "/products/google-review-stand" ? "google-review-stand" : undefined;
    let tracked = false;
    function trackView() {
      if (product && !tracked) tracked = trackCommerce("product_view", "product", product);
    }
    function trackClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-tool-product]") : null;
      if (!link) return;
      const source = link.dataset.toolSource;
      const productId = link.dataset.toolProduct;
      if ((source === "qr" || source === "nfc") && (productId === "google-review-card" || productId === "google-review-stand")) {
        trackCommerce("tool_product_click", source, productId);
      }
    }
    trackView();
    window.addEventListener("pulsetap-cookie-consent-changed", trackView);
    document.addEventListener("click", trackClick, true);
    return () => {
      window.removeEventListener("pulsetap-cookie-consent-changed", trackView);
      document.removeEventListener("click", trackClick, true);
    };
  }, [pathname]);

  return null;
}
