"use server";

import { revalidatePath } from "next/cache";
import { requireAmbassadorRole } from "./ambassador-services";
import { requireHrRole } from "./hr-services";
import {
  type PayoutActionResult,
  markPayoutFailedWithSupabase,
  markPayoutPaidWithSupabase,
  rejectPayoutWithSupabase,
  requestPayoutWithSupabase,
  verifyUpiAccountWithSupabase,
} from "./payout-services";
import { getAuthenticatedUser } from "./supabase-ssr";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidatePayoutPaths() {
  revalidatePath("/portal/ambassador");
  revalidatePath("/portal/ambassador/earnings");
  revalidatePath("/portal/ambassador/settings");
  revalidatePath("/portal/hr");
  revalidatePath("/portal/hr/payouts");
}

async function getAuthorizedAmbassadorClient() {
  const { supabase, user } = await getAuthenticatedUser();
  const guard = await requireAmbassadorRole(supabase, user);
  if (!guard.allowed || !supabase || !guard.userId) {
    return {
      ok: false as const,
      error:
        guard.reason === "unauthenticated"
          ? "Sign in with your ambassador account to continue."
          : "Only ambassadors can request payouts.",
    };
  }
  return { ok: true as const, supabase, userId: guard.userId };
}

async function getAuthorizedHrClient() {
  const { supabase, user } = await getAuthenticatedUser();
  const guard = await requireHrRole(supabase, user);
  if (!guard.allowed || !supabase || !guard.userId) {
    return {
      ok: false as const,
      error:
        guard.reason === "unauthenticated"
          ? "Sign in with an HR account to continue."
          : "Only HR users can perform this action.",
    };
  }
  return { ok: true as const, supabase, userId: guard.userId };
}

export async function requestPayoutAction(
  prevState: PayoutActionResult
): Promise<PayoutActionResult> {
  void prevState;
  const auth = await getAuthorizedAmbassadorClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await requestPayoutWithSupabase(auth.supabase);
  if (result.ok) {
    revalidatePayoutPaths();
  }
  return result;
}

export async function markPayoutPaidAction(
  _prevState: PayoutActionResult,
  formData: FormData
): Promise<PayoutActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await markPayoutPaidWithSupabase(auth.supabase, {
    requestId: getText(formData, "requestId"),
    utr: getText(formData, "utr"),
  });

  if (result.ok) {
    revalidatePayoutPaths();
  }
  return result;
}

export async function markPayoutFailedAction(
  _prevState: PayoutActionResult,
  formData: FormData
): Promise<PayoutActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await markPayoutFailedWithSupabase(auth.supabase, {
    requestId: getText(formData, "requestId"),
    reason: getText(formData, "reason"),
  });

  if (result.ok) {
    revalidatePayoutPaths();
  }
  return result;
}

export async function rejectPayoutAction(
  _prevState: PayoutActionResult,
  formData: FormData
): Promise<PayoutActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await rejectPayoutWithSupabase(auth.supabase, {
    requestId: getText(formData, "requestId"),
    reason: getText(formData, "reason"),
  });

  if (result.ok) {
    revalidatePayoutPaths();
  }
  return result;
}

export async function verifyUpiAccountAction(
  _prevState: PayoutActionResult,
  formData: FormData
): Promise<PayoutActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await verifyUpiAccountWithSupabase(auth.supabase, {
    ambassadorId: getText(formData, "ambassadorId"),
    hrUserId: auth.userId,
  });

  if (result.ok) {
    revalidatePayoutPaths();
  }
  return result;
}
