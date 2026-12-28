"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import {
  MOTIVATION_MAX_LENGTH,
  YEAR_OF_STUDY_OPTIONS,
  validateApplicationFields,
  validateResumeMeta,
} from "@/lib/opportunities/validation";
import styles from "../../auth.module.css";

interface ApplyFormProps {
  slug: string;
  opportunityTitle: string;
  opportunityQuestion: string;
  initialFullName: string;
  initialPhone: string;
  initialCity: string;
}

export function ApplyForm({
  slug,
  opportunityTitle,
  opportunityQuestion,
  initialFullName,
  initialPhone,
  initialCity,
}: ApplyFormProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [city, setCity] = useState(initialCity);
  const [college, setCollege] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [motivation, setMotivation] = useState("");
  const [opportunityAnswer, setOpportunityAnswer] = useState("");
  const [consent, setConsent] = useState(false);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function clearError(field: string) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;
    if (!file) {
      setResumeFile(null);
      return;
    }

    const fileError = validateResumeMeta({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (fileError) {
      setResumeFile(null);
      setErrors((prev) => ({ ...prev, resume: fileError }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setResumeFile(file);
    clearError("resume");
  }

  function handleRemoveFile() {
    setResumeFile(null);
    clearError("resume");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const fieldErrors = validateApplicationFields({
      fullName,
      phone,
      city,
      college,
      yearOfStudy,
      motivation,
      opportunityAnswer,
      consent,
    });

    if (!resumeFile) {
      fieldErrors.resume = "Upload your resume (PDF, DOC, or DOCX, max 5 MB).";
    } else {
      const fileError = validateResumeMeta({
        name: resumeFile.name,
        size: resumeFile.size,
        type: resumeFile.type,
      });
      if (fileError) fieldErrors.resume = fileError;
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setServerError("Fix the highlighted fields and try again.");
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const body = new FormData();
      body.append("slug", slug);
      body.append("fullName", fullName.trim());
      body.append("phone", phone.trim());
      body.append("city", city.trim());
      body.append("college", college.trim());
      body.append("yearOfStudy", yearOfStudy);
      body.append("motivation", motivation.trim());
      body.append("opportunityAnswer", opportunityAnswer.trim());
      body.append("consent", consent ? "true" : "false");
      if (resumeFile) body.append("resume", resumeFile);

      const response = await fetch("/api/opportunities/apply", {
        method: "POST",
        body,
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!response.ok || !payload.ok) {
        if (payload.fieldErrors) setErrors(payload.fieldErrors);
        setServerError(
          payload.error || "Could not submit your application. Please try again."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setServerError(
        "Could not reach the server. Check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className={styles.statusCard} role="status" aria-live="polite">
        <div className={styles.statusIcon} aria-hidden="true">
          <Icon name="check-circle" size={28} />
        </div>
        <h2 className={styles.title}>Thank you for applying</h2>
        <p className={styles.subtitle}>
          Your application for {opportunityTitle} is now with the HR team. We
          will review it and send an update when there is a decision.
        </p>
        <Link href="/opportunities" className="btn-outline">
          Back to opportunities
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      {serverError && (
        <div className={styles.alertError} role="alert">
          {serverError}
        </div>
      )}

      <div className={styles.grid}>
        <div className={styles.field}>
          <label htmlFor="apply-full-name" className={styles.label}>
            Full name
          </label>
          <input
            id="apply-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              clearError("fullName");
            }}
            placeholder="Your full name"
            className={`${styles.input} ${errors.fullName ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={
              errors.fullName ? "apply-full-name-error" : undefined
            }
          />
          {errors.fullName && (
            <p id="apply-full-name-error" className={styles.fieldError}>
              {errors.fullName}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="apply-phone" className={styles.label}>
            Phone number
          </label>
          <input
            id="apply-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearError("phone");
            }}
            placeholder="9876543210"
            className={`${styles.input} ${errors.phone ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "apply-phone-error" : undefined}
          />
          {errors.phone && (
            <p id="apply-phone-error" className={styles.fieldError}>
              {errors.phone}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="apply-city" className={styles.label}>
            City
          </label>
          <input
            id="apply-city"
            name="city"
            type="text"
            autoComplete="address-level2"
            required
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              clearError("city");
            }}
            placeholder="Your city"
            className={`${styles.input} ${errors.city ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.city)}
            aria-describedby={errors.city ? "apply-city-error" : undefined}
          />
          {errors.city && (
            <p id="apply-city-error" className={styles.fieldError}>
              {errors.city}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label htmlFor="apply-year" className={styles.label}>
            Year of study
          </label>
          <select
            id="apply-year"
            name="yearOfStudy"
            required
            value={yearOfStudy}
            onChange={(e) => {
              setYearOfStudy(e.target.value);
              clearError("yearOfStudy");
            }}
            className={`${styles.select} ${errors.yearOfStudy ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.yearOfStudy)}
            aria-describedby={
              errors.yearOfStudy ? "apply-year-error" : undefined
            }
          >
            <option value="">Select year</option>
            {YEAR_OF_STUDY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {errors.yearOfStudy && (
            <p id="apply-year-error" className={styles.fieldError}>
              {errors.yearOfStudy}
            </p>
          )}
        </div>

        <div className={`${styles.field} ${styles.full}`}>
          <label htmlFor="apply-college" className={styles.label}>
            College or university
          </label>
          <input
            id="apply-college"
            name="college"
            type="text"
            required
            value={college}
            onChange={(e) => {
              setCollege(e.target.value);
              clearError("college");
            }}
            placeholder="Name of your college or university"
            className={`${styles.input} ${errors.college ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.college)}
            aria-describedby={
              errors.college ? "apply-college-error" : undefined
            }
          />
          {errors.college && (
            <p id="apply-college-error" className={styles.fieldError}>
              {errors.college}
            </p>
          )}
        </div>

        <div className={`${styles.field} ${styles.full}`}>
          <div className={styles.labelRow}>
            <label htmlFor="apply-motivation" className={styles.label}>
              Why do you want this role?
            </label>
            <span className={styles.counter}>
              {motivation.length}/{MOTIVATION_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="apply-motivation"
            name="motivation"
            required
            maxLength={MOTIVATION_MAX_LENGTH}
            value={motivation}
            onChange={(e) => {
              setMotivation(e.target.value);
              clearError("motivation");
            }}
            placeholder="Tell us briefly why you are applying."
            className={`${styles.textarea} ${errors.motivation ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.motivation)}
            aria-describedby={
              errors.motivation ? "apply-motivation-error" : undefined
            }
          />
          {errors.motivation && (
            <p id="apply-motivation-error" className={styles.fieldError}>
              {errors.motivation}
            </p>
          )}
        </div>

        <div className={`${styles.field} ${styles.full}`}>
          <label htmlFor="apply-question" className={styles.label}>
            {opportunityQuestion}
          </label>
          <textarea
            id="apply-question"
            name="opportunityAnswer"
            required
            maxLength={1000}
            value={opportunityAnswer}
            onChange={(e) => {
              setOpportunityAnswer(e.target.value);
              clearError("opportunityAnswer");
            }}
            placeholder="Write a short answer."
            className={`${styles.textarea} ${errors.opportunityAnswer ? styles.inputInvalid : ""}`}
            aria-invalid={Boolean(errors.opportunityAnswer)}
            aria-describedby={
              errors.opportunityAnswer ? "apply-question-error" : undefined
            }
          />
          {errors.opportunityAnswer && (
            <p id="apply-question-error" className={styles.fieldError}>
              {errors.opportunityAnswer}
            </p>
          )}
        </div>

        <div className={`${styles.field} ${styles.full}`}>
          <label htmlFor="apply-resume" className={styles.label}>
            Resume (PDF, DOC, or DOCX, max 5 MB)
          </label>
          <div
            className={`${styles.fileBox} ${errors.resume ? styles.fileBoxInvalid : ""}`}
          >
            <input
              ref={fileInputRef}
              id="apply-resume"
              name="resume"
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              required={!resumeFile}
              onChange={handleFileChange}
              className={styles.fileInput}
              aria-invalid={Boolean(errors.resume)}
              aria-describedby={
                errors.resume ? "apply-resume-error" : "apply-resume-hint"
              }
            />
            {resumeFile ? (
              <div className={styles.fileSelected}>
                <span>
                  {resumeFile.name} (
                  {(resumeFile.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className={styles.textButton}
                >
                  Remove
                </button>
              </div>
            ) : (
              <p id="apply-resume-hint" className={styles.hint}>
                Accepted formats: PDF, DOC, DOCX. Maximum size: 5 MB.
              </p>
            )}
          </div>
          {errors.resume && (
            <p id="apply-resume-error" className={styles.fieldError}>
              {errors.resume}
            </p>
          )}
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="apply-consent" className={styles.checkboxRow}>
          <input
            id="apply-consent"
            name="consent"
            type="checkbox"
            required
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              clearError("consent");
            }}
            className={styles.checkbox}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={
              errors.consent ? "apply-consent-error" : undefined
            }
          />
          <span>
            I consent to Mealiez storing and reviewing the details and resume in
            this application in line with the{" "}
            <Link href="/legal/privacy" className={styles.inlineLink}>
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/legal/terms" className={styles.inlineLink}>
              Terms
            </Link>{" "}
            (DPDP Act 2023).
          </span>
        </label>
        {errors.consent && (
          <p id="apply-consent-error" className={styles.fieldError}>
            {errors.consent}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className={`btn-primary ${styles.submitBtn}`}
      >
        {submitting ? "Submitting..." : "Submit application"}
      </button>
    </form>
  );
}
