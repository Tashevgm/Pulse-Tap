import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { CookieConsent } from "@/components/cookie-consent";
import { ClarityAnalytics } from "@/components/clarity-analytics";
import { GoogleTagManager } from "@/components/google-tag-manager";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.pulse-tap.com"),
  icons: {
    icon: [{ url: "/images/pulsetap-logo.png", type: "image/png" }],
    shortcut: [{ url: "/images/pulsetap-logo.png", type: "image/png" }],
    apple: [{ url: "/images/pulsetap-logo.png", type: "image/png" }]
  },
  title: {
    default: "PulseTap | Smart NFC + QR Products",
    template: "%s | PulseTap"
  },
  description:
    "NFC cards for reviews and social links. NFC and QR stands for your counter. Editable links and UK delivery.",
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
    description: "NFC cards and NFC + QR stands for your business. Tap. Activate. Done.",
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
    <html lang="en" className={inter.variable}>
      <head><GoogleTagManager /></head>
      <body className="font-sans antialiased">
        <Header />
        {children}
        <Footer />
        <ClarityAnalytics />
        <CookieConsent />
      </body>
    </html>
  );
}
