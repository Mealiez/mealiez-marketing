import type { Metadata } from "next";
import {
  createSignedProofUrlWithSupabase,
  isValidProofUrl,
} from "@/lib/opportunities/ambassador-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import {
  CompleteAssignmentForm,
  CreateTaskForm,
  TaskRowControls,
} from "./tasks-manager";
import styles from "../hr.module.css";

export const metadata: Metadata = {
  title: "Tasks Management",
  description:
    "Create ambassador tasks, assign them to ambassadors, and review submitted proofs.",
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

function statusBadgeClass(status: string): string {
  if (status === "published" || status === "completed") {
    return `${styles.badge} ${styles.badgeSuccess}`;
  }
  if (status === "closed") {
    return `${styles.badge} ${styles.badgeError}`;
  }
  return `${styles.badge} ${styles.badgeAccent}`;
}

export default async function HrTasksPage() {
  const { supabase } = await getAuthenticatedUser();

  const [{ data: tasks }, { data: ambassadors }, { data: assignments }] =
    supabase
      ? await Promise.all([
          supabase
            .from("tasks")
            .select(
              "id, title, instructions, type, points, starts_at, due_at, proof_type, status, created_at"
            )
            .order("created_at", { ascending: false }),
          supabase
            .from("ambassadors")
            .select("id, status")
            .order("created_at", { ascending: false }),
          supabase
            .from("task_assignments")
            .select(
              "id, task_id, ambassador_id, status, started_at, submitted_at, reviewed_at"
            )
            .order("submitted_at", { ascending: false, nullsFirst: false })
            .limit(100),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  const taskRows = tasks || [];
  const ambRows = ambassadors || [];
  const assignmentRows = assignments || [];

  const profileIds = Array.from(
    new Set([
      ...ambRows.map((a) => a.id),
      ...assignmentRows.map((a) => a.ambassador_id),
    ])
  );

  const assignmentIds = assignmentRows.map((a) => a.id);

  const [{ data: profiles }, { data: submissions }] = supabase
    ? await Promise.all([
        profileIds.length > 0
          ? supabase
              .from("profiles")
              .select("id, full_name, city")
              .in("id", profileIds)
          : Promise.resolve({ data: [] }),
        assignmentIds.length > 0
          ? supabase
              .from("task_submissions")
              .select(
                "id, assignment_id, version, proof_type, url, file_path, note, created_at"
              )
              .in("assignment_id", assignmentIds)
              .order("version", { ascending: false })
          : Promise.resolve({ data: [] }),
      ])
    : [{ data: [] }, { data: [] }];

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]));
  const taskMap = new Map(taskRows.map((t) => [t.id, t]));

  const latestSubmissionByAssignment = new Map<
    string,
    {
      version: number;
      proof_type: string;
      url: string | null;
      file_path: string | null;
      note: string | null;
      signedUrl: string | null;
    }
  >();

  if (supabase && submissions) {
    for (const sub of submissions) {
      if (latestSubmissionByAssignment.has(sub.assignment_id)) continue;
      let signedUrl: string | null = null;
      if (sub.proof_type === "file" && sub.file_path) {
        const res = await createSignedProofUrlWithSupabase(
          supabase,
          sub.file_path,
          300
        );
        signedUrl = res.url;
      }
      latestSubmissionByAssignment.set(sub.assignment_id, {
        version: sub.version,
        proof_type: sub.proof_type,
        url: sub.url,
        file_path: sub.file_path,
        note: sub.note,
        signedUrl,
      });
    }
  }

  const assignmentCountByTask = new Map<string, number>();
  for (const a of assignmentRows) {
    assignmentCountByTask.set(
      a.task_id,
      (assignmentCountByTask.get(a.task_id) ?? 0) + 1
    );
  }

  const ambassadorOptions = ambRows.map((a) => {
    const p = profileMap.get(a.id);
    const labelParts = [p?.full_name || a.id.slice(0, 8)];
    if (p?.city) labelParts.push(p.city);
    labelParts.push(`(${a.status})`);
    return { id: a.id, label: labelParts.join(" ") };
  });

  const submittedAssignments = assignmentRows.filter(
    (a) => a.status === "submitted"
  );

  return (
    <div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Tasks</h1>
          <p className={styles.subtitle}>
            Create tasks, assign them to one ambassador or all active
            ambassadors, and approve submitted proofs to award points.
          </p>
        </div>
      </div>

      <div className={styles.stack}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Create task</h2>
          <CreateTaskForm />
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>
            All tasks ({taskRows.length})
          </h2>
          {taskRows.length === 0 ? (
            <div className={styles.emptyBox}>No tasks created yet.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Proof</th>
                    <th>Assigned</th>
                    <th>Status</th>
                    <th>Update &amp; Assign</th>
                  </tr>
                </thead>
                <tbody>
                  {taskRows.map((task) => (
                    <tr key={task.id}>
                      <td>
                        <div className={styles.nameCell}>{task.title}</div>
                        <div className={styles.subMeta}>
                          {task.type ? `${task.type} · ` : ""}
                          {Number(task.points)} pts
                        </div>
                        <div className={styles.subMeta}>
                          {formatDateTime(task.starts_at)} →{" "}
                          {formatDateTime(task.due_at)}
                        </div>
                      </td>
                      <td style={{ textTransform: "capitalize" }}>
                        {task.proof_type}
                      </td>
                      <td>{assignmentCountByTask.get(task.id) ?? 0}</td>
                      <td>
                        <span className={statusBadgeClass(task.status)}>
                          {task.status}
                        </span>
                      </td>
                      <td>
                        <TaskRowControls
                          task={{
                            id: task.id,
                            points: Number(task.points),
                            status: task.status,
                            starts_at: task.starts_at,
                            due_at: task.due_at,
                          }}
                          ambassadors={ambassadorOptions}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>
            Submitted proofs to review ({submittedAssignments.length})
          </h2>
          {submittedAssignments.length === 0 ? (
            <div className={styles.emptyBox}>
              No submitted task proofs waiting for review.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Ambassador</th>
                    <th>Latest proof</th>
                    <th>Approve &amp; award points</th>
                  </tr>
                </thead>
                <tbody>
                  {submittedAssignments.map((assignment) => {
                    const task = taskMap.get(assignment.task_id);
                    const prof = profileMap.get(assignment.ambassador_id);
                    const sub = latestSubmissionByAssignment.get(assignment.id);
                    return (
                      <tr key={assignment.id}>
                        <td>
                          <div className={styles.nameCell}>
                            {task?.title || "Task"}
                          </div>
                          <div className={styles.subMeta}>
                            Submitted {formatDateTime(assignment.submitted_at)}
                          </div>
                        </td>
                        <td>
                          <div className={styles.nameCell}>
                            {prof?.full_name ||
                              assignment.ambassador_id.slice(0, 8)}
                          </div>
                          {prof?.city && (
                            <div className={styles.subMeta}>{prof.city}</div>
                          )}
                        </td>
                        <td>
                          {!sub ? (
                            <span className={styles.subMeta}>No proof row</span>
                          ) : (
                            <div>
                              <span className={styles.badge}>
                                v{sub.version} · {sub.proof_type}
                              </span>
                              {sub.url && isValidProofUrl(sub.url) && (
                                <div className={styles.subMeta}>
                                  <a
                                    href={sub.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: "var(--txt-accent)" }}
                                  >
                                    Open link
                                  </a>
                                </div>
                              )}
                              {sub.proof_type === "file" && sub.signedUrl && (
                                <div className={styles.subMeta}>
                                  <a
                                    href={sub.signedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: "var(--txt-accent)" }}
                                  >
                                    Open file (5m link)
                                  </a>
                                </div>
                              )}
                              {sub.note && (
                                <div className={styles.subMeta}>{sub.note}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          <CompleteAssignmentForm
                            assignmentId={assignment.id}
                            defaultPoints={Number(task?.points ?? 0)}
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
      </div>
    </div>
  );
}
