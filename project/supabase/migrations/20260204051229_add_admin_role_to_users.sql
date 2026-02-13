/*
  # Add Admin Role to Users Table

  1. Changes
    - Add `is_admin` column to `users` table
      - Type: boolean
      - Default: false
      - Non-nullable
    
  2. Security
    - Only admins can update the is_admin field (enforced at application level)
    - RLS policies remain unchanged
  
  3. Notes
    - After running this migration, you'll need to manually set the first admin user
    - Use: UPDATE users SET is_admin = true WHERE email = 'admin@example.com';
*/

-- Add is_admin column to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE users ADD COLUMN is_admin boolean DEFAULT false NOT NULL;
  END IF;
END $$;