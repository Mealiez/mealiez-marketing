import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  UUID_REGEX,
  createSignedResumeUrlWithSupabase,
  type ApplicationStatus,
} from "@/lib/opportunities/hr-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { ApplicationDecisions } from "./application-decisions";
import styles from "../../hr.module.css";

export const metadata: Metadata = {
  title: "Review Application — HR Portal",
  description:
    "View applicant details, signed resume link, status events, and accept or reject.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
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

export default async function HrApplicationDetailPage({ params }: PageProps) {
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const { supabase } = await getAuthenticatedUser();
  if (!supabase) {
    notFound();
  }

  const { data: app } = await supabase
    .from("applications")
    .select(
      "id, user_id, opportunity_id, status, answers, resume_path, submitted_at, rating, decided_by, decided_at, decision_reason"
    )
    .eq("id", id)
    .maybeSingle();

  if (!app) {
    notFound();
  }

  const [
    { data: opportunity },
    { data: applicantProfile },
    { data: events },
    { data: cohorts },
    { data: campuses },
    signedResume,
  ] = await Promise.all([
    supabase
      .from("opportunities")
      .select("id, title, type")
      .eq("id", app.opportunity_id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, phone, city")
      .eq("id", app.user_id)
      .maybeSingle(),
    supabase
      .from("application_events")
      .select("id, from_status, to_status, actor_id, reason, created_at")
      .eq("application_id", app.id)
      .order("created_at", { ascending: true }),
    supabase.from("cohorts").select("id, name").order("name", { ascending: true }),
    supabase
      .from("campuses")
      .select("id, name, city")
      .order("name", { ascending: true }),
    createSignedResumeUrlWithSupabase(supabase, app.resume_path, 300),
  ]);

  const actorIds = Array.from(
    new Set(
      [
        app.decided_by,
        ...(events || []).map((e) => e.actor_id),
      ].filter((v): v is string => typeof v === "string" && v.length > 0)
    )
  );

  const actorProfilesResp =
    actorIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", actorIds)
      : { data: [] };

  const actorNameMap = new Map(
    (actorProfilesResp.data || []).map((p) => [
      p.id,
      p.full_name || "HR user",
    ])
  );

  const answers = (app.answers || {}) as Record<string, unknown>;
  const str = (key: string): string =>
    typeof answers[key] === "string" ? (answers[key] as string) : "";

  const displayName =
    applicantProfile?.full_name || str("full_name") || "Unnamed applicant";
  const displayPhone = applicantProfile?.phone || str("phone") || "—";
  const displayCity = applicantProfile?.city || str("city") || "—";

  return (
    <div>
      <Link href="/portal/hr/applications" className={styles.backLink}>
        Back to applications
      </Link>

      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>{displayName}</h1>
          <p className={styles.subtitle}>
            {opportunity?.title || "Opportunity"} · Submitted{" "}
            {formatDateTime(app.submitted_at)}
          </p>
        </div>
        <span className={getStatusBadgeClass(app.status)}>
          {app.status.replace("_", " ")}
        </span>
      </div>

      <div className={styles.detailGrid}>
        <div className={styles.stack}>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Applicant details</h2>
            <dl className={styles.dl}>
              <div>
                <dt className={styles.dt}>Full name</dt>
                <dd className={styles.dd}>{displayName}</dd>
              </div>
              <div>
                <dt className={styles.dt}>Phone</dt>
                <dd className={styles.dd}>{displayPhone}</dd>
              </div>
              <div>
                <dt className={styles.dt}>City</dt>
                <dd className={styles.dd}>{displayCity}</dd>
              </div>
              <div>
                <dt className={styles.dt}>College</dt>
                <dd className={styles.dd}>{str("college") || "—"}</dd>
              </div>
              <div>
                <dt className={styles.dt}>Year of study</dt>
                <dd className={styles.dd}>{str("year_of_study") || "—"}</dd>
              </div>
              <div>
                <dt className={styles.dt}>Programme</dt>
                <dd className={styles.dd}>
                  {opportunity?.type === "campus_ambassador"
                    ? "Campus Ambassador"
                    : "Internship"}
                </dd>
              </div>
            </dl>

            <div className={styles.qaItem}>
              <h3 className={styles.dt}>Why do you want this role?</h3>
              <p className={styles.dd}>{str("motivation") || "—"}</p>
            </div>

            {(str("opportunity_question") || str("opportunity_answer")) && (
              <div className={styles.qaItem}>
                <h3 className={styles.dt}>
                  {str("opportunity_question") || "Programme question"}
                </h3>
                <p className={styles.dd}>{str("opportunity_answer") || "—"}</p>
              </div>
            )}

            <hr className={styles.divider} />

            <h3 className={styles.dt}>Resume</h3>
            {signedResume.url ? (
              <div className={styles.actionsRow}>
                <a
                  href={signedResume.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline"
                >
                  Open resume (link expires in 5 min)
                </a>
              </div>
            ) : signedResume.error ? (
              <div className={styles.alertError}>{signedResume.error}</div>
            ) : (
              <p className={styles.dd}>No resume uploaded.</p>
            )}
          </section>

          {app.decided_at && (
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Decision summary</h2>
              <dl className={styles.dl}>
                <div>
                  <dt className={styles.dt}>Decided by</dt>
                  <dd className={styles.dd}>
                    {app.decided_by
                      ? actorNameMap.get(app.decided_by) || "HR user"
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Decided at</dt>
                  <dd className={styles.dd}>
                    {formatDateTime(app.decided_at)}
                  </dd>
                </div>
              </dl>
              {app.decision_reason && (
                <div className={styles.qaItem}>
                  <h3 className={styles.dt}>Decision reason</h3>
                  <p className={styles.dd}>{app.decision_reason}</p>
                </div>
              )}
            </section>
          )}

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Application events</h2>
            {!events || events.length === 0 ? (
              <p className={styles.dd}>No events recorded yet.</p>
            ) : (
              <ol className={styles.timeline}>
                {events.map((ev) => (
                  <li key={ev.id} className={styles.timelineItem}>
                    <div className={styles.timelineTop}>
                      <span>
                        {ev.from_status
                          ? `${ev.from_status.replace("_", " ")} → ${ev.to_status.replace("_", " ")}`
                          : `Created as ${ev.to_status.replace("_", " ")}`}
                      </span>
                      <span className={styles.subMeta}>
                        {formatDateTime(ev.created_at)}
                      </span>
                    </div>
                    {ev.reason && (
                      <p className={styles.timelineReason}>{ev.reason}</p>
                    )}
                    <p className={styles.timelineMeta}>
                      Actor:{" "}
                      {ev.actor_id
                        ? actorNameMap.get(ev.actor_id) || "User"
                        : "System"}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <ApplicationDecisions
          applicationId={app.id}
          currentStatus={app.status as ApplicationStatus}
          cohorts={(cohorts || []).map((c) => ({ id: c.id, label: c.name }))}
          campuses={(campuses || []).map((c) => ({
            id: c.id,
            label: c.city ? `${c.name} (${c.city})` : c.name,
          }))}
        />
      </div>
    </div>
  );
}
