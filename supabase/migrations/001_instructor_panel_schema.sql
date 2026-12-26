-- ============================================================================
-- EdutechPrototype / CodePulse — Instructor Panel & Academic Schema (Supabase)
-- Targets project: https://ttvihmppbanlvnplfncx.supabase.co
-- Safe to run in Supabase SQL Editor. Enforces strict RLS & instructor scoping.
-- ============================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ----------------------------------------------------------------------------
-- 1. Core Academic Profiles (supports pre-provisioned records + Auth linking)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id text primary key,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  email text not null unique check (email = lower(trim(email))),
  role text not null default 'STUDENT' check (
    role in ('UNIVERSITY_ADMIN', 'COLLEGE', 'DEPARTMENT_COORDINATOR', 'INSTRUCTOR', 'STUDENT', 'ADMIN')
  ),
  avatar text not null default '',
  designation text,
  university_id text,
  university_name text,
  college_id text,
  college_name text,
  college_code text,
  department_id text,
  department_name text,
  phone text,
  bio text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE', 'PENDING')),
  joined_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_auth_user_id_idx on public.profiles (auth_user_id);
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_dept_idx on public.profiles (college_id, department_id);

-- ----------------------------------------------------------------------------
-- 2. Batches / Cohorts (strict instructor & co-instructor assignment)
-- ----------------------------------------------------------------------------
create table if not exists public.batches (
  id text primary key,
  name text not null,
  code text not null unique,
  program_track text not null,
  academic_term text not null,
  college_id text,
  department_id text,
  department_name text,
  instructor_id text not null references public.profiles(id) on delete restrict,
  co_instructor_id text references public.profiles(id) on delete set null,
  schedule text not null default '',
  topics jsonb not null default '[]'::jsonb,
  description text not null default '',
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'UPCOMING', 'COMPLETED', 'ARCHIVED')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  max_capacity integer not null default 60,
  start_date date not null default current_date,
  end_date date not null default (current_date + interval '180 days')::date,
  virtual_room_id text,
  meet_url text,
  created_at timestamptz not null default now()
);

create index if not exists batches_instructor_id_idx on public.batches (instructor_id);
create index if not exists batches_co_instructor_id_idx on public.batches (co_instructor_id);
create index if not exists batches_status_idx on public.batches (status);

-- ----------------------------------------------------------------------------
-- 3. Batch Student Enrollments
-- ----------------------------------------------------------------------------
create table if not exists public.batch_enrollments (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null references public.batches(id) on delete cascade,
  student_id text not null references public.profiles(id) on delete cascade,
  performance_score integer not null default 0,
  enrolled_at timestamptz not null default now(),
  unique (batch_id, student_id)
);

create index if not exists batch_enrollments_batch_id_idx on public.batch_enrollments (batch_id);
create index if not exists batch_enrollments_student_id_idx on public.batch_enrollments (student_id);

