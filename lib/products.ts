import {
  BadgeCheck,
  ChefHat,
  Instagram,
  Facebook,
  Smartphone,
  Share2,
  Star,
  Users,
  Wifi
} from "lucide-react";

export type Product = {
  id: string;
  title: string;
  category: string;
  description: string;
  image: string;
  accent: string;
  cta: string;
  hasQr: boolean;
};

export const products: Product[] = [
  {
    id: "google-review-card",
    title: "Google Review Card",
    category: "Google Review",
    description: "Tap to open your Google review page.",
    hasQr: false,
    image: "/images/google-white-card.png",
    accent: "from-pulse/35 to-volt/25",
    cta: "View review cards"
  },
  {
    id: "instagram-card",
    title: "Instagram Tap Card",
    category: "Instagram",
    description: "Tap to open your Instagram profile.",
    hasQr: false,
    image: "/images/instagram-card.png",
    accent: "from-coral/35 to-pulse/20",
    cta: "Open Instagram cards"
  },
  {
    id: "facebook-card",
    title: "Facebook Tap Card",
    category: "Facebook",
    description: "Tap to open your Facebook page.",
    hasQr: false,
    image: "/images/facebook-card.png",
    accent: "from-white/25 to-pulse/25",
    cta: "Explore Facebook cards"
  },
  {
    id: "google-review-stand",
    title: "Google Review Stand",
    category: "Google Review",
    description: "Tap or scan to open your Google review page.",
    hasQr: true,
    image: "/images/google-review-stand.jpg",
    accent: "from-volt/30 to-pulse/25",
    cta: "View review stands"
  },
  {
    id: "nfc-business-card",
    title: "NFC Business Card",
    category: "Business Cards",
    description: "Share your profile with an NFC tap.",
    hasQr: false,
    image: "https://images.unsplash.com/photo-1603791440384-56cd371ee9a7?auto=format&fit=crop&w=1200&q=80",
    accent: "from-pulse/30 to-white/15",
    cta: "Build your profile"
  },
  {
    id: "instagram-follow-stand",
    title: "Instagram Follow Us Stand",
    category: "Instagram",
    description: "Tap or scan to open your Instagram profile.",
    hasQr: true,
    image: "/images/instagram-review-stand.jpg",
    accent: "from-coral/30 to-volt/20",
    cta: "View Instagram stands"
  },
  {
    id: "custom-stand",
    title: "Custom NFC + QR Stand",
    category: "Custom Stand",
    description: "Your branding and link, with NFC and QR.",
    hasQr: true,
    image: "/images/custom-stand.jpg",
    accent: "from-pulse/30 to-volt/20",
    cta: "Build a custom stand"
  }
];

export const categories = [
  { name: "Google Review", icon: Star, copy: "Collect reviews at the point of experience." },
  { name: "Instagram", icon: Instagram, copy: "Make following your brand instant." },
  { name: "Facebook", icon: Facebook, copy: "Connect customers to your Facebook presence." },
  { name: "WiFi", icon: Wifi, copy: "No typing passwords at the counter." },
  { name: "Business Cards", icon: Users, copy: "Share editable professional profiles." },
  { name: "Restaurant Products", icon: ChefHat, copy: "Menus, reviews and WiFi in one tap." }
];

export const steps = [
  { title: "Add your link", copy: "Activate your product with your review or social link.", icon: Share2 },
  { title: "Let customers connect", copy: "Tap a card. Tap or scan a stand.", icon: Smartphone },
  { title: "Update anytime", copy: "Change the link from your account.", icon: BadgeCheck }
];
