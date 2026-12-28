"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  startTaskAction,
  submitTaskProofAction,
} from "@/lib/opportunities/ambassador-actions";
import {
  PROOF_NOTE_MAX_LENGTH,
  type AmbassadorActionResult,
  type AssignmentStatus,
  type ProofType,
  validateProofFileMeta,
} from "@/lib/opportunities/ambassador-services";
import styles from "../../ambassador.module.css";

const initialState: AmbassadorActionResult = { ok: false };

interface TaskSubmissionFormProps {
  assignmentId: string;
  currentStatus: AssignmentStatus;
  taskStatus: string;
  proofType: ProofType;
}

export function TaskSubmissionForm({
  assignmentId,
  currentStatus,
  taskStatus,
  proofType,
}: TaskSubmissionFormProps) {
  // All hooks unconditionally at the top above any early return.
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [startState, startFormAction, startPending] = useActionState(
    startTaskAction,
    initialState
  );
  const [submitState, submitFormAction, submitPending] = useActionState(
    submitTaskProofAction,
    initialState
  );
  const [fileNote, setFileNote] = useState("");
  const [fileSubmitting, setFileSubmitting] = useState(false);
  const [fileState, setFileState] = useState<AmbassadorActionResult>({
    ok: false,
  });

  const isCompleted = currentStatus === "completed";
  const isClosed = taskStatus !== "published";

  async function handleFileSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFileState({ ok: false });

    const file = fileInputRef.current?.files?.[0] ?? null;
    if (!file) {
      setFileState({
        ok: false,
        fieldErrors: { file: "Select a proof file to upload." },
        error: "Select a proof file to upload.",
      });
      return;
    }

    const metaError = validateProofFileMeta({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (metaError) {
      setFileState({
        ok: false,
        fieldErrors: { file: metaError },
        error: metaError,
      });
      return;
    }

    const formData = new FormData();
    formData.set("assignmentId", assignmentId);
    formData.set("note", fileNote);
    formData.set("file", file);

    setFileSubmitting(true);
    try {
      const response = await fetch("/api/opportunities/task-submission", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as AmbassadorActionResult;
      if (!response.ok || !payload.ok) {
        setFileState({
          ok: false,
          error: payload.error || "Could not upload proof file.",
          fieldErrors: payload.fieldErrors,
        });
        return;
      }

      setFileState({
        ok: true,
        message: payload.message || "Proof submitted.",
      });
      setFileNote("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      router.refresh();
    } catch {
      setFileState({
        ok: false,
        error: "Network error while uploading your file. Try again.",
      });
    } finally {
      setFileSubmitting(false);
    }
  }

  if (isCompleted) {
    return (
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Submission locked</h2>
        <div className={styles.alertSuccess}>
          HR marked this task completed. Submissions are locked.
        </div>
      </section>
    );
  }

  if (isClosed) {
    return (
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Task closed</h2>
        <div className={styles.alertInfo}>
          This task is not open for new submissions right now.
        </div>
      </section>
    );
  }

  return (
    <div className={styles.stack}>
      {currentStatus === "not_started" && (
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Start task</h2>
          <p className={styles.helpText} style={{ marginBottom: "var(--space-3)" }}>
            Mark this task as in progress when you begin working on it.
          </p>
          <form action={startFormAction} className={styles.form}>
            <input type="hidden" name="assignmentId" value={assignmentId} />
            {startState.error && (
              <div className={styles.alertError} role="alert">
                {startState.error}
              </div>
            )}
            {startState.ok && startState.message && (
              <div className={styles.alertSuccess} role="status">
                {startState.message}
              </div>
            )}
            <button
              type="submit"
              disabled={startPending}
              className={`btn-outline ${styles.compactBtn}`}
            >
              {startPending ? "Updating..." : "Mark as in progress"}
            </button>
          </form>
        </section>
      )}

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          {currentStatus === "submitted" ? "Submit updated proof" : "Submit proof"}
        </h2>

        {proofType === "file" ? (
          <form onSubmit={handleFileSubmit} className={styles.form} noValidate>
            {fileState.error && (
              <div className={styles.alertError} role="alert">
                {fileState.error}
              </div>
            )}
            {fileState.ok && fileState.message && (
              <div className={styles.alertSuccess} role="status">
                {fileState.message}
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="proof-file" className={styles.label}>
                Proof file
              </label>
              <input
                ref={fileInputRef}
                id="proof-file"
                name="file"
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                className={styles.input}
                aria-invalid={Boolean(fileState.fieldErrors?.file)}
                aria-describedby={
                  fileState.fieldErrors?.file
                    ? "proof-file-error proof-file-help"
                    : "proof-file-help"
                }
              />
              <p id="proof-file-help" className={styles.helpText}>
                PDF, DOC, DOCX, PNG, JPG, JPEG, or WEBP (5 MB max). Stored
                privately for HR review.
              </p>
              {fileState.fieldErrors?.file && (
                <p id="proof-file-error" className={styles.fieldError}>
                  {fileState.fieldErrors.file}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="proof-file-note" className={styles.label}>
                Note (optional)
              </label>
              <textarea
                id="proof-file-note"
                name="note"
                maxLength={PROOF_NOTE_MAX_LENGTH}
                value={fileNote}
                onChange={(event) => setFileNote(event.target.value)}
                placeholder="Add context about the uploaded file"
                className={styles.textarea}
                aria-invalid={Boolean(fileState.fieldErrors?.note)}
                aria-describedby={
                  fileState.fieldErrors?.note ? "proof-file-note-error" : undefined
                }
              />
              {fileState.fieldErrors?.note && (
                <p id="proof-file-note-error" className={styles.fieldError}>
                  {fileState.fieldErrors.note}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={fileSubmitting}
              className={`btn-primary ${styles.compactBtn}`}
            >
              {fileSubmitting ? "Uploading..." : "Submit file proof"}
            </button>
          </form>
        ) : (
          <form action={submitFormAction} className={styles.form} noValidate>
            <input type="hidden" name="assignmentId" value={assignmentId} />

            {submitState.error && (
              <div className={styles.alertError} role="alert">
                {submitState.error}
              </div>
            )}
            {submitState.ok && submitState.message && (
              <div className={styles.alertSuccess} role="status">
                {submitState.message}
              </div>
            )}

            {proofType === "link" && (
              <div className={styles.field}>
                <label htmlFor="proof-url" className={styles.label}>
                  Proof link
                </label>
                <input
                  id="proof-url"
                  name="url"
                  type="url"
                  required
                  placeholder="https://..."
                  className={styles.input}
                  aria-invalid={Boolean(submitState.fieldErrors?.url)}
                  aria-describedby={
                    submitState.fieldErrors?.url ? "proof-url-error" : undefined
                  }
                />
                {submitState.fieldErrors?.url && (
                  <p id="proof-url-error" className={styles.fieldError}>
                    {submitState.fieldErrors.url}
                  </p>
                )}
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="proof-note" className={styles.label}>
                {proofType === "text" ? "Proof details" : "Note (optional)"}
              </label>
              <textarea
                id="proof-note"
                name="note"
                required={proofType === "text"}
                maxLength={PROOF_NOTE_MAX_LENGTH}
                placeholder={
                  proofType === "text"
                    ? "Describe what you completed and share key details"
                    : "Optional note for HR"
                }
                className={styles.textarea}
                aria-invalid={Boolean(submitState.fieldErrors?.note)}
                aria-describedby={
                  submitState.fieldErrors?.note ? "proof-note-error" : undefined
                }
              />
              {submitState.fieldErrors?.note && (
                <p id="proof-note-error" className={styles.fieldError}>
                  {submitState.fieldErrors.note}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitPending}
              className={`btn-primary ${styles.compactBtn}`}
            >
              {submitPending ? "Submitting..." : "Submit proof"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
