import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  requestPasswordResetWithSupabase,
  signInWithSupabase,
  signUpWithSupabase,
  updatePasswordWithSupabase,
  verifySignupOtpWithSupabase,
} from "../auth-services";
import { submitApplicationWithSupabase } from "../apply-services";
import {
  APPLICATION_CONSENT_TYPE,
  CONSENT_VERSION,
  SIGNUP_CONSENT_TYPE,
  sanitizeNextPath,
} from "../validation";

interface RecordedCall {
  op: string;
  table?: string;
  payload?: unknown;
  filters?: Array<[string, unknown]>;
  bucket?: string;
  path?: string;
}

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

function createFakeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-123",
    email: "student@college.edu",
    app_metadata: {},
    user_metadata: {
      full_name: "Asha Rao",
      phone: "9876543210",
      consent_given: true,
    },
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  } as User;
}

function createMockSupabase(config: {
  signUpResult?: unknown;
  verifyOtpResult?: unknown;
  signInResult?: unknown;
  resetResult?: unknown;
  updateUserResult?: unknown;
  existingConsents?: Array<{ id: number }>;
  opportunity?: { id: string; type: string; slug: string; status: string } | null;
  existingApplication?: { id: string } | null;
  insertApplicationError?: { code?: string; message: string } | null;
  uploadError?: { message: string } | null;
}) {
  const calls: RecordedCall[] = [];

  const mock = {
    calls,
    auth: {
      signUp: async (payload: unknown) => {
        calls.push({ op: "auth.signUp", payload });
        return config.signUpResult ?? { data: { user: null, session: null }, error: null };
      },
      verifyOtp: async (payload: unknown) => {
        calls.push({ op: "auth.verifyOtp", payload });
        return config.verifyOtpResult ?? { data: { user: null, session: null }, error: null };
      },
      signInWithPassword: async (payload: unknown) => {
        calls.push({ op: "auth.signInWithPassword", payload });
        return config.signInResult ?? { data: { user: null, session: null }, error: null };
      },
      resetPasswordForEmail: async (email: string, options: unknown) => {
        calls.push({ op: "auth.resetPasswordForEmail", payload: { email, options } });
        return config.resetResult ?? { error: null };
      },
      updateUser: async (payload: unknown) => {
        calls.push({ op: "auth.updateUser", payload });
        return config.updateUserResult ?? { data: { user: createFakeUser() }, error: null };
      },
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, bytes: Uint8Array, options: unknown) => {
          calls.push({ op: "storage.upload", bucket, path, payload: { size: bytes.length, options } });
          return { data: { path }, error: config.uploadError ?? null };
        },
        remove: async (paths: string[]) => {
          calls.push({ op: "storage.remove", bucket, payload: paths });
          return { data: [], error: null };
        },
      }),
    },
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      return {
        select: () => {
          const chain = {
            eq: (col: string, val: unknown) => {
              filters.push([col, val]);
              return chain;
            },
            limit: async () => {
              calls.push({ op: "select.limit", table, filters });
              if (table === "consents") {
                return { data: config.existingConsents ?? [], error: null };
              }
              return { data: [], error: null };
            },
            maybeSingle: async () => {
              calls.push({ op: "select.maybeSingle", table, filters });
              if (table === "opportunities") {
                return { data: config.opportunity ?? null, error: null };
              }
              if (table === "applications") {
                return { data: config.existingApplication ?? null, error: null };
              }
              return { data: null, error: null };
            },
          };
          return chain;
        },
        update: (payload: unknown) => ({
          eq: async (col: string, val: unknown) => {
            calls.push({ op: "update", table, payload, filters: [[col, val]] });
            return { data: null, error: null };
          },
        }),
        insert: (payload: unknown) => {
          calls.push({ op: "insert", table, payload });
          if (table === "applications") {
            return {
              select: () => ({
                single: async () =>
                  config.insertApplicationError
                    ? { data: null, error: config.insertApplicationError }
                    : { data: { id: "app-001" }, error: null },
              }),
            };
          }
          return Promise.resolve({ data: null, error: null });
        },
      };
    },
  };

  return mock as unknown as SupabaseClient & { calls: RecordedCall[] };
}

