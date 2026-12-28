"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AuthActionResult } from "@/lib/opportunities/auth-services";
import {
  requestPasswordResetAction,
  resendSignupOtpAction,
  signInAction,
  signUpAction,
  verifyOtpAction,
} from "@/lib/opportunities/auth-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/opportunities/validation";
import styles from "@/app/opportunities/auth.module.css";

const initialState: AuthActionResult = { ok: false };

export type AuthMode = "login" | "sign-up" | "forgot";

interface StudentAuthFormProps {
  nextPath: string;
  initialMode?: "login" | "sign-up";
  initialError?: string;
}

export function StudentAuthForm({
  nextPath,
  initialMode = "login",
  initialError,
}: StudentAuthFormProps) {
  // All hooks run unconditionally at the top before any conditional returns.
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [signInState, signInFormAction, signInPending] = useActionState(
    signInAction,
    initialState
  );
  const [signUpState, signUpFormAction, signUpPending] = useActionState(
    signUpAction,
    initialState
  );
  const [otpState, otpFormAction, otpPending] = useActionState(
    verifyOtpAction,
    initialState
  );
  const [resetState, resetFormAction, resetPending] = useActionState(
    requestPasswordResetAction,
    initialState
  );

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const redirectedRef = useRef(false);

  const redirectTarget =
    (signInState.ok ? signInState.redirectTo : undefined) ||
    (signUpState.ok && !signUpState.needsEmailVerification
      ? signUpState.redirectTo
      : undefined) ||
    (otpState.ok ? otpState.redirectTo : undefined);

  useEffect(() => {
    if (!redirectTarget || redirectedRef.current) return;
    redirectedRef.current = true;
    window.location.assign(redirectTarget);
  }, [redirectTarget]);

  async function handleResend() {
    const targetEmail = signUpState.email || email;
    setResending(true);
    setResendMessage(null);
    setResendError(null);
    try {
      const res = await resendSignupOtpAction(targetEmail);
      if (res.ok) {
        setResendMessage(res.message || "Verification code sent.");
      } else {
        setResendError(res.error || "Could not resend the code.");
      }
    } finally {
      setResending(false);
    }
  }

  if (redirectTarget) {
    return (
      <div className={styles.alertInfo} role="status">
        You are signed in. Redirecting...
      </div>
    );
  }

  if (mode === "sign-up" && signUpState.needsEmailVerification) {
    const targetEmail = signUpState.email || email;
    return (
      <>
        <header className={styles.header}>
          <span className="section-label">Verify Email</span>
          <h1 className={styles.title}>Verify your email</h1>
          <p className={styles.subtitle}>
            Enter the verification code sent to {targetEmail} to finish creating
            your student account.
          </p>
        </header>

        <div className={styles.form}>
          <div className={styles.alertInfo} role="status">
            {signUpState.message ||
              "We sent a verification code to your email. Enter it below."}
          </div>

          {otpState.error && (
            <div className={styles.alertError} role="alert">
              {otpState.error}
            </div>
          )}
          {resendMessage && (
            <div className={styles.alertSuccess} role="status">
              {resendMessage}
            </div>
          )}
          {resendError && (
            <div className={styles.alertError} role="alert">
              {resendError}
            </div>
          )}

          <form key="otp-form" action={otpFormAction} className={styles.form} noValidate>
            <input type="hidden" name="email" value={targetEmail} />
            <input type="hidden" name="fullName" value={fullName} />
            <input type="hidden" name="phone" value={phone} />
            <input type="hidden" name="next" value={nextPath} />

            <div className={styles.field}>
              <label htmlFor="otp-token" className={styles.label}>
                Email verification code
              </label>
              <input
                id="otp-token"
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                placeholder="Enter code from your email"
                className={`${styles.input} ${otpState.fieldErrors?.token ? styles.inputInvalid : ""}`}
                aria-invalid={Boolean(otpState.fieldErrors?.token)}
                aria-describedby={
                  otpState.fieldErrors?.token ? "otp-token-error" : undefined
                }
              />
              {otpState.fieldErrors?.token && (
                <p id="otp-token-error" className={styles.fieldError}>
                  {otpState.fieldErrors.token}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={otpPending}
              className={`btn-primary ${styles.submitBtn}`}
            >
              {otpPending ? "Verifying..." : "Verify email"}
            </button>
          </form>

          <div className={styles.footerRow}>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className={styles.textButton}
            >
              {resending ? "Sending..." : "Resend code"}
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={styles.textButton}
            >
              Back to student login
            </button>
          </div>
        </div>
      </>
    );
  }

  if (mode === "forgot") {
    return (
      <>
        <header className={styles.header}>
          <span className="section-label">Student Portal</span>
          <h1 className={styles.title}>Reset password</h1>
          <p className={styles.subtitle}>
            Enter your email and we will send you a password reset link.
          </p>
        </header>

        <div className={styles.form}>
          {resetState.message && (
            <div className={styles.alertSuccess} role="status">
              {resetState.message}
            </div>
          )}
          {resetState.error && (
            <div className={styles.alertError} role="alert">
              {resetState.error}
            </div>
          )}

          <form key="forgot-form" action={resetFormAction} className={styles.form} noValidate>
            <div className={styles.field}>
              <label htmlFor="reset-email" className={styles.label}>
                Email address
              </label>
              <input
                id="reset-email"
                name="resetEmail"
                type="email"
                autoComplete="email"
                required
                placeholder="you@college.edu"
                className={`${styles.input} ${resetState.fieldErrors?.resetEmail ? styles.inputInvalid : ""}`}
                aria-invalid={Boolean(resetState.fieldErrors?.resetEmail)}
                aria-describedby={
                  resetState.fieldErrors?.resetEmail
                    ? "reset-email-error"
                    : undefined
                }
              />
              {resetState.fieldErrors?.resetEmail && (
                <p id="reset-email-error" className={styles.fieldError}>
                  {resetState.fieldErrors.resetEmail}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={resetPending}
              className={`btn-primary ${styles.submitBtn}`}
            >
              {resetPending ? "Sending link..." : "Send reset link"}
            </button>
          </form>

          <div className={styles.footerRow}>
            <button
              type="button"
              onClick={() => setMode("login")}
              className={styles.textButton}
            >
              Back to student login
            </button>
          </div>
        </div>
      </>
    );
  }

  if (mode === "sign-up") {
    return (
      <>
        <header className={styles.header}>
          <span className="section-label">Student Registration</span>
          <h1 className={styles.title}>Create student account</h1>
          <p className={styles.subtitle}>
            Register with your email and phone number. New accounts are
            registered as students by default.
          </p>
        </header>

        <form key="signup-form" action={signUpFormAction} className={styles.form} noValidate>
          <input type="hidden" name="next" value={nextPath} />

          {signUpState.error && (
            <div className={styles.alertError} role="alert">
              {signUpState.error}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="signup-full-name" className={styles.label}>
              Full name
            </label>
            <input
              id="signup-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className={`${styles.input} ${signUpState.fieldErrors?.fullName ? styles.inputInvalid : ""}`}
              aria-invalid={Boolean(signUpState.fieldErrors?.fullName)}
              aria-describedby={
                signUpState.fieldErrors?.fullName
                  ? "signup-full-name-error"
                  : undefined
              }
            />
            {signUpState.fieldErrors?.fullName && (
              <p id="signup-full-name-error" className={styles.fieldError}>
                {signUpState.fieldErrors.fullName}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="signup-email" className={styles.label}>
              Email address
            </label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className={`${styles.input} ${signUpState.fieldErrors?.email ? styles.inputInvalid : ""}`}
              aria-invalid={Boolean(signUpState.fieldErrors?.email)}
              aria-describedby={
                signUpState.fieldErrors?.email ? "signup-email-error" : undefined
              }
            />
            {signUpState.fieldErrors?.email && (
              <p id="signup-email-error" className={styles.fieldError}>
                {signUpState.fieldErrors.email}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="signup-phone" className={styles.label}>
              Phone number (India, 10 digits)
            </label>
            <input
              id="signup-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
              className={`${styles.input} ${signUpState.fieldErrors?.phone ? styles.inputInvalid : ""}`}
              aria-invalid={Boolean(signUpState.fieldErrors?.phone)}
              aria-describedby={
                signUpState.fieldErrors?.phone ? "signup-phone-error" : undefined
              }
            />
            {signUpState.fieldErrors?.phone && (
              <p id="signup-phone-error" className={styles.fieldError}>
                {signUpState.fieldErrors.phone}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="signup-password" className={styles.label}>
              Password
            </label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
              className={`${styles.input} ${signUpState.fieldErrors?.password ? styles.inputInvalid : ""}`}
              aria-invalid={Boolean(signUpState.fieldErrors?.password)}
              aria-describedby={
                signUpState.fieldErrors?.password
                  ? "signup-password-error"
                  : "signup-password-hint"
              }
            />
            {signUpState.fieldErrors?.password ? (
              <p id="signup-password-error" className={styles.fieldError}>
                {signUpState.fieldErrors.password}
              </p>
            ) : (
              <p id="signup-password-hint" className={styles.hint}>
                Use at least {MIN_PASSWORD_LENGTH} characters.
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="signup-consent" className={styles.checkboxRow}>
              <input
                id="signup-consent"
                name="consent"
                type="checkbox"
                required
                className={styles.checkbox}
                aria-invalid={Boolean(signUpState.fieldErrors?.consent)}
                aria-describedby={
                  signUpState.fieldErrors?.consent
                    ? "signup-consent-error"
                    : undefined
                }
              />
              <span>
                I agree to the{" "}
                <Link href="/legal/privacy" className={styles.inlineLink}>
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link href="/legal/terms" className={styles.inlineLink}>
                  Terms
                </Link>
                , and consent to Mealiez storing my details for student
                opportunities under the DPDP Act 2023.
              </span>
            </label>
            {signUpState.fieldErrors?.consent && (
              <p id="signup-consent-error" className={styles.fieldError}>
                {signUpState.fieldErrors.consent}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={signUpPending}
            className={`btn-primary ${styles.submitBtn}`}
          >
            {signUpPending ? "Creating account..." : "Create student account"}
          </button>
        </form>

        <div className={styles.footerRow}>
          <span>Already registered?</span>
          <button
            type="button"
            onClick={() => setMode("login")}
            className={styles.textButton}
          >
            Sign in
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <header className={styles.header}>
        <span className="section-label">Student Portal</span>
        <h1 className={styles.title}>Student login</h1>
        <p className={styles.subtitle}>
          Sign in with your email and password. Accounts are registered as
          students by default.
        </p>
      </header>

      <form key="login-form" action={signInFormAction} className={styles.form} noValidate>
        <input type="hidden" name="next" value={nextPath} />

        {(signInState.error || initialError) && (
          <div className={styles.alertError} role="alert">
            {signInState.error || initialError}
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="signin-email" className={styles.label}>
            Email address
          </label>
          <input
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@college.edu"
            className={`${styles.input} ${signInState.fieldErrors?.email ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(signInState.fieldErrors?.email)}
            aria-describedby={
              signInState.fieldErrors?.email ? "signin-email-error" : undefined
            }
          />
          {signInState.fieldErrors?.email && (
            <p id="signin-email-error" className={styles.fieldError}>
              {signInState.fieldErrors.email}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label htmlFor="signin-password" className={styles.label}>
              Password
            </label>
            <button
              type="button"
              onClick={() => setMode("forgot")}
              className={styles.textButton}
            >
              Forgot password?
            </button>
          </div>
          <input
            id="signin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Your password"
            className={`${styles.input} ${signInState.fieldErrors?.password ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(signInState.fieldErrors?.password)}
            aria-describedby={
              signInState.fieldErrors?.password
                ? "signin-password-error"
                : undefined
            }
          />
          {signInState.fieldErrors?.password && (
            <p id="signin-password-error" className={styles.fieldError}>
              {signInState.fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={signInPending}
          className={`btn-primary ${styles.submitBtn}`}
        >
          {signInPending ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className={styles.footerRow}>
        <span>Not yet registered?</span>
        <button
          type="button"
          onClick={() => setMode("sign-up")}
          className={styles.textButton}
        >
          Create a student account
        </button>
      </div>
    </>
  );
}
