import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Account pages remain crawlable so their noindex directives can be read.
      disallow: ["/api/", "/t/", "/q/", "/manufacturing/", "/downloads/"]
    },
    sitemap: absoluteUrl("/sitemap.xml")
  };
}
