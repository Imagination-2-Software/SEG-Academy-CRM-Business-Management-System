-- Dedicated non-destructive migration to introduce LMS_MANAGER role without touching existing roles
INSERT INTO public."roles" ("id", "code", "name", "description", "isSystem", "updatedAt")
VALUES (
  'role_lms_manager',
  'LMS_MANAGER',
  'LMS Manager',
  'Centralized management of courses, batches, LMS curriculum, materials, faculty assignments, and student progress.',
  true,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO NOTHING;
