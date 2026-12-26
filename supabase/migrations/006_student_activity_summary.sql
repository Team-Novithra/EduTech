create or replace function public.get_student_activity_summary()
returns table (
  current_streak integer,
  active_days integer,
  xp bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive current_profile as (
    select (select private.current_profile_id()) as student_id
  ),
  today as (
    select pg_catalog.timezone('UTC', now())::date as activity_date
  ),
  activity_dates as (
    select pg_catalog.timezone('UTC', s.submitted_at)::date as activity_date
    from public.submissions s
    cross join current_profile cp
    cross join today
    where s.student_id = cp.student_id
      and pg_catalog.timezone('UTC', s.submitted_at)::date <= today.activity_date

    union

    select pg_catalog.timezone('UTC', e.executed_at)::date
    from public.student_execution_logs e
    cross join current_profile cp
    cross join today
    where e.student_id = cp.student_id
      and pg_catalog.timezone('UTC', e.executed_at)::date <= today.activity_date
  ),
  latest_activity as (
    select pg_catalog.max(activity_date) as activity_date
    from activity_dates
  ),
  streak_dates(activity_date) as (
    select latest_activity.activity_date
    from latest_activity
    cross join today
    where latest_activity.activity_date >= today.activity_date - 1

    union all

    select streak_dates.activity_date - 1
    from streak_dates
    where exists (
      select 1
      from activity_dates
      where activity_dates.activity_date = streak_dates.activity_date - 1
    )
  ),
  best_accepted_score_by_question as (
    select distinct on (s.question_id)
      s.question_id,
      case when s.score < 0 then 0 else s.score end as xp
    from public.submissions s
    cross join current_profile cp
    where s.student_id = cp.student_id
      and s.status = 'ACCEPTED'
    order by s.question_id, s.score desc, s.submitted_at desc
  )
  select
    (select pg_catalog.count(*)::integer from streak_dates),
    (select pg_catalog.count(*)::integer from activity_dates),
    (
      select coalesce(pg_catalog.sum(best.xp), 0)::bigint
      from best_accepted_score_by_question best
    );
$$;

revoke execute on function public.get_student_activity_summary() from public, anon;
grant execute on function public.get_student_activity_summary() to authenticated;
