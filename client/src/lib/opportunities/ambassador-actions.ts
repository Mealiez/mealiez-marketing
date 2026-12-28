"use server";

import { revalidatePath } from "next/cache";
import {
  type AmbassadorActionResult,
  markNotificationReadWithSupabase,
  requireAmbassadorRole,
  saveUpiIdWithSupabase,
  startTaskAssignmentWithSupabase,
  submitTaskProofWithSupabase,
} from "./ambassador-services";
import { getAuthenticatedUser } from "./supabase-ssr";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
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
          : "Only ambassadors can perform this action.",
    };
  }
  return { ok: true as const, supabase, userId: guard.userId };
}

function revalidateTaskPaths(assignmentId: string) {
  revalidatePath("/portal/ambassador");
  revalidatePath("/portal/ambassador/tasks");
  revalidatePath(`/portal/ambassador/tasks/${assignmentId}`);
}

export async function startTaskAction(
  _prevState: AmbassadorActionResult,
  formData: FormData
): Promise<AmbassadorActionResult> {
  const auth = await getAuthorizedAmbassadorClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const assignmentId = getText(formData, "assignmentId");
  const result = await startTaskAssignmentWithSupabase(auth.supabase, {
    assignmentId,
    ambassadorId: auth.userId,
  });

  if (result.ok) {
    revalidateTaskPaths(assignmentId);
  }
  return result;
}

export async function submitTaskProofAction(
  _prevState: AmbassadorActionResult,
  formData: FormData
): Promise<AmbassadorActionResult> {
  const auth = await getAuthorizedAmbassadorClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const assignmentId = getText(formData, "assignmentId");
  const result = await submitTaskProofWithSupabase(auth.supabase, {
    assignmentId,
    ambassadorId: auth.userId,
    url: getText(formData, "url") || null,
    note: getText(formData, "note") || null,
    file: null,
  });

  if (result.ok) {
    revalidateTaskPaths(assignmentId);
  }
  return result;
}

export async function saveUpiIdAction(
  _prevState: AmbassadorActionResult,
  formData: FormData
): Promise<AmbassadorActionResult> {
  const auth = await getAuthorizedAmbassadorClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await saveUpiIdWithSupabase(auth.supabase, {
    ambassadorId: auth.userId,
    upiId: getText(formData, "upiId"),
  });

  if (result.ok) {
    revalidatePath("/portal/ambassador");
    revalidatePath("/portal/ambassador/settings");
    revalidatePath("/portal/ambassador/earnings");
  }
  return result;
}

export async function markNotificationReadAction(
  formData: FormData
): Promise<void> {
  const auth = await getAuthorizedAmbassadorClient();
  if (!auth.ok) return;

  const notificationId = getText(formData, "notificationId");
  const result = await markNotificationReadWithSupabase(auth.supabase, {
    notificationId,
    userId: auth.userId,
  });

  if (result.ok) {
    revalidatePath("/portal/ambassador");
  }
}
