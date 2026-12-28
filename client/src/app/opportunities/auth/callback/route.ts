import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { syncUserProfileAndSignupConsent } from "@/lib/opportunities/auth-services";
import { createSupabaseCookieClient } from "@/lib/opportunities/supabase-ssr";
import { sanitizeNextPath } from "@/lib/opportunities/validation";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");
  const next = sanitizeNextPath(searchParams.get("next"), "/opportunities");

  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return NextResponse.redirect(new URL("/login?error=config", origin));
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(new URL("/login?error=verify", origin));
    }

    await syncUserProfileAndSignupConsent(supabase, data.user);
    return NextResponse.redirect(new URL(next, origin));
  }

  if (tokenHash && typeParam && VALID_OTP_TYPES.has(typeParam as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });
    if (error || !data.user) {
      return NextResponse.redirect(new URL("/login?error=verify", origin));
    }

    await syncUserProfileAndSignupConsent(supabase, data.user);
    return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL("/login?error=verify", origin));
}
