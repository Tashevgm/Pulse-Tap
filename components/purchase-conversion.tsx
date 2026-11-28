"use client";

import { useEffect } from "react";
import type { VerifiedPurchase } from "@/lib/checkout-receipt";

export function PurchaseConversion({ purchase }: { purchase: VerifiedPurchase }) {
  const { transactionId, value, currency } = purchase;
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("pulsetap-confirmed-purchase", {
      detail: { transactionId, value, currency }
    }));
  }, [transactionId, value, currency]);
  return null;
}
