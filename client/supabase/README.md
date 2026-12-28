# Supabase Setup for Mealiez Campus Ambassador Program

This directory contains the database migration and storage bucket configuration for the **Mealiez Campus Ambassador** feature.

## What is created

1. **Storage Bucket**:
   - `campus-ambassador-resumes`: Private storage bucket (`public = false`)
   - Maximum file size: 5 MB (`5242880` bytes)
   - Allowed MIME types: PDF, DOC, DOCX
   - Row Level Security: Denies public read/download access

2. **Database Table**:
   - `public.campus_ambassador_applications`: Stores candidate submissions
   - Schema includes:
     - `id`: UUID primary key
     - `full_name`: Candidate's full name
     - `email`: Normalized email (unique case-insensitive index on `lower(email)`)
     - `phone`: Mobile / contact number
     - `college_name`: College or university
     - `degree`: Course or degree
     - `year_of_study`: Current academic year
     - `city`: Current city
     - `linkedin_url`: Optional LinkedIn profile URL
     - `instagram_handle`: Optional Instagram handle/profile URL
     - `ambassador_motivation`: Reason for applying
     - `campus_promotion_plan`: Plan to promote Mealiez on campus
     - `previous_experience`: Optional past community / ambassador experience
     - `resume_storage_path`: Non-guessable private object path in the bucket
     - `application_status`: Defaults to `'pending_review'` (`pending_review`, `approved`, `rejected`, `contacted`)
     - `public_profile_consent`: Boolean consent for displaying public profile if approved
     - `created_at`: Submission timestamp
     - `reviewed_at`: Timestamp when reviewed
   - Row Level Security (RLS): Enabled. Public `SELECT`, `UPDATE`, and `DELETE` are denied. Only `service_role` (or authorized internal roles) has access.

## How to Apply

### Option A: Supabase Dashboard (Recommended)

1. Open your project on the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to the **SQL Editor** tab from the left navigation bar.
3. Open `migrations/20261009000000_create_campus_ambassador_applications.sql` and copy its entire contents.
4. Paste the SQL into the editor and click **Run**.
5. Verify in **Table Editor** that `campus_ambassador_applications` exists and in **Storage** that the `campus-ambassador-resumes` bucket is created.

### Option B: Supabase CLI

If you use the Supabase CLI linked to your project:

```bash
supabase db push
```

## Required Environment Variables

Configure these in `.env.local` or your production deployment (e.g., Vercel):

```env
# Supabase Project URL (e.g., https://xyzcompany.supabase.co)
SUPABASE_URL=https://your-project.supabase.co

# Supabase Service Role Secret Key (Required server-side for private bucket upload and RLS bypass)
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Fallback: Anon public key (if service role is not used)
SUPABASE_ANON_KEY=your-supabase-anon-key
```
