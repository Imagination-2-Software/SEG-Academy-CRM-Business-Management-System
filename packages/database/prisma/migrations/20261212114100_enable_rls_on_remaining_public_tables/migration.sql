-- Enable Row Level Security and restrict direct PostgREST access on remaining public tables
ALTER TABLE "public"."employee_attendances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."employee_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."leave_balances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."leave_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lecture_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_modules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_chapters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_module_tests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_test_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_student_material_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_student_chapter_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_student_module_progress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."lms_student_test_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."performance_reviews" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  "public"."employee_attendances",
  "public"."employee_documents",
  "public"."leave_balances",
  "public"."leave_requests",
  "public"."lecture_records",
  "public"."lms_modules",
  "public"."lms_chapters",
  "public"."lms_materials",
  "public"."lms_module_tests",
  "public"."lms_test_questions",
  "public"."lms_student_material_progress",
  "public"."lms_student_chapter_progress",
  "public"."lms_student_module_progress",
  "public"."lms_student_test_attempts",
  "public"."performance_reviews"
FROM anon, authenticated;
