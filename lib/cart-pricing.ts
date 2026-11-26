import { catalog, groupShopItems } from "@/lib/catalog";
import { deliveryAmount, freeShippingThreshold } from "@/lib/commerce";

export type CartLine = { productId: string; quantity: number };

export function cardPackSize(id: string) {
  return id.endsWith("-5-pack") ? 5 : id.endsWith("-3-pack") ? 3 : 1;
}

// Keep the customer's quantities for the controls; derive bundle SKUs for pricing
// and fulfilment. Both the browser and checkout use this catalog-based calculation.
export function priceCart(input: unknown) {
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const quantities = new Map<string, number>();
  if (Array.isArray(input)) {
    for (const line of input) {
      if (!line || typeof line.productId !== "string" || !byId.has(line.productId)) continue;
      const quantity = Number(line.quantity ?? 1);
      if (!Number.isSafeInteger(quantity) || quantity <= 0) continue;
      quantities.set(line.productId, Math.min(20, (quantities.get(line.productId) ?? 0) + quantity));
    }
  }
  const sourceLines = [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
  const groups = groupShopItems(catalog).flatMap((group) => {
    const source = sourceLines.filter((line) => group.items.some((item) => item.id === line.productId));
    if (!source.length) return [];
    const originalSubtotal = source.reduce((sum, line) => sum + byId.get(line.productId)!.unitAmount * line.quantity, 0);
    const hasPacks = group.items.some((item) => cardPackSize(item.id) > 1);
    const cardCount = hasPacks ? source.reduce((sum, line) => sum + cardPackSize(line.productId) * line.quantity, 0) : undefined;
    let lines = source;
    if (cardCount) {
      // Find the cheapest exact combination, including quantities above five.
      // Never add extra cards or combine different products/colours.
      const offers = [...group.items].sort((a, b) => cardPackSize(b.id) - cardPackSize(a.id));
      const costs = Array<number>(cardCount + 1).fill(Infinity);
      const choices = Array<number>(cardCount + 1).fill(-1);
      costs[0] = 0;
      for (let count = 1; count <= cardCount; count++) {
        offers.forEach((offer, index) => {
          const size = cardPackSize(offer.id);
          if (size <= count && costs[count - size] + offer.unitAmount < costs[count]) {
            costs[count] = costs[count - size] + offer.unitAmount;
            choices[count] = index;
          }
        });
      }
      const bundled = new Map<string, number>();
      for (let remaining = cardCount; remaining > 0;) {
        const offer = offers[choices[remaining]];
        bundled.set(offer.id, (bundled.get(offer.id) ?? 0) + 1);
        remaining -= cardPackSize(offer.id);
      }
      lines = [...bundled].map(([productId, quantity]) => ({ productId, quantity }));
    }
    const subtotal = lines.reduce((sum, line) => sum + byId.get(line.productId)!.unitAmount * line.quantity, 0);
    return [{
      id: group.id,
      title: group.id === "google-review-card" ? `${group.items[0].title} - White` : group.items[0].title,
      quantity: source.reduce((sum, line) => sum + line.quantity, 0),
      cardCount,
      sourceProductIds: source.map((line) => line.productId),
      lines,
      originalSubtotal,
      subtotal,
      savings: originalSubtotal - subtotal
    }];
  });
  const subtotal = groups.reduce((sum, group) => sum + group.subtotal, 0);
  const originalSubtotal = groups.reduce((sum, group) => sum + group.originalSubtotal, 0);
  const shippingAmount = subtotal >= freeShippingThreshold ? 0 : deliveryAmount;
  return {
    sourceLines,
    lines: groups.flatMap((group) => group.lines),
    groups,
    itemCount: sourceLines.reduce((sum, line) => sum + line.quantity, 0),
    originalSubtotal,
    subtotal,
    savings: originalSubtotal - subtotal,
    shippingAmount,
    total: subtotal > 0 ? subtotal + shippingAmount : 0
  };
}
