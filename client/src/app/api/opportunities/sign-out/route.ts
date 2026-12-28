import { NextResponse } from "next/server";
import { createSupabaseCookieClient } from "@/lib/opportunities/supabase-ssr";

export async function POST() {
  const supabase = await createSupabaseCookieClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}
