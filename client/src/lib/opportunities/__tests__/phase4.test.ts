import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatPaiseToInr,
  hasValidProofSignature,
  isValidProofUrl,
  isValidUpiId,
  markNotificationReadWithSupabase,
  requireAmbassadorRole,
  saveUpiIdWithSupabase,
  startTaskAssignmentWithSupabase,
  submitTaskProofWithSupabase,
  createSignedProofUrlWithSupabase,
  validateProofFileMeta,
} from "../ambassador-services";

const AMB_ID = "11111111-1111-1111-1111-111111111111";
const ASSIGN_ID = "22222222-2222-2222-2222-222222222222";
const TASK_ID = "33333333-3333-3333-3333-333333333333";

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

interface RecordedCall {
  op: string;
  table?: string;
  bucket?: string;
  path?: string;
  paths?: string[];
  payload?: unknown;
  expiresIn?: number;
}

function createMockSupabase(config: {
  profile?: { role: string; full_name?: string } | null;
  ambassador?: { status: string } | null;
  assignment?: {
    id: string;
    task_id: string;
    status: string;
    started_at?: string | null;
  } | null;
  task?: { id: string; status: string; proof_type: string } | null;
  latestSubmissionVersion?: number | null;
  payoutAccount?: {
    ambassador_id: string;
    upi_id: string;
    verified_at: string | null;
  } | null;
  insertSubmissionError?: { code?: string; message: string } | null;
  updateError?: { message: string } | null;
  uploadError?: { message: string } | null;
  signedUrl?: string | null;
}) {
  const calls: RecordedCall[] = [];

  const mock = {
    calls,
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: async (path: string, expiresIn: number) => {
          calls.push({ op: "storage.createSignedUrl", bucket, path, expiresIn });
          return {
            data: { signedUrl: config.signedUrl ?? "https://signed.example/proof" },
            error: null,
          };
        },
        upload: async (path: string) => {
          calls.push({ op: "storage.upload", bucket, path });
          return { error: config.uploadError ?? null };
        },
        remove: async (paths: string[]) => {
          calls.push({ op: "storage.remove", bucket, paths });
          return { error: null };
        },
      }),
    },
    from: (table: string) => ({
      select: () => {
        const makeChain = () => ({
          eq: () => makeChain(),
          order: () => ({
            limit: async () => {
              calls.push({ op: "select.limit", table });
              if (table === "task_submissions") {
                return {
                  data:
                    config.latestSubmissionVersion != null
                      ? [{ version: config.latestSubmissionVersion }]
                      : [],
                  error: null,
                };
              }
              return { data: [], error: null };
            },
          }),
          maybeSingle: async () => {
            calls.push({ op: "select.maybeSingle", table });
            if (table === "profiles") {
              return { data: config.profile ?? null, error: null };
            }
            if (table === "ambassadors") {
              return { data: config.ambassador ?? null, error: null };
            }
            if (table === "task_assignments") {
              return { data: config.assignment ?? null, error: null };
            }
            if (table === "tasks") {
              return { data: config.task ?? null, error: null };
            }
            if (table === "payout_accounts") {
              return { data: config.payoutAccount ?? null, error: null };
            }
            return { data: null, error: null };
          },
        });
        return makeChain();
      },
      insert: async (payload: unknown) => {
        calls.push({ op: "insert", table, payload });
        if (table === "task_submissions" && config.insertSubmissionError) {
          return { error: config.insertSubmissionError };
        }
        return { error: null };
      },
      update: (payload: unknown) => {
        const chain = {
          eq: () => chain,
          is: async () => {
            calls.push({ op: "update.is", table, payload });
            return { error: config.updateError ?? null };
          },
          then: (
            resolve: (v: { error: { message: string } | null }) => unknown
          ) => {
            calls.push({ op: "update", table, payload });
            return Promise.resolve({ error: config.updateError ?? null }).then(
              resolve
            );
          },
        };
        return chain;
      },
    }),
  };

  return mock as unknown as SupabaseClient & { calls: RecordedCall[] };
}

