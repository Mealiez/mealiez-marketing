import { NextResponse } from "next/server";
import { submitApplicationWithSupabase } from "@/lib/opportunities/apply-services";
import { isValidOpportunitySlug } from "@/lib/opportunities/public-supabase";
import { getAuthenticatedUser } from "@/lib/opportunities/supabase-ssr";
import { MAX_RESUME_BYTES } from "@/lib/opportunities/validation";

function getTextField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request) {
  const { supabase, user, configured } = await getAuthenticatedUser();
  if (!configured || !supabase) {
    return NextResponse.json(
      { ok: false, error: "Application service is not configured yet." },
      { status: 503 }
    );
  }

  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sign in to submit your application." },
      { status: 401 }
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

  const slug = getTextField(formData, "slug").trim();
  if (!isValidOpportunitySlug(slug)) {
    return NextResponse.json(
      { ok: false, error: "Invalid opportunity." },
      { status: 400 }
    );
  }

  const rawFile = formData.get("resume");
  let resume: {
    name: string;
    size: number;
    type: string;
    bytes: Uint8Array;
  } | null = null;

  if (rawFile instanceof File && rawFile.size > 0) {
    if (rawFile.size > MAX_RESUME_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          fieldErrors: { resume: "Resume must be 5 MB or less." },
          error: "Resume must be 5 MB or less.",
        },
        { status: 400 }
      );
    }

    const buffer = await rawFile.arrayBuffer();
    resume = {
      name: rawFile.name,
      size: rawFile.size,
      type: rawFile.type,
      bytes: new Uint8Array(buffer),
    };
  }

  const result = await submitApplicationWithSupabase(supabase, {
    userId: user.id,
    slug,
    fullName: getTextField(formData, "fullName"),
    phone: getTextField(formData, "phone"),
    city: getTextField(formData, "city"),
    college: getTextField(formData, "college"),
    yearOfStudy: getTextField(formData, "yearOfStudy"),
    motivation: getTextField(formData, "motivation"),
    opportunityAnswer: getTextField(formData, "opportunityAnswer"),
    consent: getTextField(formData, "consent") === "true",
    resume,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        fieldErrors: result.fieldErrors,
      },
      { status: result.status }
    );
  }

  return NextResponse.json(
    { ok: true, applicationId: result.applicationId },
    { status: 201 }
  );
}
