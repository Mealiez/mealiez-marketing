import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  acceptApplicationWithSupabase,
  createOpportunityWithSupabase,
  createSignedResumeUrlWithSupabase,
  rejectApplicationWithSupabase,
  requireHrRole,
  updateApplicationStageWithSupabase,
  updateOpportunityStatusWithSupabase,
  updateOpportunityWithSupabase,
} from "../hr-services";

const APP_ID = "11111111-1111-1111-1111-111111111111";
const COHORT_ID = "22222222-2222-2222-2222-222222222222";
const CAMPUS_ID = "33333333-3333-3333-3333-333333333333";
const HR_ID = "44444444-4444-4444-4444-444444444444";

interface RecordedCall {
  op: string;
  table?: string;
  name?: string;
  payload?: unknown;
  bucket?: string;
  path?: string;
  expiresIn?: number;
}

function createMockSupabase(config: {
  profile?: { role: string; full_name?: string } | null;
  application?: { id: string; status: string } | null;
  rpcError?: { message: string } | null;
  updateError?: { message: string } | null;
  signedUrl?: string | null;
  signError?: { message: string } | null;
}) {
  const calls: RecordedCall[] = [];
  const mock = {
    calls,
    rpc: async (name: string, payload: unknown) => {
      calls.push({ op: "rpc", name, payload });
      return { data: HR_ID, error: config.rpcError ?? null };
    },
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: async (path: string, expiresIn: number) => {
          calls.push({ op: "storage.createSignedUrl", bucket, path, expiresIn });
          if (config.signError) {
            return { data: null, error: config.signError };
          }
          return {
            data: { signedUrl: config.signedUrl ?? "https://signed.example/resume.pdf" },
            error: null,
          };
        },
      }),
    },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            calls.push({ op: "select.maybeSingle", table });
            if (table === "profiles") {
              return { data: config.profile ?? null, error: null };
            }
            if (table === "applications") {
              return { data: config.application ?? null, error: null };
            }
            return { data: null, error: null };
          },
        }),
      }),
      update: (payload: unknown) => ({
        eq: async () => {
          calls.push({ op: "update", table, payload });
          return { data: null, error: config.updateError ?? null };
        },
      }),
    }),
  };

  return mock as unknown as SupabaseClient & { calls: RecordedCall[] };
}

