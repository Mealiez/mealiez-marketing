import { redirect } from "next/navigation";
import { sanitizeNextPath } from "@/lib/opportunities/validation";

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function OpportunitiesSignUpRedirect({
  searchParams,
}: PageProps) {
  const { next } = await searchParams;
  const params = new URLSearchParams();
  params.set("mode", "sign-up");
  if (next) params.set("next", sanitizeNextPath(next, "/opportunities"));
  redirect(`/login?${params.toString()}`);
}
