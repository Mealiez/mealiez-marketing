-- ==============================================================================
-- Migration: Create Campus Ambassador Applications & Resume Storage Bucket
-- Description: Supports the Mealiez Campus Ambassador program with private resume
--              storage and strict Row Level Security (RLS).
-- ==============================================================================

-- 1. Create Private Storage Bucket for Resumes
-- Only server-side/service_role can read, download, or list resumes.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campus-ambassador-resumes',
  'campus-ambassador-resumes',
  false,
  5242880, -- 5 MB limit
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

-- Ensure private access policy for storage objects
-- Block public/anonymous users from reading or listing resumes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'objects' 
      AND schemaname = 'storage' 
      AND policyname = 'Deny public access to campus ambassador resumes'
  ) THEN
    CREATE POLICY "Deny public access to campus ambassador resumes"
      ON storage.objects
      FOR SELECT
      TO public
      USING (bucket_id != 'campus-ambassador-resumes');
  END IF;
END $$;

-- 2. Create campus_ambassador_applications Table
CREATE TABLE IF NOT EXISTS public.campus_ambassador_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  college_name TEXT NOT NULL,
  degree TEXT NOT NULL,
  year_of_study TEXT NOT NULL,
  city TEXT NOT NULL,
  linkedin_url TEXT,
  instagram_handle TEXT,
  ambassador_motivation TEXT NOT NULL,
  campus_promotion_plan TEXT NOT NULL,
  previous_experience TEXT,
  resume_storage_path TEXT NOT NULL,
  application_status TEXT NOT NULL DEFAULT 'pending_review' 
    CHECK (application_status IN ('pending_review', 'approved', 'rejected', 'contacted')),
  public_profile_consent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- Case-insensitive unique index on email to avoid duplicate applications
CREATE UNIQUE INDEX IF NOT EXISTS idx_campus_ambassador_email_lower 
  ON public.campus_ambassador_applications (lower(email));

-- Index on application status for administrative workflows
CREATE INDEX IF NOT EXISTS idx_campus_ambassador_status 
  ON public.campus_ambassador_applications (application_status);

-- Index on created_at for chronological ordering
CREATE INDEX IF NOT EXISTS idx_campus_ambassador_created_at 
  ON public.campus_ambassador_applications (created_at DESC);

-- 3. Row Level Security (RLS)
ALTER TABLE public.campus_ambassador_applications ENABLE ROW LEVEL SECURITY;

-- Block anonymous visitors and public users from reading application records
CREATE POLICY "Deny public select on campus ambassador applications"
  ON public.campus_ambassador_applications
  FOR SELECT
  TO public
  USING (false);

-- Block anonymous visitors and public users from updating application records
CREATE POLICY "Deny public update on campus ambassador applications"
  ON public.campus_ambassador_applications
  FOR UPDATE
  TO public
  USING (false);

-- Block anonymous visitors and public users from deleting application records
CREATE POLICY "Deny public delete on campus ambassador applications"
  ON public.campus_ambassador_applications
  FOR DELETE
  TO public
  USING (false);

-- Allow server submissions via service_role or authenticated admins
CREATE POLICY "Allow service role full access on campus ambassador applications"
  ON public.campus_ambassador_applications
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
