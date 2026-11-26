import type { Metadata } from "next";

export const siteUrl = "https://www.pulse-tap.com";

export const privateRobots: Metadata["robots"] = { index: false, follow: true };

export function absoluteUrl(path: string) {
  return new URL(path, siteUrl).toString();
}

export function pageMetadata(path: string, title: string, description: string, image = "/images/google-white-card.png"): Metadata {
  const shareTitle = `${title} | PulseTap`;
  return {
    // The root page does not inherit the layout's title template.
    title: path === "/" ? { absolute: shareTitle } : title,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      title: shareTitle,
      description,
      url: absoluteUrl(path),
      siteName: "PulseTap",
      locale: "en_GB",
      type: "website",
      images: [{ url: absoluteUrl(image), alt: title }]
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [absoluteUrl(image)] }
  };
}
