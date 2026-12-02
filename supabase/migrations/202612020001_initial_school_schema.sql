-- First database foundation for the School Management System.
-- Run once in the Supabase SQL Editor or through Supabase CLI migrations.

create type public.school_role as enum ('owner', 'admin', 'teacher');
create type public.question_kind as enum ('objective', 'theory');
create type public.exam_paper_status as enum ('draft', 'published');
create type public.note_processing_status as enum ('uploaded', 'processing', 'ready', 'failed');

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id)
);

create table public.school_memberships (
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.school_role not null default 'teacher',
  created_at timestamptz not null default now(),
  primary key (school_id, user_id)
);

-- A school creator can add their own first owner membership.
-- The SECURITY DEFINER helpers avoid recursive membership checks in RLS policies.
create or replace function public.is_school_member(_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships as membership
    where membership.school_id = _school_id
      and membership.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_school_role(
  _school_id uuid,
  _allowed_roles public.school_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships as membership
    where membership.school_id = _school_id
      and membership.user_id = (select auth.uid())
      and membership.role = any (_allowed_roles)
  );
$$;

create or replace function public.can_claim_school(_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.schools as school
    where school.id = _school_id
      and school.created_by = (select auth.uid())
  );
$$;

create or replace function public.school_id_from_storage_path(_object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(_object_name, '/', 1) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    then split_part(_object_name, '/', 1)::uuid
    else null
  end;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.is_school_member(uuid) from public, anon;
revoke all on function public.has_school_role(uuid, public.school_role[]) from public, anon;
revoke all on function public.can_claim_school(uuid) from public, anon;
revoke all on function public.school_id_from_storage_path(text) from public, anon;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.has_school_role(uuid, public.school_role[]) to authenticated;
grant execute on function public.can_claim_school(uuid) to authenticated;
grant execute on function public.school_id_from_storage_path(text) to authenticated;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name)
);

create table public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year text not null check (length(trim(academic_year)) > 0),
  term_number smallint not null check (term_number between 1 and 3),
  starts_on date,
  ends_on date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, academic_year, term_number),
  check (starts_on is null or ends_on is null or starts_on <= ends_on)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null,
  subject_id uuid not null,
  academic_term_id uuid not null,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, class_id, subject_id, academic_term_id, name),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, subject_id) references public.subjects(school_id, id) on delete cascade,
  foreign key (school_id, academic_term_id) references public.academic_terms(school_id, id) on delete cascade
);

create table public.class_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null,
  subject_id uuid not null,
  academic_term_id uuid not null,
  topic_id uuid,
  file_path text not null,
  original_file_name text not null,
  content_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  extracted_text text,
  processing_status public.note_processing_status not null default 'uploaded',
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (school_id, id),
  check (file_path like school_id::text || '/%'),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, subject_id) references public.subjects(school_id, id) on delete cascade,
  foreign key (school_id, academic_term_id) references public.academic_terms(school_id, id) on delete cascade,
  foreign key (school_id, topic_id) references public.topics(school_id, id) on delete restrict
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null,
  subject_id uuid not null,
  academic_term_id uuid not null,
  topic_id uuid,
  source_note_id uuid,
  kind public.question_kind not null,
  prompt text not null check (length(trim(prompt)) > 0),
  choices jsonb not null default '[]'::jsonb,
  correct_answer text not null,
  marking_guide text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  check (
    case
      when jsonb_typeof(choices) = 'array'
        then kind <> 'objective' or jsonb_array_length(choices) >= 2
      else false
    end
  ),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, subject_id) references public.subjects(school_id, id) on delete cascade,
  foreign key (school_id, academic_term_id) references public.academic_terms(school_id, id) on delete cascade,
  foreign key (school_id, topic_id) references public.topics(school_id, id) on delete set null,
  foreign key (school_id, source_note_id) references public.class_notes(school_id, id) on delete restrict
);

create table public.exam_papers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null,
  academic_term_id uuid not null,
  title text not null check (length(trim(title)) > 0),
  instructions text,
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  status public.exam_paper_status not null default 'draft',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, academic_term_id) references public.academic_terms(school_id, id) on delete cascade
);

create table public.exam_paper_questions (
  school_id uuid not null references public.schools(id) on delete cascade,
  exam_paper_id uuid not null,
  question_id uuid not null,
  sort_order integer not null check (sort_order >= 0),
  marks numeric(6, 2) not null default 1 check (marks > 0),
  primary key (exam_paper_id, question_id),
  unique (exam_paper_id, sort_order),
  foreign key (school_id, exam_paper_id) references public.exam_papers(school_id, id) on delete cascade,
  foreign key (school_id, question_id) references public.questions(school_id, id) on delete cascade
);

create index class_notes_school_created_idx on public.class_notes(school_id, created_at desc);
create index questions_school_subject_class_idx on public.questions(school_id, subject_id, class_id);
create index questions_source_note_idx on public.questions(school_id, source_note_id);
create index exam_papers_school_created_idx on public.exam_papers(school_id, created_at desc);

