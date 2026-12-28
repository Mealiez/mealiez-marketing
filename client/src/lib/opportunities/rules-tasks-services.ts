import type { SupabaseClient } from "@supabase/supabase-js";
import { UUID_REGEX, type ProofType } from "./ambassador-services";

export const TASK_STATUSES = ["draft", "published", "closed"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PROOF_TYPES = ["link", "file", "text"] as const;

export interface RulesTasksActionResult {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

function parseOptionalIsoDate(raw: string | null | undefined): {
  value: string | null;
  valid: boolean;
} {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { value: null, valid: true };
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return { value: null, valid: false };
  return { value: parsed.toISOString(), valid: true };
}

function parseNonNegativeInt(
  raw: string | number | null | undefined
): { value: number | null; valid: boolean } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { value: null, valid: false };
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) return { value: null, valid: false };
  return { value: num, valid: true };
}

/**
 * Inserts a new versioned reward_rules row (never updates an existing rule).
 * A second HR user must approve it via approve_reward_rule before it goes live.
 */
export async function createRewardRuleWithSupabase(
  supabase: SupabaseClient,
  input: {
    hrUserId: string;
    coinsPerPoint: string | number;
    moneyPerCoinPaise: string | number;
    minCoinsToRequest: string | number;
    maxCoinsPerRequest?: string | number | null;
    cooldownDays: string | number;
    effectiveFrom?: string | null;
  }
): Promise<RulesTasksActionResult> {
  const fieldErrors: Record<string, string> = {};

  const coinsPerPoint = Number(input.coinsPerPoint);
  if (
    String(input.coinsPerPoint).trim() === "" ||
    !Number.isFinite(coinsPerPoint) ||
    coinsPerPoint < 0
  ) {
    fieldErrors.coinsPerPoint = "Enter a number (0 or higher).";
  }

  const moneyParsed = parseNonNegativeInt(input.moneyPerCoinPaise);
  if (!moneyParsed.valid || moneyParsed.value === null) {
    fieldErrors.moneyPerCoinPaise = "Enter whole paise (0 or higher).";
  }

  const minCoinsParsed = parseNonNegativeInt(input.minCoinsToRequest);
  if (!minCoinsParsed.valid || minCoinsParsed.value === null) {
    fieldErrors.minCoinsToRequest = "Enter a whole number (0 or higher).";
  }

  let maxCoins: number | null = null;
  const rawMax =
    input.maxCoinsPerRequest !== null && input.maxCoinsPerRequest !== undefined
      ? String(input.maxCoinsPerRequest).trim()
      : "";
  if (rawMax !== "") {
    const parsedMax = Number(rawMax);
    if (!Number.isInteger(parsedMax) || parsedMax <= 0) {
      fieldErrors.maxCoinsPerRequest =
        "Enter a positive whole number or leave blank.";
    } else if (
      minCoinsParsed.valid &&
      minCoinsParsed.value !== null &&
      parsedMax < minCoinsParsed.value
    ) {
      fieldErrors.maxCoinsPerRequest =
        "Maximum coins must be at least the minimum coins.";
    } else {
      maxCoins = parsedMax;
    }
  }

  const cooldownParsed = parseNonNegativeInt(input.cooldownDays);
  if (!cooldownParsed.valid || cooldownParsed.value === null) {
    fieldErrors.cooldownDays = "Enter whole days (0 or higher).";
  }

  const effectiveParsed = parseOptionalIsoDate(input.effectiveFrom);
  if (!effectiveParsed.valid) {
    fieldErrors.effectiveFrom = "Enter a valid date and time.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { error } = await supabase.from("reward_rules").insert({
    coins_per_point: coinsPerPoint,
    money_per_coin_paise: moneyParsed.value,
    min_coins_to_request: minCoinsParsed.value,
    max_coins_per_request: maxCoins,
    cooldown_days: cooldownParsed.value,
    effective_from: effectiveParsed.value ?? new Date().toISOString(),
    created_by: input.hrUserId,
    approved_by: null,
    approved_at: null,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not create reward rule.",
    };
  }

  return {
    ok: true,
    message:
      "Reward rule created as pending. A second HR user must approve it before it goes live.",
  };
}

/**
 * Calls approve_reward_rule(p_rule) RPC. The SQL enforces that a second HR user approves.
 */
export async function approveRewardRuleWithSupabase(
  supabase: SupabaseClient,
  input: { ruleId: string }
): Promise<RulesTasksActionResult> {
  const ruleId = input.ruleId.trim();
  if (!UUID_REGEX.test(ruleId)) {
    return { ok: false, error: "Invalid rule ID." };
  }

  const { error } = await supabase.rpc("approve_reward_rule", {
    p_rule: ruleId,
  });

  if (error) {
    return {
      ok: false,
      error:
        error.message ||
        "Could not approve this rule. A second HR user must approve it.",
    };
  }

  return {
    ok: true,
    message: "Reward rule approved.",
  };
}

/**
 * Creates a task row in public.tasks.
 */
