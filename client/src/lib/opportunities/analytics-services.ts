import type { SupabaseClient } from "@supabase/supabase-js";
import { APPLICATION_STATUSES, type ApplicationStatus } from "./hr-services";

export interface AnalyticsApplicationRow {
  id: string;
  opportunity_id: string;
  status: string;
  submitted_at: string | null;
}

export interface AnalyticsOpportunityRow {
  id: string;
  title: string;
  type: string;
  status: string;
}

export interface OpportunityAnalyticsRow {
  opportunityId: string;
  title: string;
  type: string;
  opportunityStatus: string;
  total: number;
  accepted: number;
  inPipeline: number;
  rejected: number;
  withdrawn: number;
}

export interface WeekAnalyticsRow {
  weekStart: string; // YYYY-MM-DD (Monday, UTC)
  count: number;
}

export interface ApplicationAnalyticsSummary {
  total: number;
  needsReview: number;
  accepted: number;
  rejected: number;
  byStatus: Array<{ status: ApplicationStatus; count: number }>;
  byOpportunity: OpportunityAnalyticsRow[];
  byWeek: WeekAnalyticsRow[];
  maxStatusCount: number;
  maxWeekCount: number;
}

function getIsoWeekStartUtc(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  // Normalize to Monday 00:00:00 UTC for consistent weekly buckets.
  const utcDay = parsed.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(
    Date.UTC(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth(),
      parsed.getUTCDate() + diffToMonday
    )
  );
  const year = monday.getUTCFullYear();
  const month = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const day = String(monday.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function computeApplicationAnalytics(
  applications: ReadonlyArray<AnalyticsApplicationRow>,
  opportunities: ReadonlyArray<AnalyticsOpportunityRow>
): ApplicationAnalyticsSummary {
  const statusCounts = new Map<ApplicationStatus, number>();
  for (const status of APPLICATION_STATUSES) {
    statusCounts.set(status, 0);
  }

  const oppMap = new Map<string, OpportunityAnalyticsRow>();
  for (const opp of opportunities) {
    oppMap.set(opp.id, {
      opportunityId: opp.id,
      title: opp.title,
      type: opp.type,
      opportunityStatus: opp.status,
      total: 0,
      accepted: 0,
      inPipeline: 0,
      rejected: 0,
      withdrawn: 0,
    });
  }

  const weekCounts = new Map<string, number>();

  for (const app of applications) {
    const status = app.status as ApplicationStatus;
    if (statusCounts.has(status)) {
      statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
    }

    let oppRow = oppMap.get(app.opportunity_id);
    if (!oppRow) {
      oppRow = {
        opportunityId: app.opportunity_id,
        title: "Unknown opportunity",
        type: "unknown",
        opportunityStatus: "unknown",
        total: 0,
        accepted: 0,
        inPipeline: 0,
        rejected: 0,
        withdrawn: 0,
      };
      oppMap.set(app.opportunity_id, oppRow);
    }

    oppRow.total += 1;
    if (status === "accepted") {
      oppRow.accepted += 1;
    } else if (status === "rejected") {
      oppRow.rejected += 1;
    } else if (status === "withdrawn") {
      oppRow.withdrawn += 1;
    } else if (
      status === "submitted" ||
      status === "in_review" ||
      status === "interview"
    ) {
      oppRow.inPipeline += 1;
    }

    const weekStart = getIsoWeekStartUtc(app.submitted_at);
    if (weekStart) {
      weekCounts.set(weekStart, (weekCounts.get(weekStart) ?? 0) + 1);
    }
  }

  const byStatus = APPLICATION_STATUSES.map((status) => ({
    status,
    count: statusCounts.get(status) ?? 0,
  }));

  const byOpportunity = Array.from(oppMap.values()).sort(
    (a, b) => b.total - a.total || a.title.localeCompare(b.title)
  );

  const byWeek = Array.from(weekCounts.entries())
    .map(([weekStart, count]) => ({ weekStart, count }))
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));

  const maxStatusCount = Math.max(0, ...byStatus.map((r) => r.count));
  const maxWeekCount = Math.max(0, ...byWeek.map((r) => r.count));

  const needsReview =
    (statusCounts.get("submitted") ?? 0) +
    (statusCounts.get("in_review") ?? 0) +
    (statusCounts.get("interview") ?? 0);

  return {
    total: applications.length,
    needsReview,
    accepted: statusCounts.get("accepted") ?? 0,
    rejected: statusCounts.get("rejected") ?? 0,
    byStatus,
    byOpportunity,
    byWeek,
    maxStatusCount,
    maxWeekCount,
  };
}

export async function getApplicationAnalyticsWithSupabase(
  supabase: SupabaseClient
): Promise<{
  summary: ApplicationAnalyticsSummary;
  error: string | null;
}> {
  const [{ data: opportunities, error: oppError }, { data: applications, error: appError }] =
    await Promise.all([
      supabase.from("opportunities").select("id, title, type, status"),
      supabase
        .from("applications")
        .select("id, opportunity_id, status, submitted_at"),
    ]);

  if (oppError || appError) {
    return {
      summary: computeApplicationAnalytics([], []),
      error:
        oppError?.message ||
        appError?.message ||
        "Could not load analytics counts.",
    };
  }

  return {
    summary: computeApplicationAnalytics(
      (applications || []) as AnalyticsApplicationRow[],
      (opportunities || []) as AnalyticsOpportunityRow[]
    ),
    error: null,
  };
}
