import { products } from "@/lib/products";
import { shopProducts } from "@/lib/shop-products";

export const catalog = shopProducts.flatMap((item) => {
  const product = products.find((candidate) => candidate.id === item.productId);
  return product ? [{
    ...item,
    hasQr: product.hasQr,
    title: item.title ?? product.title,
    category: item.category ?? product.category,
    description: item.description ?? product.description,
    image: item.image ?? product.image
  }] : [];
});

export type CatalogItem = (typeof catalog)[number];

export const reviewProductSlugs = ["google-review-card", "google-review-stand"] as const;
export type ReviewProductSlug = (typeof reviewProductSlugs)[number];

export function isReviewProductSlug(slug: string): slug is ReviewProductSlug {
  return reviewProductSlugs.some((candidate) => candidate === slug);
}

export function reviewVariants(slug: ReviewProductSlug) {
  // The mixed starter bundle shares a base productId but is a different product.
  return catalog.filter((item) => slug === "google-review-card"
    ? item.id.startsWith("google-review-card")
    : item.id === slug);
}
