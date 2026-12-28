import type { SupabaseClient } from "@supabase/supabase-js";
import { hasValidResumeSignature } from "./validation";

export const TASK_PROOFS_BUCKET = "task-proofs";
export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PROOF_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "png",
  "jpg",
  "jpeg",
  "webp",
] as const;

export type ProofExtension = (typeof ALLOWED_PROOF_EXTENSIONS)[number];

export const ASSIGNMENT_STATUSES = [
  "not_started",
  "in_progress",
  "submitted",
  "completed",
] as const;

export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export type ProofType = "link" | "file" | "text";

export const UPI_ID_REGEX = /^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const PROOF_NOTE_MAX_LENGTH = 2000;
export const PROOF_URL_MAX_LENGTH = 1000;

const ALLOWED_PROOF_MIME_BY_EXT: Record<ProofExtension, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  webp: ["image/webp"],
};

export interface AmbassadorActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  status?: number;
}

export interface AmbassadorGuardResult {
  allowed: boolean;
  reason?: "unconfigured" | "unauthenticated" | "forbidden";
  userId?: string;
  email?: string;
  fullName?: string;
  ambassadorStatus?: string;
}

export function isValidUpiId(raw: string): boolean {
  return UPI_ID_REGEX.test(raw.trim());
}

export function isValidProofUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > PROOF_URL_MAX_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getProofExtension(fileName: string): ProofExtension | null {
  const parts = fileName.trim().toLowerCase().split(".");
  if (parts.length < 2) return null;
  const ext = parts.pop() || "";
  return (ALLOWED_PROOF_EXTENSIONS as readonly string[]).includes(ext)
    ? (ext as ProofExtension)
    : null;
}

export function validateProofFileMeta(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  const ext = getProofExtension(file.name);
  if (!ext) {
    return "Upload a PDF, DOC, DOCX, PNG, JPG, JPEG, or WEBP file.";
  }
  if (file.size <= 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_PROOF_BYTES) {
    return "Proof file must be 5 MB or less.";
  }
  if (
    file.type &&
    !ALLOWED_PROOF_MIME_BY_EXT[ext].includes(file.type.toLowerCase())
  ) {
    return "Upload a valid PDF, DOC, DOCX, PNG, JPG, JPEG, or WEBP file.";
  }
  return null;
}

