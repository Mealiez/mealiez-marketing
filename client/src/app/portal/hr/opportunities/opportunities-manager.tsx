"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  createOpportunityAction,
  updateOpportunityAction,
  updateOpportunityStatusAction,
} from "@/lib/opportunities/hr-actions";
import type { HrActionResult } from "@/lib/opportunities/hr-services";
import styles from "../hr.module.css";

const initialState: HrActionResult = { ok: false };

export interface OpportunityRow {
  id: string;
  type: "campus_ambassador" | "internship";
  title: string;
  slug: string;
  summary: string | null;
  body_md: string | null;
  status: "draft" | "open" | "closed";
  seats: number | null;
  closes_at: string | null;
  updated_at: string;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function getStatusBadgeClass(status: string): string {
  if (status === "open") return `${styles.badge} ${styles.badgeSuccess}`;
  if (status === "closed") return `${styles.badge} ${styles.badgeError}`;
  return styles.badge;
}

function OpportunityCard({
  row,
  applicationCount,
}: {
  row: OpportunityRow;
  applicationCount: number;
}) {
  // All hooks unconditionally at the top.
  const [statusState, statusFormAction, statusPending] = useActionState(
    updateOpportunityStatusAction,
    initialState
  );
  const [editState, editFormAction, editPending] = useActionState(
    updateOpportunityAction,
    initialState
  );
  const [editing, setEditing] = useState(false);

  const publicHref =
    row.slug === "campus-ambassador" || row.slug === "internships"
      ? `/opportunities/${row.slug}`
      : `/opportunities/${row.slug}`;

  return (
    <article className={styles.timelineItem}>
      <div className={styles.timelineTop}>
        <div>
          <span>{row.title}</span>
          <div className={styles.subMeta}>
            {row.type === "campus_ambassador"
              ? "Campus Ambassador"
              : "Internship"}{" "}
            · /opportunities/{row.slug} · {applicationCount}{" "}
            {applicationCount === 1 ? "application" : "applications"}
            {row.seats !== null ? ` · ${row.seats} seats` : ""}
          </div>
        </div>
        <span className={getStatusBadgeClass(row.status)}>{row.status}</span>
      </div>

      {row.summary && <p className={styles.timelineReason}>{row.summary}</p>}

      {statusState.error && (
        <div className={styles.alertError} role="alert" style={{ marginTop: 10 }}>
          {statusState.error}
        </div>
      )}
      {statusState.ok && statusState.message && (
        <div
          className={styles.alertSuccess}
          role="status"
          style={{ marginTop: 10 }}
        >
          {statusState.message}
        </div>
      )}

      <div className={styles.actionsRow} style={{ marginTop: 12 }}>
        {row.status !== "open" && (
          <form action={statusFormAction}>
            <input type="hidden" name="opportunityId" value={row.id} />
            <input type="hidden" name="slug" value={row.slug} />
            <input type="hidden" name="status" value="open" />
            <button
              type="submit"
              disabled={statusPending}
              className={`btn-primary ${styles.compactBtn}`}
            >
              {statusPending ? "Updating..." : "Open applications"}
            </button>
          </form>
        )}
        {row.status === "open" && (
          <form action={statusFormAction}>
            <input type="hidden" name="opportunityId" value={row.id} />
            <input type="hidden" name="slug" value={row.slug} />
            <input type="hidden" name="status" value="closed" />
            <button
              type="submit"
              disabled={statusPending}
              className={styles.dangerBtn}
            >
              {statusPending ? "Closing..." : "Close applications"}
            </button>
          </form>
        )}
        {row.status !== "draft" && (
          <form action={statusFormAction}>
            <input type="hidden" name="opportunityId" value={row.id} />
            <input type="hidden" name="slug" value={row.slug} />
            <input type="hidden" name="status" value="draft" />
            <button
              type="submit"
              disabled={statusPending}
              className={`btn-outline ${styles.compactBtn}`}
            >
              Move to draft
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={() => setEditing((prev) => !prev)}
          className={styles.textBtn}
        >
          {editing ? "Hide editor" : "Edit details"}
        </button>
        <Link
          href={`/portal/hr/applications?opportunity=${row.id}`}
          className={styles.textBtn}
        >
          View applications
        </Link>
        {row.status === "open" && (
          <Link href={publicHref} className={styles.textBtn}>
            Public page
          </Link>
        )}
      </div>

      {editing && (
        <form
          action={editFormAction}
          className={styles.form}
          style={{ marginTop: 14 }}
          noValidate
        >
          <input type="hidden" name="opportunityId" value={row.id} />
          <input type="hidden" name="slug" value={row.slug} />

          {editState.error && (
            <div className={styles.alertError} role="alert">
              {editState.error}
            </div>
          )}
          {editState.ok && editState.message && (
            <div className={styles.alertSuccess} role="status">
              {editState.message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor={`edit-title-${row.id}`} className={styles.label}>
              Title
            </label>
            <input
              id={`edit-title-${row.id}`}
              name="title"
              type="text"
              required
              defaultValue={row.title}
              className={styles.input}
            />
            {editState.fieldErrors?.title && (
              <p className={styles.fieldError}>{editState.fieldErrors.title}</p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor={`edit-summary-${row.id}`} className={styles.label}>
              Summary
            </label>
            <input
              id={`edit-summary-${row.id}`}
              name="summary"
              type="text"
              defaultValue={row.summary || ""}
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor={`edit-body-${row.id}`} className={styles.label}>
              Details
            </label>
            <textarea
              id={`edit-body-${row.id}`}
              name="bodyMd"
              defaultValue={row.body_md || ""}
              className={styles.textarea}
            />
          </div>

          <div className={styles.dl}>
            <div className={styles.field}>
              <label htmlFor={`edit-seats-${row.id}`} className={styles.label}>
                Seats (optional)
              </label>
              <input
                id={`edit-seats-${row.id}`}
                name="seats"
                type="number"
                min={0}
                defaultValue={row.seats ?? ""}
                className={styles.input}
              />
              {editState.fieldErrors?.seats && (
                <p className={styles.fieldError}>
                  {editState.fieldErrors.seats}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor={`edit-close-${row.id}`} className={styles.label}>
                Closing date (optional)
              </label>
              <input
                id={`edit-close-${row.id}`}
                name="closesAt"
                type="date"
                defaultValue={toDateInputValue(row.closes_at)}
                className={styles.input}
              />
              {editState.fieldErrors?.closesAt && (
                <p className={styles.fieldError}>
                  {editState.fieldErrors.closesAt}
                </p>
              )}
            </div>
          </div>

          <div className={styles.actionsRow}>
            <button
              type="submit"
              disabled={editPending}
              className={`btn-primary ${styles.compactBtn}`}
            >
              {editPending ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function OpportunitiesManager({
  rows,
  countsByOppId,
}: {
  rows: OpportunityRow[];
  countsByOppId: Record<string, number>;
}) {
  const [createState, createFormAction, createPending] = useActionState(
    createOpportunityAction,
    initialState
  );
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  return (
    <div className={styles.detailGrid}>
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Existing opportunities</h2>
        {rows.length === 0 ? (
          <div className={styles.emptyBox}>
            No opportunities created yet. Use the form to create Campus
            Ambassador or Internship applications and set status to Open.
          </div>
        ) : (
          <div className={styles.stack}>
            {rows.map((row) => (
              <OpportunityCard
                key={row.id}
                row={row}
                applicationCount={countsByOppId[row.id] || 0}
              />
            ))}
          </div>
        )}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Create / open opportunity</h2>
        <form action={createFormAction} className={styles.form} noValidate>
          {createState.error && (
            <div className={styles.alertError} role="alert">
              {createState.error}
            </div>
          )}
          {createState.ok && createState.message && (
            <div className={styles.alertSuccess} role="status">
              {createState.message}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="opp-type" className={styles.label}>
              Programme type
            </label>
            <select
              id="opp-type"
              name="type"
              defaultValue="campus_ambassador"
              className={styles.select}
            >
              <option value="campus_ambassador">Campus Ambassador</option>
              <option value="internship">Internship</option>
            </select>
            {createState.fieldErrors?.type && (
              <p className={styles.fieldError}>
                {createState.fieldErrors.type}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="opp-title" className={styles.label}>
              Title
            </label>
            <input
              id="opp-title"
              name="title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (!slugTouched) setSlug(slugify(nextTitle));
              }}
              placeholder="e.g. Campus Ambassador"
              className={styles.input}
            />
            {createState.fieldErrors?.title && (
              <p className={styles.fieldError}>
                {createState.fieldErrors.title}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="opp-slug" className={styles.label}>
              URL slug
            </label>
            <input
              id="opp-slug"
              name="slug"
              type="text"
              required
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="campus-ambassador"
              className={styles.input}
            />
            <span className={styles.subMeta}>
              Use <strong>campus-ambassador</strong> or{" "}
              <strong>internships</strong> to open those main pages, or a new
              slug for a separate role.
            </span>
            {createState.fieldErrors?.slug && (
              <p className={styles.fieldError}>
                {createState.fieldErrors.slug}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="opp-status" className={styles.label}>
              Status
            </label>
            <select
              id="opp-status"
              name="status"
              defaultValue="open"
              className={styles.select}
            >
              <option value="open">Open (accepting applications)</option>
              <option value="draft">Draft (hidden)</option>
              <option value="closed">Closed</option>
            </select>
            {createState.fieldErrors?.status && (
              <p className={styles.fieldError}>
                {createState.fieldErrors.status}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="opp-summary" className={styles.label}>
              Summary (optional)
            </label>
            <input
              id="opp-summary"
              name="summary"
              type="text"
              placeholder="Short one-line summary shown on /opportunities"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="opp-body" className={styles.label}>
              Role details (optional)
            </label>
            <textarea
              id="opp-body"
              name="bodyMd"
              placeholder="Eligibility, duration, stipend, or instructions"
              className={styles.textarea}
            />
          </div>

          <div className={styles.dl}>
            <div className={styles.field}>
              <label htmlFor="opp-seats" className={styles.label}>
                Seats (optional)
              </label>
              <input
                id="opp-seats"
                name="seats"
                type="number"
                min={0}
                placeholder="e.g. 25"
                className={styles.input}
              />
              {createState.fieldErrors?.seats && (
                <p className={styles.fieldError}>
                  {createState.fieldErrors.seats}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="opp-closes" className={styles.label}>
                Closing date (optional)
              </label>
              <input
                id="opp-closes"
                name="closesAt"
                type="date"
                className={styles.input}
              />
              {createState.fieldErrors?.closesAt && (
                <p className={styles.fieldError}>
                  {createState.fieldErrors.closesAt}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={createPending}
            className={`btn-primary ${styles.compactBtn}`}
          >
            {createPending ? "Saving..." : "Create opportunity"}
          </button>
        </form>
      </section>
    </div>
  );
}
