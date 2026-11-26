export type PublicUsageRow = {
  id: string;
  owner_profile_id: string | null;
  redirect_url: string;
  taps: number | null;
};

export type PublicUsageStats = {
  products: number;
  accounts: number;
  taps: number;
  checkedAt: string;
};

// A customer account is not a verified unique business or a paid order.
// Counters measure recorded redirects, including repeats, rather than reviews.
export function aggregatePublicUsage(rows: PublicUsageRow[], checkedAt: string): PublicUsageStats {
  const owners = new Set<string>();
  let products = 0;
  let taps = 0;

  for (const row of rows) {
    if (/^DEV/i.test(row.id)) continue;
    try {
      const hostname = new URL(row.redirect_url).hostname.toLowerCase();
      if (hostname === "pulse-tap.com" || hostname.endsWith(".pulse-tap.com")) continue;
    } catch {
      // Activation counts describe setup, not destination validity.
    }
    products++;
    if (row.owner_profile_id) owners.add(row.owner_profile_id);
    if (Number.isSafeInteger(row.taps) && (row.taps ?? 0) > 0) taps += row.taps!;
  }

  return { products, accounts: owners.size, taps, checkedAt };
}
