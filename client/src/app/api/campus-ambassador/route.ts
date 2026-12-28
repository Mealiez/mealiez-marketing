import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseServerClient,
  getSupabaseConfigStatus,
  CAMPUS_AMBASSADOR_BUCKET,
  CAMPUS_AMBASSADOR_TABLE,
} from "@/lib/supabase/server";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream", // Fallback for some OS/browser file associations
]);

const ALLOWED_EXTENSIONS = new Set(["pdf", "doc", "docx"]);

function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return parts[parts.length - 1].toLowerCase();
}

function isValidEmail(email: string): boolean {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return regex.test(email);
}

function isValidPhone(phone: string): boolean {
  // Allow international and standard Indian phone formats (10 to 15 digits)
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, "");
  return /^\+?[0-9]{10,15}$/.test(cleaned);
}

function isValidUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString.startsWith("http") ? urlString : `https://${urlString}`);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid form submission format." },
        { status: 400 }
      );
    }

    // 1. Extract fields
    const fullName = String(formData.get("fullName") || "").trim();
    const rawEmail = String(formData.get("email") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const collegeName = String(formData.get("collegeName") || "").trim();
    const degree = String(formData.get("degree") || "").trim();
    const yearOfStudy = String(formData.get("yearOfStudy") || "").trim();
    const city = String(formData.get("city") || "").trim();
    const ambassadorMotivation = String(formData.get("ambassadorMotivation") || "").trim();
    const campusPromotionPlan = String(formData.get("campusPromotionPlan") || "").trim();
    const rawContactConsent = formData.get("contactConsent");
    const contactConsent = rawContactConsent === "true" || rawContactConsent === "on";

    // Optional fields
    const rawLinkedinUrl = String(formData.get("linkedinUrl") || "").trim();
    const rawInstagramHandle = String(formData.get("instagramHandle") || "").trim();
    const previousExperience = String(formData.get("previousExperience") || "").trim();
    const rawProfileConsent = formData.get("publicProfileConsent");
    const publicProfileConsent = rawProfileConsent === "true" || rawProfileConsent === "on";

    // 2. Validate required text fields
    const fieldErrors: Record<string, string> = {};

    if (!fullName || fullName.length < 2) {
      fieldErrors.fullName = "Full name is required (minimum 2 characters).";
    }

    if (!rawEmail) {
      fieldErrors.email = "Email address is required.";
    } else if (!isValidEmail(rawEmail)) {
      fieldErrors.email = "Please provide a valid email address.";
    }

    if (!phone) {
      fieldErrors.phone = "Phone number is required.";
    } else if (!isValidPhone(phone)) {
      fieldErrors.phone = "Please provide a valid 10-digit mobile number.";
    }

    if (!collegeName || collegeName.length < 2) {
      fieldErrors.collegeName = "College or university name is required.";
    }

    if (!degree || degree.length < 2) {
      fieldErrors.degree = "Course/degree name is required.";
    }

    if (!yearOfStudy) {
      fieldErrors.yearOfStudy = "Please select your current year of study.";
    }

    if (!city || city.length < 2) {
      fieldErrors.city = "City is required.";
    }

    if (!ambassadorMotivation || ambassadorMotivation.length < 10) {
      fieldErrors.ambassadorMotivation = "Please write at least a sentence explaining why you want to become an ambassador.";
    }

    if (!campusPromotionPlan || campusPromotionPlan.length < 10) {
      fieldErrors.campusPromotionPlan = "Please share a brief plan on how you would introduce Mealiez on campus.";
    }

    if (!contactConsent) {
      fieldErrors.contactConsent = "You must give consent for Mealiez to contact you regarding this application.";
    }

    // Optional URL validation
    let linkedinUrl: string | null = null;
    if (rawLinkedinUrl) {
      if (!isValidUrl(rawLinkedinUrl)) {
        fieldErrors.linkedinUrl = "Please provide a valid LinkedIn URL.";
      } else {
        linkedinUrl = rawLinkedinUrl.startsWith("http") ? rawLinkedinUrl : `https://${rawLinkedinUrl}`;
      }
    }

    let instagramHandle: string | null = null;
    if (rawInstagramHandle) {
      instagramHandle = rawInstagramHandle.replace(/^@/, "").trim();
    }

    // 3. Validate Resume file
    const resumeEntry = formData.get("resume");
    if (!resumeEntry || !(resumeEntry instanceof File) || resumeEntry.size === 0) {
      fieldErrors.resume = "Resume is required. Please upload your resume in PDF or DOC/DOCX format.";
    } else {
      const ext = getFileExtension(resumeEntry.name);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        fieldErrors.resume = "Unsupported file type. Please upload a PDF, DOC, or DOCX document.";
      } else if (!ALLOWED_MIME_TYPES.has(resumeEntry.type) && resumeEntry.type !== "") {
        fieldErrors.resume = "Unsupported file type. Please upload a PDF, DOC, or DOCX document.";
      } else if (resumeEntry.size > MAX_FILE_SIZE) {
        fieldErrors.resume = "Resume file size exceeds the 5 MB limit. Please upload a smaller file.";
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Please correct the errors in the form.",
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const resumeFile = resumeEntry as File;
    const normalizedEmail = rawEmail.toLowerCase();

    // 4. Check Supabase Configuration
    const configStatus = getSupabaseConfigStatus();
    if (!configStatus.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Supabase connection is not yet configured on this server. Please ensure the required environment variables are set.",
          missingVars: configStatus.missingVars,
        },
        { status: 503 }
      );
    }

    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        {
          success: false,
          error: "Unable to initialize Supabase client.",
        },
        { status: 500 }
      );
    }

    // 5. Check for duplicate application by email
    const { data: existingApp, error: checkError } = await supabase
      .from(CAMPUS_AMBASSADOR_TABLE)
      .select("id, email, application_status")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (checkError && checkError.code !== "PGRST116") {
      // If table doesn't exist yet, return a helpful hint
      if (checkError.message.includes("relation") && checkError.message.includes("does not exist")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "The campus_ambassador_applications table does not exist in the Supabase database. Please apply the migration first.",
          },
          { status: 500 }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: "An unexpected error occurred while verifying application status. Please try again later.",
        },
        { status: 500 }
      );
    }

    if (existingApp) {
      return NextResponse.json(
        {
          success: false,
          isDuplicate: true,
          error:
            "An application with this email address has already been submitted and is currently being reviewed. If you need to make changes or have questions, please contact our team.",
        },
        { status: 409 }
      );
    }

    // 6. Upload Resume to private Supabase Storage
    const fileExt = getFileExtension(resumeFile.name) || "pdf";
    const uniqueToken = crypto.randomUUID();
    const timestamp = Date.now();
    const storagePath = `resumes/${uniqueToken}-${timestamp}.${fileExt}`;

    const fileBuffer = await resumeFile.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from(CAMPUS_AMBASSADOR_BUCKET)
      .upload(storagePath, fileBuffer, {
        contentType: resumeFile.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      if (uploadError.message.includes("Bucket not found") || uploadError.message.includes("bucket")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Storage bucket 'campus-ambassador-resumes' is not initialized. Please ensure the migration has been applied.",
          },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: "Failed to upload resume document. Please try again.",
        },
        { status: 500 }
      );
    }

    // 7. Insert Application record into database
    const { data: insertedData, error: insertError } = await supabase
      .from(CAMPUS_AMBASSADOR_TABLE)
      .insert({
        full_name: fullName,
        email: normalizedEmail,
        phone,
        college_name: collegeName,
        degree,
        year_of_study: yearOfStudy,
        city,
        linkedin_url: linkedinUrl,
        instagram_handle: instagramHandle,
        ambassador_motivation: ambassadorMotivation,
        campus_promotion_plan: campusPromotionPlan,
        previous_experience: previousExperience || null,
        resume_storage_path: storagePath,
        application_status: "pending_review",
        public_profile_consent: publicProfileConsent,
      })
      .select("id")
      .single();

    if (insertError) {
      // Clean up newly uploaded resume if application saving failed
      try {
        await supabase.storage.from(CAMPUS_AMBASSADOR_BUCKET).remove([storagePath]);
      } catch {
        // Silently catch cleanup error
      }

      // Check for unique constraint violation (duplicate race condition)
      if (insertError.code === "23505" || insertError.message.includes("duplicate key")) {
        return NextResponse.json(
          {
            success: false,
            isDuplicate: true,
            error:
              "An application with this email address has already been submitted and is currently being reviewed.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: "Failed to save your application. Please try again later.",
        },
        { status: 500 }
      );
    }

    // 8. Return success response
    return NextResponse.json(
      {
        success: true,
        message: "Application submitted successfully!",
        applicationId: insertedData.id,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "An unexpected server error occurred.";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
