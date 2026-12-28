import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Section } from "@/components/ui/section";
import { Icon } from "@/components/ui/icon";
import { fetchOpenOpportunityBySlug } from "@/lib/opportunities/public-supabase";
import styles from "../opportunities.module.css";

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const opportunity = await fetchOpenOpportunityBySlug(slug);

  if (!opportunity) {
    return {
      title: "Opportunity",
      description: "View open opportunities at Mealiez.",
    };
  }

  return {
    title: opportunity.title,
    description:
      opportunity.summary || "Read the role details and apply at Mealiez.",
    alternates: { canonical: `/opportunities/${opportunity.slug}` },
  };
}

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

export default async function OpportunityDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const opportunity = await fetchOpenOpportunityBySlug(slug);

  if (!opportunity) {
    notFound();
  }

  const closeDate = formatCloseDate(opportunity.closes_at);
  const typeLabel =
    opportunity.type === "campus_ambassador"
      ? "Campus Ambassador"
      : "Internship";
  const applyHref = `/opportunities/${opportunity.slug}/apply`;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className="container-md">
          <div className={styles.heroInner}>
            <Link href="/opportunities" className={styles.backLink}>
              All opportunities
            </Link>
            <div className={styles.cardMeta}>
              <span className="section-label">{typeLabel}</span>
              {opportunity.seats !== null && (
                <span className={`${styles.pill} ${styles.pillNeutral}`}>
                  {opportunity.seats} {opportunity.seats === 1 ? "seat" : "seats"}
                </span>
              )}
              {closeDate && (
                <span className={`${styles.pill} ${styles.pillNeutral}`}>
                  Closes {closeDate}
                </span>
              )}
            </div>
            <h1 className={styles.title}>{opportunity.title}</h1>
            {opportunity.summary && (
              <p className={styles.lead}>{opportunity.summary}</p>
            )}
            <div className={styles.actions}>
              <Link href={applyHref} prefetch={false} className="btn-primary">
                Apply
                <Icon name="arrow-right" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Section className={`${styles.section} ${styles.sectionLast}`}>
        <div className="container-md">
          <div className={styles.infoPanel}>
            <h2 className={styles.panelHeading}>
              <Icon name="file-text" size={20} color="var(--txt-accent)" />
              Details
            </h2>
            {opportunity.body_md ? (
              <p className={styles.bodyBlock}>{opportunity.body_md}</p>
            ) : (
              <p className={styles.bodyText}>
                Details are added by the HR team when a role opens.
              </p>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}
