import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { validateAccount, validateDestination } from "@/lib/activation-validation";
import { activateCard, activateCardByClaimToken, findCardByActivationCode, findCardByClaimToken } from "@/lib/card-repository";
import { ensureActivationProfile, getCurrentProfile } from "@/lib/user-repository";
import { hasSupabaseEnv, createSupabaseServerClient } from "@/lib/supabase/server";
import { upsertProfileForAuthUser } from "@/lib/supabase/profile";
import { sendCardRegisteredEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const body = (await request.json()) as {
      activationCode?: string;
      claimToken?: string;
      redirectUrl?: string;
      account?: {
        name?: string;
        email?: string;
        password?: string;
      };
    };

    const activationCode = typeof body.activationCode === "string" ? body.activationCode.trim() : "";
    const claimToken = typeof body.claimToken === "string" ? body.claimToken.trim() : "";
    const destination = validateDestination(typeof body.redirectUrl === "string" ? body.redirectUrl : "");
    const redirectUrl = destination.url;
    const errors = {
      ...(!activationCode && !claimToken ? { activationCode: "Enter your activation code or tap or scan your card." } : {}),
      ...(destination.error ? { redirectUrl: destination.error } : {})
    };
    if (Object.keys(errors).length) {
      return NextResponse.json({ ok: false, message: "Check the highlighted fields.", errors }, { status: 400 });
    }

    const card = claimToken
      ? await findCardByClaimToken(claimToken)
      : await findCardByActivationCode(activationCode);

    if (!card) {
      return NextResponse.json(
        {
          ok: false,
          message: "Card was not found. Tap or scan the card again.",
          errors: { activationCode: "Card not found. Check your activation code or tap or scan your card again." }
        },
        { status: 404 }
      );
    }

    const cookieStore = await cookies();
    const currentProfile = await getCurrentProfile(cookieStore.get("pulsetap_user_id")?.value);
    let userId = currentProfile?.id ?? "";
    let accountMessage = currentProfile
      ? currentProfile.isAuthenticated
        ? " You can manage it from your profile."
        : " Verify your email to secure long-term access to your profile."
      : "";

    if (!userId && hasSupabaseEnv() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const account = body.account;
      const name = account?.name?.trim() ?? "";
      const email = account?.email?.trim().toLowerCase() ?? "";
      const password = account?.password ?? "";

      const errors = validateAccount({ name, email, password });
      if (Object.keys(errors).length) {
        return NextResponse.json({ ok: false, message: "Check your account details.", errors }, { status: 400 });
      }

      const supabase = await createSupabaseServerClient();
      const emailRedirectTo = new URL("/api/auth/callback", requestUrl.origin);
      emailRedirectTo.searchParams.set("next", "/dashboard");

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: emailRedirectTo.toString(),
          data: {
            full_name: name,
            company_name: name
          }
        }
      });

      if (error || !data.user) {
        return NextResponse.json(
          {
            ok: false,
            message: error?.message ?? "Could not create this account.",
            errors: { [error?.code === "weak_password" ? "password" : "email"]: error?.message ?? "Could not create this account. Try signing in with Google." }
          },
          { status: 400 }
        );
      }

      const profile = await upsertProfileForAuthUser(data.user);
      userId = profile.id;
      accountMessage = data.session
        ? " You can manage this card from your profile."
        : " Check your email to verify your account, then you can manage this card from your profile.";
    }

    if (!userId) {
      userId = await ensureActivationProfile(cookieStore.get("pulsetap_user_id")?.value);
    }

    const activatedCard = claimToken
      ? await activateCardByClaimToken(claimToken, redirectUrl, userId)
      : await activateCard(activationCode, redirectUrl, userId);

    if (!activatedCard) {
      return NextResponse.json(
        {
          ok: false,
          message: "Card was not found. Tap or scan the card again.",
          errors: { activationCode: "Card not found. Check your activation code or tap or scan your card again." }
        },
        { status: 404 }
      );
    }

    const emailProfile = await getCurrentProfile(userId);

    if (emailProfile?.email) {
      await sendCardRegisteredEmail({
        to: emailProfile.email,
        card: activatedCard,
        dashboardUrl: new URL("/dashboard", requestUrl.origin).toString()
      }).catch(() => console.error("Activation confirmation email failed"));
    }

    const response = NextResponse.json({
      ok: true,
      message: `Your PulseTap product is active. NFC and QR traffic will now open the destination URL.${accountMessage}`,
      card: {
        id: activatedCard.id,
        redirectUrl: activatedCard.redirectUrl,
        type: activatedCard.type
      }
    });

    response.cookies.set("pulsetap_user_id", userId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30
    });

    return response;
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message: "Activation failed. Try again in a moment."
      },
      { status: 500 }
    );
  }
}