export function hasValidProofSignature(
  ext: ProofExtension,
  bytes: Uint8Array
): boolean {
  if (ext === "pdf" || ext === "doc" || ext === "docx") {
    return hasValidResumeSignature(ext, bytes);
  }
  if (ext === "png") {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (ext === "jpg" || ext === "jpeg") {
    // FF D8 FF
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  // webp: "RIFF"...."WEBP"
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

export function buildSafeProofFileName(originalName: string): string {
  const ext = getProofExtension(originalName) ?? "pdf";
  const dotIndex = originalName.lastIndexOf(".");
  const rawBase = dotIndex >= 0 ? originalName.slice(0, dotIndex) : originalName;
  const safeBase = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safeBase || "proof"}.${ext}`;
}

export function formatPaiseToInr(paise: number): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe / 100);
}

export async function requireAmbassadorRole(
  supabase: SupabaseClient | null,
  user: { id: string; email?: string } | null
): Promise<AmbassadorGuardResult> {
  if (!supabase) {
    return { allowed: false, reason: "unconfigured" };
  }
  if (!user) {
    return { allowed: false, reason: "unauthenticated" };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile || profile.role !== "ambassador") {
    return {
      allowed: false,
      reason: "forbidden",
      userId: user.id,
      email: user.email,
    };
  }

  const { data: ambassador } = await supabase
    .from("ambassadors")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();

  return {
    allowed: true,
    userId: user.id,
    email: user.email,
    fullName: typeof profile.full_name === "string" ? profile.full_name : "",
    ambassadorStatus:
      typeof ambassador?.status === "string" ? ambassador.status : undefined,
  };
}

export async function createSignedProofUrlWithSupabase(
  supabase: SupabaseClient,
  filePath: string | null | undefined,
  expiresInSeconds = 300
): Promise<{ url: string | null; error: string | null }> {
  if (!filePath || typeof filePath !== "string" || !filePath.trim()) {
    return { url: null, error: null };
  }

  const { data, error } = await supabase.storage
    .from(TASK_PROOFS_BUCKET)
    .createSignedUrl(filePath.trim(), expiresInSeconds);

  if (error || !data?.signedUrl) {
    return { url: null, error: "Could not generate a proof download link." };
  }

  return { url: data.signedUrl, error: null };
}

export async function startTaskAssignmentWithSupabase(
  supabase: SupabaseClient,
  input: { assignmentId: string; ambassadorId: string }
): Promise<AmbassadorActionResult> {
  if (!UUID_REGEX.test(input.assignmentId)) {
    return { ok: false, error: "Invalid task assignment ID.", status: 400 };
  }

  const { data: assignment, error: readError } = await supabase
    .from("task_assignments")
    .select("id, status, started_at")
    .eq("id", input.assignmentId)
    .eq("ambassador_id", input.ambassadorId)
    .maybeSingle();

  if (readError || !assignment) {
    return { ok: false, error: "Task assignment not found.", status: 404 };
  }

  if (assignment.status === "completed") {
    return {
      ok: false,
      error: "This task is completed and locked.",
      status: 409,
    };
  }

  if (assignment.status !== "not_started") {
    return { ok: true, message: "Task is already started." };
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("task_assignments")
    .update({
      status: "in_progress",
      started_at: assignment.started_at || nowIso,
    })
    .eq("id", input.assignmentId)
    .eq("ambassador_id", input.ambassadorId);

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not start this task.",
      status: 500,
    };
  }

  return { ok: true, message: "Task marked as in progress." };
}

export interface ProofFileInput {
  name: string;
  size: number;
  type: string;
  bytes: Uint8Array;
}

export async function submitTaskProofWithSupabase(
  supabase: SupabaseClient,
  input: {
    assignmentId: string;
    ambassadorId: string;
    url?: string | null;
    note?: string | null;
    file?: ProofFileInput | null;
  }
): Promise<AmbassadorActionResult> {
  if (!UUID_REGEX.test(input.assignmentId)) {
    return { ok: false, error: "Invalid task assignment ID.", status: 400 };
  }

  const { data: assignment, error: assignmentError } = await supabase
    .from("task_assignments")
    .select("id, task_id, status, started_at")
    .eq("id", input.assignmentId)
    .eq("ambassador_id", input.ambassadorId)
    .maybeSingle();

  if (assignmentError || !assignment) {
    return { ok: false, error: "Task assignment not found.", status: 404 };
  }

  if (assignment.status === "completed") {
    return {
      ok: false,
      error: "This task is completed and locked. You cannot submit again.",
      status: 409,
    };
  }

  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select("id, status, proof_type")
    .eq("id", assignment.task_id)
    .maybeSingle();

  if (taskError || !task) {
    return { ok: false, error: "Task details not found.", status: 404 };
  }

  if (task.status !== "published") {
    return {
      ok: false,
      error: "This task is not open for submissions.",
      status: 409,
    };
  }

  const proofType = task.proof_type as ProofType;
  const trimmedNote = (input.note ?? "").trim();
  const trimmedUrl = (input.url ?? "").trim();

  if (proofType === "link") {
    if (!isValidProofUrl(trimmedUrl)) {
      return {
        ok: false,
        fieldErrors: { url: "Enter a valid http:// or https:// link." },
        error: "Enter a valid proof link.",
        status: 400,
      };
    }
    if (trimmedNote.length > PROOF_NOTE_MAX_LENGTH) {
      return {
        ok: false,
        fieldErrors: {
          note: `Keep your note within ${PROOF_NOTE_MAX_LENGTH} characters.`,
        },
        error: "Note is too long.",
        status: 400,
      };
    }
  } else if (proofType === "text") {
    if (trimmedNote.length < 5) {
      return {
        ok: false,
        fieldErrors: { note: "Write at least 5 characters of proof." },
        error: "Enter your proof summary before submitting.",
        status: 400,
      };
    }
    if (trimmedNote.length > PROOF_NOTE_MAX_LENGTH) {
      return {
        ok: false,
        fieldErrors: {
          note: `Keep your proof within ${PROOF_NOTE_MAX_LENGTH} characters.`,
        },
        error: "Proof text is too long.",
        status: 400,
      };
    }
  } else if (proofType === "file") {
    if (!input.file) {
      return {
        ok: false,
        fieldErrors: { file: "Select a proof file to upload." },
        error: "Select a proof file to upload.",
        status: 400,
      };
    }
    const metaError = validateProofFileMeta(input.file);
    if (metaError) {
      return {
        ok: false,
        fieldErrors: { file: metaError },
        error: metaError,
        status: 400,
      };
    }
    const ext = getProofExtension(input.file.name);
    if (!ext || !hasValidProofSignature(ext, input.file.bytes)) {
      return {
        ok: false,
        fieldErrors: {
          file: "File contents do not match the selected document or image format.",
        },
        error: "Invalid proof file contents.",
        status: 400,
      };
    }
    if (trimmedNote.length > PROOF_NOTE_MAX_LENGTH) {
      return {
        ok: false,
        fieldErrors: {
          note: `Keep your note within ${PROOF_NOTE_MAX_LENGTH} characters.`,
        },
        error: "Note is too long.",
        status: 400,
      };
    }
  } else {
    return { ok: false, error: "Unsupported proof type.", status: 400 };
  }

  let uploadedPath: string | null = null;
  if (proofType === "file" && input.file) {
    const safeName = buildSafeProofFileName(input.file.name);
    uploadedPath = `${input.ambassadorId}/${Date.now()}-${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from(TASK_PROOFS_BUCKET)
      .upload(uploadedPath, input.file.bytes, {
        contentType: input.file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      return {
        ok: false,
        error: "Could not upload your proof file. Please try again.",
        status: 500,
      };
    }
  }

  const { data: latestRows, error: versionError } = await supabase
    .from("task_submissions")
    .select("version")
    .eq("assignment_id", input.assignmentId)
    .order("version", { ascending: false })
    .limit(1);

  if (versionError) {
    if (uploadedPath) {
      await supabase.storage.from(TASK_PROOFS_BUCKET).remove([uploadedPath]);
    }
    return {
      ok: false,
      error: "Could not prepare your submission. Please try again.",
      status: 500,
    };
  }

  const latestVersion =
    latestRows && latestRows.length > 0 && typeof latestRows[0].version === "number"
      ? latestRows[0].version
      : 0;
  const nextVersion = latestVersion + 1;

  const { error: insertError } = await supabase
    .from("task_submissions")
    .insert({
      assignment_id: input.assignmentId,
      version: nextVersion,
      proof_type: proofType,
      url: proofType === "link" ? trimmedUrl : null,
      file_path: proofType === "file" ? uploadedPath : null,
      note: trimmedNote || null,
    });

  if (insertError) {
    if (uploadedPath) {
      await supabase.storage.from(TASK_PROOFS_BUCKET).remove([uploadedPath]);
    }
    const code = (insertError as { code?: string }).code;
    const msg = (insertError.message || "").toLowerCase();
    if (
      code === "23505" ||
      msg.includes("duplicate key") ||
      msg.includes("unique constraint")
    ) {
      return {
        ok: false,
        error: "Another submission was saved at the same time. Please retry.",
        status: 409,
      };
    }
    return {
      ok: false,
      error: insertError.message || "Could not save your submission.",
      status: 500,
    };
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("task_assignments")
    .update({
      status: "submitted",
      started_at: assignment.started_at || nowIso,
      submitted_at: nowIso,
    })
    .eq("id", input.assignmentId)
    .eq("ambassador_id", input.ambassadorId);

  if (updateError) {
    return {
      ok: false,
      error: "Proof saved, but task status could not be updated. Refresh and retry.",
      status: 500,
    };
  }

  return {
    ok: true,
    message: `Proof submitted (version ${nextVersion}). Waiting for HR review.`,
    status: 201,
  };
}

export async function saveUpiIdWithSupabase(
  supabase: SupabaseClient,
  input: { ambassadorId: string; upiId: string }
): Promise<AmbassadorActionResult> {
  const upiId = input.upiId.trim();
  if (!upiId) {
    return {
      ok: false,
      fieldErrors: { upiId: "Enter your UPI ID." },
      error: "Enter your UPI ID.",
      status: 400,
    };
  }
  if (!isValidUpiId(upiId)) {
    return {
      ok: false,
      fieldErrors: {
        upiId: "Enter a valid UPI ID (for example name@upi).",
      },
      error: "Enter a valid UPI ID.",
      status: 400,
    };
  }

  const { data: existing, error: readError } = await supabase
    .from("payout_accounts")
    .select("ambassador_id, upi_id, verified_at")
    .eq("ambassador_id", input.ambassadorId)
    .maybeSingle();

  if (readError) {
    return {
      ok: false,
      error: "Could not read your payout settings.",
      status: 500,
    };
  }

  if (existing && existing.verified_at) {
    return {
      ok: false,
      error:
        "Your UPI ID is already verified and cannot be edited here. Contact HR to request a change.",
      status: 409,
    };
  }

  const nowIso = new Date().toISOString();
  if (existing) {
    const { error: updateError } = await supabase
      .from("payout_accounts")
      .update({
        upi_id: upiId,
        updated_at: nowIso,
      })
      .eq("ambassador_id", input.ambassadorId)
      .is("verified_at", null);

    if (updateError) {
      return {
        ok: false,
        error: updateError.message || "Could not update your UPI ID.",
        status: 500,
      };
    }

    return {
      ok: true,
      message: "UPI ID updated. Waiting for HR to verify.",
      status: 200,
    };
  }

  const { error: insertError } = await supabase
    .from("payout_accounts")
    .insert({
      ambassador_id: input.ambassadorId,
      upi_id: upiId,
      updated_at: nowIso,
    });

  if (insertError) {
    return {
      ok: false,
      error: insertError.message || "Could not save your UPI ID.",
      status: 500,
    };
  }

  return {
    ok: true,
    message: "UPI ID saved. Waiting for HR to verify.",
    status: 201,
  };
}

export async function markNotificationReadWithSupabase(
  supabase: SupabaseClient,
  input: { notificationId: string | number; userId: string }
): Promise<AmbassadorActionResult> {
  const id = Number(input.notificationId);
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "Invalid notification ID.", status: 400 };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", input.userId);

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not mark notification as read.",
      status: 500,
    };
  }

  return { ok: true };
}
