import type { Metadata } from "next";
import {
  computeApplicationAnalytics,
  getApplicationAnalyticsWithSupabase,
} from "@/lib/opportunities/analytics-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Web Analytics",
  description:
    "Read-only counts of Mealiez applications by status, opportunity, and week.",
};

export const dynamic = "force-dynamic";

function formatType(type: string): string {
  if (type === "campus_ambassador") return "Campus Ambassador";
  if (type === "internship") return "Internship";
  return type;
}

function formatWeekLabel(weekStart: string): string {
  const parsed = new Date(`${weekStart}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return weekStart;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function statusBadgeClass(status: string): string {
  if (status === "accepted" || status === "open") {
    return `${styles.badge} ${styles.badgeSuccess}`;
  }
  if (status === "rejected" || status === "closed") {
    return `${styles.badge} ${styles.badgeError}`;
  }
  return `${styles.badge} ${styles.badgeAccent}`;
}

export default async function HrAnalyticsPage() {
  const { supabase } = await getAuthenticatedUser();
  const { summary, error } = supabase
    ? await getApplicationAnalyticsWithSupabase(supabase)
    : { summary: computeApplicationAnalytics([], []), error: null };

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Web Analytics</h1>
          <p className={styles.subtitle}>
            Read-only counts from the applications table by status, opportunity,
            and week. No third-party analytics script is loaded.
          </p>
        </div>
      </div>

      {error && (
        <div
          className={styles.alertError}
          role="alert"
          style={{ marginBottom: "var(--space-5)" }}
        >
          {error}
        </div>
      )}

      <section className={styles.statGrid} aria-label="Application totals">
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Total applications</span>
          <span className={styles.statValue}>{summary.total}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>In pipeline</span>
          <span className={styles.statValue}>{summary.needsReview}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Accepted</span>
          <span className={styles.statValue}>{summary.accepted}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Rejected</span>
          <span className={styles.statValue}>{summary.rejected}</span>
        </article>
      </section>

      <div className={styles.stack}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Applications by status</h2>
          {summary.total === 0 ? (
            <div className={styles.emptyBox}>No applications submitted yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Count</th>
                    <th style={{ width: "45%" }}>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byStatus.map((row) => {
                    const widthPct =
                      summary.maxStatusCount > 0
                        ? Math.round((row.count / summary.maxStatusCount) * 100)
                        : 0;
                    return (
                      <tr key={row.status}>
                        <td>
                          <span className={statusBadgeClass(row.status)}>
                            {row.status.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          <strong>{row.count}</strong>
                        </td>
                        <td>
                          <div
                            aria-hidden="true"
                            style={{
                              height: 10,
                              width: "100%",
                              background: "var(--surf-dusk)",
                              borderRadius: "var(--radius-full)",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${widthPct}%`,
                                background: "var(--txt-accent)",
                                borderRadius: "var(--radius-full)",
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Applications by opportunity</h2>
          {summary.byOpportunity.length === 0 ? (
            <div className={styles.emptyBox}>No opportunities found yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Opportunity</th>
                    <th>Type</th>
                    <th>Role status</th>
                    <th>Total</th>
                    <th>In pipeline</th>
                    <th>Accepted</th>
                    <th>Rejected</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byOpportunity.map((row) => (
                    <tr key={row.opportunityId}>
                      <td className={styles.nameCell}>{row.title}</td>
                      <td>{formatType(row.type)}</td>
                      <td>
                        <span className={statusBadgeClass(row.opportunityStatus)}>
                          {row.opportunityStatus}
                        </span>
                      </td>
                      <td>
                        <strong>{row.total}</strong>
                      </td>
                      <td>{row.inPipeline}</td>
                      <td>{row.accepted}</td>
                      <td>{row.rejected}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Applications by week (UTC)</h2>
          {summary.byWeek.length === 0 ? (
            <div className={styles.emptyBox}>
              No dated applications available yet.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Week starting</th>
                    <th>Applications</th>
                    <th style={{ width: "45%" }}>Volume</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byWeek.map((row) => {
                    const widthPct =
                      summary.maxWeekCount > 0
                        ? Math.round((row.count / summary.maxWeekCount) * 100)
                        : 0;
                    return (
                      <tr key={row.weekStart}>
                        <td className={styles.nameCell}>
                          {formatWeekLabel(row.weekStart)}
                        </td>
                        <td>
                          <strong>{row.count}</strong>
                        </td>
                        <td>
                          <div
                            aria-hidden="true"
                            style={{
                              height: 10,
                              width: "100%",
                              background: "var(--surf-dusk)",
                              borderRadius: "var(--radius-full)",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${widthPct}%`,
                                background: "var(--txt-accent)",
                                borderRadius: "var(--radius-full)",
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