describe("Phase 3 HR portal services", () => {
  it("enforces HR role guard cleanly", async () => {
    const supabase = createMockSupabase({ profile: { role: "applicant" } });
    assert.deepEqual(await requireHrRole(null, null), {
      allowed: false,
      reason: "unconfigured",
    });
    assert.deepEqual(await requireHrRole(supabase, null), {
      allowed: false,
      reason: "unauthenticated",
    });
    assert.equal(
      (await requireHrRole(supabase, { id: "u1", email: "a@b.com" })).reason,
      "forbidden"
    );

    const hrClient = createMockSupabase({
      profile: { role: "hr", full_name: "Priya HR" },
    });
    const allowed = await requireHrRole(hrClient, {
      id: HR_ID,
      email: "hr@mealiez.in",
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.fullName, "Priya HR");
  });

  it("creates server-side signed resume URL from applicant-resumes", async () => {
    const supabase = createMockSupabase({
      signedUrl: "https://storage.example/signed-token",
    });
    const empty = await createSignedResumeUrlWithSupabase(supabase, null);
    assert.equal(empty.url, null);
    assert.equal(supabase.calls.length, 0);

    const signed = await createSignedResumeUrlWithSupabase(
      supabase,
      "user-1/123-resume.pdf",
      300
    );
    assert.equal(signed.url, "https://storage.example/signed-token");
    assert.equal(supabase.calls[0].bucket, "applicant-resumes");
    assert.equal(supabase.calls[0].expiresIn, 300);
  });

  it("accepts application through accept_application RPC only", async () => {
    const supabase = createMockSupabase({});
    const bad = await acceptApplicationWithSupabase(supabase, {
      applicationId: "not-a-uuid",
    });
    assert.equal(bad.ok, false);
    assert.equal(supabase.calls.length, 0);

    const ok = await acceptApplicationWithSupabase(supabase, {
      applicationId: APP_ID,
      cohortId: COHORT_ID,
      campusId: CAMPUS_ID,
      reason: "Strong campus plan",
    });
    assert.equal(ok.ok, true);
    assert.equal(supabase.calls[0].op, "rpc");
    assert.equal(supabase.calls[0].name, "accept_application");
    assert.deepEqual(supabase.calls[0].payload, {
      p_application: APP_ID,
      p_cohort: COHORT_ID,
      p_campus: CAMPUS_ID,
      p_reason: "Strong campus plan",
    });
  });

  it("requires a reason and decidable status to reject an application", async () => {
    const supabase = createMockSupabase({
      application: { id: APP_ID, status: "submitted" },
    });
    const noReason = await rejectApplicationWithSupabase(supabase, {
      applicationId: APP_ID,
      hrUserId: HR_ID,
      reason: "   ",
    });
    assert.equal(noReason.ok, false);
    assert.ok(noReason.fieldErrors?.reason);

    const lockedClient = createMockSupabase({
      application: { id: APP_ID, status: "accepted" },
    });
    const alreadyAccepted = await rejectApplicationWithSupabase(lockedClient, {
      applicationId: APP_ID,
      hrUserId: HR_ID,
      reason: "Mistake",
    });
    assert.equal(alreadyAccepted.ok, false);
    assert.equal(
      lockedClient.calls.some((c) => c.op === "update"),
      false
    );

    const ok = await rejectApplicationWithSupabase(supabase, {
      applicationId: APP_ID,
      hrUserId: HR_ID,
      reason: "Not enrolled in an eligible programme.",
    });
    assert.equal(ok.ok, true);
    const update = supabase.calls.find((c) => c.op === "update");
    assert.equal(update?.table, "applications");
    const payload = update?.payload as Record<string, unknown>;
    assert.equal(payload.status, "rejected");
    assert.equal(payload.decided_by, HR_ID);
    assert.equal(
      payload.decision_reason,
      "Not enrolled in an eligible programme."
    );
  });

  it("updates decidable application stage to in_review or interview", async () => {
    const supabase = createMockSupabase({
      application: { id: APP_ID, status: "submitted" },
    });
    const res = await updateApplicationStageWithSupabase(supabase, {
      applicationId: APP_ID,
      status: "interview",
      reason: "Scheduled call",
    });
    assert.equal(res.ok, true);
    const update = supabase.calls.find((c) => c.op === "update");
    assert.equal((update?.payload as Record<string, unknown>).status, "interview");
  });

  it("validates and creates opportunities, mapping duplicate slug errors", async () => {
    const calls: RecordedCall[] = [];
    const okClient = {
      from: (table: string) => ({
        insert: async (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;

    const badSlug = await createOpportunityWithSupabase(okClient, {
      hrUserId: HR_ID,
      type: "campus_ambassador",
      title: "Campus Ambassador",
      slug: "sign-up",
      status: "open",
    });
    assert.equal(badSlug.ok, false);
    assert.ok(badSlug.fieldErrors?.slug);

    const created = await createOpportunityWithSupabase(okClient, {
      hrUserId: HR_ID,
      type: "campus_ambassador",
      title: "Campus Ambassador",
      slug: "campus-ambassador",
      status: "open",
      seats: "25",
    });
    assert.equal(created.ok, true);
    assert.equal(calls[0].table, "opportunities");
    assert.equal((calls[0].payload as Record<string, unknown>).seats, 25);

    const dupClient = {
      from: () => ({
        insert: async () => ({
          error: { code: "23505", message: "duplicate key value violates unique constraint" },
        }),
      }),
    } as unknown as SupabaseClient;
    const dup = await createOpportunityWithSupabase(dupClient, {
      hrUserId: HR_ID,
      type: "internship",
      title: "Internships",
      slug: "internships",
      status: "open",
    });
    assert.equal(dup.ok, false);
    assert.ok(dup.fieldErrors?.slug);
  });

  it("updates opportunity status and details", async () => {
    const supabase = createMockSupabase({});
    const statusRes = await updateOpportunityStatusWithSupabase(supabase, {
      opportunityId: APP_ID,
      status: "open",
    });
    assert.equal(statusRes.ok, true);
    assert.equal(
      (supabase.calls.find((c) => c.op === "update")?.payload as Record<string, unknown>).status,
      "open"
    );

    const badStatus = await updateOpportunityStatusWithSupabase(supabase, {
      opportunityId: APP_ID,
      status: "archived",
    });
    assert.equal(badStatus.ok, false);

    const editRes = await updateOpportunityWithSupabase(supabase, {
      opportunityId: APP_ID,
      title: "Campus Ambassador Spring",
      seats: "50",
    });
    assert.equal(editRes.ok, true);
  });
});
