import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ActivateForm } from "@/components/activate-form";
import { findCardByClaimToken } from "@/lib/card-repository";
import { getCurrentProfile } from "@/lib/user-repository";

export const metadata: Metadata = {
  title: "Activate",
  description: "Activate a PulseTap NFC or QR product with an activation code and destination URL."
};

type ActivatePageProps = {
  searchParams: Promise<{
    claim?: string;
    destination?: string;
    activationCode?: string;
    error?: string;
  }>;
};

export default async function ActivatePage({ searchParams }: ActivatePageProps) {
  const { claim = "", destination = "", activationCode = "", error = "" } = await searchParams;
  const detectedCard = claim ? await findCardByClaimToken(claim) : null;
  const cookieStore = await cookies();
  const profile = await getCurrentProfile(cookieStore.get("pulsetap_user_id")?.value);

  return (
    <main className="min-h-screen bg-premium-radial px-5 py-14">
      <section className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[0.92fr_1.08fr]">
        <div className="pt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.34em] text-pulse">Activation</p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight md:text-6xl">
            Activate your card in one simple flow.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/66">
            Tap your card, add your link and activate. Stands can also use their QR code.
          </p>
          <ol aria-label="Activation instructions" className="mt-8 space-y-3 text-sm text-white/62">
            {["Tap your card, or enter its activation code", "Paste your destination link", "Complete the form and select Activate Card"].map((item, index) => (
              <li key={item} className="flex items-start gap-3">
                <span className="text-pulse">0{index + 1}</span>
                <p>{item}</p>
              </li>
            ))}
          </ol>
        </div>
        <div>
        {error ? <p role="alert" className="mb-4 text-coral">Google sign-in was not completed. Your card and destination are preserved. Try again or complete the account fields.</p> : null}
        <ActivateForm
          claimToken={detectedCard ? claim : ""}
          initialRedirectUrl={destination}
          initialActivationCode={activationCode}
          isSignedIn={Boolean(profile)}
          detectedCard={
            detectedCard
              ? {
                  id: detectedCard.id,
                  label: detectedCard.label,
                  database: detectedCard.database,
                  activationCode: detectedCard.activationCode,
                  activated: detectedCard.activated
                }
              : null
          }
        />
        </div>
      </section>
    </main>
  );
}
