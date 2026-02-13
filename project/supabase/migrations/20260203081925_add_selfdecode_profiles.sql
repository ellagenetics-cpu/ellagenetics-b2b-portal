/*
  # Add SelfDecode Profiles Table

  ## Overview
  Creates a table to store SelfDecode profile information for users. Each user
  can have one profile that contains their demographic and health data required
  for genetic analysis.

  ## New Tables

  ### `selfdecode_profiles`
  Stores SelfDecode profile information linked to users
  - `id` (uuid, primary key) - Unique profile identifier
  - `user_id` (uuid, unique) - References users table (one profile per user)
  - `selfdecode_profile_id` (uuid) - Profile ID from SelfDecode API
  - `name` (text) - User's name
  - `email` (text) - User's email
  - `ethnicity` (text) - Primary ethnicity
  - `secondary_ethnicity` (text) - Secondary ethnicity
  - `sex` (text) - Biological sex (Male/Female)
  - `birth_day` (integer) - Day of birth (1-31)
  - `birth_month` (integer) - Month of birth (1-12)
  - `birth_year` (integer) - Year of birth (1900-2026)
  - `height` (numeric) - Height in cm (0-300)
  - `weight` (numeric) - Weight in kg (0-650)
  - `created_at` (timestamptz) - Profile creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ## Security
  - Row Level Security (RLS) enabled
  - Users can only access their own profile
  - All policies require authentication
*/

-- Create selfdecode_profiles table
CREATE TABLE IF NOT EXISTS selfdecode_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  selfdecode_profile_id uuid,
  name text NOT NULL,
  email text NOT NULL,
  ethnicity text,
  secondary_ethnicity text,
  sex text NOT NULL,
  birth_day integer,
  birth_month integer,
  birth_year integer NOT NULL,
  height numeric,
  weight numeric,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_sex CHECK (sex IN ('Male', 'Female')),
  CONSTRAINT valid_birth_day CHECK (birth_day IS NULL OR (birth_day >= 1 AND birth_day <= 31)),
  CONSTRAINT valid_birth_month CHECK (birth_month IS NULL OR (birth_month >= 1 AND birth_month <= 12)),
  CONSTRAINT valid_birth_year CHECK (birth_year >= 1900 AND birth_year <= 2026),
  CONSTRAINT valid_height CHECK (height IS NULL OR (height >= 0 AND height <= 300)),
  CONSTRAINT valid_weight CHECK (weight IS NULL OR (weight >= 0 AND weight <= 650))
);

ALTER TABLE selfdecode_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON selfdecode_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own profile"
  ON selfdecode_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON selfdecode_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create index for user_id lookups
CREATE INDEX IF NOT EXISTS idx_selfdecode_profiles_user_id ON selfdecode_profiles(user_id);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_selfdecode_profiles_updated_at
  BEFORE UPDATE ON selfdecode_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
