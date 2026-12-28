"use client";

import { useActionState } from "react";
import {
  acceptApplicationAction,
  rejectApplicationAction,
  updateApplicationStageAction,
} from "@/lib/opportunities/hr-actions";
import {
  DECIDABLE_STATUSES,
  type ApplicationStatus,
  type HrActionResult,
} from "@/lib/opportunities/hr-services";
import styles from "../../hr.module.css";

const initialState: HrActionResult = { ok: false };

interface OptionItem {
  id: string;
  label: string;
}

interface ApplicationDecisionsProps {
  applicationId: string;
  currentStatus: ApplicationStatus;
  cohorts: OptionItem[];
  campuses: OptionItem[];
}

export function ApplicationDecisions({
  applicationId,
  currentStatus,
  cohorts,
  campuses,
}: ApplicationDecisionsProps) {
  // All hooks unconditionally at the top above any early return.
  const [stageState, stageFormAction, stagePending] = useActionState(
    updateApplicationStageAction,
    initialState
  );
  const [acceptState, acceptFormAction, acceptPending] = useActionState(
    acceptApplicationAction,
    initialState
  );
  const [rejectState, rejectFormAction, rejectPending] = useActionState(
    rejectApplicationAction,
    initialState
  );

  const isDecidable = DECIDABLE_STATUSES.includes(currentStatus);

  if (!isDecidable) {
    return (
      <div className={styles.panel}>
        <h2 className={styles.panelTitle}>Decision</h2>
        <div className={styles.alertInfo}>
          This application is already{" "}
          <strong>{currentStatus.replace("_", " ")}</strong>. No further
          accept or reject actions are available.
        </div>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Update stage</h2>
        <form action={stageFormAction} className={styles.form}>
          <input type="hidden" name="applicationId" value={applicationId} />

          {stageState.error && (
            <div className={styles.alertError} role="alert">
              {stageState.error}
            </div>
          )}
          {stageState.ok && stageState.message && (
            <div className={styles.alertSuccess} role="status">
              {stageState.message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="stage-status" className={styles.label}>
              Stage
            </label>
            <select
              id="stage-status"
              name="status"
              defaultValue={
                currentStatus === "in_review" ? "interview" : "in_review"
              }
              className={styles.select}
            >
              <option value="in_review">In review</option>
              <option value="interview">Interview</option>
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="stage-reason" className={styles.label}>
              Note (optional)
            </label>
            <input
              id="stage-reason"
              name="reason"
              type="text"
              placeholder="Short note for the event log"
              className={styles.input}
            />
          </div>

          <button
            type="submit"
            disabled={stagePending}
            className={`btn-outline ${styles.compactBtn}`}
          >
            {stagePending ? "Updating..." : "Update stage"}
          </button>
        </form>
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Accept application</h2>
        <form action={acceptFormAction} className={styles.form}>
          <input type="hidden" name="applicationId" value={applicationId} />

          {acceptState.error && (
            <div className={styles.alertError} role="alert">
              {acceptState.error}
            </div>
          )}
          {acceptState.ok && acceptState.message && (
            <div className={styles.alertSuccess} role="status">
              {acceptState.message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="accept-cohort" className={styles.label}>
              Cohort (optional)
            </label>
            <select
              id="accept-cohort"
              name="cohortId"
              defaultValue=""
              className={styles.select}
            >
              <option value="">No cohort yet</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="accept-campus" className={styles.label}>
              Campus (optional)
            </label>
            <select
              id="accept-campus"
              name="campusId"
              defaultValue=""
              className={styles.select}
            >
              <option value="">No campus yet</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="accept-reason" className={styles.label}>
              Reason / note (optional)
            </label>
            <textarea
              id="accept-reason"
              name="reason"
              placeholder="Optional acceptance note"
              className={styles.textarea}
            />
          </div>

          <button
            type="submit"
            disabled={acceptPending}
            className={`btn-primary ${styles.compactBtn}`}
          >
            {acceptPending ? "Accepting..." : "Accept application"}
          </button>
        </form>
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Reject application</h2>
        <form action={rejectFormAction} className={styles.form} noValidate>
          <input type="hidden" name="applicationId" value={applicationId} />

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
            <label htmlFor="reject-reason" className={styles.label}>
              Reason (required)
            </label>
            <textarea
              id="reject-reason"
              name="reason"
              required
              maxLength={500}
              placeholder="Explain why this application is rejected"
              className={styles.textarea}
              aria-invalid={Boolean(rejectState.fieldErrors?.reason)}
              aria-describedby={
                rejectState.fieldErrors?.reason
                  ? "reject-reason-error"
                  : undefined
              }
            />
            {rejectState.fieldErrors?.reason && (
              <p id="reject-reason-error" className={styles.fieldError}>
                {rejectState.fieldErrors.reason}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={rejectPending}
            className={styles.dangerBtn}
          >
            {rejectPending ? "Rejecting..." : "Reject application"}
          </button>
        </form>
      </section>
    </div>
  );
}
