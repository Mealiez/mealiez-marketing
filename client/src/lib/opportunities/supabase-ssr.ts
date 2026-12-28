import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "./public-supabase";

/**
 * Creates a cookie-backed Supabase server client using only the public anon key.
 * Sessions live in cookies (never localStorage), and PostgreSQL RLS enforces access.
 * Does not touch or rely on SUPABASE_SERVICE_ROLE_KEY.
 */
export async function createSupabaseCookieClient(): Promise<SupabaseClient | null> {
  const { url, anonKey } = getPublicSupabaseConfig();
  if (!url || !anonKey) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is not allowed.
          // Route Handlers and Server Actions handle cookie writes directly.
        }
      },
    },
  });
}

export async function getAuthenticatedUser() {
  const supabase = await createSupabaseCookieClient();
  if (!supabase) {
    return { supabase: null, user: null, configured: false as const };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    return { supabase, user: null, configured: true as const };
  }

  return { supabase, user: data.user, configured: true as const };
}
