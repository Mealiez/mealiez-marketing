"use client";

import { useActionState } from "react";
import {
  approveRewardRuleAction,
  awardPointsAdjustmentAction,
  createRewardRuleAction,
} from "@/lib/opportunities/rules-tasks-actions";
import type { RulesTasksActionResult } from "@/lib/opportunities/rules-tasks-services";
import styles from "../hr.module.css";

const initialState: RulesTasksActionResult = { ok: false };

export function CreateRewardRuleForm() {
  const [state, formAction, pending] = useActionState(
    createRewardRuleAction,
    initialState
  );

  return (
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

      <div className={styles.dl}>
        <div className={styles.field}>
          <label htmlFor="coins-per-point" className={styles.label}>
            Coins per point
          </label>
          <input
            id="coins-per-point"
            name="coinsPerPoint"
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="e.g. 1"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.coinsPerPoint)}
          />
          {state.fieldErrors?.coinsPerPoint && (
            <p className={styles.fieldError}>{state.fieldErrors.coinsPerPoint}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="money-per-coin" className={styles.label}>
            Paise per coin (100 = ₹1)
          </label>
          <input
            id="money-per-coin"
            name="moneyPerCoinPaise"
            type="number"
            step="1"
            min="0"
            required
            placeholder="e.g. 100"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.moneyPerCoinPaise)}
          />
          {state.fieldErrors?.moneyPerCoinPaise && (
            <p className={styles.fieldError}>
              {state.fieldErrors.moneyPerCoinPaise}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="min-coins" className={styles.label}>
            Min coins to request
          </label>
          <input
            id="min-coins"
            name="minCoinsToRequest"
            type="number"
            step="1"
            min="0"
            required
            placeholder="e.g. 500"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.minCoinsToRequest)}
          />
          {state.fieldErrors?.minCoinsToRequest && (
            <p className={styles.fieldError}>
              {state.fieldErrors.minCoinsToRequest}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="max-coins" className={styles.label}>
            Max coins (optional)
          </label>
          <input
            id="max-coins"
            name="maxCoinsPerRequest"
            type="number"
            step="1"
            min="1"
            placeholder="No cap"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.maxCoinsPerRequest)}
          />
          {state.fieldErrors?.maxCoinsPerRequest && (
            <p className={styles.fieldError}>
              {state.fieldErrors.maxCoinsPerRequest}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="cooldown-days" className={styles.label}>
            Cooldown days
          </label>
          <input
            id="cooldown-days"
            name="cooldownDays"
            type="number"
            step="1"
            min="0"
            required
            defaultValue="30"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.cooldownDays)}
          />
          {state.fieldErrors?.cooldownDays && (
            <p className={styles.fieldError}>{state.fieldErrors.cooldownDays}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="effective-from" className={styles.label}>
            Effective from (optional)
          </label>
          <input
            id="effective-from"
            name="effectiveFrom"
            type="datetime-local"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.effectiveFrom)}
          />
          {state.fieldErrors?.effectiveFrom && (
            <p className={styles.fieldError}>{state.fieldErrors.effectiveFrom}</p>
          )}
        </div>
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {pending ? "Creating rule..." : "Create new reward rule"}
        </button>
      </div>
    </form>
  );
}

export function ApproveRuleButton({
  ruleId,
  createdByCurrentUser,
}: {
  ruleId: string;
  createdByCurrentUser: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    approveRewardRuleAction,
    initialState
  );

  if (createdByCurrentUser) {
    return (
      <span className={styles.subMeta}>
        Created by you — a second HR user must approve.
      </span>
    );
  }

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="ruleId" value={ruleId} />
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
        className={`btn-primary ${styles.compactBtn}`}
      >
        {pending ? "Approving..." : "Approve rule"}
      </button>
    </form>
  );
}

export function AwardPointsAdjustmentForm({
  ambassadors,
}: {
  ambassadors: Array<{ id: string; label: string }>;
}) {
  const [state, formAction, pending] = useActionState(
    awardPointsAdjustmentAction,
    initialState
  );

  if (ambassadors.length === 0) {
    return (
      <div className={styles.emptyBox}>
        No ambassadors available for point adjustments yet.
      </div>
    );
  }

  return (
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

      <div className={styles.dl}>
        <div className={styles.field}>
          <label htmlFor="adj-ambassador" className={styles.label}>
            Ambassador
          </label>
          <select
            id="adj-ambassador"
            name="ambassadorId"
            required
            defaultValue=""
            className={styles.select}
            aria-invalid={Boolean(state.fieldErrors?.ambassadorId)}
          >
            <option value="" disabled>
              Select ambassador
            </option>
            {ambassadors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          {state.fieldErrors?.ambassadorId && (
            <p className={styles.fieldError}>{state.fieldErrors.ambassadorId}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="adj-points" className={styles.label}>
            Points (can be negative)
          </label>
          <input
            id="adj-points"
            name="points"
            type="number"
            step="0.01"
            required
            placeholder="e.g. 10 or -5"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.points)}
          />
          {state.fieldErrors?.points && (
            <p className={styles.fieldError}>{state.fieldErrors.points}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="adj-reason" className={styles.label}>
            Reason (required)
          </label>
          <input
            id="adj-reason"
            name="reason"
            type="text"
            required
            maxLength={500}
            placeholder="Bonus for hostel event"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.reason)}
          />
          {state.fieldErrors?.reason && (
            <p className={styles.fieldError}>{state.fieldErrors.reason}</p>
          )}
        </div>
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className={`btn-outline ${styles.compactBtn}`}
        >
          {pending ? "Recording..." : "Record point adjustment"}
        </button>
      </div>
    </form>
  );
}
