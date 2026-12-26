create table if not exists public.student_execution_logs (
  id text primary key default gen_random_uuid()::text,
  student_id text not null references public.profiles(id) on delete cascade,
  assessment_id text references public.assessments(id) on delete set null,
  question_id text not null references public.questions(id) on delete cascade,
  batch_id text not null references public.batches(id) on delete cascade,
  language text not null,
  code text not null,
  status text not null check (
    status in ('ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'COMPILATION_ERROR', 'RUNTIME_ERROR', 'PENDING')
  ),
  score integer not null default 0,
  max_score integer not null default 0,
  total_tests integer not null default 0,
  passed_tests integer not null default 0,
  execution_time_ms integer not null default 0,
  memory_used_mb numeric(8,2) not null default 0,
  test_case_results jsonb not null default '[]'::jsonb,
  error_message text,
  executed_at timestamptz not null default now()
);

create index if not exists student_execution_logs_student_idx
  on public.student_execution_logs (student_id, executed_at desc);

create index if not exists student_execution_logs_question_idx
  on public.student_execution_logs (question_id);

grant select, insert on public.student_execution_logs to authenticated;
alter table public.student_execution_logs enable row level security;

drop policy if exists "Students read own execution logs" on public.student_execution_logs;
create policy "Students read own execution logs"
  on public.student_execution_logs for select to authenticated
  using (student_id = (select private.current_profile_id()));

drop policy if exists "Students insert own execution logs" on public.student_execution_logs;
create policy "Students insert own execution logs"
  on public.student_execution_logs for insert to authenticated
  with check (
    student_id = (select private.current_profile_id())
    and exists (
      select 1 from public.questions q
      where q.id = student_execution_logs.question_id
        and q.status = 'PUBLISHED'
    )
    and exists (
      select 1
      from public.batch_enrollments be
      where be.student_id = (select private.current_profile_id())
        and be.batch_id = student_execution_logs.batch_id
    )
    and (
      student_execution_logs.assessment_id is null
      or exists (
        select 1
        from public.assessments a
        where a.id = student_execution_logs.assessment_id
          and student_execution_logs.batch_id = any(a.batch_ids)
          and student_execution_logs.question_id = any(a.question_ids)
          and a.status not in ('COMPLETED', 'EXPIRED')
          and a.start_time <= now()
          and a.end_time >= now()
      )
    )
  );
