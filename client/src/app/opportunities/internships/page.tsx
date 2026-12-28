import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui/section";
import { Icon } from "@/components/ui/icon";
import { internshipsContent } from "@/content/opportunities/internships";
import styles from "../opportunities.module.css";

export const metadata: Metadata = {
  title: "Internships",
  description:
    "View Mealiez internship role structure, eligibility and timeline. Details are added by our HR team when a role opens.",
  alternates: { canonical: "/opportunities/internships" },
};

export default function InternshipsOpportunityPage() {
  const c = internshipsContent;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className="container-md">
          <div className={styles.heroInner}>
            <Link href="/opportunities" className={styles.backLink}>
              All opportunities
            </Link>
            <div>
              <span className="section-label">{c.badge}</span>
            </div>
            <h1 className={styles.title}>{c.title}</h1>
            <p className={styles.lead}>{c.summary}</p>
            <div className={styles.actions}>
              <Link href={c.applyHref} prefetch={false} className="btn-primary">
                {c.applyCtaLabel}
                <Icon name="arrow-right" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Section className={styles.section}>
        <div className="container-md">
          <div className={styles.sectionHeader}>
            <h2 className={styles.heading}>Role details</h2>
            <p className={styles.bodyText}>
              We publish exact details for each internship role here when HR
              opens applications.
            </p>
          </div>
          <dl className={styles.detailList}>
            {c.fields.map((field) => (
              <div key={field.label} className={styles.detailItem}>
                <dt className={styles.detailTerm}>{field.label}</dt>
                <dd className={styles.detailDesc}>{field.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section className={`${styles.section} ${styles.sectionAlt} ${styles.sectionLast}`}>
        <div className="container-md">
          <div className={styles.sectionHeader}>
            <h2 className={styles.heading}>Timeline &amp; Application</h2>
          </div>
          <div className={styles.timelineBox}>
            <div className={styles.timelineCopy}>
              <Icon name="clock" size={20} color="var(--txt-accent)" />
              <span>{c.timelinePlaceholder}</span>
            </div>
            <Link href={c.applyHref} prefetch={false} className="btn-primary">
              {c.applyCtaLabel}
              <Icon name="arrow-right" size={16} />
            </Link>
          </div>
        </div>
      </Section>
    </div>
  );
}
