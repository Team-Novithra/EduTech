create or replace function public.get_student_leaderboard()
returns table (
  student_id text,
  student_name text,
  avatar text,
  batch_name text,
  performance_score integer,
  rank bigint,
  is_current_user boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with current_user_profile as (
    select
      (select private.current_profile_id()) as profile_id,
      (select private.current_role()) as role
  ),
  visible_batches as (
    select distinct be.batch_id
    from public.batch_enrollments be
    cross join current_user_profile cu
    where
      (
        cu.role = 'STUDENT'
        and exists (
          select 1
          from public.batch_enrollments own
          where own.batch_id = be.batch_id
            and own.student_id = cu.profile_id
        )
      )
      or (
        cu.role = 'INSTRUCTOR'
        and exists (
          select 1
          from public.batches b
          where b.id = be.batch_id
            and (b.instructor_id = cu.profile_id or b.co_instructor_id = cu.profile_id)
        )
      )
      or cu.role in ('UNIVERSITY_ADMIN', 'COLLEGE', 'DEPARTMENT_COORDINATOR', 'ADMIN')
  ),
  scores as (
    select
      p.id,
      p.name,
      p.avatar,
      pg_catalog.string_agg(distinct b.name, ', ' order by b.name) as batch_names,
      pg_catalog.round(pg_catalog.avg(be.performance_score))::integer as score
    from public.batch_enrollments be
    join visible_batches vb on vb.batch_id = be.batch_id
    join public.profiles p on p.id = be.student_id and p.role = 'STUDENT' and p.status = 'ACTIVE'
    join public.batches b on b.id = be.batch_id
    group by p.id, p.name, p.avatar
  ),
  ranked as (
    select
      scores.*,
      pg_catalog.row_number() over (order by scores.score desc, scores.name asc) as student_rank
    from scores
  )
  select
    ranked.id,
    ranked.name,
    ranked.avatar,
    ranked.batch_names,
    ranked.score,
    ranked.student_rank,
    ranked.id = (select private.current_profile_id())
  from ranked
  order by ranked.student_rank;
$$;

revoke execute on function public.get_student_leaderboard() from public, anon;
grant execute on function public.get_student_leaderboard() to authenticated;
