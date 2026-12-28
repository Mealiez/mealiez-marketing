import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { ResetPasswordForm } from "./reset-password-form";
import styles from "../auth.module.css";

export const metadata: Metadata = {
  title: "Reset Password — Opportunities",
  description: "Choose a new password for your Mealiez opportunities account.",
};

export default async function ResetPasswordPage() {
  const { user } = await getAuthenticatedUser();

  return (
    <div className={styles.page}>
      <div className={styles.narrow}>
        <Link href="/login" className={styles.backLink}>
          Back to student login
        </Link>
        <div className={styles.card}>
          <header className={styles.header}>
            <span className="section-label">Account</span>
            <h1 className={styles.title}>Set new password</h1>
            <p className={styles.subtitle}>
              Choose a new password with at least 10 characters.
            </p>
          </header>

          {user ? (
            <ResetPasswordForm />
          ) : (
            <div className={styles.form}>
              <div className={styles.alertError} role="alert">
                Open the password reset link from your email to continue.
              </div>
              <Link href="/login" className="btn-primary">
                Go to student login
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
