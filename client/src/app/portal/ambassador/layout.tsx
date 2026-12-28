import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { requireAmbassadorRole } from "@/lib/opportunities/ambassador-services";
import { signOutAction } from "@/lib/opportunities/auth-actions";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "./ambassador.module.css";

export default async function AmbassadorPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { supabase, user } = await getAuthenticatedUser();
  const guard = await requireAmbassadorRole(supabase, user);

  if (guard.reason === "unconfigured") {
    return (
      <div className={styles.shell}>
        <div className={styles.container}>
          <div className={styles.centerCard}>
            <h1 className={styles.title}>Ambassador portal unavailable</h1>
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
    redirect(`/login?next=${encodeURIComponent("/portal/ambassador")}`);
  }

  if (!guard.allowed) {
    return (
      <div className={styles.shell}>
        <div className={styles.container}>
          <div className={styles.centerCard}>
            <Icon name="lock" size={28} color="var(--txt-accent)" />
            <h1 className={styles.title}>Access denied</h1>
            <p className={styles.subtitle}>
              This portal is restricted to accepted campus ambassadors. You are
              signed in as {guard.email || "another account"}.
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
            <span className={styles.portalLabel}>
              Mealiez Ambassador Portal
            </span>
            <span className={styles.portalMeta}>
              Signed in as {guard.fullName || guard.email}
              {guard.ambassadorStatus ? ` (${guard.ambassadorStatus})` : ""}
            </span>
          </div>

          <nav
            className={styles.nav}
            aria-label="Ambassador portal navigation"
          >
            <Link href="/portal/ambassador" className={styles.navLink}>
              Dashboard
            </Link>
            <Link href="/portal/ambassador/tasks" className={styles.navLink}>
              Tasks
            </Link>
            <Link href="/portal/ambassador/earnings" className={styles.navLink}>
              Earnings
            </Link>
            <Link href="/portal/ambassador/settings" className={styles.navLink}>
              Settings
            </Link>
          </nav>
        </header>

        {children}
      </div>
    </div>
  );
}
