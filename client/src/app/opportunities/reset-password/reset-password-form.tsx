"use client";

import { useActionState, useEffect, useRef } from "react";
import type { AuthActionResult } from "@/lib/opportunities/auth-services";
import { updatePasswordAction } from "@/lib/opportunities/auth-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/opportunities/validation";
import styles from "../auth.module.css";

const initialState: AuthActionResult = { ok: false };

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialState
  );
  const redirectedRef = useRef(false);

  const redirectTarget = state.ok ? state.redirectTo : undefined;

  useEffect(() => {
    if (!redirectTarget || redirectedRef.current) return;
    redirectedRef.current = true;
    window.location.assign(redirectTarget);
  }, [redirectTarget]);

  if (redirectTarget) {
    return (
      <div className={styles.alertSuccess} role="status">
        Password updated. Redirecting...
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

      <div className={styles.field}>
        <label htmlFor="reset-new-password" className={styles.label}>
          New password
        </label>
        <input
          id="reset-new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
          className={`${styles.input} ${state.fieldErrors?.password ? styles.inputInvalid : ""}`}
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={
            state.fieldErrors?.password ? "reset-new-password-error" : undefined
          }
        />
        {state.fieldErrors?.password && (
          <p id="reset-new-password-error" className={styles.fieldError}>
            {state.fieldErrors.password}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="reset-confirm-password" className={styles.label}>
          Confirm new password
        </label>
        <input
          id="reset-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          placeholder="Re-enter your new password"
          className={`${styles.input} ${state.fieldErrors?.confirmPassword ? styles.inputInvalid : ""}`}
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          aria-describedby={
            state.fieldErrors?.confirmPassword
              ? "reset-confirm-password-error"
              : undefined
          }
        />
        {state.fieldErrors?.confirmPassword && (
          <p id="reset-confirm-password-error" className={styles.fieldError}>
            {state.fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`btn-primary ${styles.submitBtn}`}
      >
        {pending ? "Saving..." : "Update password"}
      </button>
    </form>
  );
}
