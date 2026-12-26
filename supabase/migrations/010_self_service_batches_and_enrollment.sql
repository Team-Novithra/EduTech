-- ============================================================================
-- EdutechPrototype / CodePulse — Self-Service Batches & Enrollment RPCs
-- Run after 001_instructor_panel_schema.sql in Supabase SQL Editor.
-- Allows:
--   1. Instructors to create their own batches directly from the UI
--   2. Instructors to enroll existing student accounts by email from the UI
--   3. Students to join an active batch using a batch code from the UI
-- ============================================================================

create or replace function public.instructor_create_batch(
  p_name text,
  p_code text,
  p_program_track text default 'Full-Stack & DSA',
  p_academic_term text default '2026',
  p_schedule text default 'Mon / Wed / Fri',
  p_max_capacity integer default 60,
  p_description text default ''
)
returns table (
  id text,
  name text,
  code text,
  program_track text,
  academic_term text,
  schedule text,
  max_capacity integer,
  description text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_profile record;
  v_name text;
  v_code text;
  v_batch_id text;
  v_capacity integer;
begin
  if not ((select private.is_instructor()) or (select private.is_admin_tier())) then
    raise exception 'Only instructors can create batches.';
  end if;

  select p.id, p.college_id, p.department_id, p.department_name
  into v_profile
  from public.profiles p
  where p.auth_user_id = (select auth.uid())
  limit 1;

  if v_profile.id is null then
    raise exception 'Instructor profile not found.';
  end if;

  v_name := trim(coalesce(p_name, ''));
  v_code := upper(trim(coalesce(p_code, '')));
  v_capacity := greatest(1, least(coalesce(p_max_capacity, 60), 1000));

  if length(v_name) < 2 then
    raise exception 'Batch name must be at least 2 characters.';
  end if;
  if length(v_code) < 2 then
    raise exception 'Batch code must be at least 2 characters.';
  end if;

  if exists (
    select 1 from public.batches b
    where upper(trim(b.code)) = v_code
  ) then
    raise exception 'A batch with code "%" already exists.', v_code;
  end if;

  v_batch_id := 'batch_' || replace(gen_random_uuid()::text, '-', '');

  insert into public.batches (
    id, name, code, program_track, academic_term,
    college_id, department_id, department_name,
    instructor_id, schedule, description, status, max_capacity
  ) values (
    v_batch_id,
    v_name,
    v_code,
    coalesce(nullif(trim(p_program_track), ''), 'Full-Stack & DSA'),
    coalesce(nullif(trim(p_academic_term), ''), '2026'),
    coalesce(v_profile.college_id, 'col_eng'),
    coalesce(v_profile.department_id, 'dept_cse'),
    coalesce(v_profile.department_name, 'Computer Science & Engineering'),
    v_profile.id,
    coalesce(nullif(trim(p_schedule), ''), 'Mon / Wed / Fri'),
    trim(coalesce(p_description, '')),
    'ACTIVE',
    v_capacity
  );

  return query
  select
    b.id,
    b.name,
    b.code,
    b.program_track,
    b.academic_term,
    b.schedule,
    b.max_capacity,
    b.description,
    b.status
  from public.batches b
  where b.id = v_batch_id;
end;
$$;

create or replace function public.instructor_enroll_student_by_email(
  p_batch_id text,
  p_student_email text
)
returns table (
  student_id text,
  student_name text,
  student_email text,
  batch_id text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_email text;
  v_student record;
  v_batch record;
  v_enrolled_count integer;
begin
  if not ((select private.is_admin_tier()) or (select private.is_instructor_for_batch(p_batch_id))) then
    raise exception 'Only an assigned instructor can enroll students into this batch.';
  end if;

  select b.id, b.max_capacity
  into v_batch
  from public.batches b
  where b.id = p_batch_id
  limit 1;

  if v_batch.id is null then
    raise exception 'Batch not found.';
  end if;

  v_email := lower(trim(coalesce(p_student_email, '')));
  if v_email = '' then
    raise exception 'Enter a student email address.';
  end if;

  select p.id, p.name, p.email, p.role
  into v_student
  from public.profiles p
  where lower(p.email) = v_email
  limit 1;

  if v_student.id is null then
    raise exception 'No account found for "%". Ask the student to create an account first, or share the batch code with them.', v_email;
  end if;

  if v_student.role <> 'STUDENT' then
    raise exception 'Account "%" is registered as %, not STUDENT.', v_email, v_student.role;
  end if;

  if not exists (
    select 1 from public.batch_enrollments be
    where be.batch_id = v_batch.id and be.student_id = v_student.id
  ) then
    select count(*)::integer into v_enrolled_count
    from public.batch_enrollments be
    where be.batch_id = v_batch.id;

    if v_enrolled_count >= coalesce(v_batch.max_capacity, 60) then
      raise exception 'This batch has reached its maximum capacity (%).', v_batch.max_capacity;
    end if;

    insert into public.batch_enrollments (batch_id, student_id, performance_score)
    values (v_batch.id, v_student.id, 0)
    on conflict (batch_id, student_id) do nothing;
  end if;

  return query
  select v_student.id, v_student.name, v_student.email, v_batch.id;
end;
$$;

create or replace function public.student_join_batch_by_code(
  p_batch_code text
)
returns table (
  batch_id text,
  batch_name text,
  batch_code text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_profile_id text;
  v_role text;
  v_code text;
  v_batch record;
  v_enrolled_count integer;
begin
  v_profile_id := (select private.current_profile_id());
  v_role := (select private.current_role());

  if v_profile_id is null or v_role <> 'STUDENT' then
    raise exception 'Only signed-in student accounts can join a batch with a code.';
  end if;

  v_code := upper(trim(coalesce(p_batch_code, '')));
  if v_code = '' then
    raise exception 'Enter a batch code.';
  end if;

  select b.id, b.name, b.code, b.max_capacity
  into v_batch
  from public.batches b
  where upper(trim(b.code)) = v_code
    and b.status in ('ACTIVE', 'UPCOMING')
  limit 1;

  if v_batch.id is null then
    raise exception 'Invalid or inactive batch code "%". Double-check the code with your instructor.', v_code;
  end if;

  if not exists (
    select 1 from public.batch_enrollments be
    where be.batch_id = v_batch.id and be.student_id = v_profile_id
  ) then
    select count(*)::integer into v_enrolled_count
    from public.batch_enrollments be
    where be.batch_id = v_batch.id;

    if v_enrolled_count >= coalesce(v_batch.max_capacity, 60) then
      raise exception 'Batch "%" is already at maximum capacity.', v_batch.code;
    end if;

    insert into public.batch_enrollments (batch_id, student_id, performance_score)
    values (v_batch.id, v_profile_id, 0)
    on conflict (batch_id, student_id) do nothing;
  end if;

  return query
  select v_batch.id, v_batch.name, v_batch.code;
end;
$$;

revoke execute on function public.instructor_create_batch(text, text, text, text, text, integer, text) from public, anon;
grant execute on function public.instructor_create_batch(text, text, text, text, text, integer, text) to authenticated;

revoke execute on function public.instructor_enroll_student_by_email(text, text) from public, anon;
grant execute on function public.instructor_enroll_student_by_email(text, text) to authenticated;

revoke execute on function public.student_join_batch_by_code(text) from public, anon;
grant execute on function public.student_join_batch_by_code(text) to authenticated;
