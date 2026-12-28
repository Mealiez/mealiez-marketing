import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";

export const dynamic = "force-dynamic";

export async function GET() {
  const { supabase, user, configured } = await getAuthenticatedUser();

  if (!configured || !supabase || !user) {
    return NextResponse.json(
      { signedIn: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const fullName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof meta.full_name === "string" ? meta.full_name.trim() : "");

  return NextResponse.json(
    {
      signedIn: true,
      email: user.email || "",
      fullName,
      role: profile?.role || "applicant",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
