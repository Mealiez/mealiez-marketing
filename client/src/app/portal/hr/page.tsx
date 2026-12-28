import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "./hr.module.css";

export const metadata: Metadata = {
  title: "HR Portal",
  description:
    "Review Campus Ambassador and Internship applications for Mealiez.",
};

export const dynamic = "force-dynamic";

export default async function HrPortalHomePage() {
  const { supabase } = await getAuthenticatedUser();

  const [
    { data: opportunities },
    { data: applications },
    { data: payoutRequests },
    { data: pendingRules },
  ] = supabase
    ? await Promise.all([
        supabase.from("opportunities").select("id, type, title, status"),
        supabase.from("applications").select("id, opportunity_id, status"),
        supabase.from("payout_requests").select("id, status"),
        supabase.from("reward_rules").select("id").is("approved_by", null),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const openPayoutCount = (payoutRequests || []).filter(
    (p) => p.status === "requested" || p.status === "payment_failed"
  ).length;
  const pendingRulesCount = (pendingRules || []).length;

  const typeByOppId = new Map<string, string>();
  (opportunities || []).forEach((opp) => {
    typeByOppId.set(opp.id, opp.type);
  });

  const rows = applications || [];
  const total = rows.length;
  const pendingCount = rows.filter((a) =>
    ["submitted", "in_review", "interview"].includes(a.status)
  ).length;
  const caCount = rows.filter(
    (a) => typeByOppId.get(a.opportunity_id) === "campus_ambassador"
  ).length;
  const internshipCount = rows.filter(
    (a) => typeByOppId.get(a.opportunity_id) === "internship"
  ).length;

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>HR Dashboard</h1>
          <p className={styles.subtitle}>
            Review applications across Campus Ambassador and Internship rounds.
          </p>
        </div>
        <div className={styles.actionsRow}>
          <Link href="/portal/hr/opportunities" className="btn-primary">
            Create / open applications
          </Link>
          <Link href="/portal/hr/applications" className="btn-outline">
            Review applications
          </Link>
        </div>
      </div>

      <section className={styles.statGrid} aria-label="Application counts">
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Total applications</span>
          <span className={styles.statValue}>{total}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Needs review</span>
          <span className={styles.statValue}>{pendingCount}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Campus Ambassador</span>
          <span className={styles.statValue}>{caCount}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Internships</span>
          <span className={styles.statValue}>{internshipCount}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Open payouts</span>
          <span className={styles.statValue}>{openPayoutCount}</span>
        </article>
      </section>

      <div className={styles.panel}>
        <h2 className={styles.panelTitle}>Application queues</h2>
        <div className={styles.actionsRow}>
          <Link
            href="/portal/hr/applications?type=campus_ambassador"
            className="btn-outline"
          >
            Campus Ambassador applications ({caCount})
          </Link>
          <Link
            href="/portal/hr/applications?type=internship"
            className="btn-outline"
          >
            Internship applications ({internshipCount})
          </Link>
          <Link href="/portal/hr/payouts" className="btn-outline">
            Open payout queue ({openPayoutCount})
          </Link>
          <Link href="/portal/hr/tasks" className="btn-outline">
            Manage tasks
          </Link>
          <Link href="/portal/hr/rules" className="btn-outline">
            Rules &amp; Points ({pendingRulesCount} pending)
          </Link>
          <Link href="/portal/hr/analytics" className="btn-outline">
            Web Analytics
          </Link>
        </div>
      </div>
    </div>
  );
}
