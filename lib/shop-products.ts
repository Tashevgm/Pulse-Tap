export type ShopProduct = {
  id: string;
  productId: string;
  title?: string;
  category?: string;
  description?: string;
  image?: string;
  priceLabel: string;
  unitAmount: number;
  badge: string;
  finish: string;
};

export const shopProducts: ShopProduct[] = [
  {
    id: "google-review-card",
    productId: "google-review-card",
    image: "/images/google-white-card.png",
    priceLabel: "GBP 7.99",
    unitAmount: 799,
    badge: "Best for reviews",
    finish: "White NFC card"
  },
  {
    id: "google-review-card-black",
    productId: "google-review-card",
    title: "Google Review Card - Black",
    category: "Google Review",
    description: "Black NFC card for Google reviews.",
    image: "/images/google-black-card.png",
    priceLabel: "GBP 7.99",
    unitAmount: 799,
    badge: "Black finish",
    finish: "Black NFC card"
  },
  {
    id: "google-review-card-white-3-pack",
    productId: "google-review-card",
    title: "Google Review Card 3 Pack - White",
    category: "Google Review",
    description: "3 white NFC cards for Google reviews.",
    image: "/images/google-white-3-pack.png",
    priceLabel: "GBP 17.99",
    unitAmount: 1799,
    badge: "3 pack",
    finish: "3 x white NFC cards"
  },
  {
    id: "google-review-card-white-5-pack",
    productId: "google-review-card",
    title: "Google Review Card 5 Pack - White",
    category: "Google Review",
    description: "5 white NFC cards for Google reviews.",
    image: "/images/google-white-5-pack.png",
    priceLabel: "GBP 24.99",
    unitAmount: 2499,
    badge: "5 pack",
    finish: "5 x white NFC cards"
  },
  {
    id: "google-review-card-black-3-pack",
    productId: "google-review-card",
    title: "Google Review Card 3 Pack - Black",
    category: "Google Review",
    description: "3 black NFC cards for Google reviews.",
    image: "/images/google-black-3-pack.png",
    priceLabel: "GBP 17.99",
    unitAmount: 1799,
    badge: "3 pack",
    finish: "3 x black NFC cards"
  },
  {
    id: "google-review-card-black-5-pack",
    productId: "google-review-card",
    title: "Google Review Card 5 Pack - Black",
    category: "Google Review",
    description: "5 black NFC cards for Google reviews.",
    image: "/images/google-black-5-pack.png",
    priceLabel: "GBP 24.99",
    unitAmount: 2499,
    badge: "5 pack",
    finish: "5 x black NFC cards"
  },
  {
    id: "instagram-card",
    productId: "instagram-card",
    image: "/images/instagram-card.png",
    priceLabel: "GBP 7.99",
    unitAmount: 799,
    badge: "Social growth",
    finish: "Instagram NFC card"
  },
  {
    id: "instagram-card-3-pack",
    productId: "instagram-card",
    title: "Instagram Tap Card 3 Pack",
    category: "Instagram",
    description: "3 NFC cards to open your Instagram profile.",
    image: "/images/instagram-3-pack.png",
    priceLabel: "GBP 17.99",
    unitAmount: 1799,
    badge: "3 pack",
    finish: "3 x Instagram NFC cards"
  },
  {
    id: "instagram-card-5-pack",
    productId: "instagram-card",
    title: "Instagram Tap Card 5 Pack",
    category: "Instagram",
    description: "5 NFC cards to open your Instagram profile.",
    image: "/images/instagram-5-pack.png",
    priceLabel: "GBP 24.99",
    unitAmount: 2499,
    badge: "5 pack",
    finish: "5 x Instagram NFC cards"
  },
  {
    id: "facebook-card",
    productId: "facebook-card",
    image: "/images/facebook-card.png",
    priceLabel: "GBP 7.99",
    unitAmount: 799,
    badge: "Facebook ready",
    finish: "Blue NFC card"
  },
  {
    id: "facebook-card-3-pack",
    productId: "facebook-card",
    title: "Facebook Tap Card 3 Pack",
    category: "Facebook",
    description: "3 NFC cards to open your Facebook page.",
    image: "/images/facebook-3-pack.png",
    priceLabel: "GBP 17.99",
    unitAmount: 1799,
    badge: "3 pack",
    finish: "3 x Facebook NFC cards"
  },
  {
    id: "facebook-card-5-pack",
    productId: "facebook-card",
    title: "Facebook Tap Card 5 Pack",
    category: "Facebook",
    description: "5 NFC cards to open your Facebook page.",
    image: "/images/facebook-5-pack.png",
    priceLabel: "GBP 24.99",
    unitAmount: 2499,
    badge: "5 pack",
    finish: "5 x Facebook NFC cards"
  },
  {
    id: "starter-bundle",
    productId: "google-review-card",
    title: "PulseTap Starter Bundle",
    category: "Bundle",
    description: "Google, Instagram and Facebook NFC cards.",
    image: "/images/starter-bundle.png",
    priceLabel: "GBP 17.99",
    unitAmount: 1799,
    badge: "Bundle",
    finish: "Google, Instagram and Facebook NFC cards"
  },
  {
    id: "google-review-stand",
    productId: "google-review-stand",
    priceLabel: "GBP 14.99",
    unitAmount: 1499,
    badge: "Counter display",
    finish: "NFC + QR stand"
  },
  {
    id: "instagram-follow-stand",
    productId: "instagram-follow-stand",
    priceLabel: "GBP 14.99",
    unitAmount: 1499,
    badge: "Follow us stand",
    finish: "NFC + QR stand"
  },
  {
    id: "custom-stand",
    productId: "custom-stand",
    priceLabel: "GBP 19.99",
    unitAmount: 1999,
    badge: "Custom design",
    finish: "Custom NFC + QR stand"
  }
];

export function findShopProduct(id: string) {
  return shopProducts.find((product) => product.id === id) ?? null;
}
