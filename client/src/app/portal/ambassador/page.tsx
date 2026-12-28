import type { Metadata } from "next";
import Link from "next/link";
import { markNotificationReadAction } from "@/lib/opportunities/ambassador-actions";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "./ambassador.module.css";

export const metadata: Metadata = {
  title: "Ambassador Dashboard",
  description:
    "View your assigned tasks, points, coins, and UPI verification status in the Mealiez ambassador portal.",
};

export const dynamic = "force-dynamic";

function isSafeInternalLink(raw: string | null | undefined): raw is string {
  return (
    typeof raw === "string" &&
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.includes("\\")
  );
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not set";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Not set";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function AmbassadorDashboardPage() {
  const { supabase, user } = await getAuthenticatedUser();

  const [
    { data: ambassador },
    { data: wallet },
    { data: assignments },
    { data: payoutAccount },
    { data: notifications },
  ] =
    supabase && user
      ? await Promise.all([
          supabase
            .from("ambassadors")
            .select("id, status, weekly_hours, started_on, campus_id, cohort_id")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("ambassador_wallet")
            .select(
              "points_total, coins_earned, coins_available, coins_in_request, coins_paid"
            )
            .eq("ambassador_id", user.id)
            .maybeSingle(),
          supabase
            .from("task_assignments")
            .select("id, status")
            .eq("ambassador_id", user.id),
          supabase
            .from("payout_accounts")
            .select("upi_id, verified_at")
            .eq("ambassador_id", user.id)
            .maybeSingle(),
          supabase
            .from("notifications")
            .select("id, title, body, link, read_at, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5),
        ])
      : [
          { data: null },
          { data: null },
          { data: [] },
          { data: null },
          { data: [] },
        ];

  const [campusRes, cohortRes] =
    supabase && ambassador
      ? await Promise.all([
          ambassador.campus_id
            ? supabase
                .from("campuses")
                .select("name, city")
                .eq("id", ambassador.campus_id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          ambassador.cohort_id
            ? supabase
                .from("cohorts")
                .select("name")
                .eq("id", ambassador.cohort_id)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ])
      : [{ data: null }, { data: null }];

  const taskRows = assignments || [];
  const notStartedCount = taskRows.filter(
    (t) => t.status === "not_started"
  ).length;
  const inProgressCount = taskRows.filter(
    (t) => t.status === "in_progress"
  ).length;
  const submittedCount = taskRows.filter((t) => t.status === "submitted").length;
  const completedCount = taskRows.filter((t) => t.status === "completed").length;

  const pointsTotal = Number(wallet?.points_total ?? 0);
  const coinsEarned = Number(wallet?.coins_earned ?? 0);
  const coinsAvailable = Number(wallet?.coins_available ?? 0);
  const coinsInRequest = Number(wallet?.coins_in_request ?? 0);
  const coinsPaid = Number(wallet?.coins_paid ?? 0);

  const hasUpi = Boolean(payoutAccount?.upi_id);
  const isUpiVerified = Boolean(payoutAccount?.verified_at);

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Ambassador Dashboard</h1>
          <p className={styles.subtitle}>
            Track your tasks, submit proof, monitor points and coins, and manage
            your UPI ID.
          </p>
        </div>
        <div className={styles.actionsRow}>
          <Link href="/portal/ambassador/tasks" className="btn-primary">
            View tasks
          </Link>
          <Link href="/portal/ambassador/earnings" className="btn-outline">
            Earnings
          </Link>
        </div>
      </div>

      {!hasUpi ? (
        <div className={`${styles.alertInfo} ${styles.bannerRow}`}>
          <span>
            Add your UPI ID in Settings so HR can verify it before payouts.
          </span>
          <Link href="/portal/ambassador/settings" className={styles.inlineLink}>
            Add UPI ID
          </Link>
        </div>
      ) : !isUpiVerified ? (
        <div className={`${styles.alertInfo} ${styles.bannerRow}`}>
          <span>
            UPI ID <strong>{payoutAccount?.upi_id}</strong>: Waiting for HR to
            verify.
          </span>
          <Link href="/portal/ambassador/settings" className={styles.inlineLink}>
            Update in Settings
          </Link>
        </div>
      ) : null}

      <section className={styles.statGrid} aria-label="Wallet summary">
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Points total</span>
          <span className={styles.statValue}>{pointsTotal}</span>
          <span className={styles.statHint}>From approved tasks</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins earned</span>
          <span className={styles.statValue}>{coinsEarned}</span>
          <span className={styles.statHint}>Lifetime credits</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins available</span>
          <span className={styles.statValue}>{coinsAvailable}</span>
          <span className={styles.statHint}>Ready for payout rules</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>In request</span>
          <span className={styles.statValue}>{coinsInRequest}</span>
          <span className={styles.statHint}>Reserved by HR queue</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins paid</span>
          <span className={styles.statValue}>{coinsPaid}</span>
          <span className={styles.statHint}>Paid via UPI</span>
        </article>
      </section>

      <div className={styles.gridTwo}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Tasks summary</h2>
          <dl className={styles.dl}>
            <div>
              <dt className={styles.dt}>Not started</dt>
              <dd className={styles.dd}>{notStartedCount}</dd>
            </div>
            <div>
              <dt className={styles.dt}>In progress</dt>
              <dd className={styles.dd}>{inProgressCount}</dd>
            </div>
            <div>
              <dt className={styles.dt}>Submitted</dt>
              <dd className={styles.dd}>{submittedCount}</dd>
            </div>
            <div>
              <dt className={styles.dt}>Completed</dt>
              <dd className={styles.dd}>{completedCount}</dd>
            </div>
          </dl>
          <hr className={styles.divider} />
          <Link href="/portal/ambassador/tasks" className="btn-outline">
            Open tasks ({taskRows.length})
          </Link>
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Programme details</h2>
          <dl className={styles.dl}>
            <div>
              <dt className={styles.dt}>Status</dt>
              <dd className={styles.dd}>
                <span
                  className={`${styles.badge} ${
                    ambassador?.status === "active"
                      ? styles.badgeSuccess
                      : styles.badgeAccent
                  }`}
                >
                  {ambassador?.status || "Not assigned"}
                </span>
              </dd>
            </div>
            <div>
              <dt className={styles.dt}>Campus</dt>
              <dd className={styles.dd}>
                {campusRes.data
                  ? `${campusRes.data.name}${campusRes.data.city ? `, ${campusRes.data.city}` : ""}`
                  : "Not assigned yet"}
              </dd>
            </div>
            <div>
              <dt className={styles.dt}>Cohort</dt>
              <dd className={styles.dd}>
                {cohortRes.data?.name || "Not assigned yet"}
              </dd>
            </div>
            <div>
              <dt className={styles.dt}>Started on</dt>
              <dd className={styles.dd}>{formatDate(ambassador?.started_on)}</dd>
            </div>
            <div>
              <dt className={styles.dt}>Weekly hours</dt>
              <dd className={styles.dd}>
                {ambassador?.weekly_hours != null
                  ? `${ambassador.weekly_hours} hrs/week`
                  : "Not set"}
              </dd>
            </div>
            <div>
              <dt className={styles.dt}>UPI status</dt>
              <dd className={styles.dd}>
                {isUpiVerified
                  ? "Verified"
                  : hasUpi
                    ? "Waiting for HR to verify"
                    : "Not added"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className={styles.panel} style={{ marginTop: "var(--space-5)" }}>
        <h2 className={styles.panelTitle}>Recent notifications</h2>
        {!notifications || notifications.length === 0 ? (
          <div className={styles.emptyBox}>No notifications yet.</div>
        ) : (
          <ul className={styles.timeline}>
            {notifications.map((item) => (
              <li key={item.id} className={styles.timelineItem}>
                <div className={styles.timelineTop}>
                  <span>{item.title}</span>
                  <span
                    className={`${styles.badge} ${
                      item.read_at ? "" : styles.badgeAccent
                    }`}
                  >
                    {item.read_at ? "Read" : "New"}
                  </span>
                </div>
                {item.body && <p className={styles.timelineNote}>{item.body}</p>}
                <div
                  className={styles.actionsRow}
                  style={{ marginTop: "var(--space-2)" }}
                >
                  <span className={styles.timelineMeta}>
                    {formatDate(item.created_at)}
                  </span>
                  {isSafeInternalLink(item.link) && (
                    <Link href={item.link} className={styles.inlineLink}>
                      Open
                    </Link>
                  )}
                  {!item.read_at && (
                    <form action={markNotificationReadAction}>
                      <input
                        type="hidden"
                        name="notificationId"
                        value={String(item.id)}
                      />
                      <button type="submit" className={styles.textBtn}>
                        Mark read
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
