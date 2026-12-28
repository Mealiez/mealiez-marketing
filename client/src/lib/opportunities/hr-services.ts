import type { SupabaseClient } from "@supabase/supabase-js";
import { APPLICANT_RESUMES_BUCKET } from "./apply-services";
import { isValidOpportunitySlug } from "./validation";

export const OPPORTUNITY_STATUSES = ["draft", "open", "closed"] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];
export const OPPORTUNITY_TYPES = ["campus_ambassador", "internship"] as const;
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];

export const APPLICATION_STATUSES = [
  "submitted",
  "in_review",
  "interview",
  "accepted",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const DECIDABLE_STATUSES: readonly ApplicationStatus[] = [
  "submitted",
  "in_review",
  "interview",
];

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface HrActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface HrGuardResult {
  allowed: boolean;
  reason?: "unconfigured" | "unauthenticated" | "forbidden";
  userId?: string;
  email?: string;
  fullName?: string;
}

export async function requireHrRole(
  supabase: SupabaseClient | null,
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null
): Promise<HrGuardResult> {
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

  if (error || !profile || profile.role !== "hr") {
    return {
      allowed: false,
      reason: "forbidden",
      userId: user.id,
      email: user.email,
    };
  }

  return {
    allowed: true,
    userId: user.id,
    email: user.email,
    fullName: typeof profile.full_name === "string" ? profile.full_name : "",
  };
}

export async function createSignedResumeUrlWithSupabase(
  supabase: SupabaseClient,
  resumePath: string | null | undefined,
  expiresInSeconds = 300
): Promise<{ url: string | null; error: string | null }> {
  if (!resumePath || typeof resumePath !== "string" || !resumePath.trim()) {
    return { url: null, error: null };
  }

  const { data, error } = await supabase.storage
    .from(APPLICANT_RESUMES_BUCKET)
    .createSignedUrl(resumePath.trim(), expiresInSeconds);

  if (error || !data?.signedUrl) {
    return { url: null, error: "Could not generate a resume download link." };
  }

  return { url: data.signedUrl, error: null };
}

export async function acceptApplicationWithSupabase(
  supabase: SupabaseClient,
  input: {
    applicationId: string;
    cohortId?: string | null;
    campusId?: string | null;
    reason?: string | null;
  }
): Promise<HrActionResult> {
  if (!UUID_REGEX.test(input.applicationId)) {
    return { ok: false, error: "Invalid application ID." };
  }

  const cohortId = input.cohortId?.trim() || null;
  const campusId = input.campusId?.trim() || null;
  const reason = input.reason?.trim() || null;

  if (cohortId && !UUID_REGEX.test(cohortId)) {
    return {
      ok: false,
      fieldErrors: { cohortId: "Select a valid cohort." },
      error: "Select a valid cohort.",
    };
  }
  if (campusId && !UUID_REGEX.test(campusId)) {
    return {
      ok: false,
      fieldErrors: { campusId: "Select a valid campus." },
      error: "Select a valid campus.",
    };
  }

  const { error } = await supabase.rpc("accept_application", {
    p_application: input.applicationId,
    p_cohort: cohortId,
    p_campus: campusId,
    p_reason: reason,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not accept this application.",
    };
  }

  return {
    ok: true,
    message:
      "Application accepted. The applicant is now marked as an ambassador.",
  };
}

export async function rejectApplicationWithSupabase(
  supabase: SupabaseClient,
  input: {
    applicationId: string;
    hrUserId: string;
    reason: string;
  }
): Promise<HrActionResult> {
  if (!UUID_REGEX.test(input.applicationId)) {
    return { ok: false, error: "Invalid application ID." };
  }

  const reason = input.reason.trim();
  if (!reason) {
    return {
      ok: false,
      fieldErrors: { reason: "Enter a reason before rejecting." },
      error: "A reason is required to reject an application.",
    };
  }
  if (reason.length > 500) {
    return {
      ok: false,
      fieldErrors: { reason: "Keep the reason within 500 characters." },
      error: "Keep the reason within 500 characters.",
    };
  }

  const { data: current, error: readError } = await supabase
    .from("applications")
    .select("id, status")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (readError || !current) {
    return { ok: false, error: "Application not found." };
  }

  if (!DECIDABLE_STATUSES.includes(current.status as ApplicationStatus)) {
    return {
      ok: false,
      error: `Application is already ${String(current.status).replace("_", " ")}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("applications")
    .update({
      status: "rejected",
      decided_by: input.hrUserId,
      decided_at: nowIso,
      decision_reason: reason,
      updated_at: nowIso,
    })
    .eq("id", input.applicationId);

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not reject this application.",
    };
  }

  return { ok: true, message: "Application rejected and logged." };
}

export async function updateApplicationStageWithSupabase(
  supabase: SupabaseClient,
  input: {
    applicationId: string;
    status: "in_review" | "interview";
    reason?: string | null;
  }
): Promise<HrActionResult> {
  if (!UUID_REGEX.test(input.applicationId)) {
    return { ok: false, error: "Invalid application ID." };
  }

  if (input.status !== "in_review" && input.status !== "interview") {
    return { ok: false, error: "Invalid stage selected." };
  }

  const { data: current, error: readError } = await supabase
    .from("applications")
    .select("id, status")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (readError || !current) {
    return { ok: false, error: "Application not found." };
  }

  if (!DECIDABLE_STATUSES.includes(current.status as ApplicationStatus)) {
    return {
      ok: false,
      error: `Cannot change stage once application is ${String(current.status).replace("_", " ")}.`,
    };
  }

  const reason = input.reason?.trim() || null;
  const { error: updateError } = await supabase
    .from("applications")
    .update({
      status: input.status,
      decision_reason: reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.applicationId);

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not update status.",
    };
  }

  return {
    ok: true,
    message: `Status updated to ${input.status.replace("_", " ")}.`,
  };
}

export async function createOpportunityWithSupabase(
  supabase: SupabaseClient,
  input: {
    hrUserId: string;
    type: string;
    title: string;
    slug: string;
    summary?: string | null;
    bodyMd?: string | null;
    status: string;
    seats?: string | number | null;
    closesAt?: string | null;
  }
): Promise<HrActionResult> {
  const fieldErrors: Record<string, string> = {};
  const title = input.title.trim();
  const slug = input.slug.trim().toLowerCase();

  if (!title || title.length < 3) {
    fieldErrors.title = "Enter a title (at least 3 characters).";
  } else if (title.length > 140) {
    fieldErrors.title = "Title must be 140 characters or fewer.";
  }

  if (!isValidOpportunitySlug(slug)) {
    fieldErrors.slug =
      "Use lowercase letters, numbers, and hyphens only (not apply, sign-in, or sign-up).";
  }

  if (!(OPPORTUNITY_TYPES as readonly string[]).includes(input.type)) {
    fieldErrors.type = "Select Campus Ambassador or Internship.";
  }

  if (!(OPPORTUNITY_STATUSES as readonly string[]).includes(input.status)) {
    fieldErrors.status = "Select draft, open, or closed.";
  }

  let seats: number | null = null;
  if (input.seats !== null && input.seats !== undefined && String(input.seats).trim() !== "") {
    const parsedSeats = Number(input.seats);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      fieldErrors.seats = "Seats must be a whole number (0 or higher).";
    } else {
      seats = parsedSeats;
    }
  }

  let closesAt: string | null = null;
  if (input.closesAt && input.closesAt.trim() !== "") {
    const parsedDate = new Date(input.closesAt);
    if (Number.isNaN(parsedDate.getTime())) {
      fieldErrors.closesAt = "Enter a valid closing date.";
    } else {
      closesAt = parsedDate.toISOString();
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase.from("opportunities").insert({
    type: input.type,
    title,
    slug,
    summary: input.summary?.trim() || null,
    body_md: input.bodyMd?.trim() || null,
    status: input.status,
    seats,
    closes_at: closesAt,
    created_by: input.hrUserId,
    updated_at: nowIso,
  });

  if (error) {
    const code = (error as { code?: string }).code;
    const msg = (error.message || "").toLowerCase();
    if (
      code === "23505" ||
      msg.includes("duplicate key") ||
      msg.includes("unique constraint")
    ) {
      return {
        ok: false,
        fieldErrors: { slug: "An opportunity with this slug already exists." },
        error: "An opportunity with this slug already exists.",
      };
    }
    return {
      ok: false,
      error: error.message || "Could not create this opportunity.",
    };
  }

  return {
    ok: true,
    message:
      input.status === "open"
        ? "Opportunity created and opened for applications."
        : `Opportunity saved as ${input.status}.`,
  };
}

export async function updateOpportunityStatusWithSupabase(
  supabase: SupabaseClient,
  input: { opportunityId: string; status: string }
): Promise<HrActionResult> {
  if (!UUID_REGEX.test(input.opportunityId)) {
    return { ok: false, error: "Invalid opportunity ID." };
  }
  if (!(OPPORTUNITY_STATUSES as readonly string[]).includes(input.status)) {
    return { ok: false, error: "Invalid status selected." };
  }

  const { error } = await supabase
    .from("opportunities")
    .update({
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.opportunityId);

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not update opportunity status.",
    };
  }

  return {
    ok: true,
    message:
      input.status === "open"
        ? "Applications are now open."
        : input.status === "closed"
          ? "Applications are now closed."
          : "Moved to draft.",
  };
}

export async function updateOpportunityWithSupabase(
  supabase: SupabaseClient,
  input: {
    opportunityId: string;
    title: string;
    summary?: string | null;
    bodyMd?: string | null;
    seats?: string | number | null;
    closesAt?: string | null;
  }
): Promise<HrActionResult> {
  if (!UUID_REGEX.test(input.opportunityId)) {
    return { ok: false, error: "Invalid opportunity ID." };
  }

  const fieldErrors: Record<string, string> = {};
  const title = input.title.trim();
  if (!title || title.length < 3) {
    fieldErrors.title = "Enter a title (at least 3 characters).";
  } else if (title.length > 140) {
    fieldErrors.title = "Title must be 140 characters or fewer.";
  }

  let seats: number | null = null;
  if (input.seats !== null && input.seats !== undefined && String(input.seats).trim() !== "") {
    const parsedSeats = Number(input.seats);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      fieldErrors.seats = "Seats must be a whole number (0 or higher).";
    } else {
      seats = parsedSeats;
    }
  }

  let closesAt: string | null = null;
  if (input.closesAt && input.closesAt.trim() !== "") {
    const parsedDate = new Date(input.closesAt);
    if (Number.isNaN(parsedDate.getTime())) {
      fieldErrors.closesAt = "Enter a valid closing date.";
    } else {
      closesAt = parsedDate.toISOString();
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { error } = await supabase
    .from("opportunities")
    .update({
      title,
      summary: input.summary?.trim() || null,
      body_md: input.bodyMd?.trim() || null,
      seats,
      closes_at: closesAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.opportunityId);

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not update opportunity details.",
    };
  }

  return { ok: true, message: "Opportunity details updated." };
}
