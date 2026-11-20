import type { ReviewProductSlug } from "@/lib/catalog";

export const reviewProductContent: Record<ReviewProductSlug, {
  title: string;
  description: string;
  intro: string;
  use: string;
  optionLabel: string;
  relatedSlug: ReviewProductSlug;
  relatedLabel: string;
}> = {
  "google-review-card": {
    title: "Google Review Card with NFC & QR",
    description: "Choose black or white NFC Google review cards, with QR backup and editable links. Available singly or in multipacks. Shop PulseTap for UK delivery.",
    intro: "Make it easy for customers to leave a Google review. They tap your PulseTap NFC card or scan its QR code to open your Google review link.",
    use: "Keep a card at the till, hand one to a customer after a service, or give your team a multipack. Choose white or black, with single cards and packs of three or five.",
    optionLabel: "Choose colour and pack size",
    relatedSlug: "google-review-stand",
    relatedLabel: "Google review stands for counters and tables"
  },
  "google-review-stand": {
    title: "Google Review Stand with NFC & QR",
    description: "Help customers open your Google review page with a tap or QR scan. A counter stand for receptions, tables and tills. Shop PulseTap for UK delivery.",
    intro: "Give customers a clear place to leave a Google review. Set the PulseTap stand on your counter, reception desk or table so they can tap or scan to open your review link.",
    use: "Choose a stand for a regular review point at reception, beside the till or on a table. NFC and QR let customers open the same review destination in two ways.",
    optionLabel: "Your review stand",
    relatedSlug: "google-review-card",
    relatedLabel: "Google review cards for hand-held use and teams"
  }
};