export async function createTaskWithSupabase(
  supabase: SupabaseClient,
  input: {
    hrUserId: string;
    title: string;
    instructions?: string | null;
    type?: string | null;
    points: string | number;
    startsAt?: string | null;
    dueAt?: string | null;
    proofType: string;
    status: string;
  }
): Promise<RulesTasksActionResult> {
  const fieldErrors: Record<string, string> = {};
  const title = input.title.trim();

  if (!title || title.length < 3) {
    fieldErrors.title = "Enter a task title (at least 3 characters).";
  } else if (title.length > 160) {
    fieldErrors.title = "Keep the title within 160 characters.";
  }

  const points = Number(input.points);
  if (
    String(input.points).trim() === "" ||
    !Number.isFinite(points) ||
    points < 0
  ) {
    fieldErrors.points = "Enter points (0 or higher).";
  }

  if (!(TASK_PROOF_TYPES as readonly string[]).includes(input.proofType)) {
    fieldErrors.proofType = "Select link, file, or text proof.";
  }

  if (!(TASK_STATUSES as readonly string[]).includes(input.status)) {
    fieldErrors.status = "Select draft, published, or closed.";
  }

  const startsParsed = parseOptionalIsoDate(input.startsAt);
  if (!startsParsed.valid) {
    fieldErrors.startsAt = "Enter a valid start date.";
  }

  const dueParsed = parseOptionalIsoDate(input.dueAt);
  if (!dueParsed.valid) {
    fieldErrors.dueAt = "Enter a valid due date.";
  }

  if (
    startsParsed.valid &&
    dueParsed.valid &&
    startsParsed.value &&
    dueParsed.value &&
    new Date(dueParsed.value).getTime() < new Date(startsParsed.value).getTime()
  ) {
    fieldErrors.dueAt = "Due date must be on or after the start date.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { error } = await supabase.from("tasks").insert({
    title,
    instructions: input.instructions?.trim() || null,
    type: input.type?.trim() || null,
    points,
    starts_at: startsParsed.value,
    due_at: dueParsed.value,
    proof_type: input.proofType as ProofType,
    status: input.status as TaskStatus,
    created_by: input.hrUserId,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not create task.",
    };
  }

  return {
    ok: true,
    message: `Task created (${input.status}).`,
  };
}

/**
 * Updates task status, dates, and points for an existing task.
 */
export async function updateTaskWithSupabase(
  supabase: SupabaseClient,
  input: {
    taskId: string;
    points: string | number;
    startsAt?: string | null;
    dueAt?: string | null;
    status: string;
  }
): Promise<RulesTasksActionResult> {
  if (!UUID_REGEX.test(input.taskId.trim())) {
    return { ok: false, error: "Invalid task ID." };
  }

  const fieldErrors: Record<string, string> = {};
  const points = Number(input.points);
  if (
    String(input.points).trim() === "" ||
    !Number.isFinite(points) ||
    points < 0
  ) {
    fieldErrors.points = "Enter points (0 or higher).";
  }

  if (!(TASK_STATUSES as readonly string[]).includes(input.status)) {
    fieldErrors.status = "Select draft, published, or closed.";
  }

  const startsParsed = parseOptionalIsoDate(input.startsAt);
  if (!startsParsed.valid) {
    fieldErrors.startsAt = "Enter a valid start date.";
  }

  const dueParsed = parseOptionalIsoDate(input.dueAt);
  if (!dueParsed.valid) {
    fieldErrors.dueAt = "Enter a valid due date.";
  }

  if (
    startsParsed.valid &&
    dueParsed.valid &&
    startsParsed.value &&
    dueParsed.value &&
    new Date(dueParsed.value).getTime() < new Date(startsParsed.value).getTime()
  ) {
    fieldErrors.dueAt = "Due date must be on or after the start date.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { error } = await supabase
    .from("tasks")
    .update({
      points,
      starts_at: startsParsed.value,
      due_at: dueParsed.value,
      status: input.status as TaskStatus,
    })
    .eq("id", input.taskId.trim());

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not update task.",
    };
  }

  return { ok: true, message: "Task updated." };
}

/**
 * Assigns a task to one ambassador or to all active ambassadors.
 * Duplicate assignments are skipped without overwriting existing progress.
 */
