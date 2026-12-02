# Database schema (first phase)

This schema starts with the shared school workspace and the question-bank workflow. It uses plain PostgreSQL tables and Supabase Auth. Each school-owned row includes a `school_id`; Row Level Security (RLS) checks that the signed-in user belongs to that school.

## Tables

| Table | Purpose |
| --- | --- |
| `schools` | A school workspace and its creator |
| `school_memberships` | The users who can access a school, with owner, admin, or teacher roles |
| `classes`, `subjects`, `academic_terms`, `topics` | The curriculum labels used to organize learning content |
| `class_notes` | Private uploaded-note metadata and extracted text for later AI generation |
| `questions` | Objective and theory questions, answer keys, and optional source-note links |
| `exam_papers`, `exam_paper_questions` | Reusable exam sets and their ordered questions with marks |

Two administrator accounts are supported by adding two users with the `admin` role in `school_memberships`. The first school creator becomes its `owner`. The schema intentionally does not create or invite those Auth users; account creation and invitation flow comes later.

## Access rules

- Anonymous users cannot access school records.
- Signed-in school members can read their school's rows.
- Owners, admins, and teachers can manage curriculum content and question/exam records.
- Only owners and admins can update school details or membership roles.
- The `school-notes` Storage bucket is private. Its object paths must start with the school UUID, for example `<school-uuid>/lesson.pdf`.
- RLS is enabled on every table in this migration. Do not place a Supabase service-role key in browser code.

## Apply the migration

In Supabase, open **SQL Editor**, create a new query, paste `supabase/migrations/202612020001_initial_school_schema.sql`, and run it. The migration is also stored in this repository so changes remain documented with the app.


## First school setup

The migration `202612020002_school_onboarding_function.sql` adds a safe onboarding function. The first signed-in app user creates a school and becomes its owner in one database transaction. Additional administrators can be assigned by adding another signed-in app user to `school_memberships` with the `admin` role. The app does not yet include an invitation or membership-management screen.
