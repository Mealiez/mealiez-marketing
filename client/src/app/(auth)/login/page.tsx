import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolvePostLoginPath } from "@/lib/opportunities/auth-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { sanitizeNextPath } from "@/lib/opportunities/validation";
import { StudentAuthForm } from "./student-auth-form";
import styles from "@/app/opportunities/auth.module.css";

export const metadata: Metadata = {
  title: "Student Login",
  description:
    "Sign in or register your Mealiez student account to apply for opportunities.",
};

type PageProps = {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
};

export default async function StudentLoginPage({ searchParams }: PageProps) {
  const { next, error, mode } = await searchParams;
  const explicitNext = next ? sanitizeNextPath(next, "") : "";
  const initialMode = mode === "sign-up" ? "sign-up" : "login";

  const { supabase, user } = await getAuthenticatedUser();
  if (user) {
    let role: string | null = null;
    if (supabase) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      role = typeof profile?.role === "string" ? profile.role : null;
    }
    redirect(resolvePostLoginPath(role, explicitNext));
  }

  const initialError =
    error === "verify"
      ? "That verification link is invalid or expired. Sign in or request a new one."
      : error === "config"
        ? "Authentication is not configured yet. Please contact the site owner."
        : undefined;

  return (
    <div className={styles.page}>
      <div className={styles.narrow}>
        <Link href="/" className={styles.backLink}>
          Back to home
        </Link>
        <div className={styles.card}>
          <StudentAuthForm
            nextPath={explicitNext}
            initialMode={initialMode}
            initialError={initialError}
          />

          <hr className={styles.divider} />
          <p className={styles.hint}>
            Looking to use Mealiez at your hostel mess or canteen?{" "}
            <Link href="/book-demo" className={styles.inlineLink}>
              Book a demo
            </Link>{" "}
            (demo requests do not create an account).
          </p>
        </div>
      </div>
    </div>
  );
}
