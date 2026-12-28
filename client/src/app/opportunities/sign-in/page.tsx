import { redirect } from "next/navigation";
import { sanitizeNextPath } from "@/lib/opportunities/validation";

type PageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function OpportunitiesSignInRedirect({
  searchParams,
}: PageProps) {
  const { next, error } = await searchParams;
  const params = new URLSearchParams();
  if (next) params.set("next", sanitizeNextPath(next, "/opportunities"));
  if (error) params.set("error", error);
  const query = params.toString();
  redirect(query ? `/login?${query}` : "/login");
}
