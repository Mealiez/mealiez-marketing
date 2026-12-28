import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface OpenOpportunity {
  id: string;
  type: "campus_ambassador" | "internship";
  title: string;
  slug: string;
  summary: string | null;
  body_md: string | null;
  status: "open";
  seats: number | null;
  closes_at: string | null;
  updated_at: string;
}

const RESERVED_SLUGS = new Set(["apply", "sign-in", "sign-up"]);

export function getPublicSupabaseConfig(): {
  url: string | null;
  anonKey: string | null;
} {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || null;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    null;

  return { url, anonKey };
}

/**
 * Creates a stateless Supabase client using only the public anon key.
 * Never uses the service-role key, so RLS policies always apply.
 */
export function createPublicSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getPublicSupabaseConfig();
  if (!url || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function isValidOpportunitySlug(slug: unknown): slug is string {
  return (
    typeof slug === "string" &&
    slug.length > 0 &&
    !RESERVED_SLUGS.has(slug) &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  );
}

export async function fetchOpenOpportunities(): Promise<{
  rows: OpenOpportunity[];
  configured: boolean;
  error: string | null;
}> {
  const client = createPublicSupabaseClient();
  if (!client) {
    return { rows: [], configured: false, error: null };
  }

  try {
    const { data, error } = await client
      .from("opportunities")
      .select("id, type, title, slug, summary, body_md, status, seats, closes_at, updated_at")
      .eq("status", "open")
      .order("updated_at", { ascending: false });

    if (error || !Array.isArray(data)) {
      return {
        rows: [],
        configured: true,
        error: error?.message || "Unable to load opportunities.",
      };
    }

    const rows = (data as OpenOpportunity[]).filter((row) =>
      isValidOpportunitySlug(row.slug)
    );
    return { rows, configured: true, error: null };
  } catch {
    return {
      rows: [],
      configured: true,
      error: "Unable to load opportunities.",
    };
  }
}

export async function fetchOpenOpportunityBySlug(
  slug: string
): Promise<OpenOpportunity | null> {
  if (!isValidOpportunitySlug(slug)) {
    return null;
  }

  const client = createPublicSupabaseClient();
  if (!client) {
    return null;
  }

  try {
    const { data, error } = await client
      .from("opportunities")
      .select("id, type, title, slug, summary, body_md, status, seats, closes_at, updated_at")
      .eq("status", "open")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data as OpenOpportunity;
  } catch {
    return null;
  }
}

export async function fetchSitemapOpportunities(): Promise<
  Array<{ slug: string; updated_at: string | null }>
> {
  const client = createPublicSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from("opportunities")
      .select("slug, updated_at")
      .eq("status", "open");

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data
      .filter((row): row is { slug: string; updated_at: string | null } =>
        isValidOpportunitySlug(row?.slug)
      )
      .map((row) => ({
        slug: row.slug,
        updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
      }));
  } catch {
    return [];
  }
}
