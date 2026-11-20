export function productDetailUrl(item: { id: string }) {
  if (item.id.startsWith("google-review-card")) return `/products/google-review-card?variant=${item.id}`;
  if (item.id === "google-review-stand") return "/products/google-review-stand";
  return null;
}
