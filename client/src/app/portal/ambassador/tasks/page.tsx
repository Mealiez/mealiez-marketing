import type { Metadata } from "next";
import Link from "next/link";
import {
  ASSIGNMENT_STATUSES,
  type AssignmentStatus,
} from "@/lib/opportunities/ambassador-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import styles from "../ambassador.module.css";

export const metadata: Metadata = {
  title: "Ambassador Tasks",
  description: "Browse and submit your assigned Mealiez ambassador tasks.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ status?: string }>;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function badgeClass(status: string): string {
  if (status === "completed") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "submitted" || status === "in_progress") {
    return `${styles.badge} ${styles.badgeAccent}`;
  }
  return styles.badge;
}

export default async function AmbassadorTasksPage({ searchParams }: PageProps) {
  const { status: rawStatus } = await searchParams;
  const activeFilter = (ASSIGNMENT_STATUSES as readonly string[]).includes(
    rawStatus ?? ""
  )
    ? (rawStatus as AssignmentStatus)
    : "all";

  const { supabase, user } = await getAuthenticatedUser();

  const { data: assignments } =
    supabase && user
      ? await supabase
          .from("task_assignments")
          .select("id, task_id, status, started_at, submitted_at, reviewed_at")
          .eq("ambassador_id", user.id)
      : { data: [] };

  const taskIds = Array.from(
    new Set((assignments || []).map((a) => a.task_id).filter(Boolean))
  );

  const { data: tasks } =
    supabase && taskIds.length > 0
      ? await supabase
          .from("tasks")
          .select("id, title, type, points, starts_at, due_at, proof_type, status")
          .in("id", taskIds)
      : { data: [] };

  const taskMap = new Map((tasks || []).map((t) => [t.id, t]));

  const rows = (assignments || [])
    .map((assignment) => ({
      assignment,
      task: taskMap.get(assignment.task_id) ?? null,
    }))
    .filter((row) => row.task !== null)
    .filter((row) =>
      activeFilter === "all" ? true : row.assignment.status === activeFilter
    )
    .sort((a, b) => {
      const aDue = a.task?.due_at ? new Date(a.task.due_at).getTime() : Infinity;
      const bDue = b.task?.due_at ? new Date(b.task.due_at).getTime() : Infinity;
      return aDue - bDue;
    });

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Tasks</h1>
          <p className={styles.subtitle}>
            Open any assigned task to read instructions and submit proof.
          </p>
        </div>
      </div>

      <nav className={styles.filterRow} aria-label="Filter tasks by status">
        <Link
          href="/portal/ambassador/tasks"
          className={`${styles.filterChip} ${
            activeFilter === "all" ? styles.filterChipActive : ""
          }`}
        >
          All
        </Link>
        {ASSIGNMENT_STATUSES.map((status) => (
          <Link
            key={status}
            href={`/portal/ambassador/tasks?status=${status}`}
            className={`${styles.filterChip} ${
              activeFilter === status ? styles.filterChipActive : ""
            }`}
          >
            {status.replace("_", " ")}
          </Link>
        ))}
      </nav>

      <section className={styles.panel}>
        {rows.length === 0 ? (
          <div className={styles.emptyBox}>
            {activeFilter === "all"
              ? "No tasks have been assigned to you yet."
              : `No tasks with status "${activeFilter.replace("_", " ")}".`}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Points</th>
                  <th>Proof type</th>
                  <th>Due date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ assignment, task }) => (
                  <tr key={assignment.id}>
                    <td>
                      <div className={styles.nameCell}>{task?.title}</div>
                      {task?.type && (
                        <div className={styles.subMeta}>{task.type}</div>
                      )}
                    </td>
                    <td>{Number(task?.points ?? 0)}</td>
                    <td style={{ textTransform: "capitalize" }}>
                      {task?.proof_type}
                    </td>
                    <td>{formatDate(task?.due_at)}</td>
                    <td>
                      <span className={badgeClass(assignment.status)}>
                        {assignment.status.replace("_", " ")}
                      </span>
                    </td>
                    <td>
                      <Link
                        href={`/portal/ambassador/tasks/${assignment.id}`}
                        className={styles.inlineLink}
                      >
                        Open task
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
