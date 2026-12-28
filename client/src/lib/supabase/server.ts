import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const CAMPUS_AMBASSADOR_BUCKET = "campus-ambassador-resumes";
export const CAMPUS_AMBASSADOR_TABLE = "campus_ambassador_applications";

export interface CampusAmbassadorApplicationRecord {
  id?: string;
  full_name: string;
  email: string;
  phone: string;
  college_name: string;
  degree: string;
  year_of_study: string;
  city: string;
  linkedin_url?: string | null;
  instagram_handle?: string | null;
  ambassador_motivation: string;
  campus_promotion_plan: string;
  previous_experience?: string | null;
  resume_storage_path: string;
  application_status?: "pending_review" | "approved" | "rejected" | "contacted";
  public_profile_consent: boolean;
  created_at?: string;
  reviewed_at?: string | null;
}

export function getSupabaseCredentials(): {
  url: string | null;
  key: string | null;
  isServiceRole: boolean;
} {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || null;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || null;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || null;

  if (serviceKey) {
    return { url, key: serviceKey, isServiceRole: true };
  }

  return { url, key: anonKey, isServiceRole: false };
}

export function getSupabaseConfigStatus(): {
  isConfigured: boolean;
  missingVars: string[];
} {
  const missingVars: string[] = [];
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url) missingVars.push("SUPABASE_URL");
  if (!key) missingVars.push("SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY");

  return {
    isConfigured: missingVars.length === 0,
    missingVars,
  };
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseServerClient(): SupabaseClient | null {
  const { url, key } = getSupabaseCredentials();

  if (!url || !key) {
    return null;
  }

  if (cachedClient) {
    return cachedClient;
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