-- ----------------------------------------------------------------------------
-- 4. Class Schedule & Live Classroom Sessions
-- ----------------------------------------------------------------------------
create table if not exists public.class_sessions (
  id text primary key,
  batch_id text not null references public.batches(id) on delete cascade,
  instructor_id text not null references public.profiles(id) on delete restrict,
  title text not null,
  topic text not null default '',
  description text not null default '',
  scheduled_date date not null,
  scheduled_time text not null,
  duration_minutes integer not null default 60,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED')),
  meet_url text,
  recording_url text,
  attendance_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists class_sessions_batch_id_idx on public.class_sessions (batch_id);
create index if not exists class_sessions_instructor_id_idx on public.class_sessions (instructor_id);
create index if not exists class_sessions_date_idx on public.class_sessions (scheduled_date, status);

-- ----------------------------------------------------------------------------
-- 5. Question Bank & Coding Challenges (public vs hidden test cases separated)
-- ----------------------------------------------------------------------------
create table if not exists public.questions (
  id text primary key,
  title text not null,
  slug text not null unique,
  type text not null default 'CODING' check (type in ('CODING', 'MCQ', 'FILL_BLANK', 'SUBJECTIVE', 'FILE_UPLOAD')),
  topic text not null,
  subtopic text,
  difficulty text not null check (difficulty in ('EASY', 'MEDIUM', 'HARD')),
  languages jsonb not null default '["javascript","typescript","python","cpp","java"]'::jsonb,
  points integer not null default 100,
  is_challenge boolean not null default false,
  status text not null default 'PUBLISHED' check (status in ('PUBLISHED', 'DRAFT', 'ARCHIVED')),
  description text not null,
  examples jsonb not null default '[]'::jsonb,
  constraints jsonb not null default '[]'::jsonb,
  starter_code jsonb not null default '{}'::jsonb,
  time_limit_ms integer not null default 2000,
  memory_limit_mb integer not null default 256,
  author_id text references public.profiles(id) on delete set null,
  author_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists questions_author_id_idx on public.questions (author_id);
create index if not exists questions_challenge_idx on public.questions (is_challenge, status);

create table if not exists public.question_test_cases (
  id text primary key,
  question_id text not null references public.questions(id) on delete cascade,
  input text not null,
  expected_output text not null,
  is_hidden boolean not null default false,
  explanation text,
  time_limit_ms integer not null default 2000,
  memory_limit_mb integer not null default 256,
  sort_order integer not null default 0
);

create index if not exists question_test_cases_question_id_idx on public.question_test_cases (question_id, is_hidden);

-- ----------------------------------------------------------------------------
-- 6. Assessments & Assignments
-- ----------------------------------------------------------------------------
create table if not exists public.assessments (
  id text primary key,
  title text not null,
  description text not null default '',
  batch_ids text[] not null default '{}',
  question_ids text[] not null default '{}',
  duration_minutes integer not null default 60,
  max_attempts integer not null default 1,
  start_time timestamptz not null default now(),
  end_time timestamptz not null default (now() + interval '7 days'),
  status text not null default 'UPCOMING' check (status in ('UPCOMING', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED')),
  total_points integer not null default 100,
  pass_percentage integer not null default 70,
  settings jsonb not null default '{}'::jsonb,
  author_id text references public.profiles(id) on delete set null,
  author_name text,
  created_at timestamptz not null default now()
);

create index if not exists assessments_author_id_idx on public.assessments (author_id);
create index if not exists assessments_batch_ids_gin_idx on public.assessments using gin (batch_ids);

create table if not exists public.assignments (
  id text primary key,
  batch_id text not null references public.batches(id) on delete cascade,
  instructor_id text references public.profiles(id) on delete set null,
  title text not null,
  description text not null default '',
  due_date timestamptz not null,
  total_points integer not null default 100,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DRAFT', 'CLOSED')),
  tags jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists assignments_batch_id_idx on public.assignments (batch_id);
create index if not exists assignments_instructor_id_idx on public.assignments (instructor_id);

create table if not exists public.assignment_submissions (
  id text primary key,
  assignment_id text not null references public.assignments(id) on delete cascade,
  student_id text not null references public.profiles(id) on delete cascade,
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'GRADED', 'LATE')),
  grade integer,
  max_grade integer not null default 100,
  feedback text,
  content text not null default '',
  file_name text,
  evaluated_by text references public.profiles(id) on delete set null,
  evaluated_at timestamptz,
  submitted_at timestamptz not null default now()
);

create index if not exists assignment_submissions_asg_idx on public.assignment_submissions (assignment_id, status);
create index if not exists assignment_submissions_student_idx on public.assignment_submissions (student_id);

-- ----------------------------------------------------------------------------
-- 7. Code Submissions & Evaluations
-- ----------------------------------------------------------------------------
create table if not exists public.submissions (
  id text primary key,
  assessment_id text references public.assessments(id) on delete set null,
  question_id text not null references public.questions(id) on delete cascade,
  student_id text not null references public.profiles(id) on delete cascade,
  batch_id text references public.batches(id) on delete set null,
  language text not null,
  code text not null,
  status text not null check (
    status in ('ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'COMPILATION_ERROR', 'RUNTIME_ERROR', 'PENDING')
  ),
  score integer not null default 0,
  max_score integer not null default 100,
  total_tests integer not null default 0,
  passed_tests integer not null default 0,
  execution_time_ms integer not null default 0,
  memory_used_mb numeric(8,2) not null default 0,
  test_case_results jsonb not null default '[]'::jsonb,
  compiler_message text,
  runtime_error text,
  manual_marks integer,
  evaluator_feedback text,
  evaluated_by text references public.profiles(id) on delete set null,
  evaluated_at timestamptz,
  submitted_at timestamptz not null default now()
);

create index if not exists submissions_student_idx on public.submissions (student_id, submitted_at desc);
create index if not exists submissions_batch_idx on public.submissions (batch_id, submitted_at desc);
create index if not exists submissions_question_idx on public.submissions (question_id);

-- ----------------------------------------------------------------------------
-- 8. Announcements, Preferences & Audit Logs
-- ----------------------------------------------------------------------------
create table if not exists public.announcements (
  id text primary key,
  author_id text not null references public.profiles(id) on delete cascade,
  author_name text not null,
  batch_ids text[] not null default '{}',
  title text not null,
  message text not null,
  status text not null default 'PUBLISHED' check (status in ('PUBLISHED', 'SCHEDULED', 'ARCHIVED')),
  publish_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists announcements_author_idx on public.announcements (author_id);
create index if not exists announcements_batches_gin_idx on public.announcements using gin (batch_ids);

create table if not exists public.instructor_preferences (
  user_id text primary key references public.profiles(id) on delete cascade,
  email_on_submission boolean not null default true,
  proctor_chime boolean not null default true,
  announcement_digest boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id text references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 9. Private Security & RLS Helpers
-- ----------------------------------------------------------------------------
create or replace function private.current_profile_id()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where auth_user_id = (select auth.uid()) limit 1;
$$;

create or replace function private.current_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where auth_user_id = (select auth.uid()) limit 1;
$$;

create or replace function private.is_admin_tier()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = (select auth.uid())
      and role in ('UNIVERSITY_ADMIN', 'COLLEGE', 'DEPARTMENT_COORDINATOR', 'ADMIN')
  );
$$;

create or replace function private.is_instructor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = (select auth.uid())
      and role = 'INSTRUCTOR'
  );
$$;

create or replace function private.is_instructor_for_batch(p_batch_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.batches b
    join public.profiles p on p.auth_user_id = (select auth.uid())
    where b.id = p_batch_id
      and (b.instructor_id = p.id or b.co_instructor_id = p.id)
  );
$$;

revoke execute on function private.current_profile_id() from public, anon;
revoke execute on function private.current_role() from public, anon;
revoke execute on function private.is_admin_tier() from public, anon;
revoke execute on function private.is_instructor() from public, anon;
revoke execute on function private.is_instructor_for_batch(text) from public, anon;

grant execute on function private.current_profile_id() to authenticated;
grant execute on function private.current_role() to authenticated;
grant execute on function private.is_admin_tier() to authenticated;
grant execute on function private.is_instructor() to authenticated;
grant execute on function private.is_instructor_for_batch(text) to authenticated;

-- Prevent clients from escalating their own role
create or replace function private.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and pg_trigger_depth() <= 1 and current_user in ('anon', 'authenticated') then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists on_profiles_before_update on public.profiles;
create trigger on_profiles_before_update
  before update on public.profiles
  for each row execute function private.prevent_profile_role_escalation();

-- Link Auth user to existing pre-provisioned profile by email, or create a student profile
create or replace function private.link_auth_user_to_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
begin
  v_email := lower(trim(coalesce(new.email, '')));
  v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(v_email, '@', 1), 'User');

  update public.profiles
  set auth_user_id = new.id,
      updated_at = now()
  where email = v_email and auth_user_id is null;

  if not found then
    insert into public.profiles (id, auth_user_id, name, email, role)
    values ('usr_' || replace(new.id::text, '-', ''), new.id, v_name, v_email, 'STUDENT')
    on conflict (email) do update
      set auth_user_id = excluded.auth_user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_link_profile on auth.users;
create trigger on_auth_user_created_link_profile
  after insert on auth.users
  for each row execute function private.link_auth_user_to_profile();

-- ----------------------------------------------------------------------------
-- 10. Explicit Grants & Row Level Security Policies
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.batches to authenticated;
grant select on public.batch_enrollments to authenticated;
grant select, insert, update, delete on public.class_sessions to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.question_test_cases to authenticated;
grant select, insert, update, delete on public.assessments to authenticated;
grant select, insert, update, delete on public.assignments to authenticated;
grant select, insert, update on public.assignment_submissions to authenticated;
grant select, insert, update on public.submissions to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update on public.instructor_preferences to authenticated;
grant select, insert on public.audit_logs to authenticated;

alter table public.profiles enable row level security;
alter table public.batches enable row level security;
alter table public.batch_enrollments enable row level security;
alter table public.class_sessions enable row level security;
alter table public.questions enable row level security;
alter table public.question_test_cases enable row level security;
alter table public.assessments enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.submissions enable row level security;
alter table public.announcements enable row level security;
alter table public.instructor_preferences enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles: own profile, assigned batch students for instructors, or admin tiers
create policy "Profiles read policy"
  on public.profiles for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or (select private.is_admin_tier())
    or (
      (select private.is_instructor())
      and exists (
        select 1 from public.batch_enrollments be
        where be.student_id = profiles.id
          and (select private.is_instructor_for_batch(be.batch_id))
      )
    )
  );

create policy "Profiles update own policy"
  on public.profiles for update to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

-- Batches: instructor sees ONLY assigned batches; students see enrolled batches; admin tiers see all
create policy "Batches read policy"
  on public.batches for select to authenticated
  using (
    (select private.is_admin_tier())
    or (select private.is_instructor_for_batch(id))
    or exists (
      select 1 from public.batch_enrollments be
      where be.batch_id = batches.id
        and be.student_id = (select private.current_profile_id())
    )
  );

create policy "Batches update by assigned instructor or admin"
  on public.batches for update to authenticated
  using ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(id)))
  with check ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(id)));

