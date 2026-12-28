import type { SupabaseClient } from "@supabase/supabase-js";
import { UUID_REGEX } from "./ambassador-services";

export const PAYOUT_STATUSES = [
  "requested",
  "payment_failed",
  "paid",
  "rejected",
] as const;

export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const MIN_UTR_LENGTH = 6;
export const MAX_UTR_LENGTH = 64;
export const MAX_PAYOUT_REASON_LENGTH = 500;

export interface PayoutRequestSummary {
  id: string;
  ambassador_id: string;
  coins: number;
  amount_paise: number;
  money_per_coin_paise: number;
  upi_id: string;
  status: PayoutStatus;
  utr: string | null;
  reason: string | null;
  requested_at: string;
  paid_at: string | null;
}

export interface PayoutActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  payout?: PayoutRequestSummary;
}

function unwrapRpcRow(data: unknown): PayoutRequestSummary | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.amount_paise !== "number") {
    return null;
  }
  return {
    id: r.id,
    ambassador_id: typeof r.ambassador_id === "string" ? r.ambassador_id : "",
    coins: Number(r.coins ?? 0),
    amount_paise: Number(r.amount_paise),
    money_per_coin_paise: Number(r.money_per_coin_paise ?? 0),
    upi_id: typeof r.upi_id === "string" ? r.upi_id : "",
    status: (typeof r.status === "string"
      ? r.status
      : "requested") as PayoutStatus,
    utr: typeof r.utr === "string" ? r.utr : null,
    reason: typeof r.reason === "string" ? r.reason : null,
    requested_at: typeof r.requested_at === "string" ? r.requested_at : "",
    paid_at: typeof r.paid_at === "string" ? r.paid_at : null,
  };
}

/**
 * Calls the SQL request_payout() RPC with no arguments.
 * Amount and coins are calculated exclusively by the database.
 */
export async function requestPayoutWithSupabase(
  supabase: SupabaseClient
): Promise<PayoutActionResult> {
  const { data, error } = await supabase.rpc("request_payout");

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not submit your payout request.",
    };
  }

  const payout = unwrapRpcRow(data);
  if (!payout) {
    return {
      ok: true,
      message: "Payout request submitted. Check your payout history below.",
    };
  }

  return {
    ok: true,
    message: "Payout request submitted. HR will pay your verified UPI ID manually.",
    payout,
  };
}

/**
 * HR rejects a requested or payment_failed payout through reject_payout RPC.
 * Reserved coins are returned to the ambassador by the database function.
 */
export async function rejectPayoutWithSupabase(
  supabase: SupabaseClient,
  input: { requestId: string; reason: string }
): Promise<PayoutActionResult> {
  const requestId = input.requestId.trim();
  const reason = input.reason.trim();

  if (!UUID_REGEX.test(requestId)) {
    return { ok: false, error: "Invalid payout request ID." };
  }
  if (!reason) {
    return {
      ok: false,
      fieldErrors: { reason: "Enter a reason before rejecting." },
      error: "A reason is required to reject a payout request.",
    };
  }
  if (reason.length > MAX_PAYOUT_REASON_LENGTH) {
    return {
      ok: false,
      fieldErrors: {
        reason: `Keep the reason within ${MAX_PAYOUT_REASON_LENGTH} characters.`,
      },
      error: "Reason is too long.",
    };
  }

  const { data, error } = await supabase.rpc("reject_payout", {
    p_request: requestId,
    p_reason: reason,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not reject this payout request.",
    };
  }

  return {
    ok: true,
    message: "Payout request rejected and reserved coins released.",
    payout: unwrapRpcRow(data) ?? undefined,
  };
}

/**
 * HR records a manual UPI payment failure through mark_payout_failed RPC.
 * Coins remain reserved until paid or rejected.
 */
