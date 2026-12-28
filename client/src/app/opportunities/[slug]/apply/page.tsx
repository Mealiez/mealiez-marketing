import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { signOutAction } from "@/lib/opportunities/auth-actions";
import { getApplicationQuestion } from "@/lib/opportunities/apply-services";
import { isValidOpportunitySlug } from "@/lib/opportunities/public-supabase";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { ApplyForm } from "./apply-form";
import styles from "../../auth.module.css";

export const metadata: Metadata = {
  title: "Apply — Opportunities",
  description:
    "Submit your application and resume for an open Mealiez opportunity.",
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function OpportunityApplyPage({ params }: PageProps) {
  const { slug } = await params;

  if (!isValidOpportunitySlug(slug)) {
    redirect("/opportunities");
  }

  const nextPath = `/opportunities/${slug}/apply`;
  const { supabase, user, configured } = await getAuthenticatedUser();

  if (!configured || !supabase) {
    return (
      <div className={styles.page}>
        <div className={styles.narrow}>
          <Link href="/opportunities" className={styles.backLink}>
            All opportunities
          </Link>
          <div className={styles.card}>
            <header className={styles.header}>
              <h1 className={styles.title}>Applications unavailable</h1>
              <p className={styles.subtitle}>
                Supabase environment variables are not configured yet.
              </p>
            </header>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const { data: opportunity } = await supabase
    .from("opportunities")
    .select("id, type, title, slug, status")
    .eq("slug", slug)
    .eq("status", "open")
    .maybeSingle();

  const backHref =
    slug === "campus-ambassador" || slug === "internships"
      ? `/opportunities/${slug}`
      : "/opportunities";

  if (!opportunity) {
    return (
      <div className={styles.page}>
        <div className={styles.narrow}>
          <Link href={backHref} className={styles.backLink}>
            Back to details
          </Link>
          <div className={styles.card}>
            <div className={styles.statusCard}>
              <div className={styles.statusIcon} aria-hidden="true">
                <Icon name="clock" size={26} />
              </div>
              <h1 className={styles.title}>Not open right now</h1>
              <p className={styles.subtitle}>
                This opportunity is not open for applications right now. Check
                back when the HR team opens a round.
              </p>
              <Link href="/opportunities" className="btn-outline">
                View all opportunities
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const [{ data: existingApp }, { data: profile }] = await Promise.all([
    supabase
      .from("applications")
      .select("id, status, submitted_at")
      .eq("user_id", user.id)
      .eq("opportunity_id", opportunity.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("full_name, phone, city")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const opportunityType =
    opportunity.type === "campus_ambassador"
      ? "campus_ambassador"
      : "internship";

  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const initialFullName =
    profile?.full_name ||
    (typeof meta.full_name === "string" ? meta.full_name : "");
  const initialPhone =
    profile?.phone || (typeof meta.phone === "string" ? meta.phone : "");
  const initialCity = profile?.city || "";

  return (
    <div className={styles.page}>
      <div className={styles.wide}>
        <Link href={backHref} className={styles.backLink}>
          Back to {opportunity.title}
        </Link>

        <div className={styles.card}>
          <div className={styles.accountBar}>
            <span>Signed in as {user.email}</span>
            <form action={signOutAction}>
              <button type="submit" className={styles.textButton}>
                Sign out
              </button>
            </form>
          </div>

          {existingApp ? (
            <div className={styles.statusCard} role="status">
              <div className={styles.statusIcon} aria-hidden="true">
                <Icon name="check-circle" size={28} />
              </div>
              <h1 className={styles.title}>Application received</h1>
              <p className={styles.subtitle}>
                You have already submitted an application for{" "}
                {opportunity.title} (status: {existingApp.status.replace("_", " ")}
                ). It is with the HR team.
              </p>
              <Link href="/opportunities" className="btn-outline">
                Back to opportunities
              </Link>
            </div>
          ) : (
            <>
              <header className={styles.header}>
                <span className="section-label">
                  {opportunityType === "campus_ambassador"
                    ? "Campus Ambassador"
                    : "Internship"}
                </span>
                <h1 className={styles.title}>Apply for {opportunity.title}</h1>
                <p className={styles.subtitle}>
                  Complete the short form below and upload your resume (PDF,
                  DOC, or DOCX, max 5 MB).
                </p>
              </header>

              <ApplyForm
                slug={opportunity.slug}
                opportunityTitle={opportunity.title}
                opportunityQuestion={getApplicationQuestion(opportunityType)}
                initialFullName={initialFullName}
                initialPhone={initialPhone}
                initialCity={initialCity}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
