export interface OpportunityFaq {
  question: string;
  answer: string;
}

export const campusAmbassadorContent = {
  slug: "campus-ambassador",
  badge: "Student Role",
  title: "Campus Ambassador",
  summary:
    "A student role at your campus. You represent Mealiez, share the product with peers and report back.",
  whatItIs:
    "A student role at your campus. You represent Mealiez, share the product with peers and report back.",
  duties: [
    "Run one campus activity each month.",
    "Share product content with your network.",
    "Complete the tasks HR assigns.",
    "Log your progress in the ambassador portal.",
  ],
  perks: [
    "Certificate on completion.",
    "Points for each completed task, converted to coins at the rate HR publishes.",
    "Coins can be paid out to your UPI ID once you reach the minimum set by HR.",
  ],
  eligibility: [
    "Currently enrolled at a college or university.",
    "Able to commit a few hours a week.",
    "Comfortable with social media and campus events.",
  ],
  timelinePlaceholder: "Dates are announced on this page when the round opens.",
  faqs: [
    {
      question: "How do I get paid?",
      answer: "UPI payout, requested by you, paid by HR, reference recorded.",
    },
    {
      question: "Do I need a resume?",
      answer: "Yes, PDF, DOC or DOCX, 5 MB or less.",
    },
    {
      question: "What happens after I apply?",
      answer:
        "HR reviews applications. Accepted applicants receive a notification and access to the ambassador portal.",
    },
  ] satisfies OpportunityFaq[],
  applyCtaLabel: "Apply",
  applyHref: "/opportunities/campus-ambassador/apply",
  applicationQuestion:
    "How would you run your first campus activity for Mealiez?",
} as const;
