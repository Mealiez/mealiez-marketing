"use client";

import { useActionState } from "react";
import {
  markPayoutFailedAction,
  markPayoutPaidAction,
  rejectPayoutAction,
  verifyUpiAccountAction,
} from "@/lib/opportunities/payout-actions";
import {
  MAX_PAYOUT_REASON_LENGTH,
  MAX_UTR_LENGTH,
  MIN_UTR_LENGTH,
  type PayoutActionResult,
  type PayoutStatus,
} from "@/lib/opportunities/payout-services";
import styles from "../hr.module.css";

const initialState: PayoutActionResult = { ok: false };

interface PayoutQueueActionsProps {
  requestId: string;
  status: PayoutStatus;
}

export function PayoutQueueActions({
  requestId,
  status,
}: PayoutQueueActionsProps) {
  // All hooks unconditionally at the top above any early return.
  const [paidState, paidFormAction, paidPending] = useActionState(
    markPayoutPaidAction,
    initialState
  );
  const [failedState, failedFormAction, failedPending] = useActionState(
    markPayoutFailedAction,
    initialState
  );
  const [rejectState, rejectFormAction, rejectPending] = useActionState(
    rejectPayoutAction,
    initialState
  );

  const canPayOrReject = status === "requested" || status === "payment_failed";
  const canMarkFailed = status === "requested";

  if (!canPayOrReject) {
    return (
      <span className={styles.subMeta}>No actions available.</span>
    );
  }

  return (
    <div className={styles.stack} style={{ gap: "var(--space-3)", minWidth: 260 }}>
      <form action={paidFormAction} className={styles.form} noValidate>
        <input type="hidden" name="requestId" value={requestId} />
        {paidState.error && (
          <div className={styles.alertError} role="alert">
            {paidState.error}
          </div>
        )}
        {paidState.ok && paidState.message && (
          <div className={styles.alertSuccess} role="status">
            {paidState.message}
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor={`utr-${requestId}`} className={styles.label}>
            UPI reference (UTR)
          </label>
          <input
            id={`utr-${requestId}`}
            name="utr"
            type="text"
            required
            minLength={MIN_UTR_LENGTH}
            maxLength={MAX_UTR_LENGTH}
            placeholder="Min 6 characters"
            className={styles.input}
            aria-invalid={Boolean(paidState.fieldErrors?.utr)}
            aria-describedby={
              paidState.fieldErrors?.utr ? `utr-error-${requestId}` : undefined
            }
          />
          {paidState.fieldErrors?.utr && (
            <p id={`utr-error-${requestId}`} className={styles.fieldError}>
              {paidState.fieldErrors.utr}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={paidPending}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {paidPending ? "Saving..." : "Mark paid"}
        </button>
      </form>

      {canMarkFailed && (
        <form action={failedFormAction} className={styles.form} noValidate>
          <input type="hidden" name="requestId" value={requestId} />
          {failedState.error && (
            <div className={styles.alertError} role="alert">
              {failedState.error}
            </div>
          )}
          {failedState.ok && failedState.message && (
            <div className={styles.alertSuccess} role="status">
              {failedState.message}
            </div>
          )}
          <div className={styles.field}>
            <label htmlFor={`fail-${requestId}`} className={styles.label}>
              Failure reason
            </label>
            <input
              id={`fail-${requestId}`}
              name="reason"
              type="text"
              required
              maxLength={MAX_PAYOUT_REASON_LENGTH}
              placeholder="Reason transfer failed"
              className={styles.input}
              aria-invalid={Boolean(failedState.fieldErrors?.reason)}
              aria-describedby={
                failedState.fieldErrors?.reason
                  ? `fail-error-${requestId}`
                  : undefined
              }
            />
            {failedState.fieldErrors?.reason && (
              <p id={`fail-error-${requestId}`} className={styles.fieldError}>
                {failedState.fieldErrors.reason}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={failedPending}
            className={`btn-outline ${styles.compactBtn}`}
          >
            {failedPending ? "Saving..." : "Mark failed"}
          </button>
        </form>
      )}

      <form action={rejectFormAction} className={styles.form} noValidate>
        <input type="hidden" name="requestId" value={requestId} />
        {rejectState.error && (
          <div className={styles.alertError} role="alert">
            {rejectState.error}
          </div>
        )}
        {rejectState.ok && rejectState.message && (
          <div className={styles.alertSuccess} role="status">
            {rejectState.message}
          </div>
        )}
        <div className={styles.field}>
          <label htmlFor={`reject-${requestId}`} className={styles.label}>
            Rejection reason
          </label>
          <input
            id={`reject-${requestId}`}
            name="reason"
            type="text"
            required
            maxLength={MAX_PAYOUT_REASON_LENGTH}
            placeholder="Required to reject"
            className={styles.input}
            aria-invalid={Boolean(rejectState.fieldErrors?.reason)}
            aria-describedby={
              rejectState.fieldErrors?.reason
                ? `reject-error-${requestId}`
                : undefined
            }
          />
          {rejectState.fieldErrors?.reason && (
            <p id={`reject-error-${requestId}`} className={styles.fieldError}>
              {rejectState.fieldErrors.reason}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={rejectPending}
          className={styles.dangerBtn}
        >
          {rejectPending ? "Rejecting..." : "Reject"}
        </button>
      </form>
    </div>
  );
}

export function VerifyUpiButton({ ambassadorId }: { ambassadorId: string }) {
  const [state, formAction, pending] = useActionState(
    verifyUpiAccountAction,
    initialState
  );

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="ambassadorId" value={ambassadorId} />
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
      <button
        type="submit"
        disabled={pending}
        className={`btn-outline ${styles.compactBtn}`}
      >
        {pending ? "Verifying..." : "Verify UPI ID"}
      </button>
    </form>
  );
}
