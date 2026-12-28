import { NextResponse } from "next/server";
import {
  MAX_PROOF_BYTES,
  requireAmbassadorRole,
  submitTaskProofWithSupabase,
} from "@/lib/opportunities/ambassador-services";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";

function getTextField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request) {
  const { supabase, user, configured } = await getAuthenticatedUser();
  if (!configured || !supabase) {
    return NextResponse.json(
      { ok: false, error: "Submission service is not configured yet." },
      { status: 503 }
    );
  }

  const guard = await requireAmbassadorRole(supabase, user);
  if (!guard.allowed || !guard.userId) {
    return NextResponse.json(
      {
        ok: false,
        error:
          guard.reason === "unauthenticated"
            ? "Sign in to submit task proof."
            : "Only ambassadors can submit task proofs.",
      },
      { status: guard.reason === "unauthenticated" ? 401 : 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid form submission." },
      { status: 400 }
    );
  }

  const rawFile = formData.get("file");
  let file: {
    name: string;
    size: number;
    type: string;
    bytes: Uint8Array;
  } | null = null;

  if (rawFile instanceof File && rawFile.size > 0) {
    if (rawFile.size > MAX_PROOF_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          fieldErrors: { file: "Proof file must be 5 MB or less." },
          error: "Proof file must be 5 MB or less.",
        },
        { status: 400 }
      );
    }

    const buffer = await rawFile.arrayBuffer();
    file = {
      name: rawFile.name,
      size: rawFile.size,
      type: rawFile.type,
      bytes: new Uint8Array(buffer),
    };
  }

  const result = await submitTaskProofWithSupabase(supabase, {
    assignmentId: getTextField(formData, "assignmentId").trim(),
    ambassadorId: guard.userId,
    url: getTextField(formData, "url") || null,
    note: getTextField(formData, "note") || null,
    file,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
      },
      { status: result.status ?? 400 }
    );
  }

  return NextResponse.json(
    { ok: true, message: result.message },
    { status: result.status ?? 201 }
  );
}
