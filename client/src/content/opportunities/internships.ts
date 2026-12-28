export interface InternshipDetailField {
  label: string;
  value: string;
}

export const PLACEHOLDER_TEXT =
  "Details are added by the HR team when a role opens.";

export const internshipsContent = {
  slug: "internships",
  badge: "Internships",
  title: "Internships",
  summary:
    "Internship roles at Mealiez are listed here when HR opens a cohort. Apply once a role is open.",
  fields: [
    { label: "Role title", value: PLACEHOLDER_TEXT },
    { label: "Duration", value: PLACEHOLDER_TEXT },
    { label: "Location or remote", value: PLACEHOLDER_TEXT },
    { label: "Stipend", value: PLACEHOLDER_TEXT },
    { label: "Eligibility", value: PLACEHOLDER_TEXT },
  ] satisfies InternshipDetailField[],
  timelinePlaceholder: "Dates are announced on this page when a role opens.",
  applyCtaLabel: "Apply",
  applyHref: "/opportunities/internships/apply",
  applicationQuestion:
    "Which area would you like to contribute to during an internship with us?",
} as const;
