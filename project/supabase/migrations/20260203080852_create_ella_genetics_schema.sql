/*
  # Ella Genetics B2B Portal Schema

  ## Overview
  Creates the database structure for the Ella Genetics B2B portal that integrates
  with SelfDecode API for genome file processing.

  ## New Tables

  ### `users`
  Stores B2B user information for the portal
  - `id` (uuid, primary key) - Links to auth.users
  - `email` (text) - User email address
  - `full_name` (text) - User's full name
  - `created_at` (timestamptz) - Account creation timestamp
  - `last_login` (timestamptz) - Last login timestamp

  ### `genome_uploads`
  Tracks genome files uploaded by users
  - `id` (uuid, primary key) - Unique upload identifier
  - `user_id` (uuid) - References users table
  - `file_name` (text) - Original filename
  - `file_size` (bigint) - File size in bytes
  - `file_type` (text) - File MIME type
  - `upload_status` (text) - Status: pending, uploading, completed, failed
  - `selfdecode_file_id` (text) - ID returned from SelfDecode API
  - `uploaded_at` (timestamptz) - Upload timestamp
  - `metadata` (jsonb) - Additional file metadata

  ### `selfdecode_jobs`
  Tracks processing jobs in SelfDecode API
  - `id` (uuid, primary key) - Unique job identifier
  - `upload_id` (uuid) - References genome_uploads table
  - `user_id` (uuid) - References users table
  - `job_id` (text) - Job ID from SelfDecode API
  - `job_status` (text) - Status: queued, processing, completed, failed
  - `created_at` (timestamptz) - Job creation timestamp
  - `updated_at` (timestamptz) - Last status update
  - `error_message` (text) - Error details if failed
  - `result_data` (jsonb) - Job result data

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Users can only access their own data
  - All policies require authentication
*/

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz DEFAULT now(),
  last_login timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON users FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Create genome_uploads table
CREATE TABLE IF NOT EXISTS genome_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_size bigint NOT NULL,
  file_type text NOT NULL,
  upload_status text NOT NULL DEFAULT 'pending',
  selfdecode_file_id text,
  uploaded_at timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT valid_upload_status CHECK (upload_status IN ('pending', 'uploading', 'completed', 'failed'))
);

ALTER TABLE genome_uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own uploads"
  ON genome_uploads FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own uploads"
  ON genome_uploads FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own uploads"
  ON genome_uploads FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create selfdecode_jobs table
CREATE TABLE IF NOT EXISTS selfdecode_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  upload_id uuid NOT NULL REFERENCES genome_uploads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id text NOT NULL,
  job_status text NOT NULL DEFAULT 'queued',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  error_message text,
  result_data jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT valid_job_status CHECK (job_status IN ('queued', 'processing', 'completed', 'failed'))
);

ALTER TABLE selfdecode_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own jobs"
  ON selfdecode_jobs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own jobs"
  ON selfdecode_jobs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own jobs"
  ON selfdecode_jobs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_genome_uploads_user_id ON genome_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_genome_uploads_status ON genome_uploads(upload_status);
CREATE INDEX IF NOT EXISTS idx_selfdecode_jobs_upload_id ON selfdecode_jobs(upload_id);
CREATE INDEX IF NOT EXISTS idx_selfdecode_jobs_user_id ON selfdecode_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_selfdecode_jobs_status ON selfdecode_jobs(job_status);
