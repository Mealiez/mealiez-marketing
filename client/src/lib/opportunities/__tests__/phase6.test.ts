import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  approveRewardRuleWithSupabase,
  assignTaskWithSupabase,
  awardPointsAdjustmentWithSupabase,
  completeTaskAssignmentWithSupabase,
  createRewardRuleWithSupabase,
  createTaskWithSupabase,
  updateTaskWithSupabase,
} from "../rules-tasks-services";

const HR_ID = "11111111-1111-1111-1111-111111111111";
const RULE_ID = "22222222-2222-2222-2222-222222222222";
const TASK_ID = "33333333-3333-3333-3333-333333333333";
const AMB_1 = "44444444-4444-4444-4444-444444444444";
const AMB_2 = "55555555-5555-5555-5555-555555555555";
const ASSIGN_ID = "66666666-6666-6666-6666-666666666666";

interface RecordedCall {
  op: string;
  table?: string;
  name?: string;
  payload?: unknown;
  options?: unknown;
}

describe("Phase 6 HR rules, points, and tasks services", () => {
  it("inserts a new pending reward_rules row and rejects invalid ranges", async () => {
    const calls: RecordedCall[] = [];
    const client = {
      from: (table: string) => ({
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const badMax = await createRewardRuleWithSupabase(client, {
      hrUserId: HR_ID,
      coinsPerPoint: "2",
      moneyPerCoinPaise: "100",
      minCoinsToRequest: "500",
      maxCoinsPerRequest: "200",
      cooldownDays: "30",
    });
    assert.equal(badMax.ok, false);
    assert.ok(badMax.fieldErrors?.maxCoinsPerRequest);
    assert.equal(calls.length, 0);

    const ok = await createRewardRuleWithSupabase(client, {
      hrUserId: HR_ID,
      coinsPerPoint: "2",
      moneyPerCoinPaise: "100",
      minCoinsToRequest: "500",
      maxCoinsPerRequest: "2000",
      cooldownDays: "30",
    });
    assert.equal(ok.ok, true);
    assert.equal(calls[0].op, "insert");
    assert.equal(calls[0].table, "reward_rules");
    const row = calls[0].payload as Record<string, unknown>;
    assert.equal(row.created_by, HR_ID);
    assert.equal(row.approved_by, null);
    assert.equal(row.max_coins_per_request, 2000);
  });

  it("approves reward rule through approve_reward_rule RPC only", async () => {
    const calls: RecordedCall[] = [];
    const client = {
      rpc: async (name: string, payload: unknown) => {
        calls.push({ op: "rpc", name, payload });
        return { data: { id: RULE_ID }, error: null };
      },
    } as unknown as SupabaseClient;

    assert.equal(
      (await approveRewardRuleWithSupabase(client, { ruleId: "bad" })).ok,
      false
    );
    const ok = await approveRewardRuleWithSupabase(client, { ruleId: RULE_ID });
    assert.equal(ok.ok, true);
    assert.equal(calls[0].name, "approve_reward_rule");
    assert.deepEqual(calls[0].payload, { p_rule: RULE_ID });
  });

  it("validates dates and creates or updates tasks", async () => {
    const calls: RecordedCall[] = [];
    const client = {
      from: (table: string) => ({
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
        update: (payload: unknown) => ({
          eq: async () => {
            calls.push({ op: "update", table, payload });
            return { error: null };
          },
        }),
      }),
    } as unknown as SupabaseClient;

    const badDates = await createTaskWithSupabase(client, {
      hrUserId: HR_ID,
      title: "Campus event",
      points: "10",
      proofType: "link",
      status: "published",
      startsAt: "2026-12-30T10:00",
      dueAt: "2026-12-20T10:00",
    });
    assert.equal(badDates.ok, false);
    assert.ok(badDates.fieldErrors?.dueAt);

    const created = await createTaskWithSupabase(client, {
      hrUserId: HR_ID,
      title: "Campus event",
      points: "15",
      proofType: "file",
      status: "published",
      startsAt: "2026-12-20T10:00",
      dueAt: "2026-12-30T10:00",
    });
    assert.equal(created.ok, true);
    assert.equal(calls[0].table, "tasks");

    const updated = await updateTaskWithSupabase(client, {
      taskId: TASK_ID,
      points: "20",
      status: "closed",
    });
    assert.equal(updated.ok, true);
    assert.equal(
      (calls[1].payload as Record<string, unknown>).status,
      "closed"
    );
  });

  it("assigns a task to all active ambassadors or one ambassador and handles duplicates", async () => {
    const calls: RecordedCall[] = [];
    const bulkClient = {
      from: (table: string) => ({
        select: () => ({
          eq: async () => ({
            data: [{ id: AMB_1 }, { id: AMB_2 }],
            error: null,
          }),
        }),
        upsert: async (payload: unknown, options: unknown) => {
          calls.push({ op: "upsert", table, payload, options });
          return { error: null };
        },
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const bulkRes = await assignTaskWithSupabase(bulkClient, {
      taskId: TASK_ID,
      target: "all_active",
    });
    assert.equal(bulkRes.ok, true);
    assert.equal(calls[0].op, "upsert");
    assert.equal(calls[0].table, "task_assignments");
    assert.equal((calls[0].payload as unknown[]).length, 2);

    const oneRes = await assignTaskWithSupabase(bulkClient, {
      taskId: TASK_ID,
      target: AMB_1,
    });
    assert.equal(oneRes.ok, true);
    assert.equal(calls[1].op, "insert");

    const dupClient = {
      from: () => ({
        insert: async () => ({
          error: { code: "23505", message: "duplicate key value" },
        }),
      }),
    } as unknown as SupabaseClient;
    const dupRes = await assignTaskWithSupabase(dupClient, {
      taskId: TASK_ID,
      target: AMB_1,
    });
    assert.equal(dupRes.ok, false);
    assert.ok(dupRes.error?.includes("already assigned"));
  });

  it("marks assignment completed and inserts append-only score_ledger entry", async () => {
    const calls: RecordedCall[] = [];
    const client = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id: ASSIGN_ID, ambassador_id: AMB_1, status: "submitted" },
              error: null,
            }),
          }),
        }),
        update: (payload: unknown) => ({
          eq: async () => {
            calls.push({ op: "update", table, payload });
            return { error: null };
          },
        }),
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const ok = await completeTaskAssignmentWithSupabase(client, {
      assignmentId: ASSIGN_ID,
      hrUserId: HR_ID,
      points: "25",
      reason: "Great event photos",
    });
    assert.equal(ok.ok, true);
    assert.equal(calls[0].table, "task_assignments");
    assert.equal((calls[0].payload as Record<string, unknown>).status, "completed");
    assert.equal(calls[1].table, "score_ledger");
    assert.equal((calls[1].payload as Record<string, unknown>).points, 25);
    assert.equal((calls[1].payload as Record<string, unknown>).source, "task");
  });

  it("validates and records manual point adjustments in score_ledger", async () => {
    const calls: RecordedCall[] = [];
    const client = {
      from: (table: string) => ({
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const bad = await awardPointsAdjustmentWithSupabase(client, {
      ambassadorId: AMB_1,
      hrUserId: HR_ID,
      points: "0",
      reason: "",
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.fieldErrors?.points);
    assert.ok(bad.fieldErrors?.reason);

    const ok = await awardPointsAdjustmentWithSupabase(client, {
      ambassadorId: AMB_1,
      hrUserId: HR_ID,
      points: "-5",
      reason: "Corrected duplicate task credit",
    });
    assert.equal(ok.ok, true);
    assert.equal(calls[0].table, "score_ledger");
    assert.equal((calls[0].payload as Record<string, unknown>).source, "adjustment");
    assert.equal((calls[0].payload as Record<string, unknown>).points, -5);
  });
});
