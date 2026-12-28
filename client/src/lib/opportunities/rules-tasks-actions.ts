"use server";

import { revalidatePath } from "next/cache";
import { requireHrRole } from "./hr-services";
import {
  type RulesTasksActionResult,
  approveRewardRuleWithSupabase,
  assignTaskWithSupabase,
  awardPointsAdjustmentWithSupabase,
  completeTaskAssignmentWithSupabase,
  createRewardRuleWithSupabase,
  createTaskWithSupabase,
  updateTaskWithSupabase,
} from "./rules-tasks-services";
import { getAuthenticatedUser } from "./supabase-ssr";

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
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

function revalidateRulePaths() {
  revalidatePath("/portal/hr");
  revalidatePath("/portal/hr/rules");
  revalidatePath("/portal/ambassador");
  revalidatePath("/portal/ambassador/earnings");
}

function revalidateTaskPaths(assignmentId?: string) {
  revalidatePath("/portal/hr");
  revalidatePath("/portal/hr/tasks");
  revalidatePath("/portal/ambassador");
  revalidatePath("/portal/ambassador/tasks");
  revalidatePath("/portal/ambassador/earnings");
  if (assignmentId) {
    revalidatePath(`/portal/ambassador/tasks/${assignmentId}`);
  }
}

export async function createRewardRuleAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await createRewardRuleWithSupabase(auth.supabase, {
    hrUserId: auth.userId,
    coinsPerPoint: getText(formData, "coinsPerPoint"),
    moneyPerCoinPaise: getText(formData, "moneyPerCoinPaise"),
    minCoinsToRequest: getText(formData, "minCoinsToRequest"),
    maxCoinsPerRequest: getText(formData, "maxCoinsPerRequest"),
    cooldownDays: getText(formData, "cooldownDays"),
    effectiveFrom: getText(formData, "effectiveFrom"),
  });

  if (result.ok) {
    revalidateRulePaths();
  }
  return result;
}

export async function approveRewardRuleAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await approveRewardRuleWithSupabase(auth.supabase, {
    ruleId: getText(formData, "ruleId"),
  });

  if (result.ok) {
    revalidateRulePaths();
  }
  return result;
}

export async function createTaskAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await createTaskWithSupabase(auth.supabase, {
    hrUserId: auth.userId,
    title: getText(formData, "title"),
    instructions: getText(formData, "instructions"),
    type: getText(formData, "type"),
    points: getText(formData, "points"),
    startsAt: getText(formData, "startsAt"),
    dueAt: getText(formData, "dueAt"),
    proofType: getText(formData, "proofType"),
    status: getText(formData, "status"),
  });

  if (result.ok) {
    revalidateTaskPaths();
  }
  return result;
}

export async function updateTaskAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await updateTaskWithSupabase(auth.supabase, {
    taskId: getText(formData, "taskId"),
    points: getText(formData, "points"),
    startsAt: getText(formData, "startsAt"),
    dueAt: getText(formData, "dueAt"),
    status: getText(formData, "status"),
  });

  if (result.ok) {
    revalidateTaskPaths();
  }
  return result;
}

export async function assignTaskAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await assignTaskWithSupabase(auth.supabase, {
    taskId: getText(formData, "taskId"),
    target: getText(formData, "target"),
  });

  if (result.ok) {
    revalidateTaskPaths();
  }
  return result;
}

export async function completeTaskAssignmentAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const assignmentId = getText(formData, "assignmentId");
  const result = await completeTaskAssignmentWithSupabase(auth.supabase, {
    assignmentId,
    hrUserId: auth.userId,
    points: getText(formData, "points"),
    reason: getText(formData, "reason"),
  });

  if (result.ok) {
    revalidateTaskPaths(assignmentId);
  }
  return result;
}

export async function awardPointsAdjustmentAction(
  _prevState: RulesTasksActionResult,
  formData: FormData
): Promise<RulesTasksActionResult> {
  const auth = await getAuthorizedHrClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const result = await awardPointsAdjustmentWithSupabase(auth.supabase, {
    ambassadorId: getText(formData, "ambassadorId"),
    hrUserId: auth.userId,
    points: getText(formData, "points"),
    reason: getText(formData, "reason"),
  });

  if (result.ok) {
    revalidateRulePaths();
  }
  return result;
}