-- Batch enrollments
create policy "Batch enrollments read policy"
  on public.batch_enrollments for select to authenticated
  using (
    (select private.is_admin_tier())
    or student_id = (select private.current_profile_id())
    or (select private.is_instructor_for_batch(batch_id))
  );

-- Class sessions: scoped to assigned batches
create policy "Class sessions read policy"
  on public.class_sessions for select to authenticated
  using (
    (select private.is_admin_tier())
    or (select private.is_instructor_for_batch(batch_id))
    or exists (
      select 1 from public.batch_enrollments be
      where be.batch_id = class_sessions.batch_id
        and be.student_id = (select private.current_profile_id())
    )
  );

create policy "Class sessions write by assigned instructor"
  on public.class_sessions for all to authenticated
  using ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(batch_id)))
  with check ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(batch_id)));

-- Questions & protected hidden test cases
create policy "Questions read policy"
  on public.questions for select to authenticated
  using (status = 'PUBLISHED' or author_id = (select private.current_profile_id()) or (select private.is_admin_tier()) or (select private.is_instructor()));

create policy "Questions write by instructor or admin"
  on public.questions for all to authenticated
  using ((select private.is_admin_tier()) or ((select private.is_instructor()) and author_id = (select private.current_profile_id())))
  with check ((select private.is_admin_tier()) or ((select private.is_instructor()) and author_id = (select private.current_profile_id())));

