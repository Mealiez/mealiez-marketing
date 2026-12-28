import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui/section";
import { Icon } from "@/components/ui/icon";
import { campusAmbassadorContent } from "@/content/opportunities/campus-ambassador";
import styles from "../opportunities.module.css";

export const metadata: Metadata = {
  title: "Campus Ambassador",
  description:
    "Represent Mealiez at your campus. Read the duties, perks, eligibility, timeline and FAQ, then apply.",
  alternates: { canonical: "/opportunities/campus-ambassador" },
};

export default function CampusAmbassadorOpportunityPage() {
  const c = campusAmbassadorContent;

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
            <p className={styles.lead}>{c.whatItIs}</p>
            <div className={styles.actions}>
              <Link href={c.applyHref} prefetch={false} className="btn-primary">
                {c.applyCtaLabel}
                <Icon name="arrow-right" size={16} />
              </Link>
              <a href="#faq" className="btn-outline">
                Read FAQ
              </a>
            </div>
          </div>
        </div>
      </section>

      <Section className={styles.section}>
        <div className="container-md">
          <div className={styles.listGrid}>
            <article className={styles.infoPanel}>
              <h2 className={styles.panelHeading}>
                <Icon name="check-circle" size={20} color="var(--txt-accent)" />
                Duties
              </h2>
              <ul className={styles.list}>
                {c.duties.map((duty) => (
                  <li key={duty} className={styles.listItem}>
                    <span className={styles.listIcon} aria-hidden="true">
                      <Icon name="check" size={16} />
                    </span>
                    <span>{duty}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className={styles.infoPanel}>
              <h2 className={styles.panelHeading}>
                <Icon name="trending-up" size={20} color="var(--txt-accent)" />
                Perks
              </h2>
              <ul className={styles.list}>
                {c.perks.map((perk) => (
                  <li key={perk} className={styles.listItem}>
                    <span className={styles.listIcon} aria-hidden="true">
                      <Icon name="check" size={16} />
                    </span>
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className={styles.infoPanel}>
              <h2 className={styles.panelHeading}>
                <Icon name="graduation-cap" size={20} color="var(--txt-accent)" />
                Eligibility
              </h2>
              <ul className={styles.list}>
                {c.eligibility.map((item) => (
                  <li key={item} className={styles.listItem}>
                    <span className={styles.listIcon} aria-hidden="true">
                      <Icon name="check" size={16} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </Section>

      <Section className={`${styles.section} ${styles.sectionAlt}`}>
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

      <Section id="faq" className={`${styles.section} ${styles.sectionLast}`}>
        <div className="container-md">
          <div className={styles.sectionHeader}>
            <h2 className={styles.heading}>FAQ</h2>
          </div>
          <div className={styles.faqList}>
            {c.faqs.map((faq) => (
              <details key={faq.question} className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>{faq.question}</span>
                  <span className={styles.chevron} aria-hidden="true">
                    <Icon name="chevron-right" size={16} />
                  </span>
                </summary>
                <p className={styles.faqAnswer}>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
}
