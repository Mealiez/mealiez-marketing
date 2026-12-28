"use client";

import { useActionState } from "react";
import Link from "next/link";
import { formatPaiseToInr } from "@/lib/opportunities/ambassador-services";
import { requestPayoutAction } from "@/lib/opportunities/payout-actions";
import type { PayoutActionResult } from "@/lib/opportunities/payout-services";
import styles from "../ambassador.module.css";

const initialState: PayoutActionResult = { ok: false };

interface RequestPayoutPanelProps {
  coinsAvailable: number;
  minCoinsRequired: number | null;
  maxCoinsPerRequest: number | null;
  cooldownDays: number | null;
  hasActiveRule: boolean;
  ambassadorStatus: string | null;
  hasUpi: boolean;
  upiVerified: boolean;
  hasOpenRequest: boolean;
  nextEligibleAt: string | null;
}

export function RequestPayoutPanel({
  coinsAvailable,
  minCoinsRequired,
  maxCoinsPerRequest,
  cooldownDays,
  hasActiveRule,
  ambassadorStatus,
  hasUpi,
  upiVerified,
  hasOpenRequest,
  nextEligibleAt,
}: RequestPayoutPanelProps) {
  // All hooks unconditionally at the top above any early return.
  const [state, formAction, pending] = useActionState(
    requestPayoutAction,
    initialState
  );

  const meetsMinimum =
    minCoinsRequired !== null &&
    coinsAvailable > 0 &&
    coinsAvailable >= minCoinsRequired;
  const isActiveAmbassador = ambassadorStatus === "active";
  const inCooldown = Boolean(nextEligibleAt);
  const canSubmit =
    hasActiveRule &&
    isActiveAmbassador &&
    upiVerified &&
    !hasOpenRequest &&
    !inCooldown &&
    meetsMinimum;

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>Request payout</h2>

      <dl className={styles.dl} style={{ marginBottom: "var(--space-4)" }}>
        <div>
          <dt className={styles.dt}>Coins available</dt>
          <dd className={styles.dd}>{coinsAvailable}</dd>
        </div>
        <div>
          <dt className={styles.dt}>Minimum required</dt>
          <dd className={styles.dd}>
            {minCoinsRequired !== null ? `${minCoinsRequired} coins` : "Not set"}
          </dd>
        </div>
        <div>
          <dt className={styles.dt}>Maximum per request</dt>
          <dd className={styles.dd}>
            {maxCoinsPerRequest !== null
              ? `${maxCoinsPerRequest} coins`
              : "No cap"}
          </dd>
        </div>
        <div>
          <dt className={styles.dt}>Cooldown</dt>
          <dd className={styles.dd}>
            {cooldownDays !== null ? `${cooldownDays} days` : "—"}
          </dd>
        </div>
      </dl>

      {state.error && (
        <div
          className={styles.alertError}
          role="alert"
          style={{ marginBottom: "var(--space-3)" }}
        >
          {state.error}
        </div>
      )}

      {state.ok && state.message && (
        <div
          className={styles.alertSuccess}
          role="status"
          style={{ marginBottom: "var(--space-3)" }}
        >
          <p style={{ margin: 0 }}>{state.message}</p>
          {state.payout && (
            <p style={{ margin: "6px 0 0", fontWeight: 400 }}>
              Server recorded <strong>{state.payout.coins} coins</strong> for{" "}
              <strong>{formatPaiseToInr(state.payout.amount_paise)}</strong> to{" "}
              <strong>{state.payout.upi_id}</strong>.
            </p>
          )}
        </div>
      )}

      {!hasActiveRule && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          HR has not approved a reward rule yet. Payout requests open once a rule
          is active.
        </div>
      )}

      {hasActiveRule && !isActiveAmbassador && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          Only active ambassadors can request payouts.
        </div>
      )}

      {hasActiveRule && isActiveAmbassador && !hasUpi && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          Add your UPI ID in{" "}
          <Link href="/portal/ambassador/settings" className={styles.inlineLink}>
            Settings
          </Link>{" "}
          before requesting a payout.
        </div>
      )}

      {hasActiveRule && isActiveAmbassador && hasUpi && !upiVerified && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          Waiting for HR to verify your UPI ID before you can request a payout.
        </div>
      )}

      {hasOpenRequest && !state.ok && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          You already have an open payout request being processed by HR.
        </div>
      )}

      {!hasOpenRequest && nextEligibleAt && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-3)" }}
        >
          Next payout request allowed after {nextEligibleAt}.
        </div>
      )}

      {hasActiveRule &&
        isActiveAmbassador &&
        upiVerified &&
        !hasOpenRequest &&
        !inCooldown &&
        !meetsMinimum && (
          <div
            className={styles.alertInfo}
            style={{ marginBottom: "var(--space-3)" }}
          >
            You need at least {minCoinsRequired} available coins to request a
            payout.
          </div>
        )}

      <form action={formAction} className={styles.actionsRow}>
        <button
          type="submit"
          disabled={pending || !canSubmit}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {pending ? "Submitting request..." : "Request payout"}
        </button>
        <span className={styles.helpText}>
          No amount is sent from your browser. The server calculates your payout
          from your available coins and the live approved rule.
        </span>
      </form>
    </section>
  );
}
