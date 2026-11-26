import { catalog, isProductSlug, productVariants } from "@/lib/catalog";

export function productDetailUrl(item: { id: string }) {
  const product = catalog.find((candidate) => candidate.id === item.id);
  if (!product) return null;
  const slug = product.id === "starter-bundle" ? product.id : product.productId;
  if (!isProductSlug(slug)) return null;
  const url = `/products/${slug}`;
  return productVariants(slug).length > 1 ? `${url}?variant=${item.id}` : url;
}
