-- Student preferences and submission constraints.
-- Run after 001_instructor_panel_schema.sql.

create table if not exists public.student_preferences (
  user_id text primary key references public.profiles(id) on delete cascade,
  preferred_language text not null default 'typescript',
  autocomplete_enabled boolean not null default true,
  bracket_guides_enabled boolean not null default true,
  success_sound_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

grant select, insert, update on public.student_preferences to authenticated;
alter table public.student_preferences enable row level security;

drop policy if exists "Student preferences own policy" on public.student_preferences;
create policy "Student preferences own policy"
  on public.student_preferences for all to authenticated
  using (user_id = (select private.current_profile_id()))
  with check (user_id = (select private.current_profile_id()));

alter table public.submissions
  alter column id set default gen_random_uuid()::text;

alter table public.assignment_submissions
  alter column id set default gen_random_uuid()::text;

create unique index if not exists assignment_submissions_one_per_student_idx
  on public.assignment_submissions (assignment_id, student_id);

drop policy if exists "Assignment submissions insert by student" on public.assignment_submissions;
create policy "Assignment submissions insert by student"
  on public.assignment_submissions for insert to authenticated
  with check (
    student_id = (select private.current_profile_id())
    and exists (
      select 1
      from public.assignments a
      join public.batch_enrollments be on be.batch_id = a.batch_id
      where a.id = assignment_submissions.assignment_id
        and a.status = 'ACTIVE'
        and be.student_id = (select private.current_profile_id())
    )
  );

drop policy if exists "Code submissions insert by student" on public.submissions;
create policy "Code submissions insert by student"
  on public.submissions for insert to authenticated
  with check (
    student_id = (select private.current_profile_id())
    and exists (
      select 1 from public.questions q
      where q.id = submissions.question_id and q.status = 'PUBLISHED'
    )
    and (
      batch_id is null
      or exists (
        select 1 from public.batch_enrollments be
        where be.batch_id = submissions.batch_id
          and be.student_id = (select private.current_profile_id())
      )
    )
    and (
      assessment_id is null
      or exists (
        select 1
        from public.assessments a
        join public.batch_enrollments be on be.batch_id = any(a.batch_ids)
        where a.id = submissions.assessment_id
          and submissions.question_id = any(a.question_ids)
          and a.status not in ('COMPLETED', 'EXPIRED')
          and a.start_time <= now()
          and a.end_time >= now()
          and be.student_id = (select private.current_profile_id())
      )
    )
  );
