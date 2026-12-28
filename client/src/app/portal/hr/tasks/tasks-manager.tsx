"use client";

import { useActionState } from "react";
import {
  assignTaskAction,
  completeTaskAssignmentAction,
  createTaskAction,
  updateTaskAction,
} from "@/lib/opportunities/rules-tasks-actions";
import {
  TASK_PROOF_TYPES,
  TASK_STATUSES,
  type RulesTasksActionResult,
} from "@/lib/opportunities/rules-tasks-services";
import styles from "../hr.module.css";

const initialState: RulesTasksActionResult = { ok: false };

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateTaskForm() {
  const [state, formAction, pending] = useActionState(
    createTaskAction,
    initialState
  );

  return (
    <form action={formAction} className={styles.form} noValidate>
      {state.error && (
        <div className={styles.alertError} role="alert">
          {state.error}
        </div>
      )}
      {state.ok && state.message && (
        <div className={styles.alertSuccess} role="status">
          {state.message}
        </div>
      )}

      <div className={styles.dl}>
        <div className={styles.field}>
          <label htmlFor="task-title" className={styles.label}>
            Title
          </label>
          <input
            id="task-title"
            name="title"
            type="text"
            required
            placeholder="Host a campus awareness session"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.title)}
          />
          {state.fieldErrors?.title && (
            <p className={styles.fieldError}>{state.fieldErrors.title}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="task-type" className={styles.label}>
            Type (optional)
          </label>
          <input
            id="task-type"
            name="type"
            type="text"
            placeholder="event, social, feedback"
            className={styles.input}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="task-points" className={styles.label}>
            Points
          </label>
          <input
            id="task-points"
            name="points"
            type="number"
            step="0.01"
            min="0"
            required
            defaultValue="10"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.points)}
          />
          {state.fieldErrors?.points && (
            <p className={styles.fieldError}>{state.fieldErrors.points}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="task-proof-type" className={styles.label}>
            Proof type
          </label>
          <select
            id="task-proof-type"
            name="proofType"
            defaultValue="link"
            className={styles.select}
          >
            {TASK_PROOF_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="task-status" className={styles.label}>
            Status
          </label>
          <select
            id="task-status"
            name="status"
            defaultValue="draft"
            className={styles.select}
          >
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="task-starts" className={styles.label}>
            Start date (optional)
          </label>
          <input
            id="task-starts"
            name="startsAt"
            type="datetime-local"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.startsAt)}
          />
          {state.fieldErrors?.startsAt && (
            <p className={styles.fieldError}>{state.fieldErrors.startsAt}</p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="task-due" className={styles.label}>
            End date (optional)
          </label>
          <input
            id="task-due"
            name="dueAt"
            type="datetime-local"
            className={styles.input}
            aria-invalid={Boolean(state.fieldErrors?.dueAt)}
          />
          {state.fieldErrors?.dueAt && (
            <p className={styles.fieldError}>{state.fieldErrors.dueAt}</p>
          )}
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="task-instructions" className={styles.label}>
          Instructions (optional)
        </label>
        <textarea
          id="task-instructions"
          name="instructions"
          placeholder="Explain what the ambassador should do and what proof to upload."
          className={styles.textarea}
        />
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {pending ? "Creating task..." : "Create task"}
        </button>
      </div>
    </form>
  );
}

export function TaskRowControls({
  task,
  ambassadors,
}: {
  task: {
    id: string;
    points: number;
    status: string;
    starts_at: string | null;
    due_at: string | null;
  };
  ambassadors: Array<{ id: string; label: string }>;
}) {
  const [updateState, updateFormAction, updatePending] = useActionState(
    updateTaskAction,
    initialState
  );
  const [assignState, assignFormAction, assignPending] = useActionState(
    assignTaskAction,
    initialState
  );

  return (
    <div className={styles.stack} style={{ gap: "var(--space-3)", minWidth: 280 }}>
      <form action={updateFormAction} className={styles.form} noValidate>
        <input type="hidden" name="taskId" value={task.id} />
        {updateState.error && (
          <div className={styles.alertError} role="alert">
            {updateState.error}
          </div>
        )}
        {updateState.ok && updateState.message && (
          <div className={styles.alertSuccess} role="status">
            {updateState.message}
          </div>
        )}

        <div className={styles.actionsRow}>
          <select
            name="status"
            defaultValue={task.status}
            aria-label="Task status"
            className={styles.select}
            style={{ width: "auto", minWidth: 120 }}
          >
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <input
            name="points"
            type="number"
            step="0.01"
            min="0"
            defaultValue={task.points}
            aria-label="Task points"
            className={styles.input}
            style={{ width: 92 }}
          />
        </div>

        <div className={styles.actionsRow}>
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(task.starts_at)}
            aria-label="Start date"
            className={styles.input}
            style={{ width: "auto" }}
          />
          <input
            name="dueAt"
            type="datetime-local"
            defaultValue={toDateTimeLocal(task.due_at)}
            aria-label="End date"
            className={styles.input}
            style={{ width: "auto" }}
          />
        </div>

        <button
          type="submit"
          disabled={updatePending}
          className={`btn-outline ${styles.compactBtn}`}
        >
          {updatePending ? "Saving..." : "Update task"}
        </button>
      </form>

      <form action={assignFormAction} className={styles.form} noValidate>
        <input type="hidden" name="taskId" value={task.id} />
        {assignState.error && (
          <div className={styles.alertError} role="alert">
            {assignState.error}
          </div>
        )}
        {assignState.ok && assignState.message && (
          <div className={styles.alertSuccess} role="status">
            {assignState.message}
          </div>
        )}
        <div className={styles.actionsRow}>
          <select
            name="target"
            defaultValue="all_active"
            aria-label="Assign target"
            className={styles.select}
            style={{ width: "auto", minWidth: 190 }}
          >
            <option value="all_active">All active ambassadors</option>
            {ambassadors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={assignPending}
            className={`btn-primary ${styles.compactBtn}`}
          >
            {assignPending ? "Assigning..." : "Assign"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function CompleteAssignmentForm({
  assignmentId,
  defaultPoints,
}: {
  assignmentId: string;
  defaultPoints: number;
}) {
  const [state, formAction, pending] = useActionState(
    completeTaskAssignmentAction,
    initialState
  );

  return (
    <form action={formAction} className={styles.form} noValidate>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      {state.error && (
        <div className={styles.alertError} role="alert">
          {state.error}
        </div>
      )}
      {state.ok && state.message && (
        <div className={styles.alertSuccess} role="status">
          {state.message}
        </div>
      )}
      <div className={styles.actionsRow}>
        <input
          name="points"
          type="number"
          step="0.01"
          min="0"
          defaultValue={defaultPoints}
          aria-label="Points to award"
          className={styles.input}
          style={{ width: 92 }}
        />
        <input
          name="reason"
          type="text"
          placeholder="Optional note"
          aria-label="Approval note"
          className={styles.input}
          style={{ minWidth: 140, width: "auto" }}
        />
        <button
          type="submit"
          disabled={pending}
          className={`btn-primary ${styles.compactBtn}`}
        >
          {pending ? "Completing..." : "Approve & award"}
        </button>
      </div>
    </form>
  );
}
