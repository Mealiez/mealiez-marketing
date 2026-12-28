import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui/section";
import { Icon } from "@/components/ui/icon";
import { campusAmbassadorContent } from "@/content/opportunities/campus-ambassador";
import { internshipsContent } from "@/content/opportunities/internships";
import { fetchOpenOpportunities } from "@/lib/opportunities/public-supabase";
import styles from "./opportunities.module.css";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Opportunities",
  description:
    "Explore Mealiez Campus Ambassador and Internship opportunities and view currently open listings.",
  alternates: { canonical: "/opportunities" },
};

function formatCloseDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getOpportunityHref(slug: string): string {
  if (slug === "campus-ambassador") return "/opportunities/campus-ambassador";
  if (slug === "internships") return "/opportunities/internships";
  return `/opportunities/${slug}`;
}

export default async function OpportunitiesPage() {
  const { rows: openOpportunities } = await fetchOpenOpportunities();

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className="container-md">
          <div className={styles.heroInner}>
            <span className="section-label">Opportunities</span>
            <h1 className={styles.title}>Join Mealiez</h1>
            <p className={styles.lead}>
              We run Campus Ambassador and Internship programmes. Read how each
              programme works and apply when a role is open.
            </p>
          </div>
        </div>
      </section>

      <Section className={styles.section}>
        <div className="container-md">
          <div className={styles.sectionHeader}>
            <h2 className={styles.heading}>Programmes</h2>
            <p className={styles.bodyText}>
              Pick a programme to read the duties, perks, eligibility and
              application steps.
            </p>
          </div>

          <div className={styles.cardGrid}>
            <article className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.cardIcon} aria-hidden="true">
                  <Icon name="users" size={22} />
                </div>
                <span className={styles.pill}>
                  {campusAmbassadorContent.badge}
                </span>
                <h3 className={styles.cardTitle}>
                  {campusAmbassadorContent.title}
                </h3>
                <p className={styles.bodyText}>
                  {campusAmbassadorContent.summary}
                </p>
              </div>
              <div className={styles.actions}>
                <Link
                  href="/opportunities/campus-ambassador"
                  className="btn-primary"
                >
                  View programme
                  <Icon name="arrow-right" size={16} />
                </Link>
              </div>
            </article>

            <article className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.cardIcon} aria-hidden="true">
                  <Icon name="graduation-cap" size={22} />
                </div>
                <span className={styles.pill}>{internshipsContent.badge}</span>
                <h3 className={styles.cardTitle}>{internshipsContent.title}</h3>
                <p className={styles.bodyText}>{internshipsContent.summary}</p>
              </div>
              <div className={styles.actions}>
                <Link href="/opportunities/internships" className="btn-primary">
                  View programme
                  <Icon name="arrow-right" size={16} />
                </Link>
              </div>
            </article>
          </div>
        </div>
      </Section>

      <Section className={`${styles.section} ${styles.sectionAlt} ${styles.sectionLast}`}>
        <div className="container-md">
          <div className={styles.sectionHeader}>
            <h2 className={styles.heading}>Open listings</h2>
            <p className={styles.bodyText}>
              Every role currently marked open by our HR team appears here.
            </p>
          </div>

          {openOpportunities.length === 0 ? (
            <div className={styles.emptyBox}>
              No open roles are listed right now. Check back when the next round
              opens.
            </div>
          ) : (
            <div className={styles.cardGrid}>
              {openOpportunities.map((item) => {
                const closeDate = formatCloseDate(item.closes_at);
                const typeLabel =
                  item.type === "campus_ambassador"
                    ? "Campus Ambassador"
                    : "Internship";

                return (
                  <article key={item.id} className={styles.card}>
                    <div className={styles.cardTop}>
                      <div className={styles.cardMeta}>
                        <span className={styles.pill}>{typeLabel}</span>
                        {item.seats !== null && (
                          <span className={`${styles.pill} ${styles.pillNeutral}`}>
                            {item.seats} {item.seats === 1 ? "seat" : "seats"}
                          </span>
                        )}
                        {closeDate && (
                          <span className={`${styles.pill} ${styles.pillNeutral}`}>
                            Closes {closeDate}
                          </span>
                        )}
                      </div>
                      <h3 className={styles.cardTitle}>{item.title}</h3>
                      {item.summary && (
                        <p className={styles.bodyText}>{item.summary}</p>
                      )}
                    </div>
                    <div className={styles.actions}>
                      <Link
                        href={getOpportunityHref(item.slug)}
                        className="btn-outline"
                      >
                        View details
                        <Icon name="arrow-right" size={16} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Section>
    </div>
  );
}