create policy "Test cases read policy (hidden protected from students)"
  on public.question_test_cases for select to authenticated
  using (
    is_hidden = false
    or (select private.is_instructor())
    or (select private.is_admin_tier())
  );

create policy "Test cases write by instructor or admin"
  on public.question_test_cases for all to authenticated
  using ((select private.is_instructor()) or (select private.is_admin_tier()))
  with check ((select private.is_instructor()) or (select private.is_admin_tier()));

-- Assessments
create policy "Assessments read policy"
  on public.assessments for select to authenticated
  using (
    (select private.is_admin_tier())
    or author_id = (select private.current_profile_id())
    or exists (
      select 1 from public.batches b
      where b.id = any(assessments.batch_ids)
        and (select private.is_instructor_for_batch(b.id))
    )
    or exists (
      select 1 from public.batch_enrollments be
      where be.batch_id = any(assessments.batch_ids)
        and be.student_id = (select private.current_profile_id())
    )
  );

create policy "Assessments write by instructor or admin"
  on public.assessments for all to authenticated
  using ((select private.is_admin_tier()) or author_id = (select private.current_profile_id()))
  with check ((select private.is_admin_tier()) or (select private.is_instructor()));

-- Assignments & submissions
create policy "Assignments read policy"
  on public.assignments for select to authenticated
  using (
    (select private.is_admin_tier())
    or (select private.is_instructor_for_batch(batch_id))
    or exists (
      select 1 from public.batch_enrollments be
      where be.batch_id = assignments.batch_id
        and be.student_id = (select private.current_profile_id())
    )
  );