create trigger questions_set_updated_at
before update on public.questions
for each row execute function public.set_updated_at();

create trigger exam_papers_set_updated_at
before update on public.exam_papers
for each row execute function public.set_updated_at();

alter table public.schools enable row level security;
alter table public.school_memberships enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.academic_terms enable row level security;
alter table public.topics enable row level security;
alter table public.class_notes enable row level security;
alter table public.questions enable row level security;
alter table public.exam_papers enable row level security;
alter table public.exam_paper_questions enable row level security;

revoke all on
  public.schools,
  public.school_memberships,
  public.classes,
  public.subjects,
  public.academic_terms,
  public.topics,
  public.class_notes,
  public.questions,
  public.exam_papers,
  public.exam_paper_questions
from anon, public;

grant select, insert, update, delete on
  public.schools,
  public.school_memberships,
  public.classes,
  public.subjects,
  public.academic_terms,
  public.topics,
  public.class_notes,
  public.questions,
  public.exam_papers,
  public.exam_paper_questions
to authenticated;

create policy "School members can view their school"
on public.schools for select to authenticated
using (
  public.is_school_member(id)
  or created_by = (select auth.uid())
);

create policy "Signed-in users can create a school"
on public.schools for insert to authenticated
with check (created_by = (select auth.uid()));

create policy "School admins can update school details"
on public.schools for update to authenticated
using (public.has_school_role(id, array['owner', 'admin']::public.school_role[]))
with check (public.has_school_role(id, array['owner', 'admin']::public.school_role[]));

create policy "School members can view memberships"
on public.school_memberships for select to authenticated
using (public.is_school_member(school_id));

create policy "Admins can add members and creators can claim ownership"
on public.school_memberships for insert to authenticated
with check (
  public.has_school_role(school_id, array['owner', 'admin']::public.school_role[])
  or (
    user_id = (select auth.uid())
    and role = 'owner'
    and public.can_claim_school(school_id)
  )
);

create policy "School admins can update memberships"
on public.school_memberships for update to authenticated
using (public.has_school_role(school_id, array['owner', 'admin']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin']::public.school_role[]));

create policy "School admins can remove memberships"
on public.school_memberships for delete to authenticated
using (public.has_school_role(school_id, array['owner', 'admin']::public.school_role[]));

create policy "School members can view classes"
on public.classes for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can manage classes"
on public.classes for all to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view subjects"
on public.subjects for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can manage subjects"
on public.subjects for all to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view terms"
on public.academic_terms for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can manage terms"
on public.academic_terms for all to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view topics"
on public.topics for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can manage topics"
on public.topics for all to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view class notes"
on public.class_notes for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can upload class notes"
on public.class_notes for insert to authenticated
with check (
  public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[])
  and uploaded_by = (select auth.uid())
);

create policy "School editors can update class notes"
on public.class_notes for update to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School editors can delete class notes"
on public.class_notes for delete to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view questions"
on public.questions for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can add questions"
on public.questions for insert to authenticated
with check (
  public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[])
  and created_by = (select auth.uid())
);

create policy "School editors can update questions"
on public.questions for update to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School editors can delete questions"
on public.questions for delete to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view exam papers"
on public.exam_papers for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can create exam papers"
on public.exam_papers for insert to authenticated
with check (
  public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[])
  and created_by = (select auth.uid())
);

create policy "School editors can update exam papers"
on public.exam_papers for update to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School editors can delete exam papers"
on public.exam_papers for delete to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

create policy "School members can view exam paper questions"
on public.exam_paper_questions for select to authenticated
using (public.is_school_member(school_id));

create policy "School editors can manage exam paper questions"
on public.exam_paper_questions for all to authenticated
using (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]))
with check (public.has_school_role(school_id, array['owner', 'admin', 'teacher']::public.school_role[]));

-- Class notes are private. Store files as <school-uuid>/<filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'school-notes',
  'school-notes',
  false,
  20971520,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "School members can read note files"
on storage.objects for select to authenticated
using (
  bucket_id = 'school-notes'
  and public.is_school_member(public.school_id_from_storage_path(name))
);

create policy "School editors can upload note files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'school-notes'
  and public.has_school_role(
    public.school_id_from_storage_path(name),
    array['owner', 'admin', 'teacher']::public.school_role[]
  )
);

create policy "School editors can update note files"
on storage.objects for update to authenticated
using (
  bucket_id = 'school-notes'
  and public.has_school_role(
    public.school_id_from_storage_path(name),
    array['owner', 'admin', 'teacher']::public.school_role[]
  )
)
with check (
  bucket_id = 'school-notes'
  and public.has_school_role(
    public.school_id_from_storage_path(name),
    array['owner', 'admin', 'teacher']::public.school_role[]
  )
);

create policy "School editors can delete note files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'school-notes'
  and public.has_school_role(
    public.school_id_from_storage_path(name),
    array['owner', 'admin', 'teacher']::public.school_role[]
  )
);
