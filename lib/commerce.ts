export const deliveryAmount = 480;
export const freeShippingThreshold = 2000;

export function formatPrice(amount: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(amount / 100);
}