export async function assignTaskWithSupabase(
  supabase: SupabaseClient,
  input: { taskId: string; target: string }
): Promise<RulesTasksActionResult> {
  const taskId = input.taskId.trim();
  const target = input.target.trim();

  if (!UUID_REGEX.test(taskId)) {
    return { ok: false, error: "Invalid task ID." };
  }

  if (target === "all_active") {
    const { data: activeAmbassadors, error: readError } = await supabase
      .from("ambassadors")
      .select("id")
      .eq("status", "active");

    if (readError) {
      return {
        ok: false,
        error: readError.message || "Could not load active ambassadors.",
      };
    }

    const ids = (activeAmbassadors || [])
      .map((row) => row.id as string)
      .filter(Boolean);

    if (ids.length === 0) {
      return {
        ok: false,
        error: "There are no active ambassadors to assign right now.",
      };
    }

    const rows = ids.map((ambassadorId) => ({
      task_id: taskId,
      ambassador_id: ambassadorId,
    }));

    const { error: upsertError } = await supabase
      .from("task_assignments")
      .upsert(rows, {
        onConflict: "task_id,ambassador_id",
        ignoreDuplicates: true,
      });

    if (upsertError) {
      return {
        ok: false,
        error: upsertError.message || "Could not assign task to active ambassadors.",
      };
    }

    return {
      ok: true,
      message: `Task assigned to ${ids.length} active ambassador${ids.length === 1 ? "" : "s"} (existing assignments preserved).`,
    };
  }

  if (!UUID_REGEX.test(target)) {
    return {
      ok: false,
      fieldErrors: { target: "Select an ambassador or all active ambassadors." },
      error: "Select a valid ambassador.",
    };
  }

  const { error: insertError } = await supabase
    .from("task_assignments")
    .insert({
      task_id: taskId,
      ambassador_id: target,
    });

  if (insertError) {
    const code = (insertError as { code?: string }).code;
    const msg = (insertError.message || "").toLowerCase();
    if (
      code === "23505" ||
      msg.includes("duplicate key") ||
      msg.includes("unique constraint")
    ) {
      return {
        ok: false,
        error: "This task is already assigned to that ambassador.",
      };
    }
    return {
      ok: false,
      error: insertError.message || "Could not assign task.",
    };
  }

  return { ok: true, message: "Task assigned." };
}

/**
 * HR marks an assignment completed and records points in the append-only score_ledger.
 * The database trigger score_ledger_to_coins automatically converts points to coins.
 */
export async function completeTaskAssignmentWithSupabase(
  supabase: SupabaseClient,
  input: {
    assignmentId: string;
    hrUserId: string;
    points: string | number;
    reason?: string | null;
  }
): Promise<RulesTasksActionResult> {
  const assignmentId = input.assignmentId.trim();
  if (!UUID_REGEX.test(assignmentId)) {
    return { ok: false, error: "Invalid assignment ID." };
  }

  const points = Number(input.points);
  if (
    String(input.points).trim() === "" ||
    !Number.isFinite(points) ||
    points < 0
  ) {
    return {
      ok: false,
      fieldErrors: { points: "Enter points to award (0 or higher)." },
      error: "Enter valid points.",
    };
  }

  const { data: assignment, error: readError } = await supabase
    .from("task_assignments")
    .select("id, ambassador_id, status")
    .eq("id", assignmentId)
    .maybeSingle();

  if (readError || !assignment) {
    return { ok: false, error: "Assignment not found." };
  }

  if (assignment.status === "completed") {
    return { ok: false, error: "This assignment is already completed." };
  }

  const { error: updateError } = await supabase
    .from("task_assignments")
    .update({
      status: "completed",
      reviewed_at: new Date().toISOString(),
      reviewed_by: input.hrUserId,
    })
    .eq("id", assignmentId);

  if (updateError) {
    return {
      ok: false,
      error: updateError.message || "Could not mark assignment completed.",
    };
  }

  if (points > 0) {
    const { error: ledgerError } = await supabase.from("score_ledger").insert({
      ambassador_id: assignment.ambassador_id,
      assignment_id: assignmentId,
      source: "task",
      points,
      reason: input.reason?.trim() || "Task completed",
      created_by: input.hrUserId,
    });

    if (ledgerError) {
      return {
        ok: false,
        error:
          "Task marked completed, but points could not be added to score_ledger: " +
          ledgerError.message,
      };
    }
  }

  return {
    ok: true,
    message:
      points > 0
        ? `Task completed and ${points} points recorded.`
        : "Task marked completed (0 points awarded).",
  };
}

/**
 * HR records a manual append-only point adjustment in score_ledger.
 */
export async function awardPointsAdjustmentWithSupabase(
  supabase: SupabaseClient,
  input: {
    ambassadorId: string;
    hrUserId: string;
    points: string | number;
    reason: string;
  }
): Promise<RulesTasksActionResult> {
  const ambassadorId = input.ambassadorId.trim();
  const reason = input.reason.trim();
  const fieldErrors: Record<string, string> = {};

  if (!UUID_REGEX.test(ambassadorId)) {
    fieldErrors.ambassadorId = "Select an ambassador.";
  }

  const points = Number(input.points);
  if (
    String(input.points).trim() === "" ||
    !Number.isFinite(points) ||
    points === 0
  ) {
    fieldErrors.points = "Enter a non-zero number of points.";
  }

  if (!reason) {
    fieldErrors.reason = "Enter a reason for this adjustment.";
  } else if (reason.length > 500) {
    fieldErrors.reason = "Keep the reason within 500 characters.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { error } = await supabase.from("score_ledger").insert({
    ambassador_id: ambassadorId,
    source: "adjustment",
    points,
    reason,
    created_by: input.hrUserId,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "Could not record points adjustment.",
    };
  }

  return {
    ok: true,
    message: `Recorded ${points > 0 ? `+${points}` : points} point adjustment.`,
  };
}
