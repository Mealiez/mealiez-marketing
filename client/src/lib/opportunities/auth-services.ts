import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  CONSENT_VERSION,
  SIGNUP_CONSENT_TYPE,
  isValidEmail,
  normalizeIndianPhone,
  sanitizeNextPath,
  validateSignInInput,
  validateSignUpInput,
} from "./validation";

export interface AuthActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  needsEmailVerification?: boolean;
  email?: string;
  redirectTo?: string;
}

/**
 * Ensures the authenticated user's profile fields (full_name, phone) and
 * DPDP sign-up consent row exist without creating duplicate consent rows.
 */
export async function syncUserProfileAndSignupConsent(
  supabase: SupabaseClient,
  user: User,
  overrides?: { fullName?: string; phone?: string; consentGiven?: boolean }
): Promise<{ error: string | null }> {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const fullName =
    overrides?.fullName?.trim() ||
    (typeof meta.full_name === "string" ? meta.full_name.trim() : "");
  const rawPhone =
    overrides?.phone ||
    (typeof meta.phone === "string" ? meta.phone : "");
  const phone = rawPhone ? normalizeIndianPhone(rawPhone) : "";
  const consentGiven =
    overrides?.consentGiven === true || meta.consent_given === true;

  if (fullName || phone) {
    const profilePatch: Record<string, string> = {};
    if (fullName) profilePatch.full_name = fullName;
    if (phone) profilePatch.phone = phone;

    const { error: profileError } = await supabase
      .from("profiles")
      .update(profilePatch)
      .eq("id", user.id);

    if (profileError) {
      return { error: "Could not save your profile details." };
    }
  }

  if (consentGiven) {
    const { data: existing, error: readError } = await supabase
      .from("consents")
      .select("id")
      .eq("user_id", user.id)
      .eq("consent_type", SIGNUP_CONSENT_TYPE)
      .eq("version", CONSENT_VERSION)
      .limit(1);

    if (readError) {
      return { error: "Could not check existing consent records." };
    }

    if (!existing || existing.length === 0) {
      const { error: consentError } = await supabase.from("consents").insert({
        user_id: user.id,
        consent_type: SIGNUP_CONSENT_TYPE,
        version: CONSENT_VERSION,
      });

      if (consentError) {
        return { error: "Could not record your consent." };
      }
    }
  }

  return { error: null };
}

export async function signUpWithSupabase(
  supabase: SupabaseClient,
  input: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    consent: boolean;
    next?: string | null;
    emailRedirectTo?: string;
  }
): Promise<AuthActionResult> {
  const fieldErrors = validateSignUpInput(input);
  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const phone = normalizeIndianPhone(input.phone);
  const redirectTo = sanitizeNextPath(input.next, "/opportunities");

  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: input.emailRedirectTo,
      data: {
        full_name: fullName,
        phone,
        consent_given: true,
        consent_type: SIGNUP_CONSENT_TYPE,
        consent_version: CONSENT_VERSION,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already registered") || msg.includes("already exists")) {
      return {
        ok: false,
        fieldErrors: { email: "An account with this email already exists. Sign in instead." },
        error: "An account with this email already exists.",
      };
    }
    return { ok: false, error: error.message || "Unable to create account." };
  }

  if (!data.user) {
    return { ok: false, error: "Unable to create account. Please try again." };
  }

  if (data.session) {
    const syncResult = await syncUserProfileAndSignupConsent(
      supabase,
      data.user,
      { fullName, phone, consentGiven: true }
    );
    if (syncResult.error) {
      return { ok: false, error: syncResult.error };
    }
    return { ok: true, redirectTo };
  }

  return {
    ok: true,
    needsEmailVerification: true,
    email,
    message:
      "We sent a verification code to your email. Enter it below to finish creating your account.",
  };
}

export async function verifySignupOtpWithSupabase(
  supabase: SupabaseClient,
  input: {
    email: string;
    token: string;
    fullName?: string;
    phone?: string;
    next?: string | null;
  }
): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase();
  const token = input.token.trim();

  if (!isValidEmail(email)) {
    return { ok: false, fieldErrors: { email: "Enter a valid email address." } };
  }
  if (!/^[0-9]{6,8}$/.test(token)) {
    return {
      ok: false,
      fieldErrors: { token: "Enter the verification code from your email." },
    };
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: "signup",
  });

  if (error || !data.user) {
    return {
      ok: false,
      fieldErrors: { token: "Invalid or expired code. Try again or resend." },
      error: error?.message || "Verification failed.",
    };
  }

  const syncResult = await syncUserProfileAndSignupConsent(supabase, data.user, {
    fullName: input.fullName,
    phone: input.phone,
    consentGiven: true,
  });

  if (syncResult.error) {
    return { ok: false, error: syncResult.error };
  }

  return {
    ok: true,
    redirectTo: sanitizeNextPath(input.next, "/opportunities"),
  };
}

export function resolvePostLoginPath(
  role: string | null | undefined,
  rawNext?: string | null
): string {
  if (rawNext && rawNext.trim()) {
    const candidate = sanitizeNextPath(rawNext, "");
    if (candidate) return candidate;
  }
  if (role === "hr") return "/portal/hr";
  if (role === "ambassador") return "/portal/ambassador";
  return "/opportunities";
}

export async function signInWithSupabase(
  supabase: SupabaseClient,
  input: { email: string; password: string; next?: string | null }
): Promise<AuthActionResult> {
  const fieldErrors = validateSignInInput(input);
  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Enter your email and password.",
    };
  }

  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: input.password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: "Incorrect email or password, or your email is not verified yet.",
    };
  }

  await syncUserProfileAndSignupConsent(supabase, data.user);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    ok: true,
    redirectTo: resolvePostLoginPath(profile?.role, input.next),
  };
}

export async function requestPasswordResetWithSupabase(
  supabase: SupabaseClient,
  input: { email: string; redirectTo: string }
): Promise<AuthActionResult> {
  const email = input.email.trim().toLowerCase();
  if (!isValidEmail(email)) {
    return {
      ok: false,
      fieldErrors: { resetEmail: "Enter a valid email address." },
    };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: input.redirectTo,
  });

  if (error) {
    return {
      ok: false,
      error: "Could not send a reset email right now. Please try again.",
    };
  }

  return {
    ok: true,
    message:
      "If an account exists for that email, we sent a password reset link.",
  };
}

export async function updatePasswordWithSupabase(
  supabase: SupabaseClient,
  password: string
): Promise<AuthActionResult> {
  if (!password || password.length < 10) {
    return {
      ok: false,
      fieldErrors: { password: "Use at least 10 characters." },
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      ok: false,
      error: error.message || "Could not update your password.",
    };
  }

  return {
    ok: true,
    message: "Your password is updated.",
    redirectTo: "/opportunities",
  };
}
