import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  UUID_REGEX,
  createSignedProofUrlWithSupabase,
  isValidProofUrl,
  type AssignmentStatus,
  type ProofType,
} from "@/lib/opportunities/ambassador-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { TaskSubmissionForm } from "./task-submission-form";
import styles from "../../ambassador.module.css";

export const metadata: Metadata = {
  title: "Task Detail",
  description: "Read task instructions and submit proof for HR review.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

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

function badgeClass(status: string): string {
  if (status === "completed") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "submitted" || status === "in_progress") {
    return `${styles.badge} ${styles.badgeAccent}`;
  }
  return styles.badge;
}

export default async function AmbassadorTaskDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const { supabase, user } = await getAuthenticatedUser();
  if (!supabase || !user) {
    notFound();
  }

  const { data: assignment } = await supabase
    .from("task_assignments")
    .select(
      "id, task_id, status, started_at, submitted_at, reviewed_at"
    )
    .eq("id", id)
    .eq("ambassador_id", user.id)
    .maybeSingle();

  if (!assignment) {
    notFound();
  }

  const [{ data: task }, { data: submissions }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, instructions, type, points, starts_at, due_at, proof_type, status"
      )
      .eq("id", assignment.task_id)
      .maybeSingle(),
    supabase
      .from("task_submissions")
      .select("id, version, proof_type, url, file_path, note, created_at")
      .eq("assignment_id", assignment.id)
      .order("version", { ascending: false }),
  ]);

  if (!task) {
    notFound();
  }

  const submissionsWithUrls = await Promise.all(
    (submissions || []).map(async (sub) => {
      if (sub.proof_type === "file" && sub.file_path) {
        const signed = await createSignedProofUrlWithSupabase(
          supabase,
          sub.file_path,
          300
        );
        return { ...sub, signedUrl: signed.url, signError: signed.error };
      }
      return { ...sub, signedUrl: null, signError: null };
    })
  );

  return (
    <div>
      <Link href="/portal/ambassador/tasks" className={styles.backLink}>
        Back to tasks
      </Link>

      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>{task.title}</h1>
          <p className={styles.subtitle}>
            {task.type ? `${task.type} · ` : ""}
            {Number(task.points)} points · {task.proof_type} proof
          </p>
        </div>
        <span className={badgeClass(assignment.status)}>
          {assignment.status.replace("_", " ")}
        </span>
      </div>

      <div className={styles.detailGrid}>
        <div className={styles.stack}>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Instructions</h2>
            <p className={styles.bodyText}>
              {task.instructions?.trim() || "No extra instructions provided."}
            </p>
            <hr className={styles.divider} />
            <dl className={styles.dl}>
              <div>
                <dt className={styles.dt}>Starts</dt>
                <dd className={styles.dd}>{formatDateTime(task.starts_at)}</dd>
              </div>
              <div>
                <dt className={styles.dt}>Due</dt>
                <dd className={styles.dd}>{formatDateTime(task.due_at)}</dd>
              </div>
              <div>
                <dt className={styles.dt}>Started at</dt>
                <dd className={styles.dd}>
                  {formatDateTime(assignment.started_at)}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Submitted at</dt>
                <dd className={styles.dd}>
                  {formatDateTime(assignment.submitted_at)}
                </dd>
              </div>
              <div>
                <dt className={styles.dt}>Reviewed at</dt>
                <dd className={styles.dd}>
                  {formatDateTime(assignment.reviewed_at)}
                </dd>
              </div>
            </dl>
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Submission history</h2>
            {submissionsWithUrls.length === 0 ? (
              <div className={styles.emptyBox}>
                No proof submitted yet.
              </div>
            ) : (
              <ul className={styles.timeline}>
                {submissionsWithUrls.map((sub) => (
                  <li key={sub.id} className={styles.timelineItem}>
                    <div className={styles.timelineTop}>
                      <span>Version {sub.version}</span>
                      <span className={styles.badge}>{sub.proof_type}</span>
                    </div>
                    <p className={styles.timelineMeta}>
                      Submitted {formatDateTime(sub.created_at)}
                    </p>
                    {sub.url && isValidProofUrl(sub.url) && (
                      <p className={styles.timelineNote}>
                        <a
                          href={sub.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.inlineLink}
                        >
                          {sub.url}
                        </a>
                      </p>
                    )}
                    {sub.proof_type === "file" && (
                      <p className={styles.timelineNote}>
                        {sub.signedUrl ? (
                          <a
                            href={sub.signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.inlineLink}
                          >
                            Open uploaded file (link expires in 5 min)
                          </a>
                        ) : (
                          sub.signError || "File unavailable."
                        )}
                      </p>
                    )}
                    {sub.note && (
                      <p className={styles.timelineNote}>{sub.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <TaskSubmissionForm
          assignmentId={assignment.id}
          currentStatus={assignment.status as AssignmentStatus}
          taskStatus={task.status}
          proofType={task.proof_type as ProofType}
        />
      </div>
    </div>
  );
}