create policy "Assignments write by assigned instructor"
  on public.assignments for all to authenticated
  using ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(batch_id)))
  with check ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(batch_id)));

create policy "Assignment submissions read policy"
  on public.assignment_submissions for select to authenticated
  using (
    (select private.is_admin_tier())
    or student_id = (select private.current_profile_id())
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_submissions.assignment_id
        and (select private.is_instructor_for_batch(a.batch_id))
    )
  );

create policy "Assignment submissions insert by student"
  on public.assignment_submissions for insert to authenticated
  with check (student_id = (select private.current_profile_id()));

create policy "Assignment submissions grade by assigned instructor"
  on public.assignment_submissions for update to authenticated
  using (
    (select private.is_admin_tier())
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_submissions.assignment_id
        and (select private.is_instructor_for_batch(a.batch_id))
    )
  )
  with check (
    (select private.is_admin_tier())
    or exists (
      select 1 from public.assignments a
      where a.id = assignment_submissions.assignment_id
        and (select private.is_instructor_for_batch(a.batch_id))
    )
  );

-- Code submissions (scoped to owner, assigned batch instructor, or admin)
create policy "Code submissions read policy"
  on public.submissions for select to authenticated
  using (
    (select private.is_admin_tier())
    or student_id = (select private.current_profile_id())
    or (batch_id is not null and (select private.is_instructor_for_batch(batch_id)))
  );

create policy "Code submissions insert by student"
  on public.submissions for insert to authenticated
  with check (student_id = (select private.current_profile_id()));

create policy "Code submissions evaluate by assigned instructor"
  on public.submissions for update to authenticated
  using ((select private.is_admin_tier()) or (batch_id is not null and (select private.is_instructor_for_batch(batch_id))))
  with check ((select private.is_admin_tier()) or (batch_id is not null and (select private.is_instructor_for_batch(batch_id))));

-- Announcements
create policy "Announcements read policy"
  on public.announcements for select to authenticated
  using (
    (select private.is_admin_tier())
    or author_id = (select private.current_profile_id())
    or (
      status = 'PUBLISHED'
      and exists (
        select 1 from public.batch_enrollments be
        where be.batch_id = any(announcements.batch_ids)
          and be.student_id = (select private.current_profile_id())
      )
    )
  );

create policy "Announcements write by instructor or admin"
  on public.announcements for all to authenticated
  using ((select private.is_admin_tier()) or author_id = (select private.current_profile_id()))
  with check ((select private.is_admin_tier()) or (select private.is_instructor()));

-- Instructor preferences & Audit logs
create policy "Preferences own policy"
  on public.instructor_preferences for all to authenticated
  using (user_id = (select private.current_profile_id()))
  with check (user_id = (select private.current_profile_id()));

create policy "Audit logs read by actor or admin"
  on public.audit_logs for select to authenticated
  using ((select private.is_admin_tier()) or actor_id = (select private.current_profile_id()));

create policy "Audit logs insert by authenticated"
  on public.audit_logs for insert to authenticated
  with check (actor_id = (select private.current_profile_id()));
