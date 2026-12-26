-- ============================================================================
-- EdutechPrototype / CodePulse — Optional Demo Seed for Part 1 Testing
-- Safe & idempotent (uses ON CONFLICT DO NOTHING).
-- Run AFTER 001_instructor_panel_schema.sql in Supabase SQL Editor.
-- ============================================================================

insert into public.profiles (
  id, name, email, role, avatar, designation,
  university_id, university_name, college_id, college_name, college_code,
  department_id, department_name, bio, status
) values
  (
    'usr_inst_01',
    'Dr. Elena Rostova',
    'elena.rostova@eng.codepulse.edu',
    'INSTRUCTOR',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=ElenaRostova',
    'Associate Professor',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_cse',
    'Computer Science & Engineering',
    'Full-stack systems architect & distributed algorithms faculty mentor.',
    'ACTIVE'
  ),
  (
    'usr_inst_02',
    'Prof. David Kim',
    'david.kim@eng.codepulse.edu',
    'INSTRUCTOR',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=DavidKim',
    'Assistant Professor',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_aiml',
    'AI & Machine Learning',
    'ML systems researcher & competitive programming advisor.',
    'ACTIVE'
  ),
  (
    'usr_inst_03',
    'Dr. Ananya Rao',
    'ananya.rao@eng.codepulse.edu',
    'INSTRUCTOR',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AnanyaRao',
    'Senior Faculty',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_cse',
    'Computer Science & Engineering',
    'Algorithms & competitive coding lead instructor.',
    'ACTIVE'
  ),
  (
    'usr_stu_01',
    'Alex Rivera',
    'alex.rivera@student.codepulse.edu',
    'STUDENT',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=AlexRivera',
    'Undergraduate Student',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_cse',
    'Computer Science & Engineering',
    'Pre-final year CSE student focusing on backend & algorithms.',
    'ACTIVE'
  ),
  (
    'usr_stu_02',
    'Priya Sharma',
    'priya.sharma@student.codepulse.edu',
    'STUDENT',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=PriyaSharma',
    'Undergraduate Student',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_cse',
    'Computer Science & Engineering',
    'Full-stack builder & DSA enthusiast.',
    'ACTIVE'
  ),
  (
    'usr_stu_03',
    'Marcus Vance',
    'marcus.vance@student.codepulse.edu',
    'STUDENT',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=MarcusVance',
    'Undergraduate Student',
    'univ_codepulse',
    'CodePulse Technical University',
    'col_eng',
    'CodePulse College of Engineering',
    'CPCE',
    'dept_cse',
    'Computer Science & Engineering',
    'Systems programming & TypeScript developer.',
    'ACTIVE'
  )
on conflict (id) do nothing;

insert into public.batches (
  id, name, code, program_track, academic_term,
  college_id, department_id, department_name,
  instructor_id, co_instructor_id, schedule, topics, description, status, progress, max_capacity
) values
  (
    'batch_fsd_2025_01',
    'Full-Stack Systems Engineering — Cohort A',
    'CSE-FSD-25A',
    'Full-Stack & Cloud Systems',
    'Spring 2025',
    'col_eng',
    'dept_cse',
    'Computer Science & Engineering',
    'usr_inst_01',
    'usr_inst_03',
    'Mon / Wed / Fri · 10:00 AM',
    '["TypeScript", "React", "Distributed APIs", "PostgreSQL"]'::jsonb,
    'Core cohort covering modern TypeScript engineering, relational database modeling, and scalable backend architecture.',
    'ACTIVE',
    68,
    60
  ),
  (
    'batch_dsa_adv_01',
    'Competitive Algorithms & Problem Solving',
    'CSE-DSA-25B',
    'Algorithms & Interview Prep',
    'Spring 2025',
    'col_eng',
    'dept_cse',
    'Computer Science & Engineering',
    'usr_inst_03',
    'usr_inst_01',
    'Tue / Thu · 02:30 PM',
    '["Dynamic Programming", "Graphs", "Segment Trees"]'::jsonb,
    'Advanced algorithmic techniques, complexity proofs, and timed coding interviews.',
    'ACTIVE',
    54,
    50
  ),
  (
    'batch_ml_2025_01',
    'Applied Machine Learning Systems',
    'AIML-SYS-25A',
    'AI & Data Engineering',
    'Spring 2025',
    'col_eng',
    'dept_aiml',
    'AI & Machine Learning',
    'usr_inst_02',
    null,
    'Tue / Thu · 11:00 AM',
    '["PyTorch", "Transformers", "MLOps"]'::jsonb,
    'Assigned exclusively to Prof. David Kim to verify strict instructor isolation.',
    'ACTIVE',
    72,
    45
  )
