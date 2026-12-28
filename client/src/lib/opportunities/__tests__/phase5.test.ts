import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  markPayoutFailedWithSupabase,
  markPayoutPaidWithSupabase,
  rejectPayoutWithSupabase,
  requestPayoutWithSupabase,
  verifyUpiAccountWithSupabase,
} from "../payout-services";

const REQ_ID = "11111111-1111-1111-1111-111111111111";
const AMB_ID = "22222222-2222-2222-2222-222222222222";
const HR_ID = "33333333-3333-3333-3333-333333333333";

interface RecordedCall {
  op: string;
  name?: string;
  args?: unknown;
  table?: string;
  payload?: unknown;
}

function makeRpcClient(config: {
  rpcData?: unknown;
  rpcError?: { message: string } | null;
}) {
  const calls: RecordedCall[] = [];
  const client = {
    calls,
    rpc: async (name: string, args?: unknown) => {
      calls.push({ op: "rpc", name, args });
      return { data: config.rpcData ?? null, error: config.rpcError ?? null };
    },
  };
  return client as unknown as SupabaseClient & { calls: RecordedCall[] };
}

describe("Phase 5 payout RPC services", () => {
  it("calls request_payout RPC with zero client arguments and returns server payout", async () => {
    const serverRow = {
      id: REQ_ID,
      ambassador_id: AMB_ID,
      coins: 500,
      money_per_coin_paise: 100,
      amount_paise: 50000,
      upi_id: "asha@okaxis",
      status: "requested",
      utr: null,
      reason: null,
      requested_at: "2026-12-28T10:00:00.000Z",
      paid_at: null,
    };
    const supabase = makeRpcClient({ rpcData: serverRow });
    const res = await requestPayoutWithSupabase(supabase);
    assert.equal(res.ok, true);
    assert.equal(supabase.calls.length, 1);
    assert.equal(supabase.calls[0].name, "request_payout");
    assert.equal(supabase.calls[0].args, undefined);
    assert.equal(res.payout?.amount_paise, 50000);
    assert.equal(res.payout?.coins, 500);

    const failClient = makeRpcClient({
      rpcError: { message: "UPI ID is not verified yet" },
    });
    const failRes = await requestPayoutWithSupabase(failClient);
    assert.equal(failRes.ok, false);
    assert.equal(failRes.error, "UPI ID is not verified yet");
  });

  it("validates reason and calls reject_payout RPC only", async () => {
    const supabase = makeRpcClient({
      rpcData: { id: REQ_ID, amount_paise: 50000, status: "rejected" },
    });
    assert.equal(
      (await rejectPayoutWithSupabase(supabase, { requestId: "bad", reason: "x" })).ok,
      false
    );
    const noReason = await rejectPayoutWithSupabase(supabase, {
      requestId: REQ_ID,
      reason: "   ",
    });
    assert.equal(noReason.ok, false);
    assert.ok(noReason.fieldErrors?.reason);
    assert.equal(supabase.calls.length, 0);

    const ok = await rejectPayoutWithSupabase(supabase, {
      requestId: REQ_ID,
      reason: "Duplicate verification issue",
    });
    assert.equal(ok.ok, true);
    assert.equal(supabase.calls[0].name, "reject_payout");
    assert.deepEqual(supabase.calls[0].args, {
      p_request: REQ_ID,
      p_reason: "Duplicate verification issue",
    });
  });

  it("validates reason and calls mark_payout_failed RPC only", async () => {
    const supabase = makeRpcClient({
      rpcData: { id: REQ_ID, amount_paise: 50000, status: "payment_failed" },
    });
    const noReason = await markPayoutFailedWithSupabase(supabase, {
      requestId: REQ_ID,
      reason: "",
    });
    assert.equal(noReason.ok, false);
    assert.ok(noReason.fieldErrors?.reason);

    const ok = await markPayoutFailedWithSupabase(supabase, {
      requestId: REQ_ID,
      reason: "UPI handle bounced",
    });
    assert.equal(ok.ok, true);
    assert.equal(supabase.calls[0].name, "mark_payout_failed");
    assert.deepEqual(supabase.calls[0].args, {
      p_request: REQ_ID,
      p_reason: "UPI handle bounced",
    });
  });

  it("enforces minimum 6-character UTR and calls mark_payout_paid RPC only", async () => {
    const supabase = makeRpcClient({
      rpcData: {
        id: REQ_ID,
        amount_paise: 50000,
        status: "paid",
        utr: "UTR123456",
      },
    });
    const shortUtr = await markPayoutPaidWithSupabase(supabase, {
      requestId: REQ_ID,
      utr: "12345",
    });
    assert.equal(shortUtr.ok, false);
    assert.ok(shortUtr.fieldErrors?.utr);
    assert.equal(supabase.calls.length, 0);

    const ok = await markPayoutPaidWithSupabase(supabase, {
      requestId: REQ_ID,
      utr: "  UTR123456  ",
    });
    assert.equal(ok.ok, true);
    assert.equal(supabase.calls[0].name, "mark_payout_paid");
    assert.deepEqual(supabase.calls[0].args, {
      p_request: REQ_ID,
      p_utr: "UTR123456",
    });
  });

  it("verifies an unverified UPI account and is a no-op if already verified", async () => {
    const calls: RecordedCall[] = [];
    const unverifiedClient = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { ambassador_id: AMB_ID, upi_id: "asha@upi", verified_at: null },
              error: null,
            }),
          }),
        }),
        update: (payload: unknown) => ({
          eq: () => ({
            is: async () => {
              calls.push({ op: "update.is", table, payload });
              return { error: null };
            },
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const ok = await verifyUpiAccountWithSupabase(unverifiedClient, {
      ambassadorId: AMB_ID,
      hrUserId: HR_ID,
    });
    assert.equal(ok.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].table, "payout_accounts");
    assert.equal((calls[0].payload as Record<string, unknown>).verified_by, HR_ID);

    const alreadyVerifiedCalls: RecordedCall[] = [];
    const verifiedClient = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                ambassador_id: AMB_ID,
                upi_id: "asha@upi",
                verified_at: "2026-12-01T00:00:00.000Z",
              },
              error: null,
            }),
          }),
        }),
        update: () => {
          alreadyVerifiedCalls.push({ op: "update" });
          return { eq: () => ({ is: async () => ({ error: null }) }) };
        },
      }),
    } as unknown as SupabaseClient;

    const noop = await verifyUpiAccountWithSupabase(verifiedClient, {
      ambassadorId: AMB_ID,
      hrUserId: HR_ID,
    });
    assert.equal(noop.ok, true);
    assert.equal(alreadyVerifiedCalls.length, 0);
  });
});
