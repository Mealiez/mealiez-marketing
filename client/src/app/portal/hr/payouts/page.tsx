import type { Metadata } from "next";
import { formatPaiseToInr } from "@/lib/opportunities/ambassador-services";
import type { PayoutStatus } from "@/lib/opportunities/payout-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { PayoutQueueActions, VerifyUpiButton } from "./payout-queue-actions";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Payout Queue",
  description:
    "Review and record manual UPI payouts and verify ambassador UPI IDs.",
};

export const dynamic = "force-dynamic";

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusBadgeClass(status: string): string {
  if (status === "paid") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "rejected" || status === "payment_failed") {
    return `${styles.badge} ${styles.badgeError}`;
  }
  return `${styles.badge} ${styles.badgeAccent}`;
}

export default async function HrPayoutsPage() {
  const { supabase } = await getAuthenticatedUser();

  const [{ data: payoutRows }, { data: unverifiedAccounts }] = supabase
    ? await Promise.all([
        supabase
          .from("payout_requests")
          .select(
            "id, ambassador_id, coins, amount_paise, upi_id, status, utr, reason, requested_at, decided_at, paid_at"
          )
          .order("requested_at", { ascending: true }),
        supabase
          .from("payout_accounts")
          .select("ambassador_id, upi_id, updated_at")
          .is("verified_at", null)
          .order("updated_at", { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }];

  const allPayouts = payoutRows || [];
  const pendingUpi = unverifiedAccounts || [];

  const profileIds = Array.from(
    new Set([
      ...allPayouts.map((p) => p.ambassador_id),
      ...pendingUpi.map((a) => a.ambassador_id),
    ])
  );

  const { data: profiles } =
    supabase && profileIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, phone, city")
          .in("id", profileIds)
      : { data: [] };

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

  // Queue is sorted oldest first (requested_at ASC from query).
  const openQueue = allPayouts.filter(
    (p) => p.status === "requested" || p.status === "payment_failed"
  );
  // History sorted newest decision/request first for easier auditing.
  const history = [...allPayouts]
    .filter((p) => p.status === "paid" || p.status === "rejected")
    .sort((a, b) => {
      const aTime = new Date(a.decided_at || a.requested_at).getTime();
      const bTime = new Date(b.decided_at || b.requested_at).getTime();
      return bTime - aTime;
    });

  const requestedCount = allPayouts.filter((p) => p.status === "requested").length;
  const failedCount = allPayouts.filter(
    (p) => p.status === "payment_failed"
  ).length;
  const paidTotalPaise = allPayouts
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount_paise || 0), 0);

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Payouts</h1>
          <p className={styles.subtitle}>
            Pay verified UPI IDs manually in your bank app, then record the UTR
            here. Queue is sorted oldest first.
          </p>
        </div>
      </div>

      <section className={styles.statGrid} aria-label="Payout summary">
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Requested</span>
          <span className={styles.statValue}>{requestedCount}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Payment failed</span>
          <span className={styles.statValue}>{failedCount}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>UPI to verify</span>
          <span className={styles.statValue}>{pendingUpi.length}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Total paid</span>
          <span className={styles.statValue}>
            {formatPaiseToInr(paidTotalPaise)}
          </span>
        </article>
      </section>

      <div className={styles.stack}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Open payout queue (oldest first)</h2>
          {openQueue.length === 0 ? (
            <div className={styles.emptyBox}>
              No open payout requests right now.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ambassador</th>
                    <th>Requested</th>
                    <th>Coins</th>
                    <th>Amount</th>
                    <th>UPI ID</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {openQueue.map((req) => {
                    const prof = profileMap.get(req.ambassador_id);
                    return (
                      <tr key={req.id}>
                        <td>
                          <div className={styles.nameCell}>
                            {prof?.full_name || "Ambassador"}
                          </div>
                          <div className={styles.subMeta}>
                            {[prof?.city, prof?.phone]
                              .filter(Boolean)
                              .join(" · ") || req.ambassador_id.slice(0, 8)}
                          </div>
                        </td>
                        <td>{formatDateTime(req.requested_at)}</td>
                        <td>{req.coins}</td>
                        <td>
                          <strong>
                            {formatPaiseToInr(Number(req.amount_paise))}
                          </strong>
                        </td>
                        <td>{req.upi_id}</td>
                        <td>
                          <span className={statusBadgeClass(req.status)}>
                            {req.status.replace("_", " ")}
                          </span>
                          {req.reason && (
                            <div className={styles.subMeta}>{req.reason}</div>
                          )}
                        </td>
                        <td>
                          <PayoutQueueActions
                            requestId={req.id}
                            status={req.status as PayoutStatus}
                          />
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
          <h2 className={styles.panelTitle}>
            Unverified ambassador UPI IDs
          </h2>
          {pendingUpi.length === 0 ? (
            <div className={styles.emptyBox}>
              No ambassador UPI IDs are waiting for verification.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ambassador</th>
                    <th>UPI ID</th>
                    <th>Updated</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingUpi.map((acct) => {
                    const prof = profileMap.get(acct.ambassador_id);
                    return (
                      <tr key={acct.ambassador_id}>
                        <td>
                          <div className={styles.nameCell}>
                            {prof?.full_name || "Ambassador"}
                          </div>
                          <div className={styles.subMeta}>
                            {[prof?.city, prof?.phone]
                              .filter(Boolean)
                              .join(" · ") || acct.ambassador_id.slice(0, 8)}
                          </div>
                        </td>
                        <td>{acct.upi_id}</td>
                        <td>{formatDateTime(acct.updated_at)}</td>
                        <td>
                          <VerifyUpiButton ambassadorId={acct.ambassador_id} />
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
          <h2 className={styles.panelTitle}>Completed payout history</h2>
          {history.length === 0 ? (
            <div className={styles.emptyBox}>No completed payouts yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ambassador</th>
                    <th>Requested</th>
                    <th>Coins</th>
                    <th>Amount</th>
                    <th>UPI ID</th>
                    <th>Status</th>
                    <th>UTR / Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((req) => {
                    const prof = profileMap.get(req.ambassador_id);
                    return (
                      <tr key={req.id}>
                        <td>
                          <div className={styles.nameCell}>
                            {prof?.full_name || "Ambassador"}
                          </div>
                          <div className={styles.subMeta}>
                            {[prof?.city, prof?.phone]
                              .filter(Boolean)
                              .join(" · ") || req.ambassador_id.slice(0, 8)}
                          </div>
                        </td>
                        <td>{formatDateTime(req.requested_at)}</td>
                        <td>{req.coins}</td>
                        <td>{formatPaiseToInr(Number(req.amount_paise))}</td>
                        <td>{req.upi_id}</td>
                        <td>
                          <span className={statusBadgeClass(req.status)}>
                            {req.status.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          {req.utr ? `UTR: ${req.utr}` : req.reason || "—"}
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
