import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeApplicationAnalytics,
  getApplicationAnalyticsWithSupabase,
} from "../analytics-services";

describe("Phase 7 HR web analytics service", () => {
  it("computes empty counts cleanly", () => {
    const summary = computeApplicationAnalytics([], []);
    assert.equal(summary.total, 0);
    assert.equal(summary.needsReview, 0);
    assert.equal(summary.accepted, 0);
    assert.equal(summary.rejected, 0);
    assert.equal(summary.byOpportunity.length, 0);
    assert.equal(summary.byWeek.length, 0);
    assert.equal(summary.byStatus.length, 6);
  });

  it("groups applications by status, opportunity, and ISO week (UTC Monday)", () => {
    const summary = computeApplicationAnalytics(
      [
        {
          id: "a1",
          opportunity_id: "opp-ca",
          status: "submitted",
          // Sunday 2026-12-27 belongs to Monday week 2026-12-21
          submitted_at: "2026-12-27T12:00:00.000Z",
        },
        {
          id: "a2",
          opportunity_id: "opp-ca",
          status: "accepted",
          // Wednesday 2026-12-23 also belongs to Monday week 2026-12-21
          submitted_at: "2026-12-23T08:00:00.000Z",
        },
        {
          id: "a3",
          opportunity_id: "opp-int",
          status: "rejected",
          // Monday 2026-12-28 belongs to week 2026-12-28
          submitted_at: "2026-12-28T09:00:00.000Z",
        },
        {
          id: "a4",
          opportunity_id: "opp-ca",
          status: "interview",
          submitted_at: "not-a-date",
        },
      ],
      [
        {
          id: "opp-ca",
          title: "Campus Ambassador",
          type: "campus_ambassador",
          status: "open",
        },
        {
          id: "opp-int",
          title: "Internships",
          type: "internship",
          status: "draft",
        },
      ]
    );

    assert.equal(summary.total, 4);
    assert.equal(summary.needsReview, 2);
    assert.equal(summary.accepted, 1);
    assert.equal(summary.rejected, 1);

    assert.equal(summary.byOpportunity[0].opportunityId, "opp-ca");
    assert.equal(summary.byOpportunity[0].total, 3);
    assert.equal(summary.byOpportunity[0].inPipeline, 2);
    assert.equal(summary.byOpportunity[0].accepted, 1);

    assert.equal(summary.byOpportunity[1].opportunityId, "opp-int");
    assert.equal(summary.byOpportunity[1].rejected, 1);

    assert.deepEqual(summary.byWeek, [
      { weekStart: "2026-12-28", count: 1 },
      { weekStart: "2026-12-21", count: 2 },
    ]);
  });

  it("reads from opportunities and applications via Supabase client", async () => {
    const client = {
      from: (table: string) => ({
        select: async () => {
          if (table === "opportunities") {
            return {
              data: [
                {
                  id: "opp-1",
                  title: "CA Fall",
                  type: "campus_ambassador",
                  status: "open",
                },
              ],
              error: null,
            };
          }
          return {
            data: [
              {
                id: "app-1",
                opportunity_id: "opp-1",
                status: "submitted",
                submitted_at: "2026-12-28T10:00:00.000Z",
              },
            ],
            error: null,
          };
        },
      }),
    } as unknown as SupabaseClient;

    const { summary, error } = await getApplicationAnalyticsWithSupabase(client);
    assert.equal(error, null);
    assert.equal(summary.total, 1);
    assert.equal(summary.byOpportunity[0].title, "CA Fall");
    assert.equal(summary.byWeek[0].weekStart, "2026-12-28");
  });
});
