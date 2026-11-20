import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { CookieConsent } from "@/components/cookie-consent";
import { ClarityAnalytics } from "@/components/clarity-analytics";
import { CommerceAnalytics } from "@/components/commerce-analytics";
import { JsonLd } from "@/components/json-ld";
import { absoluteUrl, siteUrl } from "@/lib/seo";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/icon.svg", type: "image/svg+xml" }]
  },
  title: {
    default: "PulseTap | Smart NFC + QR Products",
    template: "%s | PulseTap"
  },
  description:
    "Premium NFC and QR smart products for reviews, social links, WiFi, restaurants and business profiles. Tap. Activate. Done. No app required.",
  keywords: [
    "PulseTap",
    "NFC cards",
    "QR products",
    "Google review cards",
    "NFC business cards",
    "restaurant NFC"
  ],
  openGraph: {
    title: "PulseTap | Smart NFC + QR Products",
    description: "Tap. Activate. Done. Premium NFC + QR products with no app required.",
    url: "https://www.pulse-tap.com",
    siteName: "PulseTap",
    type: "website"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB" className={inter.variable}>
      <body className="font-sans antialiased">
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          "@id": absoluteUrl("/#organisation"),
          name: "PulseTap",
          url: siteUrl,
          logo: absoluteUrl("/images/pulsetap-logo.png"),
          email: "info@pulse-tap.com",
          parentOrganization: { "@type": "Organization", name: "Pixel Solutions Ltd" }
        }} />
        <Header />
        {children}
        <Footer />
        <ClarityAnalytics />
        <CommerceAnalytics />
        <CookieConsent />
      </body>
    </html>
  );
}
