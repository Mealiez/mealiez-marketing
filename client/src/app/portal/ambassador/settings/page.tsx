import type { Metadata } from "next";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { UpiSettingsForm } from "./upi-settings-form";
import styles from "../ambassador.module.css";

export const metadata: Metadata = {
  title: "Ambassador Settings",
  description: "Manage your UPI ID for manual Mealiez ambassador payouts.",
};

export const dynamic = "force-dynamic";

export default async function AmbassadorSettingsPage() {
  const { supabase, user } = await getAuthenticatedUser();

  const [{ data: profile }, { data: ambassador }, { data: payoutAccount }] =
    supabase && user
      ? await Promise.all([
          supabase
            .from("profiles")
            .select("full_name, phone, city")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("ambassadors")
            .select("status, weekly_hours, started_on, campus_id, cohort_id")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("payout_accounts")
            .select("upi_id, verified_at")
            .eq("ambassador_id", user.id)
            .maybeSingle(),
        ])
      : [{ data: null }, { data: null }, { data: null }];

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

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>
            Enter your UPI ID for manual payouts and review your ambassador
            profile.
          </p>
        </div>
      </div>

      <div className={styles.gridTwo}>
        <UpiSettingsForm
          currentUpiId={payoutAccount?.upi_id ?? ""}
          verifiedAt={payoutAccount?.verified_at ?? null}
        />

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Profile summary</h2>
          <dl className={styles.dl}>
            <div>
              <dt className={styles.dt}>Full name</dt>
              <dd className={styles.dd}>{profile?.full_name || "—"}</dd>
            </div>
            <div>
              <dt className={styles.dt}>Email</dt>
              <dd className={styles.dd}>{user?.email || "—"}</dd>
            </div>
            <div>
              <dt className={styles.dt}>Phone</dt>
              <dd className={styles.dd}>{profile?.phone || "—"}</dd>
            </div>
            <div>
              <dt className={styles.dt}>City</dt>
              <dd className={styles.dd}>{profile?.city || "—"}</dd>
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
              <dt className={styles.dt}>Status</dt>
              <dd className={styles.dd} style={{ textTransform: "capitalize" }}>
                {ambassador?.status || "—"}
              </dd>
            </div>
            <div>
              <dt className={styles.dt}>Weekly hours</dt>
              <dd className={styles.dd}>
                {ambassador?.weekly_hours != null
                  ? `${ambassador.weekly_hours} hrs/week`
                  : "Not set"}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
