import type { Metadata } from "next";
import Link from "next/link";
import { formatPaiseToInr } from "@/lib/opportunities/ambassador-services";
import { computeNextEligiblePayoutIso } from "@/lib/opportunities/payout-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { RequestPayoutPanel } from "./request-payout-panel";
import styles from "../ambassador.module.css";

export const metadata: Metadata = {
  title: "Earnings",
  description:
    "View your ambassador points, coins, published reward rate, and server-recorded payout amounts.",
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

function payoutBadgeClass(status: string): string {
  if (status === "paid") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "rejected" || status === "payment_failed") {
    return `${styles.badge} ${styles.badgeError}`;
  }
  return `${styles.badge} ${styles.badgeAccent}`;
}

export default async function AmbassadorEarningsPage() {
  const { supabase, user } = await getAuthenticatedUser();

  const [
    { data: ambassador },
    { data: payoutAccount },
    { data: wallet },
    { data: activeRule },
    { data: payoutRequests },
    { data: coinLedger },
    { data: scoreLedger },
  ] =
    supabase && user
      ? await Promise.all([
          supabase
            .from("ambassadors")
            .select("status")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("payout_accounts")
            .select("upi_id, verified_at")
            .eq("ambassador_id", user.id)
            .maybeSingle(),
          supabase
            .from("ambassador_wallet")
            .select(
              "points_total, coins_earned, coins_available, coins_in_request, coins_paid"
            )
            .eq("ambassador_id", user.id)
            .maybeSingle(),
          supabase
            .from("active_reward_rule")
            .select(
              "coins_per_point, money_per_coin_paise, min_coins_to_request, max_coins_per_request, cooldown_days, effective_from"
            )
            .maybeSingle(),
          supabase
            .from("payout_requests")
            .select(
              "id, coins, amount_paise, upi_id, status, utr, reason, requested_at, decided_at, paid_at"
            )
            .eq("ambassador_id", user.id)
            .order("requested_at", { ascending: false }),
          supabase
            .from("coin_ledger")
            .select("id, entry_type, coins, reason, created_at")
            .eq("ambassador_id", user.id)
            .order("created_at", { ascending: false })
            .limit(50),
          supabase
            .from("score_ledger")
            .select("id, source, points, reason, created_at")
            .eq("ambassador_id", user.id)
            .order("created_at", { ascending: false })
            .limit(50),
        ])
      : [
          { data: null },
          { data: null },
          { data: null },
          { data: null },
          { data: [] },
          { data: [] },
          { data: [] },
        ];

  const payouts = payoutRequests || [];
  // Sum only server-recorded amount_paise stored in payout_requests (never calculated from rates).
  const totalPaidPaise = payouts
    .filter((r) => r.status === "paid")
    .reduce((sum, r) => sum + Number(r.amount_paise || 0), 0);
  const openRequestPaise = payouts
    .filter((r) => r.status === "requested" || r.status === "payment_failed")
    .reduce((sum, r) => sum + Number(r.amount_paise || 0), 0);
  const hasOpenRequest = payouts.some(
    (r) => r.status === "requested" || r.status === "payment_failed"
  );

  const nextEligibleIso =
    activeRule && typeof activeRule.cooldown_days === "number"
      ? computeNextEligiblePayoutIso(payouts, activeRule.cooldown_days)
      : null;
  const nextEligibleAt = nextEligibleIso
    ? formatDateTime(nextEligibleIso)
    : null;

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Earnings</h1>
          <p className={styles.subtitle}>
            Your points, coin balance, published reward rate, and server-recorded
            payouts.
          </p>
        </div>
        <Link href="/portal/ambassador/settings" className="btn-outline">
          UPI settings
        </Link>
      </div>

      <section className={styles.statGrid} aria-label="Earnings totals">
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Points total</span>
          <span className={styles.statValue}>
            {Number(wallet?.points_total ?? 0)}
          </span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins earned</span>
          <span className={styles.statValue}>
            {Number(wallet?.coins_earned ?? 0)}
          </span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins available</span>
          <span className={styles.statValue}>
            {Number(wallet?.coins_available ?? 0)}
          </span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Coins in request</span>
          <span className={styles.statValue}>
            {Number(wallet?.coins_in_request ?? 0)}
          </span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statLabel}>Amount paid</span>
          <span className={styles.statValue}>
            {formatPaiseToInr(totalPaidPaise)}
          </span>
          <span className={styles.statHint}>
            {Number(wallet?.coins_paid ?? 0)} coins paid
          </span>
        </article>
      </section>

      <div className={styles.stack}>
        <RequestPayoutPanel
          coinsAvailable={Number(wallet?.coins_available ?? 0)}
          minCoinsRequired={
            activeRule ? Number(activeRule.min_coins_to_request) : null
          }
          maxCoinsPerRequest={
            activeRule && activeRule.max_coins_per_request != null
              ? Number(activeRule.max_coins_per_request)
              : null
          }
          cooldownDays={activeRule ? Number(activeRule.cooldown_days) : null}
          hasActiveRule={Boolean(activeRule)}
          ambassadorStatus={
            typeof ambassador?.status === "string" ? ambassador.status : null
          }
          hasUpi={Boolean(payoutAccount?.upi_id)}
          upiVerified={Boolean(payoutAccount?.verified_at)}
          hasOpenRequest={hasOpenRequest}
          nextEligibleAt={nextEligibleAt}
        />

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Current published rule</h2>
          {!activeRule ? (
            <div className={styles.emptyBox}>
              HR has not approved a reward rule yet.
            </div>
          ) : (
            <>
              <dl className={styles.dl}>
                <div>
                  <dt className={styles.dt}>Coins per point</dt>
                  <dd className={styles.dd}>
                    {Number(activeRule.coins_per_point)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Value per coin</dt>
                  <dd className={styles.dd}>
                    {formatPaiseToInr(Number(activeRule.money_per_coin_paise))}
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Minimum coins to request</dt>
                  <dd className={styles.dd}>
                    {Number(activeRule.min_coins_to_request)}
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Maximum coins per request</dt>
                  <dd className={styles.dd}>
                    {activeRule.max_coins_per_request != null
                      ? Number(activeRule.max_coins_per_request)
                      : "No cap"}
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Cooldown</dt>
                  <dd className={styles.dd}>
                    {Number(activeRule.cooldown_days)} days
                  </dd>
                </div>
                <div>
                  <dt className={styles.dt}>Open request amount</dt>
                  <dd className={styles.dd}>
                    {formatPaiseToInr(openRequestPaise)}
                  </dd>
                </div>
              </dl>
              <p className={styles.helpText} style={{ marginTop: "var(--space-4)" }}>
                Final payout amounts are calculated by the server when you submit
                a payout request.
              </p>
            </>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Payout requests</h2>
          {payouts.length === 0 ? (
            <div className={styles.emptyBox}>No payout requests yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Requested</th>
                    <th>Coins</th>
                    <th>Amount</th>
                    <th>UPI ID</th>
                    <th>Status</th>
                    <th>UTR / Note</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.map((req) => (
                    <tr key={req.id}>
                      <td>{formatDateTime(req.requested_at)}</td>
                      <td>{req.coins}</td>
                      <td>{formatPaiseToInr(Number(req.amount_paise))}</td>
                      <td>{req.upi_id}</td>
                      <td>
                        <span className={payoutBadgeClass(req.status)}>
                          {req.status.replace("_", " ")}
                        </span>
                      </td>
                      <td>{req.utr || req.reason || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className={styles.gridTwo}>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Coin ledger</h2>
            {!coinLedger || coinLedger.length === 0 ? (
              <div className={styles.emptyBox}>No coin entries yet.</div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Coins</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coinLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td>{formatDateTime(entry.created_at)}</td>
                        <td style={{ textTransform: "capitalize" }}>
                          {entry.entry_type}
                        </td>
                        <td>{entry.coins > 0 ? `+${entry.coins}` : entry.coins}</td>
                        <td>{entry.reason || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Score ledger</h2>
            {!scoreLedger || scoreLedger.length === 0 ? (
              <div className={styles.emptyBox}>No points recorded yet.</div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Source</th>
                      <th>Points</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scoreLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td>{formatDateTime(entry.created_at)}</td>
                        <td style={{ textTransform: "capitalize" }}>
                          {entry.source}
                        </td>
                        <td>{Number(entry.points)}</td>
                        <td>{entry.reason || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
