import type { SupabaseClient } from "@supabase/supabase-js";
import { campusAmbassadorContent } from "../../content/opportunities/campus-ambassador";
import { internshipsContent } from "../../content/opportunities/internships";
import {
  APPLICATION_CONSENT_TYPE,
  CONSENT_VERSION,
  buildSafeResumeFileName,
  getResumeExtension,
  hasValidResumeSignature,
  normalizeIndianPhone,
  validateApplicationFields,
  validateResumeMeta,
} from "./validation";

export const APPLICANT_RESUMES_BUCKET = "applicant-resumes";

export function getApplicationQuestion(
  opportunityType: "campus_ambassador" | "internship"
): string {
  return opportunityType === "campus_ambassador"
    ? campusAmbassadorContent.applicationQuestion
    : internshipsContent.applicationQuestion;
}

export interface SubmitApplicationInput {
  userId: string;
  slug: string;
  fullName: string;
  phone: string;
  city: string;
  college: string;
  yearOfStudy: string;
  motivation: string;
  opportunityAnswer: string;
  consent: boolean;
  resume: {
    name: string;
    size: number;
    type: string;
    bytes: Uint8Array;
  } | null;
}

export interface SubmitApplicationResult {
  ok: boolean;
  status: number;
  error?: string;
  fieldErrors?: Record<string, string>;
  applicationId?: string;
}

export async function submitApplicationWithSupabase(
  supabase: SupabaseClient,
  input: SubmitApplicationInput
): Promise<SubmitApplicationResult> {
  const fieldErrors = validateApplicationFields({
    fullName: input.fullName,
    phone: input.phone,
    city: input.city,
    college: input.college,
    yearOfStudy: input.yearOfStudy,
    motivation: input.motivation,
    opportunityAnswer: input.opportunityAnswer,
    consent: input.consent,
  });

  if (!input.resume) {
    fieldErrors.resume = "Upload your resume (PDF, DOC, or DOCX, max 5 MB).";
  } else {
    const metaErr = validateResumeMeta(input.resume);
    if (metaErr) {
      fieldErrors.resume = metaErr;
    } else {
      const ext = getResumeExtension(input.resume.name);
      if (!ext || !hasValidResumeSignature(ext, input.resume.bytes)) {
        fieldErrors.resume =
          "The file contents do not match a valid PDF, DOC, or DOCX document.";
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 400,
      fieldErrors,
      error: "Fix the highlighted fields and try again.",
    };
  }

  const { data: opportunity, error: oppError } = await supabase
    .from("opportunities")
    .select("id, type, slug, status")
    .eq("slug", input.slug)
    .eq("status", "open")
    .maybeSingle();

  if (oppError) {
    return {
      ok: false,
      status: 500,
      error: "Could not verify this opportunity. Please try again.",
    };
  }

  if (!opportunity) {
    return {
      ok: false,
      status: 404,
      error: "This opportunity is not open for applications right now.",
    };
  }

  const { data: existingApp, error: dupCheckError } = await supabase
    .from("applications")
    .select("id")
    .eq("user_id", input.userId)
    .eq("opportunity_id", opportunity.id)
    .maybeSingle();

  if (dupCheckError) {
    return {
      ok: false,
      status: 500,
      error: "Could not check your previous applications. Please try again.",
    };
  }

  if (existingApp) {
    return {
      ok: false,
      status: 409,
      error: "You have already submitted an application for this opportunity.",
    };
  }

  const resume = input.resume!;
  const safeFileName = buildSafeResumeFileName(resume.name);
  const resumePath = `${input.userId}/${Date.now()}-${safeFileName}`;
  const ext = getResumeExtension(resume.name) ?? "pdf";
  const contentType =
    resume.type ||
    (ext === "pdf"
      ? "application/pdf"
      : ext === "doc"
        ? "application/msword"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document");

  const { error: uploadError } = await supabase.storage
    .from(APPLICANT_RESUMES_BUCKET)
    .upload(resumePath, resume.bytes, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      status: 500,
      fieldErrors: { resume: "Could not upload your resume. Please try again." },
      error: "Resume upload failed. Please try again.",
    };
  }

  const fullName = input.fullName.trim();
  const phone = normalizeIndianPhone(input.phone);
  const city = input.city.trim();

  // Keep profile prefill data up to date without touching role.
  await supabase
    .from("profiles")
    .update({ full_name: fullName, phone, city })
    .eq("id", input.userId);

  const { error: consentError } = await supabase.from("consents").insert({
    user_id: input.userId,
    consent_type: APPLICATION_CONSENT_TYPE,
    version: CONSENT_VERSION,
  });

  if (consentError) {
    await supabase.storage.from(APPLICANT_RESUMES_BUCKET).remove([resumePath]);
    return {
      ok: false,
      status: 500,
      error: "Could not record your consent. Please try again.",
    };
  }

  const opportunityType =
    opportunity.type === "campus_ambassador"
      ? "campus_ambassador"
      : "internship";
  const question = getApplicationQuestion(opportunityType);

  const { data: inserted, error: insertError } = await supabase
    .from("applications")
    .insert({
      user_id: input.userId,
      opportunity_id: opportunity.id,
      status: "submitted",
      resume_path: resumePath,
      answers: {
        full_name: fullName,
        phone,
        city,
        college: input.college.trim(),
        year_of_study: input.yearOfStudy,
        motivation: input.motivation.trim(),
        opportunity_question: question,
        opportunity_answer: input.opportunityAnswer.trim(),
      },
    })
    .select("id")
    .single();

  if (insertError) {
    await supabase.storage.from(APPLICANT_RESUMES_BUCKET).remove([resumePath]);
    const code = (insertError as { code?: string }).code;
    const message = (insertError.message || "").toLowerCase();
    if (
      code === "23505" ||
      message.includes("duplicate key") ||
      message.includes("unique constraint")
    ) {
      return {
        ok: false,
        status: 409,
        error: "You have already submitted an application for this opportunity.",
      };
    }

    return {
      ok: false,
      status: 500,
      error: "Could not submit your application. Please try again.",
    };
  }

  return {
    ok: true,
    status: 201,
    applicationId: inserted?.id,
  };
}
