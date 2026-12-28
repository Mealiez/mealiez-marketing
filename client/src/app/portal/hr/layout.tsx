import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { signOutAction } from "@/lib/opportunities/auth-actions";
import { requireHrRole } from "@/lib/opportunities/hr-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "./hr.module.css";

export default async function HrPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { supabase, user } = await getAuthenticatedUser();
  const guard = await requireHrRole(supabase, user);

  if (guard.reason === "unconfigured") {
    return (
      <div className={styles.shell}>
        <div className={styles.container}>
          <div className={styles.centerCard}>
            <h1 className={styles.title}>HR portal unavailable</h1>
            <p className={styles.subtitle}>
              Supabase environment variables are not configured yet.
            </p>
            <Link href="/opportunities" className="btn-outline">
              Back to opportunities
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (guard.reason === "unauthenticated") {
    redirect(`/login?next=${encodeURIComponent("/portal/hr/applications")}`);
  }

  if (!guard.allowed) {
    return (
      <div className={styles.shell}>
        <div className={styles.container}>
          <div className={styles.centerCard}>
            <Icon name="lock" size={28} color="var(--txt-accent)" />
            <h1 className={styles.title}>Access denied</h1>
            <p className={styles.subtitle}>
              This portal is restricted to HR accounts. You are signed in as{" "}
              {guard.email || "a non-HR user"}.
            </p>
            <div className={styles.actionsRow}>
              <Link href="/opportunities" className="btn-outline">
                Back to opportunities
              </Link>
              <form action={signOutAction}>
                <button type="submit" className={styles.textBtn}>
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.container}>
        <header className={styles.topBar}>
          <div className={styles.brandGroup}>
            <span className={styles.portalLabel}>Mealiez HR Portal</span>
            <span className={styles.portalMeta}>
              Signed in as {guard.fullName || guard.email}
            </span>
          </div>

          <nav className={styles.nav} aria-label="HR portal navigation">
            <Link href="/portal/hr" className={styles.navLink}>
              Overview
            </Link>
            <Link href="/portal/hr/applications" className={styles.navLink}>
              All applications
            </Link>
            <Link href="/portal/hr/opportunities" className={styles.navLink}>
              Open roles
            </Link>
            <Link
              href="/portal/hr/applications?type=campus_ambassador"
              className={styles.navLink}
            >
              Campus Ambassador
            </Link>
            <Link
              href="/portal/hr/applications?type=internship"
              className={styles.navLink}
            >
              Internships
            </Link>
            <Link href="/portal/hr/payouts" className={styles.navLink}>
              Payouts
            </Link>
            <Link href="/portal/hr/tasks" className={styles.navLink}>
              Tasks
            </Link>
            <Link href="/portal/hr/rules" className={styles.navLink}>
              Rules &amp; Points
            </Link>
            <span className={styles.navDisabled} aria-disabled="true">
              Analytics (Phase 7)
            </span>
          </nav>
        </header>

        {children}
      </div>
    </div>
  );
}
