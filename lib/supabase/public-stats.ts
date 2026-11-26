import "server-only";
import { unstable_cache } from "next/cache";
import { aggregatePublicUsage, type PublicUsageRow } from "@/lib/public-stats";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const readPublicUsage = unstable_cache(
  async () => {
    const supabase = createSupabaseAdminClient();
    const rows: PublicUsageRow[] = [];

    for (const table of ["cards", "b2b_customer_cards"] as const) {
      let cursor: string | null = null;
      while (true) {
        let query = supabase.from(table)
          .select("id,owner_profile_id,redirect_url,taps")
          .eq("activated", true)
          .order("id", { ascending: true })
          .limit(500)
          .abortSignal(AbortSignal.timeout(10_000));
        if (cursor !== null) query = query.gt("id", cursor);
        const { data, error } = await query;
        if (error || !data) throw new Error("Public usage totals unavailable");
        if (data.length === 0) break;
        rows.push(...(data as PublicUsageRow[]));
        cursor = data[data.length - 1].id;
      }
    }

    // Cache and render totals only; no profile IDs or destinations leave the server.
    return aggregatePublicUsage(rows, new Date().toISOString());
  },
  ["public-product-usage-v1"],
  { revalidate: 3600 }
);

export async function getPublicUsageStats() {
  try {
    return await readPublicUsage();
  } catch {
    // Keep the shop available without inventing figures on an initial read failure.
    console.warn("Public usage totals unavailable; hiding the usage counter.");
    return null;
  }
}
