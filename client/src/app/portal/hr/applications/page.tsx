import type { Metadata } from "next";
import Link from "next/link";
import { APPLICATION_STATUSES, UUID_REGEX } from "@/lib/opportunities/hr-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Applications — HR Portal",
  description:
    "Filter and review Campus Ambassador and Internship applications.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    opportunity?: string;
    status?: string;
    type?: string;
  }>;
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusBadgeClass(status: string): string {
  if (status === "accepted") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "rejected") return `${styles.badge} ${styles.badgeError}`;
  if (status === "submitted" || status === "in_review" || status === "interview") {
    return `${styles.badge} ${styles.badgeAccent}`;
  }
  return styles.badge;
}

export default async function HrApplicationsListPage({
  searchParams,
}: PageProps) {
  const { opportunity: oppParam, status: statusParam, type: typeParam } =
    await searchParams;
  const { supabase } = await getAuthenticatedUser();

  const selectedOpp =
    oppParam && UUID_REGEX.test(oppParam) ? oppParam : "";
  const selectedStatus =
    statusParam &&
    (APPLICATION_STATUSES as readonly string[]).includes(statusParam)
      ? statusParam
      : "";
  const selectedType =
    typeParam === "campus_ambassador" || typeParam === "internship"
      ? typeParam
      : "";

  const opportunitiesResp = supabase
    ? await supabase
        .from("opportunities")
        .select("id, title, type, status")
        .order("title", { ascending: true })
    : { data: [] };

  const opportunities = opportunitiesResp.data || [];
  const oppMap = new Map(opportunities.map((o) => [o.id, o]));

  let appsQuery = supabase
    ? supabase
        .from("applications")
        .select(
          "id, user_id, opportunity_id, status, answers, submitted_at, rating"
        )
        .order("submitted_at", { ascending: false })
    : null;

  if (appsQuery && selectedOpp) {
    appsQuery = appsQuery.eq("opportunity_id", selectedOpp);
  }
  if (appsQuery && selectedStatus) {
    appsQuery = appsQuery.eq("status", selectedStatus);
  }

  const appsResp = appsQuery ? await appsQuery : { data: [], error: null };
  let applications = appsResp.data || [];

  if (selectedType) {
    applications = applications.filter(
      (app) => oppMap.get(app.opportunity_id)?.type === selectedType
    );
  }

  const userIds = Array.from(new Set(applications.map((a) => a.user_id)));
  const profilesResp =
    supabase && userIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, phone, city")
          .in("id", userIds)
      : { data: [] };

  const profileMap = new Map(
    (profilesResp.data || []).map((p) => [p.id, p])
  );

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Applications</h1>
          <p className={styles.subtitle}>
            Filter by opportunity or status and open any application to review
            details and resume.
          </p>
        </div>
        <Link href="/portal/hr/opportunities" className="btn-primary">
          Create / open applications
        </Link>
      </div>

      <form
        method="GET"
        action="/portal/hr/applications"
        className={styles.filterBar}
      >
        <div className={styles.filterField}>
          <label htmlFor="filter-type" className={styles.label}>
            Programme
          </label>
          <select
            id="filter-type"
            name="type"
            defaultValue={selectedType}
            className={styles.select}
          >
            <option value="">All programmes</option>
            <option value="campus_ambassador">Campus Ambassador</option>
            <option value="internship">Internships</option>
          </select>
        </div>

        <div className={styles.filterField}>
          <label htmlFor="filter-opportunity" className={styles.label}>
            Opportunity
          </label>
          <select
            id="filter-opportunity"
            name="opportunity"
            defaultValue={selectedOpp}
            className={styles.select}
          >
            <option value="">All opportunities</option>
            {opportunities.map((opp) => (
              <option key={opp.id} value={opp.id}>
                {opp.title}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterField}>
          <label htmlFor="filter-status" className={styles.label}>
            Status
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={selectedStatus}
            className={styles.select}
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.actionsRow}>
          <button
            type="submit"
            className={`btn-primary ${styles.compactBtn}`}
          >
            Apply filters
          </button>
          <Link
            href="/portal/hr/applications"
            className={`btn-outline ${styles.compactBtn}`}
          >
            Reset
          </Link>
        </div>
      </form>

      <div className={styles.panel}>
        {appsResp.error ? (
          <div className={styles.alertError} role="alert">
            Could not load applications right now.
          </div>
        ) : applications.length === 0 ? (
          <div className={styles.emptyBox}>
            <p style={{ margin: "0 0 12px" }}>
              No applications match the selected filters.
            </p>
            <Link href="/portal/hr/opportunities" className="btn-outline">
              Create / open applications
            </Link>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Opportunity</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => {
                  const profile = profileMap.get(app.user_id);
                  const answers = (app.answers || {}) as Record<string, unknown>;
                  const name =
                    profile?.full_name ||
                    (typeof answers.full_name === "string"
                      ? answers.full_name
                      : "Unnamed applicant");
                  const city =
                    profile?.city ||
                    (typeof answers.city === "string" ? answers.city : "");
                  const phone =
                    profile?.phone ||
                    (typeof answers.phone === "string" ? answers.phone : "");
                  const opp = oppMap.get(app.opportunity_id);

                  return (
                    <tr key={app.id}>
                      <td>
                        <div className={styles.nameCell}>{name}</div>
                        <div className={styles.subMeta}>
                          {[phone, city].filter(Boolean).join(" · ") || "—"}
                        </div>
                      </td>
                      <td>
                        <div>{opp?.title || "Opportunity"}</div>
                        <div className={styles.subMeta}>
                          {opp?.type === "campus_ambassador"
                            ? "Campus Ambassador"
                            : "Internship"}
                        </div>
                      </td>
                      <td>{formatDate(app.submitted_at)}</td>
                      <td>
                        <span className={getStatusBadgeClass(app.status)}>
                          {app.status.replace("_", " ")}
                        </span>
                      </td>
                      <td>
                        <Link
                          href={`/portal/hr/applications/${app.id}`}
                          className="btn-outline"
                        >
                          Review
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
