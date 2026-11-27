import { getPublicUsageStats } from "@/lib/supabase/public-stats";
import { UsageCounter } from "@/components/usage-counter";

export async function UsageStats() {
  const stats = await getPublicUsageStats();
  if (!stats || !stats.products) return null;

  const checkedDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London"
  }).format(new Date(stats.checkedAt));

  return (
    <section aria-labelledby="usage-stats-heading" className="px-5 pb-4 pt-2">
      <div className="mx-auto max-w-7xl rounded-3xl border border-white/10 bg-white/[0.035] px-5 py-7 sm:px-8 sm:py-8">
        <h2 id="usage-stats-heading" className="text-center text-base font-medium text-white/70">
          PulseTap in numbers
        </h2>
        <dl className="mt-6 grid grid-cols-3 divide-x divide-white/10 text-center">
          {[
            { label: "Products activated", value: stats.products, step: 100 },
            { label: "Customer accounts", value: stats.accounts, step: 100 },
            { label: "Recorded taps", value: stats.taps, step: 1000 }
          ].map(({ label, value, step }) => (
            <div key={label} className="flex flex-col-reverse gap-2">
              <dt className="px-1 text-sm text-white/65 sm:text-base">{label}</dt>
              <dd className="text-lg font-semibold tracking-tight text-pulse min-[380px]:text-2xl min-[480px]:text-3xl md:text-5xl">
                <UsageCounter value={Math.floor(value / step) * step} />
              </dd>
            </div>
          ))}
        </dl>
        <details className="mx-auto mt-6 max-w-xl text-center text-sm leading-6 text-white/55">
          <summary className="focus-ring mx-auto w-fit cursor-pointer rounded-sm">About these numbers</summary>
          <p className="mt-2">
            Figures are rounded down. Activated cards and stands, and the customer accounts linked to them.
            Accounts can cover multiple locations. Taps count product link opens, including repeat visits and tests, and do not count completed reviews.
            Known demo cards and products linking to PulseTap are excluded.
          </p>
          <p className="mt-1">Checked <time dateTime={stats.checkedAt}>{checkedDate}</time>.</p>
        </details>
      </div>
    </section>
  );
}