describe("Phase 4 ambassador portal services", () => {
  it("enforces ambassador role guard cleanly", async () => {
    const nonAmb = createMockSupabase({ profile: { role: "applicant" } });
    assert.deepEqual(await requireAmbassadorRole(null, null), {
      allowed: false,
      reason: "unconfigured",
    });
    assert.deepEqual(await requireAmbassadorRole(nonAmb, null), {
      allowed: false,
      reason: "unauthenticated",
    });
    assert.equal(
      (await requireAmbassadorRole(nonAmb, { id: AMB_ID, email: "a@b.com" }))
        .reason,
      "forbidden"
    );

    const ambClient = createMockSupabase({
      profile: { role: "ambassador", full_name: "Asha Student" },
      ambassador: { status: "active" },
    });
    const allowed = await requireAmbassadorRole(ambClient, {
      id: AMB_ID,
      email: "asha@college.edu",
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.fullName, "Asha Student");
    assert.equal(allowed.ambassadorStatus, "active");
  });

  it("validates UPI IDs, proof URLs, proof files, and INR formatting", () => {
    assert.equal(isValidUpiId("asha.mealiez@okicici"), true);
    assert.equal(isValidUpiId("user_123-abc@upi"), true);
    assert.equal(isValidUpiId("a@upi"), false);
    assert.equal(isValidUpiId("no-at-sign"), false);
    assert.equal(isValidUpiId("user@123"), false);

    assert.equal(isValidProofUrl("https://instagram.com/p/abc"), true);
    assert.equal(isValidProofUrl("http://example.com/post"), true);
    assert.equal(isValidProofUrl("javascript:alert(1)"), false);
    assert.equal(isValidProofUrl("data:text/html,hi"), false);

    assert.equal(
      validateProofFileMeta({
        name: "proof.pdf",
        size: 1024,
        type: "application/pdf",
      }),
      null
    );
    assert.ok(
      validateProofFileMeta({
        name: "huge.pdf",
        size: 6 * 1024 * 1024,
        type: "application/pdf",
      })
    );
    assert.ok(
      validateProofFileMeta({
        name: "script.exe",
        size: 100,
        type: "application/octet-stream",
      })
    );

    assert.equal(hasValidProofSignature("pdf", PDF_BYTES), true);
    assert.equal(hasValidProofSignature("pdf", PNG_BYTES), false);
    assert.equal(hasValidProofSignature("png", PNG_BYTES), true);
    assert.equal(hasValidProofSignature("jpg", JPG_BYTES), true);
    assert.equal(hasValidProofSignature("webp", WEBP_BYTES), true);
    assert.equal(formatPaiseToInr(25050), "₹250.50");
  });

  it("creates server-side signed proof URL from task-proofs", async () => {
    const supabase = createMockSupabase({
      signedUrl: "https://storage.example/proof-token",
    });
    const empty = await createSignedProofUrlWithSupabase(supabase, null);
    assert.equal(empty.url, null);
    assert.equal(supabase.calls.length, 0);

    const signed = await createSignedProofUrlWithSupabase(
      supabase,
      `${AMB_ID}/123-proof.pdf`,
      300
    );
    assert.equal(signed.url, "https://storage.example/proof-token");
    assert.equal(supabase.calls[0].bucket, "task-proofs");
    assert.equal(supabase.calls[0].expiresIn, 300);
  });

  it("starts a not_started task and refuses completed tasks", async () => {
    const bad = createMockSupabase({});
    assert.equal(
      (
        await startTaskAssignmentWithSupabase(bad, {
          assignmentId: "bad-id",
          ambassadorId: AMB_ID,
        })
      ).ok,
      false
    );

    const locked = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "completed" },
    });
    const lockedRes = await startTaskAssignmentWithSupabase(locked, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
    });
    assert.equal(lockedRes.ok, false);
    assert.equal(lockedRes.status, 409);

    const open = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "not_started" },
    });
    const okRes = await startTaskAssignmentWithSupabase(open, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
    });
    assert.equal(okRes.ok, true);
    const update = open.calls.find((c) => c.op === "update");
    assert.equal(update?.table, "task_assignments");
    assert.equal(
      (update?.payload as Record<string, unknown>).status,
      "in_progress"
    );
  });

  it("submits link and text proofs with version increment and blocks completed or closed tasks", async () => {
    const linkClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "in_progress" },
      task: { id: TASK_ID, status: "published", proof_type: "link" },
      latestSubmissionVersion: 2,
    });
    const badLink = await submitTaskProofWithSupabase(linkClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      url: "javascript:alert(1)",
    });
    assert.equal(badLink.ok, false);
    assert.ok(badLink.fieldErrors?.url);

    const okLink = await submitTaskProofWithSupabase(linkClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      url: "https://example.com/campus-post",
      note: "Posted on Instagram",
    });
    assert.equal(okLink.ok, true);
    const insertCall = linkClient.calls.find((c) => c.op === "insert");
    assert.equal(insertCall?.table, "task_submissions");
    assert.equal((insertCall?.payload as Record<string, unknown>).version, 3);
    assert.equal(
      (insertCall?.payload as Record<string, unknown>).proof_type,
      "link"
    );

    const textClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "not_started" },
      task: { id: TASK_ID, status: "published", proof_type: "text" },
      latestSubmissionVersion: null,
    });
    const shortText = await submitTaskProofWithSupabase(textClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      note: "hi",
    });
    assert.equal(shortText.ok, false);
    assert.ok(shortText.fieldErrors?.note);

    const okText = await submitTaskProofWithSupabase(textClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      note: "Spoke with 35 hostel residents about Mealiez.",
    });
    assert.equal(okText.ok, true);

    const completedClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "completed" },
      task: { id: TASK_ID, status: "published", proof_type: "text" },
    });
    assert.equal(
      (
        await submitTaskProofWithSupabase(completedClient, {
          assignmentId: ASSIGN_ID,
          ambassadorId: AMB_ID,
          note: "Attempt after completion",
        })
      ).status,
      409
    );

    const closedClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "in_progress" },
      task: { id: TASK_ID, status: "closed", proof_type: "text" },
    });
    assert.equal(
      (
        await submitTaskProofWithSupabase(closedClient, {
          assignmentId: ASSIGN_ID,
          ambassadorId: AMB_ID,
          note: "Attempt after close",
        })
      ).status,
      409
    );
  });

  it("uploads file proof to task-proofs and cleans up on unique version race (23505)", async () => {
    const okClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "in_progress" },
      task: { id: TASK_ID, status: "published", proof_type: "file" },
      latestSubmissionVersion: 1,
    });
    const okRes = await submitTaskProofWithSupabase(okClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      file: {
        name: "Event Poster.pdf",
        size: PDF_BYTES.length,
        type: "application/pdf",
        bytes: PDF_BYTES,
      },
      note: "Poster photo PDF",
    });
    assert.equal(okRes.ok, true);
    const uploadCall = okClient.calls.find((c) => c.op === "storage.upload");
    assert.equal(uploadCall?.bucket, "task-proofs");
    assert.ok(uploadCall?.path?.startsWith(`${AMB_ID}/`));
    assert.ok(uploadCall?.path?.endsWith("event-poster.pdf"));

    const raceClient = createMockSupabase({
      assignment: { id: ASSIGN_ID, task_id: TASK_ID, status: "in_progress" },
      task: { id: TASK_ID, status: "published", proof_type: "file" },
      latestSubmissionVersion: 1,
      insertSubmissionError: { code: "23505", message: "duplicate key value" },
    });
    const raceRes = await submitTaskProofWithSupabase(raceClient, {
      assignmentId: ASSIGN_ID,
      ambassadorId: AMB_ID,
      file: {
        name: "proof.png",
        size: PNG_BYTES.length,
        type: "image/png",
        bytes: PNG_BYTES,
      },
    });
    assert.equal(raceRes.ok, false);
    assert.equal(raceRes.status, 409);
    assert.equal(
      raceClient.calls.some((c) => c.op === "storage.remove"),
      true
    );
  });

  it("saves or updates UPI ID only while unverified", async () => {
    const insertClient = createMockSupabase({ payoutAccount: null });
    const bad = await saveUpiIdWithSupabase(insertClient, {
      ambassadorId: AMB_ID,
      upiId: "bad-upi",
    });
    assert.equal(bad.ok, false);
    assert.ok(bad.fieldErrors?.upiId);

    const inserted = await saveUpiIdWithSupabase(insertClient, {
      ambassadorId: AMB_ID,
      upiId: "asha@okaxis",
    });
    assert.equal(inserted.ok, true);
    assert.equal(
      insertClient.calls.some(
        (c) => c.op === "insert" && c.table === "payout_accounts"
      ),
      true
    );

    const updateClient = createMockSupabase({
      payoutAccount: {
        ambassador_id: AMB_ID,
        upi_id: "old@upi",
        verified_at: null,
      },
    });
    const updated = await saveUpiIdWithSupabase(updateClient, {
      ambassadorId: AMB_ID,
      upiId: "new.name@okhdfcbank",
    });
    assert.equal(updated.ok, true);
    assert.equal(
      updateClient.calls.some(
        (c) => c.op === "update.is" && c.table === "payout_accounts"
      ),
      true
    );

    const lockedClient = createMockSupabase({
      payoutAccount: {
        ambassador_id: AMB_ID,
        upi_id: "verified@upi",
        verified_at: "2026-12-01T10:00:00.000Z",
      },
    });
    const locked = await saveUpiIdWithSupabase(lockedClient, {
      ambassadorId: AMB_ID,
      upiId: "other@upi",
    });
    assert.equal(locked.ok, false);
    assert.equal(locked.status, 409);
  });

  it("marks a notification as read only for valid numeric IDs", async () => {
    const client = createMockSupabase({});
    assert.equal(
      (
        await markNotificationReadWithSupabase(client, {
          notificationId: "abc",
          userId: AMB_ID,
        })
      ).ok,
      false
    );
    const ok = await markNotificationReadWithSupabase(client, {
      notificationId: 42,
      userId: AMB_ID,
    });
    assert.equal(ok.ok, true);
    assert.equal(
      client.calls.some((c) => c.op === "update" && c.table === "notifications"),
      true
    );
  });
});