describe("Phase 2 auth and apply server logic", () => {
  it("sanitizes next redirect paths against open redirects", () => {
    assert.equal(sanitizeNextPath("/opportunities/campus-ambassador/apply"), "/opportunities/campus-ambassador/apply");
    assert.equal(sanitizeNextPath("https://evil.example/phish"), "/opportunities");
    assert.equal(sanitizeNextPath("//evil.example"), "/opportunities");
    assert.equal(sanitizeNextPath("/login"), "/opportunities");
  });

  it("rejects invalid sign-up input before calling Supabase", async () => {
    const supabase = createMockSupabase({});
    const res = await signUpWithSupabase(supabase, {
      email: "bad-email",
      password: "short",
      fullName: "A",
      phone: "12345",
      consent: false,
    });
    assert.equal(res.ok, false);
    assert.ok(res.fieldErrors?.email);
    assert.ok(res.fieldErrors?.password);
    assert.ok(res.fieldErrors?.fullName);
    assert.ok(res.fieldErrors?.phone);
    assert.ok(res.fieldErrors?.consent);
    assert.equal(supabase.calls.length, 0);
  });

  it("records profile and DPDP consent immediately when signUp returns a session", async () => {
    const user = createFakeUser();
    const supabase = createMockSupabase({
      signUpResult: { data: { user, session: { access_token: "tok" } }, error: null },
      existingConsents: [],
    });

    const res = await signUpWithSupabase(supabase, {
      email: "student@college.edu",
      password: "strongpassword123",
      fullName: "Asha Rao",
      phone: "98765 43210",
      consent: true,
      next: "/opportunities/campus-ambassador/apply",
    });

    assert.equal(res.ok, true);
    assert.equal(res.redirectTo, "/opportunities/campus-ambassador/apply");

    const profileUpdate = supabase.calls.find(
      (c) => c.op === "update" && c.table === "profiles"
    );
    assert.deepEqual(profileUpdate?.payload, {
      full_name: "Asha Rao",
      phone: "9876543210",
    });

    const consentInsert = supabase.calls.find(
      (c) => c.op === "insert" && c.table === "consents"
    );
    assert.deepEqual(consentInsert?.payload, {
      user_id: user.id,
      consent_type: SIGNUP_CONSENT_TYPE,
      version: CONSENT_VERSION,
    });
  });

  it("prompts for email OTP when signUp returns no session", async () => {
    const supabase = createMockSupabase({
      signUpResult: { data: { user: createFakeUser(), session: null }, error: null },
    });

    const res = await signUpWithSupabase(supabase, {
      email: "student@college.edu",
      password: "strongpassword123",
      fullName: "Asha Rao",
      phone: "9876543210",
      consent: true,
    });

    assert.equal(res.ok, true);
    assert.equal(res.needsEmailVerification, true);
    assert.equal(
      supabase.calls.some((c) => c.table === "consents"),
      false
    );
  });

  it("verifies OTP and avoids duplicate consent inserts", async () => {
    const supabase = createMockSupabase({
      verifyOtpResult: {
        data: { user: createFakeUser(), session: { access_token: "tok" } },
        error: null,
      },
      existingConsents: [{ id: 1 }],
    });

    const res = await verifySignupOtpWithSupabase(supabase, {
      email: "student@college.edu",
      token: "123456",
      fullName: "Asha Rao",
      phone: "9876543210",
      next: "/opportunities/campus-ambassador/apply",
    });

    assert.equal(res.ok, true);
    assert.equal(
      supabase.calls.some((c) => c.op === "insert" && c.table === "consents"),
      false
    );
  });

  it("redirects HR users to /portal/hr when no next path is given", async () => {
    const hrSupabase = {
      ...createMockSupabase({
        signInResult: { data: { user: createFakeUser(), session: {} }, error: null },
        existingConsents: [{ id: 1 }],
      }),
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: "hr" }, error: null }),
              }),
            }),
            update: () => ({ eq: async () => ({ data: null, error: null }) }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ limit: async () => ({ data: [{ id: 1 }], error: null }) }),
              }),
            }),
          }),
        };
      },
    } as unknown as SupabaseClient;

    const hrRes = await signInWithSupabase(hrSupabase, {
      email: "hr@mealiez.in",
      password: "strongpassword123",
    });
    assert.equal(hrRes.ok, true);
    assert.equal(hrRes.redirectTo, "/portal/hr");

    const explicitNext = await signInWithSupabase(hrSupabase, {
      email: "hr@mealiez.in",
      password: "strongpassword123",
      next: "/opportunities/campus-ambassador/apply",
    });
    assert.equal(explicitNext.ok, true);
    assert.equal(explicitNext.redirectTo, "/opportunities/campus-ambassador/apply");
  });

  it("redirects ambassador users to /portal/ambassador when no next path is given", async () => {
    const ambSupabase = {
      ...createMockSupabase({
        signInResult: { data: { user: createFakeUser(), session: {} }, error: null },
        existingConsents: [{ id: 1 }],
      }),
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { role: "ambassador" },
                  error: null,
                }),
              }),
            }),
            update: () => ({ eq: async () => ({ data: null, error: null }) }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ limit: async () => ({ data: [{ id: 1 }], error: null }) }),
              }),
            }),
          }),
        };
      },
    } as unknown as SupabaseClient;

    const ambRes = await signInWithSupabase(ambSupabase, {
      email: "amb@college.edu",
      password: "strongpassword123",
    });
    assert.equal(ambRes.ok, true);
    assert.equal(ambRes.redirectTo, "/portal/ambassador");
  });

  it("handles sign-in, password reset request, and password update", async () => {
    const supabase = createMockSupabase({
      signInResult: { data: { user: createFakeUser(), session: {} }, error: null },
      existingConsents: [{ id: 1 }],
    });

    const signInRes = await signInWithSupabase(supabase, {
      email: "student@college.edu",
      password: "strongpassword123",
      next: "//attacker.test",
    });
    assert.equal(signInRes.ok, true);
    assert.equal(signInRes.redirectTo, "/opportunities");

    const resetRes = await requestPasswordResetWithSupabase(supabase, {
      email: "student@college.edu",
      redirectTo: "https://mealiez.in/opportunities/auth/callback?next=/opportunities/reset-password",
    });
    assert.equal(resetRes.ok, true);

    const shortPw = await updatePasswordWithSupabase(supabase, "short");
    assert.equal(shortPw.ok, false);
    const validPw = await updatePasswordWithSupabase(supabase, "newstrongpassword1");
    assert.equal(validPw.ok, true);
  });

  it("submits application, uploads resume to applicant-resumes, and inserts consent", async () => {
    const supabase = createMockSupabase({
      opportunity: {
        id: "opp-1",
        type: "campus_ambassador",
        slug: "campus-ambassador",
        status: "open",
      },
      existingApplication: null,
    });

    const res = await submitApplicationWithSupabase(supabase, {
      userId: "user-123",
      slug: "campus-ambassador",
      fullName: "Asha Rao",
      phone: "9876543210",
      city: "Pune",
      college: "COEP",
      yearOfStudy: "2nd Year",
      motivation: "I want to represent Mealiez at our hostel campus.",
      opportunityAnswer: "Host a launch table near the dining hall.",
      consent: true,
      resume: {
        name: "Asha Resume (Final).pdf",
        size: PDF_BYTES.length,
        type: "application/pdf",
        bytes: PDF_BYTES,
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.status, 201);
    assert.equal(res.applicationId, "app-001");

    const upload = supabase.calls.find((c) => c.op === "storage.upload");
    assert.equal(upload?.bucket, "applicant-resumes");
    assert.match(upload?.path || "", /^user-123\/\d+-asha-resume-final\.pdf$/);

    const consent = supabase.calls.find(
      (c) => c.op === "insert" && c.table === "consents"
    );
    assert.deepEqual(consent?.payload, {
      user_id: "user-123",
      consent_type: APPLICATION_CONSENT_TYPE,
      version: CONSENT_VERSION,
    });

    const appInsert = supabase.calls.find(
      (c) => c.op === "insert" && c.table === "applications"
    );
    const appPayload = appInsert?.payload as Record<string, unknown>;
    assert.equal(appPayload.status, "submitted");
    assert.equal(appPayload.resume_path, upload?.path);
    assert.equal(appPayload.opportunity_id, "opp-1");
  });

  it("blocks duplicate applications before uploading a resume", async () => {
    const supabase = createMockSupabase({
      opportunity: {
        id: "opp-1",
        type: "campus_ambassador",
        slug: "campus-ambassador",
        status: "open",
      },
      existingApplication: { id: "existing-1" },
    });

    const res = await submitApplicationWithSupabase(supabase, {
      userId: "user-123",
      slug: "campus-ambassador",
      fullName: "Asha Rao",
      phone: "9876543210",
      city: "Pune",
      college: "COEP",
      yearOfStudy: "2nd Year",
      motivation: "I want to represent Mealiez at our hostel campus.",
      opportunityAnswer: "Host a launch table near the dining hall.",
      consent: true,
      resume: {
        name: "resume.pdf",
        size: PDF_BYTES.length,
        type: "application/pdf",
        bytes: PDF_BYTES,
      },
    });

    assert.equal(res.ok, false);
    assert.equal(res.status, 409);
    assert.equal(
      supabase.calls.some((c) => c.op === "storage.upload"),
      false
    );
  });

  it("maps unique constraint race (23505) to 409 and removes uploaded file", async () => {
    const supabase = createMockSupabase({
      opportunity: {
        id: "opp-1",
        type: "internship",
        slug: "internships",
        status: "open",
      },
      existingApplication: null,
      insertApplicationError: {
        code: "23505",
        message: "duplicate key value violates unique constraint",
      },
    });

    const res = await submitApplicationWithSupabase(supabase, {
      userId: "user-123",
      slug: "internships",
      fullName: "Asha Rao",
      phone: "9876543210",
      city: "Pune",
      college: "COEP",
      yearOfStudy: "3rd Year",
      motivation: "Excited to contribute to Mealiez product operations.",
      opportunityAnswer: "Operations and campus onboarding.",
      consent: true,
      resume: {
        name: "resume.pdf",
        size: PDF_BYTES.length,
        type: "application/pdf",
        bytes: PDF_BYTES,
      },
    });

    assert.equal(res.ok, false);
    assert.equal(res.status, 409);
    assert.equal(
      supabase.calls.some((c) => c.op === "storage.remove"),
      true
    );
  });

  it("rejects disguised non-PDF resume bytes", async () => {
    const supabase = createMockSupabase({
      opportunity: {
        id: "opp-1",
        type: "campus_ambassador",
        slug: "campus-ambassador",
        status: "open",
      },
    });

    const res = await submitApplicationWithSupabase(supabase, {
      userId: "user-123",
      slug: "campus-ambassador",
      fullName: "Asha Rao",
      phone: "9876543210",
      city: "Pune",
      college: "COEP",
      yearOfStudy: "2nd Year",
      motivation: "I want to represent Mealiez at our hostel campus.",
      opportunityAnswer: "Host a launch table near the dining hall.",
      consent: true,
      resume: {
        name: "resume.pdf",
        size: 16,
        type: "application/pdf",
        bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00]),
      },
    });

    assert.equal(res.ok, false);
    assert.equal(res.status, 400);
    assert.ok(res.fieldErrors?.resume);
    assert.equal(
      supabase.calls.some((c) => c.op === "storage.upload"),
      false
    );
  });
});
