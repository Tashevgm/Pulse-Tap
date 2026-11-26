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

export const productSlugs = ["google-review-card", "google-review-stand", "instagram-card", "facebook-card", "instagram-follow-stand", "custom-stand", "starter-bundle"] as const;
export type ProductSlug = (typeof productSlugs)[number];

export function isProductSlug(slug: string): slug is ProductSlug {
  return productSlugs.some((candidate) => candidate === slug);
}

export function productVariants(slug: ProductSlug) {
  // The mixed starter bundle shares a base productId but is a different product.
  return catalog.filter((item) => slug === "starter-bundle"
    ? item.id === slug
    : item.productId === slug && item.id !== "starter-bundle");
}
