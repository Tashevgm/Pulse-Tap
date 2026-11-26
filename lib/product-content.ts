import type { ProductSlug } from "@/lib/catalog";

export const productContent: Record<ProductSlug, {
  title: string;
  description: string;
  intro: string;
  optionLabel: string;
  setupLink: string;
  accountHelp?: string;
  relatedSlug: ProductSlug;
  relatedLabel: string;
}> = {
  "google-review-card": {
    title: "NFC Google Review Card",
    description: "Let customers tap straight to your Google review page. Choose black or white NFC-only cards, singly or in packs of three or five. UK delivery available.",
    intro: "One tap opens your Google review page. Choose your colour and pack size below.",
    optionLabel: "Choose colour and pack size",
    setupLink: "your Google review link",
    accountHelp: "Google sign-in is required to post a review.",
    relatedSlug: "google-review-stand",
    relatedLabel: "Shop review stands"
  },
  "google-review-stand": {
    title: "Google Review Stand",
    description: "Help customers open your Google review page with a tap or QR scan. A counter stand for receptions, tables and tills. Shop PulseTap for UK delivery.",
    intro: "A review point for your counter. Customers tap or scan to open your Google review page.",
    optionLabel: "Your review stand",
    setupLink: "your Google review link",
    accountHelp: "Google sign-in is required to post a review.",
    relatedSlug: "google-review-card",
    relatedLabel: "Shop NFC review cards"
  },
  "instagram-card": {
    title: "Instagram Tap Card",
    description: "Open your Instagram profile with one NFC tap. Choose a single card or a pack of three or five. UK delivery available.",
    intro: "One tap opens your Instagram profile. Choose your pack size below.",
    optionLabel: "Choose pack size",
    setupLink: "your Instagram profile link",
    relatedSlug: "instagram-follow-stand",
    relatedLabel: "Shop Instagram stands"
  },
  "facebook-card": {
    title: "Facebook Tap Card",
    description: "Open your Facebook page with one NFC tap. Choose a single card or a pack of three or five. UK delivery available.",
    intro: "One tap opens your Facebook page. Choose your pack size below.",
    optionLabel: "Choose pack size",
    setupLink: "your Facebook page link",
    relatedSlug: "starter-bundle",
    relatedLabel: "View the starter bundle"
  },
  "instagram-follow-stand": {
    title: "Instagram Follow Us Stand",
    description: "Help customers find your Instagram profile with an NFC tap or QR scan. A counter stand for your business. UK delivery available.",
    intro: "Customers tap or scan to open your Instagram profile.",
    optionLabel: "Your Instagram stand",
    setupLink: "your Instagram profile link",
    relatedSlug: "instagram-card",
    relatedLabel: "Shop Instagram cards"
  },
  "custom-stand": {
    title: "Custom NFC + QR Stand",
    description: "An NFC and QR counter stand with your branding and link. Help customers open your chosen page with a tap or scan. UK delivery available.",
    intro: "Your branding and link. Customers tap or scan to connect.",
    optionLabel: "Your custom stand",
    setupLink: "your chosen link",
    relatedSlug: "google-review-stand",
    relatedLabel: "View Google review stands"
  },
  "starter-bundle": {
    title: "PulseTap Starter Bundle",
    description: "Google review, Instagram and Facebook NFC cards in one bundle. Connect customers to your reviews and social pages with a tap. UK delivery available.",
    intro: "Google review, Instagram and Facebook NFC cards in one bundle.",
    optionLabel: "Your starter bundle",
    setupLink: "the matching review or social link",
    accountHelp: "Google sign-in is required to post a Google review.",
    relatedSlug: "google-review-card",
    relatedLabel: "Shop Google review cards"
  }
};