on conflict (id) do nothing;

insert into public.batch_enrollments (batch_id, student_id, performance_score) values
  ('batch_fsd_2025_01', 'usr_stu_01', 88),
  ('batch_fsd_2025_01', 'usr_stu_02', 94),
  ('batch_dsa_adv_01', 'usr_stu_01', 84),
  ('batch_dsa_adv_01', 'usr_stu_03', 91)
on conflict (batch_id, student_id) do nothing;

insert into public.class_sessions (
  id, batch_id, instructor_id, title, topic, description,
  scheduled_date, scheduled_time, duration_minutes, status
) values
  (
    'cls_demo_01',
    'batch_fsd_2025_01',
    'usr_inst_01',
    'PostgreSQL Indexing & Query Plans Deep Dive',
    'Database Performance',
    'Hands-on walkthrough of EXPLAIN ANALYZE and GIN indexing.',
    current_date,
    '10:00 AM',
    60,
    'SCHEDULED'
  ),
  (
    'cls_demo_02',
    'batch_dsa_adv_01',
    'usr_inst_01',
    'Dynamic Programming on DAGs & Trees',
    'Graph DP',
    'Live coding walkthrough with real-time editor sync.',
    current_date + 1,
    '02:30 PM',
    75,
    'SCHEDULED'
  )
on conflict (id) do nothing;

insert into public.questions (
  id, title, slug, type, topic, difficulty, points, is_challenge, status, description, author_id, author_name
) values
  (
    'q_two_sum_demo',
    'Two Sum — Pair With Target Sum',
    'two-sum-pair-target',
    'CODING',
    'Arrays & Hashing',
    'EASY',
    100,
    false,
    'PUBLISHED',
    'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
    'usr_inst_01',
    'Dr. Elena Rostova'
  )
on conflict (id) do nothing;

insert into public.assessments (
  id, title, description, batch_ids, question_ids, duration_minutes, status, total_points, author_id, author_name
) values
  (
    'asm_demo_01',
    'Mid-Term Systems & Hashing Evaluation',
    'Proctored coding & architecture assessment for Cohort A.',
    array['batch_fsd_2025_01'],
    array['q_two_sum_demo'],
    60,
    'IN_PROGRESS',
    100,
    'usr_inst_01',
    'Dr. Elena Rostova'
  )
on conflict (id) do nothing;

insert into public.assignments (
  id, batch_id, instructor_id, title, description, due_date, total_points, status
) values
  (
    'asg_demo_01',
    'batch_fsd_2025_01',
    'usr_inst_01',
    'Build Rate-Limited REST Cache Service',
    'Implement token-bucket rate limiting with Redis-style eviction.',
    now() + interval '5 days',
    100,
    'ACTIVE'
  )
on conflict (id) do nothing;

insert into public.assignment_submissions (
  id, assignment_id, student_id, status, max_grade, content
) values
  (
    'asub_demo_01',
    'asg_demo_01',
    'usr_stu_01',
    'SUBMITTED',
    100,
    'Implemented sliding-window counter with unit tests.'
  )
on conflict (id) do nothing;

insert into public.submissions (
  id, assessment_id, question_id, student_id, batch_id, language, code, status, score, max_score, total_tests, passed_tests, execution_time_ms, memory_used_mb
) values
  (
    'sub_demo_01',
    'asm_demo_01',
    'q_two_sum_demo',
    'usr_stu_02',
    'batch_fsd_2025_01',
    'typescript',
    'function twoSum(nums: number[], target: number) { const seen = new Map(); for (let i = 0; i < nums.length; i++) { const diff = target - nums[i]; if (seen.has(diff)) return [seen.get(diff), i]; seen.set(nums[i], i); } return []; }',
    'ACCEPTED',
    100,
    100,
    5,
    5,
    14,
    12.40
  )
on conflict (id) do nothing;
