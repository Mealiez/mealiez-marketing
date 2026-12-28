"use client";

import { useActionState } from "react";
import { saveUpiIdAction } from "@/lib/opportunities/ambassador-actions";
import type { AmbassadorActionResult } from "@/lib/opportunities/ambassador-services";
import styles from "../ambassador.module.css";

const initialState: AmbassadorActionResult = { ok: false };

interface UpiSettingsFormProps {
  currentUpiId: string;
  verifiedAt: string | null;
}

function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function UpiSettingsForm({
  currentUpiId,
  verifiedAt,
}: UpiSettingsFormProps) {
  // All hooks unconditionally at the top above any early return.
  const [state, formAction, pending] = useActionState(
    saveUpiIdAction,
    initialState
  );

  const isVerified = Boolean(verifiedAt);

  if (isVerified && verifiedAt) {
    return (
      <section className={styles.panel}>
        <div
          className={styles.actionsRow}
          style={{
            justifyContent: "space-between",
            marginBottom: "var(--space-4)",
          }}
        >
          <h2 className={styles.panelTitle} style={{ margin: 0 }}>
            UPI ID
          </h2>
          <span className={`${styles.badge} ${styles.badgeSuccess}`}>
            Verified
          </span>
        </div>

        <div className={styles.field}>
          <label htmlFor="upi-id-locked" className={styles.label}>
            Verified UPI ID
          </label>
          <input
            id="upi-id-locked"
            type="text"
            value={currentUpiId}
            readOnly
            className={styles.input}
          />
          <p className={styles.helpText}>
            Verified on {formatDateTime(verifiedAt)}. Verified UPI IDs cannot be
            edited here; contact HR if you need to change it.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.panel}>
      <div
        className={styles.actionsRow}
        style={{
          justifyContent: "space-between",
          marginBottom: "var(--space-4)",
        }}
      >
        <h2 className={styles.panelTitle} style={{ margin: 0 }}>
          UPI ID
        </h2>
        {currentUpiId ? (
          <span className={`${styles.badge} ${styles.badgeAccent}`}>
            Waiting for HR to verify
          </span>
        ) : (
          <span className={styles.badge}>Not added</span>
        )}
      </div>

      {currentUpiId && (
        <div
          className={styles.alertInfo}
          style={{ marginBottom: "var(--space-4)" }}
        >
          Waiting for HR to verify your UPI ID. You can still edit it while it
          is unverified.
        </div>
      )}

      <form action={formAction} className={styles.form} noValidate>
        {state.error && (
          <div className={styles.alertError} role="alert">
            {state.error}
          </div>
        )}
        {state.ok && state.message && (
          <div className={styles.alertSuccess} role="status">
            {state.message}
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="upi-id" className={styles.label}>
            UPI ID
          </label>
          <input
            id="upi-id"
            name="upiId"
            type="text"
            required
            defaultValue={currentUpiId}
            placeholder="yourname@upi"
            autoComplete="off"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.upiId)}
            aria-describedby={
              state.fieldErrors?.upiId
                ? "upi-id-error upi-id-help"
                : "upi-id-help"
            }
          />
          <p id="upi-id-help" className={styles.helpText}>
            Payouts are sent manually to your verified UPI ID. We never ask for
            or store bank account numbers.
          </p>
          {state.fieldErrors?.upiId && (
            <p id="upi-id-error" className={styles.fieldError}>
              {state.fieldErrors.upiId}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={pending}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {pending ? "Saving..." : currentUpiId ? "Update UPI ID" : "Save UPI ID"}
        </button>
      </form>
    </section>
  );
}
