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
        <details className="mx-auto mt-6 max-w-4xl text-sm leading-6 text-white/60">
          <summary className="focus-ring mx-auto w-fit cursor-pointer rounded-sm">About these numbers</summary>
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/15 p-5 text-left sm:p-6">
            <dl className="grid gap-5 sm:grid-cols-3 sm:gap-6">
              {[
                { label: "Products", copy: "Activated NFC cards and stands." },
                { label: "Accounts", copy: "Customer accounts linked to activated products. One account may cover several locations." },
                { label: "Taps", copy: "Product link opens, including repeat visits and tests. These are not completed reviews." }
              ].map(({ label, copy }) => (
                <div key={label}>
                  <dt className="font-medium text-white/85">{label}</dt>
                  <dd className="mt-1">{copy}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <p className="max-w-lg">Figures are rounded down. Known demo cards and products linking to PulseTap are excluded.</p>
              <p className="shrink-0 text-white/45">Checked <time dateTime={stats.checkedAt}>{checkedDate}</time></p>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
