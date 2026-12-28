"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  type AuthActionResult,
  requestPasswordResetWithSupabase,
  signInWithSupabase,
  signUpWithSupabase,
  updatePasswordWithSupabase,
  verifySignupOtpWithSupabase,
} from "./auth-services";
import { createSupabaseCookieClient } from "./supabase-ssr";
import { isValidEmail, sanitizeNextPath } from "./validation";

async function resolveSafeOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const proto = hdrs.get("x-forwarded-proto") || "https";
  const origin = hdrs.get("origin");

  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host && (parsed.protocol === "https:" || parsed.protocol === "http:")) {
        return parsed.origin;
      }
    } catch {
      // Fall through to host-based origin.
    }
  }

  if (host && /^[a-zA-Z0-9.:-]+$/.test(host)) {
    const scheme = proto === "http" ? "http" : "https";
    return `${scheme}://${host}`;
  }

  return "https://mealiez.in";
}

function getString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val : "";
}

export async function signUpAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet. Please contact the site owner.",
    };
  }

  const next = sanitizeNextPath(getString(formData, "next"), "/opportunities");
  const origin = await resolveSafeOrigin();
  const emailRedirectTo = `${origin}/opportunities/auth/callback?next=${encodeURIComponent(next)}`;

  const result = await signUpWithSupabase(supabase, {
    email: getString(formData, "email"),
    password: getString(formData, "password"),
    fullName: getString(formData, "fullName"),
    phone: getString(formData, "phone"),
    consent: getString(formData, "consent") === "on",
    next,
    emailRedirectTo,
  });

  return result;
}

export async function verifyOtpAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet. Please contact the site owner.",
    };
  }

  const result = await verifySignupOtpWithSupabase(supabase, {
    email: getString(formData, "email"),
    token: getString(formData, "token"),
    fullName: getString(formData, "fullName"),
    phone: getString(formData, "phone"),
    next: getString(formData, "next"),
  });

  return result;
}

export async function resendSignupOtpAction(
  email: string
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet.",
    };
  }

  const cleaned = email.trim().toLowerCase();
  if (!isValidEmail(cleaned)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: cleaned,
  });

  if (error) {
    return { ok: false, error: "Could not resend the code right now. Try again shortly." };
  }

  return { ok: true, message: "We sent a fresh verification code to your email." };
}

export async function signInAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet. Please contact the site owner.",
    };
  }

  const result = await signInWithSupabase(supabase, {
    email: getString(formData, "email"),
    password: getString(formData, "password"),
    next: getString(formData, "next"),
  });

  return result;
}

export async function requestPasswordResetAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet. Please contact the site owner.",
    };
  }

  const origin = await resolveSafeOrigin();
  const redirectTo = `${origin}/opportunities/auth/callback?next=${encodeURIComponent("/opportunities/reset-password")}`;

  return requestPasswordResetWithSupabase(supabase, {
    email: getString(formData, "resetEmail"),
    redirectTo,
  });
}

export async function updatePasswordAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Authentication is not configured yet. Please contact the site owner.",
    };
  }

  const password = getString(formData, "password");
  const confirm = getString(formData, "confirmPassword");
  if (password !== confirm) {
    return {
      ok: false,
      fieldErrors: { confirmPassword: "Passwords do not match." },
    };
  }

  const result = await updatePasswordWithSupabase(supabase, password);
  return result;
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseCookieClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/opportunities");
}
