import type { MetadataRoute } from "next";
import { reviewProductSlugs } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/shop", "/tools", "/tools/qr", "/tools/nfc-encoder", "/support", "/terms", "/privacy", "/cookies",
    ...reviewProductSlugs.map((slug) => `/products/${slug}`)];
  return paths.map((path) => ({ url: absoluteUrl(path) }));
}
