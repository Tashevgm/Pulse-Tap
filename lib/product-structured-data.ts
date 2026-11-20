import { reviewVariants, type ReviewProductSlug } from "@/lib/catalog";
import { reviewProductContent } from "@/lib/review-product-content";
import { absoluteUrl } from "@/lib/seo";

export function productStructuredData(slug: ReviewProductSlug) {
  const content = reviewProductContent[slug];
  const url = absoluteUrl(`/products/${slug}`);
  const variants = reviewVariants(slug);
  const products = variants.map((item) => {
    const variantUrl = slug === "google-review-card" ? `${url}?variant=${item.id}` : url;
    return {
      "@type": "Product",
      "@id": `${url}#${item.id}`,
      name: item.title,
      description: item.description,
      image: absoluteUrl(item.image),
      sku: item.id,
      url: variantUrl,
      brand: { "@type": "Brand", name: "PulseTap" },
      ...(slug === "google-review-card" ? {
        color: item.id.includes("black") ? "Black" : "White",
        size: item.id.includes("3-pack") ? "3 cards" : item.id.includes("5-pack") ? "5 cards" : "1 card"
      } : {}),
      offers: {
        "@type": "Offer",
        url: variantUrl,
        price: (item.unitAmount / 100).toFixed(2),
        priceCurrency: "GBP",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@id": absoluteUrl("/#organisation") }
      }
    };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      slug === "google-review-card" ? {
        "@type": "ProductGroup",
        "@id": `${url}#product`,
        name: content.title,
        description: content.description,
        url,
        productGroupID: slug,
        brand: { "@type": "Brand", name: "PulseTap" },
        variesBy: ["https://schema.org/color", "https://schema.org/size"],
        hasVariant: products
      } : products[0],
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Shop", item: absoluteUrl("/shop") },
          { "@type": "ListItem", position: 3, name: content.title, item: url }
        ]
      }
    ]
  };
}