export async function markPayoutFailedWithSupabase(
  supabase: SupabaseClient,
  input: { requestId: string; reason: string }
): Promise<PayoutActionResult> {
  const requestId = input.requestId.trim();
  const reason = input.reason.trim();

  if (!UUID_REGEX.test(requestId)) {
    return { ok: false, error: "Invalid payout request ID." };
  }
  if (!reason) {
    return {
      ok: false,
      fieldErrors: { reason: "Enter why the UPI transfer failed." },
      error: "A reason is required to mark a payout failed.",
    };
  }
  if (reason.length > MAX_PAYOUT_REASON_LENGTH) {
    return {
      ok: false,
      fieldErrors: {
        reason: `Keep the reason within ${MAX_PAYOUT_REASON_LENGTH} characters.`,
      },
      error: "Reason is too long.",
    };
  }

  const { data, error } = await supabase.rpc("mark_payout_failed", {
    p_request: requestId,
    p_reason: reason,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not mark this payout failed.",
    };
  }

  return {
    ok: true,
    message: "Marked as payment failed. Coins stay reserved until paid or rejected.",
    payout: unwrapRpcRow(data) ?? undefined,
  };
}

/**
 * HR records that they paid the ambassador's UPI ID manually via mark_payout_paid RPC.
 */
export async function markPayoutPaidWithSupabase(
  supabase: SupabaseClient,
  input: { requestId: string; utr: string }
): Promise<PayoutActionResult> {
  const requestId = input.requestId.trim();
  const utr = input.utr.trim();

  if (!UUID_REGEX.test(requestId)) {
    return { ok: false, error: "Invalid payout request ID." };
  }
  if (utr.length < MIN_UTR_LENGTH) {
    return {
      ok: false,
      fieldErrors: {
        utr: `Enter the UPI reference (UTR), at least ${MIN_UTR_LENGTH} characters.`,
      },
      error: `Enter the UPI reference (UTR), at least ${MIN_UTR_LENGTH} characters.`,
    };
  }
  if (utr.length > MAX_UTR_LENGTH) {
    return {
      ok: false,
      fieldErrors: {
        utr: `Keep the UTR within ${MAX_UTR_LENGTH} characters.`,
      },
      error: "UTR is too long.",
    };
  }

  const { data, error } = await supabase.rpc("mark_payout_paid", {
    p_request: requestId,
    p_utr: utr,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not mark this payout paid.",
    };
  }

  return {
    ok: true,
    message: "Payout marked as paid with UPI reference recorded.",
    payout: unwrapRpcRow(data) ?? undefined,
  };
}

/**
 * HR verifies an ambassador's saved UPI ID so they can request manual payouts.
 * Never modifies payout_requests or ledger balances.
 */
export async function verifyUpiAccountWithSupabase(
  supabase: SupabaseClient,
  input: { ambassadorId: string; hrUserId: string }
): Promise<PayoutActionResult> {
  const ambassadorId = input.ambassadorId.trim();
  if (!UUID_REGEX.test(ambassadorId)) {
    return { ok: false, error: "Invalid ambassador ID." };
  }

  const { data: existing, error: readError } = await supabase
    .from("payout_accounts")
    .select("ambassador_id, upi_id, verified_at")
    .eq("ambassador_id", ambassadorId)
    .maybeSingle();

  if (readError || !existing) {
    return { ok: false, error: "UPI account not found." };
  }

  if (existing.verified_at) {
    return { ok: true, message: "UPI ID is already verified." };
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("payout_accounts")
    .update({
      verified_at: nowIso,
      verified_by: input.hrUserId,
      updated_at: nowIso,
    })
    .eq("ambassador_id", ambassadorId)
    .is("verified_at", null);

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not verify this UPI ID.",
    };
  }

  return { ok: true, message: "UPI ID verified." };
}

export function computeNextEligiblePayoutIso(
  payouts: ReadonlyArray<{ status: string; decided_at: string | null }>,
  cooldownDays: number,
  nowMs = Date.now()
): string | null {
  if (!Number.isFinite(cooldownDays) || cooldownDays <= 0) return null;
  const decidedDates = payouts
    .filter((r) => r.status === "paid" || r.status === "rejected")
    .map((r) => (r.decided_at ? new Date(r.decided_at).getTime() : 0))
    .filter((ts) => ts > 0);
  if (decidedDates.length === 0) return null;
  const lastDecided = Math.max(...decidedDates);
  const eligibleTs = lastDecided + cooldownDays * 24 * 60 * 60 * 1000;
  if (nowMs < eligibleTs) {
    return new Date(eligibleTs).toISOString();
  }
  return null;
}
