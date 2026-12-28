import type { Metadata } from "next";
import Link from "next/link";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import {
  OpportunitiesManager,
  type OpportunityRow,
} from "./opportunities-manager";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Open Roles — HR Portal",
  description:
    "Create opportunities and open or close applications for Campus Ambassador and Internships.",
};

export const dynamic = "force-dynamic";

export default async function HrOpportunitiesPage() {
  const { supabase } = await getAuthenticatedUser();

  const [{ data: opportunities }, { data: applications }] = supabase
    ? await Promise.all([
        supabase
          .from("opportunities")
          .select(
            "id, type, title, slug, summary, body_md, status, seats, closes_at, updated_at"
          )
          .order("updated_at", { ascending: false }),
        supabase.from("applications").select("id, opportunity_id"),
      ])
    : [{ data: [] }, { data: [] }];

  const countsByOppId: Record<string, number> = {};
  (applications || []).forEach((app) => {
    countsByOppId[app.opportunity_id] =
      (countsByOppId[app.opportunity_id] || 0) + 1;
  });

  return (
    <div>
      <Link href="/portal/hr/applications" className={styles.backLink}>
        Back to applications
      </Link>

      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Open applications</h1>
          <p className={styles.subtitle}>
            Create opportunities and open or close applications. Open roles
            appear automatically on /opportunities and in sitemap.xml.
          </p>
        </div>
      </div>

      <OpportunitiesManager
        rows={(opportunities || []) as OpportunityRow[]}
        countsByOppId={countsByOppId}
      />
    </div>
  );
}
