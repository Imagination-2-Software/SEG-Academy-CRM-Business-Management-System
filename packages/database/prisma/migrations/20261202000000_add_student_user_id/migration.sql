-- Add nullable userId column to public.students for optional User <-> ProfileStudent linking
ALTER TABLE "public"."students"
  ADD COLUMN IF NOT EXISTS "userId" TEXT;

-- Create unique index matching ProfileStudent.userId @unique
CREATE UNIQUE INDEX IF NOT EXISTS "students_userId_key"
  ON "public"."students"("userId");

-- Add foreign key referencing public.users(id) with ON DELETE SET NULL ON UPDATE CASCADE
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'students_userId_fkey'
      AND n.nspname = 'public'
  ) THEN
    ALTER TABLE "public"."students"
      ADD CONSTRAINT "students_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "public"."users"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END
$$;
