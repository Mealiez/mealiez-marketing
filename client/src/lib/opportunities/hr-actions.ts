"use server";

import { revalidatePath } from "next/cache";
import {
  type HrActionResult,
  acceptApplicationWithSupabase,
  createOpportunityWithSupabase,
  rejectApplicationWithSupabase,
  requireHrRole,
  updateApplicationStageWithSupabase,
  updateOpportunityStatusWithSupabase,
  updateOpportunityWithSupabase,
} from "./hr-services";
import { getAuthenticatedUser } from "./supabase-ssr";

function getText(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val : "";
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

function revalidateOpportunityPaths(slug?: string) {
  revalidatePath("/portal/hr");
  revalidatePath("/portal/hr/applications");
  revalidatePath("/portal/hr/opportunities");
  revalidatePath("/opportunities");
  revalidatePath("/sitemap.xml");
  if (slug) {
    revalidatePath(`/opportunities/${slug}`);
    revalidatePath(`/opportunities/${slug}/apply`);
  }
}

export async function acceptApplicationAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const applicationId = getText(formData, "applicationId");
  const result = await acceptApplicationWithSupabase(auth.supabase, {
    applicationId,
    cohortId: getText(formData, "cohortId") || null,
    campusId: getText(formData, "campusId") || null,
    reason: getText(formData, "reason") || null,
  });

  if (result.ok) {
    revalidatePath("/portal/hr");
    revalidatePath("/portal/hr/applications");
    revalidatePath(`/portal/hr/applications/${applicationId}`);
  }
  return result;
}

export async function rejectApplicationAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const applicationId = getText(formData, "applicationId");
  const result = await rejectApplicationWithSupabase(auth.supabase, {
    applicationId,
    hrUserId: auth.userId,
    reason: getText(formData, "reason"),
  });

  if (result.ok) {
    revalidatePath("/portal/hr");
    revalidatePath("/portal/hr/applications");
    revalidatePath(`/portal/hr/applications/${applicationId}`);
  }
  return result;
}

export async function updateApplicationStageAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const applicationId = getText(formData, "applicationId");
  const rawStatus = getText(formData, "status");
  if (rawStatus !== "in_review" && rawStatus !== "interview") {
    return { ok: false, error: "Invalid stage selected." };
  }

  const result = await updateApplicationStageWithSupabase(auth.supabase, {
    applicationId,
    status: rawStatus,
    reason: getText(formData, "reason") || null,
  });

  if (result.ok) {
    revalidatePath("/portal/hr");
    revalidatePath("/portal/hr/applications");
    revalidatePath(`/portal/hr/applications/${applicationId}`);
  }
  return result;
}

export async function createOpportunityAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const slug = getText(formData, "slug").trim().toLowerCase();
  const result = await createOpportunityWithSupabase(auth.supabase, {
    hrUserId: auth.userId,
    type: getText(formData, "type"),
    title: getText(formData, "title"),
    slug,
    summary: getText(formData, "summary"),
    bodyMd: getText(formData, "bodyMd"),
    status: getText(formData, "status"),
    seats: getText(formData, "seats"),
    closesAt: getText(formData, "closesAt"),
  });

  if (result.ok) {
    revalidateOpportunityPaths(slug);
  }
  return result;
}

export async function updateOpportunityStatusAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await updateOpportunityStatusWithSupabase(auth.supabase, {
    opportunityId: getText(formData, "opportunityId"),
    status: getText(formData, "status"),
  });

  if (result.ok) {
    revalidateOpportunityPaths(getText(formData, "slug") || undefined);
  }
  return result;
}

export async function updateOpportunityAction(
  _prevState: HrActionResult,
  formData: FormData
): Promise<HrActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await updateOpportunityWithSupabase(auth.supabase, {
    opportunityId: getText(formData, "opportunityId"),
    title: getText(formData, "title"),
    summary: getText(formData, "summary"),
    bodyMd: getText(formData, "bodyMd"),
    seats: getText(formData, "seats"),
    closesAt: getText(formData, "closesAt"),
  });

  if (result.ok) {
    revalidateOpportunityPaths(getText(formData, "slug") || undefined);
  }
  return result;
}
