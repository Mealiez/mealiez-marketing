export const CONSENT_VERSION = "2026-01";
export const SIGNUP_CONSENT_TYPE = "application_data";
export const APPLICATION_CONSENT_TYPE = "application_submission";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_RESUME_EXTENSIONS = ["pdf", "doc", "docx"] as const;
export const YEAR_OF_STUDY_OPTIONS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year / Post Graduate",
  "Other",
] as const;

export const MOTIVATION_MAX_LENGTH = 500;
export const QUESTION_ANSWER_MAX_LENGTH = 1000;
export const MIN_PASSWORD_LENGTH = 10;

const RESERVED_SLUGS = new Set(["apply", "sign-in", "sign-up"]);

export function isValidOpportunitySlug(slug: unknown): slug is string {
  return (
    typeof slug === "string" &&
    slug.length > 0 &&
    !RESERVED_SLUGS.has(slug) &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIA_PHONE_REGEX = /^[0-9]{10}$/;

const ALLOWED_MIME_BY_EXT: Record<(typeof ALLOWED_RESUME_EXTENSIONS)[number], string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
};

export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback = "/opportunities"
): string {
  if (!rawNext || typeof rawNext !== "string") return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed.includes("\\") || trimmed.includes("\r") || trimmed.includes("\n")) {
    return fallback;
  }
  if (/^\/[a-zA-Z]+:/.test(trimmed)) return fallback;
  if (
    trimmed !== "/opportunities" &&
    !trimmed.startsWith("/opportunities/") &&
    !trimmed.startsWith("/opportunities?") &&
    trimmed !== "/portal" &&
    !trimmed.startsWith("/portal/")
  ) {
    return fallback;
  }
  return trimmed;
}

export function normalizeIndianPhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, "");
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function isValidIndianPhone(phone: string): boolean {
  return INDIA_PHONE_REGEX.test(normalizeIndianPhone(phone));
}

export function validateSignUpInput(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  consent: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const email = input.email.trim();
  const fullName = input.fullName.trim();
  const phone = normalizeIndianPhone(input.phone);

  if (!email) {
    errors.email = "Enter your email address.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!input.password) {
    errors.password = "Create a password.";
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (!fullName || fullName.length < 2) {
    errors.fullName = "Enter your full name.";
  } else if (fullName.length > 120) {
    errors.fullName = "Name must be 120 characters or fewer.";
  }

  if (!phone) {
    errors.phone = "Enter your 10-digit mobile number.";
  } else if (!INDIA_PHONE_REGEX.test(phone)) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  if (!input.consent) {
    errors.consent =
      "Confirm you agree to the Privacy Policy and Terms to continue.";
  }

  return errors;
}

export function validateSignInInput(input: {
  email: string;
  password: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const email = input.email.trim();

  if (!email) {
    errors.email = "Enter your email address.";
  } else if (!isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!input.password) {
    errors.password = "Enter your password.";
  }

  return errors;
}

export function validateApplicationFields(input: {
  fullName: string;
  phone: string;
  city: string;
  college: string;
  yearOfStudy: string;
  motivation: string;
  opportunityAnswer: string;
  consent: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    errors.fullName = "Enter your full name.";
  }

  const phone = normalizeIndianPhone(input.phone);
  if (!phone) {
    errors.phone = "Enter your 10-digit mobile number.";
  } else if (!INDIA_PHONE_REGEX.test(phone)) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  if (!input.city.trim() || input.city.trim().length < 2) {
    errors.city = "Enter your city.";
  }

  if (!input.college.trim() || input.college.trim().length < 2) {
    errors.college = "Enter your college or university.";
  }

  if (
    !input.yearOfStudy ||
    !(YEAR_OF_STUDY_OPTIONS as readonly string[]).includes(input.yearOfStudy)
  ) {
    errors.yearOfStudy = "Select your year of study.";
  }

  const motivation = input.motivation.trim();
  if (!motivation || motivation.length < 10) {
    errors.motivation = "Write at least 10 characters about why you want this.";
  } else if (motivation.length > MOTIVATION_MAX_LENGTH) {
    errors.motivation = `Keep your answer within ${MOTIVATION_MAX_LENGTH} characters.`;
  }

  const opportunityAnswer = input.opportunityAnswer.trim();
  if (!opportunityAnswer || opportunityAnswer.length < 5) {
    errors.opportunityAnswer = "Answer this question (at least 5 characters).";
  } else if (opportunityAnswer.length > QUESTION_ANSWER_MAX_LENGTH) {
    errors.opportunityAnswer = `Keep your answer within ${QUESTION_ANSWER_MAX_LENGTH} characters.`;
  }

  if (!input.consent) {
    errors.consent =
      "Confirm you consent to us processing this application under the DPDP Act 2023.";
  }

  return errors;
}

export function getResumeExtension(
  fileName: string
): (typeof ALLOWED_RESUME_EXTENSIONS)[number] | null {
  const parts = fileName.trim().toLowerCase().split(".");
  if (parts.length < 2) return null;
  const ext = parts.pop() || "";
  return (ALLOWED_RESUME_EXTENSIONS as readonly string[]).includes(ext)
    ? (ext as (typeof ALLOWED_RESUME_EXTENSIONS)[number])
    : null;
}

export function validateResumeMeta(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  const ext = getResumeExtension(file.name);
  if (!ext) {
    return "Upload a PDF, DOC, or DOCX file.";
  }
  if (file.size <= 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_RESUME_BYTES) {
    return "Resume must be 5 MB or less.";
  }
  if (file.type && !ALLOWED_MIME_BY_EXT[ext].includes(file.type.toLowerCase())) {
    return "Upload a valid PDF, DOC, or DOCX file.";
  }
  return null;
}

export function hasValidResumeSignature(
  ext: (typeof ALLOWED_RESUME_EXTENSIONS)[number],
  bytes: Uint8Array
): boolean {
  if (bytes.length < 4) return false;
  if (ext === "pdf") {
    // "%PDF"
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    );
  }
  if (ext === "doc") {
    // OLE2 Compound File: D0 CF 11 E0
    return (
      bytes[0] === 0xd0 &&
      bytes[1] === 0xcf &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xe0
    );
  }
  // docx is a ZIP container: PK 03 04
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function buildSafeResumeFileName(originalName: string): string {
  const ext = getResumeExtension(originalName) ?? "pdf";
  const dotIndex = originalName.lastIndexOf(".");
  const rawBase = dotIndex >= 0 ? originalName.slice(0, dotIndex) : originalName;
  const safeBase = rawBase
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safeBase || "resume"}.${ext}`;
}
