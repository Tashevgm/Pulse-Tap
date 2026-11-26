import type { ReviewProductSlug } from "@/lib/catalog";

export const reviewProductContent: Record<ReviewProductSlug, {
  title: string;
  description: string;
  intro: string;
  optionLabel: string;
  relatedSlug: ReviewProductSlug;
  relatedLabel: string;
}> = {
  "google-review-card": {
    title: "NFC Google Review Card",
    description: "Let customers tap straight to your Google review page. Choose black or white NFC-only cards, singly or in packs of three or five. UK delivery available.",
    intro: "One tap opens your Google review page. Choose your colour and pack size below.",
    optionLabel: "Choose colour and pack size",
    relatedSlug: "google-review-stand",
    relatedLabel: "Shop review stands"
  },
  "google-review-stand": {
    title: "Google Review Stand",
    description: "Help customers open your Google review page with a tap or QR scan. A counter stand for receptions, tables and tills. Shop PulseTap for UK delivery.",
    intro: "A review point for your counter. Customers tap or scan to open your Google review page.",
    optionLabel: "Your review stand",
    relatedSlug: "google-review-card",
    relatedLabel: "Shop NFC review cards"
  }
};
