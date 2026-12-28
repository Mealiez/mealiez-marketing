import type { Metadata } from "next";
import { formatPaiseToInr } from "@/lib/opportunities/ambassador-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import {
  ApproveRuleButton,
  AwardPointsAdjustmentForm,
  CreateRewardRuleForm,
} from "./rules-manager";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Points & Rules",
  description:
    "Create versioned reward rules with two-person HR approval and record point adjustments.",
};

export const dynamic = "force-dynamic";

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function HrRulesPage() {
  const { supabase, user } = await getAuthenticatedUser();

  const [
    { data: activeRule },
    { data: allRules },
    { data: ambassadors },
  ] = supabase
    ? await Promise.all([
        supabase
          .from("active_reward_rule")
          .select(
            "id, coins_per_point, money_per_coin_paise, min_coins_to_request, max_coins_per_request, cooldown_days, effective_from, created_by, approved_by, approved_at"
          )
          .maybeSingle(),
        supabase
          .from("reward_rules")
          .select(
            "id, coins_per_point, money_per_coin_paise, min_coins_to_request, max_coins_per_request, cooldown_days, effective_from, created_by, approved_by, approved_at, created_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("ambassadors")
          .select("id, status")
          .order("created_at", { ascending: false }),
      ])
    : [{ data: null }, { data: [] }, { data: [] }];

  const rules = allRules || [];
  const ambRows = ambassadors || [];

  const profileIds = Array.from(
    new Set([
      ...rules.map((r) => r.created_by),
      ...rules.map((r) => r.approved_by).filter((id): id is string => Boolean(id)),
      ...ambRows.map((a) => a.id),
    ])
  );

  const { data: profiles } =
    supabase && profileIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, city")
          .in("id", profileIds)
      : { data: [] };

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

  const pendingRules = rules.filter((r) => !r.approved_by);
  const approvedRules = rules.filter((r) => Boolean(r.approved_by));

  const ambassadorOptions = ambRows.map((a) => {
    const p = profileMap.get(a.id);
    const labelParts = [p?.full_name || a.id.slice(0, 8)];
    if (p?.city) labelParts.push(p.city);
    labelParts.push(`(${a.status})`);
    return { id: a.id, label: labelParts.join(" ") };
  });

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Points &amp; Rules</h1>
          <p className={styles.subtitle}>
            Every reward rule change creates a new row. A second HR user must
            approve it before it goes live.
          </p>
        </div>
      </div>

      <div className={styles.stack}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Active reward rule</h2>
          {!activeRule ? (
            <div className={styles.emptyBox}>
              No approved reward rule is live yet. Create a rule below and have
              a second HR user approve it.
            </div>
          ) : (
            <dl className={styles.dl}>
              <div>
                <dt className={styles.dt}>Coins per point</dt>
                <dd className={styles.dd}>
                  {Number(activeRule.coins_per_point)}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Value per coin</dt>
                <dd className={styles.dd}>
                  {formatPaiseToInr(Number(activeRule.money_per_coin_paise))}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Min coins</dt>
                <dd className={styles.dd}>
                  {Number(activeRule.min_coins_to_request)}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Max coins</dt>
                <dd className={styles.dd}>
                  {activeRule.max_coins_per_request != null
                    ? Number(activeRule.max_coins_per_request)
                    : "No cap"}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Cooldown</dt>
                <dd className={styles.dd}>
                  {Number(activeRule.cooldown_days)} days
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Effective from</dt>
                <dd className={styles.dd}>
                  {formatDateTime(activeRule.effective_from)}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>
            Pending approval ({pendingRules.length})
          </h2>
          {pendingRules.length === 0 ? (
            <div className={styles.emptyBox}>
              No reward rules are waiting for approval.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Rates</th>
                    <th>Limits</th>
                    <th>Effective</th>
                    <th>Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingRules.map((rule) => {
                    const creator = profileMap.get(rule.created_by);
                    const isOwn = Boolean(user && rule.created_by === user.id);
                    return (
                      <tr key={rule.id}>
                        <td>
                          <div className={styles.nameCell}>
                            {creator?.full_name || rule.created_by.slice(0, 8)}
                          </div>
                          <div className={styles.subMeta}>
                            Created {formatDateTime(rule.created_at)}
                          </div>
                        </td>
                        <td>
                          {Number(rule.coins_per_point)} coins/pt
                          <div className={styles.subMeta}>
                            {formatPaiseToInr(Number(rule.money_per_coin_paise))}
                            /coin
                          </div>
                        </td>
                        <td>
                          Min {rule.min_coins_to_request} · Max{" "}
                          {rule.max_coins_per_request ?? "none"}
                          <div className={styles.subMeta}>
                            {rule.cooldown_days}d cooldown
                          </div>
                        </td>
                        <td>{formatDateTime(rule.effective_from)}</td>
                        <td>
                          <ApproveRuleButton
                            ruleId={rule.id}
                            createdByCurrentUser={isOwn}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Create new reward rule</h2>
          <CreateRewardRuleForm />
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Manual point adjustment</h2>
          <p className={styles.subtitle} style={{ marginBottom: "var(--space-4)" }}>
            Adds an append-only row to score_ledger. The database trigger converts
            points to coins automatically using the active reward rule.
          </p>
          <AwardPointsAdjustmentForm ambassadors={ambassadorOptions} />
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Approved rule history</h2>
          {approvedRules.length === 0 ? (
            <div className={styles.emptyBox}>No approved rules yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Rates</th>
                    <th>Limits</th>
                    <th>Effective</th>
                    <th>Created by</th>
                    <th>Approved by</th>
                  </tr>
                </thead>
                <tbody>
                  {approvedRules.map((rule) => {
                    const creator = profileMap.get(rule.created_by);
                    const approver = rule.approved_by
                      ? profileMap.get(rule.approved_by)
                      : null;
                    return (
                      <tr key={rule.id}>
                        <td>
                          {Number(rule.coins_per_point)} coins/pt
                          <div className={styles.subMeta}>
                            {formatPaiseToInr(Number(rule.money_per_coin_paise))}
                            /coin
                          </div>
                        </td>
                        <td>
                          Min {rule.min_coins_to_request} · Max{" "}
                          {rule.max_coins_per_request ?? "none"} ·{" "}
                          {rule.cooldown_days}d
                        </td>
                        <td>{formatDateTime(rule.effective_from)}</td>
                        <td>
                          {creator?.full_name || rule.created_by.slice(0, 8)}
                        </td>
                        <td>
                          {approver?.full_name ||
                            (rule.approved_by
                              ? rule.approved_by.slice(0, 8)
                              : "—")}
                          <div className={styles.subMeta}>
                            {formatDateTime(rule.approved_at)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
