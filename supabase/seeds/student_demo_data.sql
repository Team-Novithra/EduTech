-- Demo student data for the student portal.
-- Run after migrations 001_instructor_panel_schema.sql and 003_student_experience.sql.
-- Demo accounts:
-- alex.rivera@student.codepulse.edu
-- priya.sharma@student.codepulse.edu
-- marcus.vance@student.codepulse.edu

begin;

insert into public.profiles (
  id, name, email, role, avatar, designation,
  university_id, university_name, college_id, college_name, college_code,
  department_id, department_name, bio, status, auth_user_id
) values (
  coalesce(
    (select id from public.profiles where email = 'alex.rivera@student.codepulse.edu' limit 1),
    'usr_stu_01'
  ),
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
  'Demo learner profile for validating the student portal.',
  'ACTIVE',
  (select id from auth.users where lower(email) = 'alex.rivera@student.codepulse.edu' limit 1)
)
on conflict (id) do update set
  name = excluded.name,
  avatar = excluded.avatar,
  auth_user_id = coalesce(public.profiles.auth_user_id, excluded.auth_user_id),
  updated_at = now();

insert into public.profiles (
  id, name, email, role, avatar, designation,
  university_id, university_name, college_id, college_name, college_code,
  department_id, department_name, bio, status, auth_user_id
) values (
  coalesce(
    (select id from public.profiles where email = 'priya.sharma@student.codepulse.edu' limit 1),
    'usr_stu_02'
  ),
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
  'Demo learner focused on full-stack development and problem solving.',
  'ACTIVE',
  (select id from auth.users where lower(email) = 'priya.sharma@student.codepulse.edu' limit 1)
)
on conflict (id) do update set
  name = excluded.name,
  avatar = excluded.avatar,
  auth_user_id = coalesce(public.profiles.auth_user_id, excluded.auth_user_id),
  updated_at = now();

insert into public.profiles (
  id, name, email, role, avatar, designation,
  university_id, university_name, college_id, college_name, college_code,
  department_id, department_name, bio, status, auth_user_id
) values (
  coalesce(
    (select id from public.profiles where email = 'marcus.vance@student.codepulse.edu' limit 1),
    'usr_stu_03'
  ),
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
  'Demo learner focused on systems programming and algorithms.',
  'ACTIVE',
  (select id from auth.users where lower(email) = 'marcus.vance@student.codepulse.edu' limit 1)
)
on conflict (id) do update set
  name = excluded.name,
  avatar = excluded.avatar,
  auth_user_id = coalesce(public.profiles.auth_user_id, excluded.auth_user_id),
  updated_at = now();

create temporary table if not exists student_demo_context (
  email text primary key,
  student_id text not null
) on commit drop;
truncate table pg_temp.student_demo_context;
insert into pg_temp.student_demo_context (email, student_id)
select email, id
from public.profiles
where email in (
  'alex.rivera@student.codepulse.edu',
  'priya.sharma@student.codepulse.edu',
  'marcus.vance@student.codepulse.edu'
);

insert into public.profiles (
  id, name, email, role, avatar, designation,
  university_id, university_name, college_id, college_name, college_code,
  department_id, department_name, status
) values (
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
  'ACTIVE'
)
on conflict (id) do nothing;

insert into public.batches (
  id, name, code, program_track, academic_term,
  college_id, department_id, department_name, instructor_id,
  schedule, topics, description, status, progress, max_capacity,
  start_date, end_date
) values (
  'batch_fsd_2025_01',
  'Full-Stack Systems Engineering — Cohort A',
  'CSE-FSD-25A',
  'Full-Stack & Cloud Systems',
  'Academic Year 2025–2026',
  'col_eng',
  'dept_cse',
  'Computer Science & Engineering',
  'usr_inst_01',
  'Mon / Wed / Fri',
  '["TypeScript", "Algorithms", "PostgreSQL"]'::jsonb,
  'Demo cohort for student portal data.',
  'ACTIVE',
  42,
  60,
  current_date - 30,
  current_date + 150
)
on conflict (id) do update set
  name = excluded.name,
  status = excluded.status,
  end_date = excluded.end_date;

insert into public.batch_enrollments (batch_id, student_id, performance_score)
select
  'batch_fsd_2025_01',
  student_id,
  case email
    when 'alex.rivera@student.codepulse.edu' then 78
    when 'priya.sharma@student.codepulse.edu' then 87
    when 'marcus.vance@student.codepulse.edu' then 96
  end
from pg_temp.student_demo_context
on conflict (batch_id, student_id) do update
set performance_score = excluded.performance_score;

insert into public.questions (
  id, title, slug, type, topic, difficulty, languages, points,
  status, description, examples, constraints, starter_code, author_id, author_name
) values
(
  'q_student_demo_two_sum',
  'Two Sum',
  'student-demo-two-sum',
  'CODING',
  'Arrays & Hashing',
  'EASY',
  '["typescript", "javascript", "python", "java", "cpp"]'::jsonb,
  100,
  'PUBLISHED',
  'Given an integer array and a target, return the indices of two values that add up to the target.',
  '[{"input":"nums = [2,7,11,15], target = 9","output":"[0,1]"}]'::jsonb,
  '["There is exactly one valid answer.", "You may not use the same element twice."]'::jsonb,
  '{"typescript":"function twoSum(nums: number[], target: number): number[] {\n  // Write your solution\n  return [];\n}","javascript":"function twoSum(nums, target) {\n  // Write your solution\n  return [];\n}","python":"def two_sum(nums, target):\n    # Write your solution\n    return []","java":"class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    return new int[]{};\n  }\n}","cpp":"vector<int> twoSum(vector<int>& nums, int target) {\n  return {};\n}"}'::jsonb,
  'usr_inst_01',
  'Dr. Elena Rostova'
),
(
  'q_student_demo_palindrome',
  'Valid Palindrome',
  'student-demo-valid-palindrome',
  'CODING',
  'Strings',
  'EASY',
  '["typescript", "javascript", "python", "java", "cpp"]'::jsonb,
  100,
  'PUBLISHED',
  'Return true when a string is a palindrome after removing non-alphanumeric characters and ignoring case.',
  '[{"input":"s = \"A man, a plan, a canal: Panama\"","output":"true"}]'::jsonb,
  '["The input may contain punctuation and spaces."]'::jsonb,
  '{"typescript":"function isPalindrome(s: string): boolean {\n  // Write your solution\n  return false;\n}","javascript":"function isPalindrome(s) {\n  // Write your solution\n  return false;\n}","python":"def is_palindrome(s):\n    # Write your solution\n    return False","java":"class Solution {\n  public boolean isPalindrome(String s) {\n    return false;\n  }\n}","cpp":"bool isPalindrome(string s) {\n  return false;\n}"}'::jsonb,
  'usr_inst_01',
  'Dr. Elena Rostova'
),
(
  'q_student_demo_binary_search',
  'Binary Search',
  'student-demo-binary-search',
  'CODING',
  'Binary Search',
  'MEDIUM',
  '["typescript", "javascript", "python", "java", "cpp"]'::jsonb,
  100,
  'PUBLISHED',
  'Given a sorted array of distinct integers, return the index of the target or -1 if it is not present.',
  '[{"input":"nums = [-1,0,3,5,9,12], target = 9","output":"4"}]'::jsonb,
  '["The algorithm should run in O(log n) time."]'::jsonb,
  '{"typescript":"function search(nums: number[], target: number): number {\n  // Write your solution\n  return -1;\n}","javascript":"function search(nums, target) {\n  // Write your solution\n  return -1;\n}","python":"def search(nums, target):\n    # Write your solution\n    return -1","java":"class Solution {\n  public int search(int[] nums, int target) {\n    return -1;\n  }\n}","cpp":"int search(vector<int>& nums, int target) {\n  return -1;\n}"}'::jsonb,
  'usr_inst_01',
  'Dr. Elena Rostova'
)
on conflict (id) do update set
  title = excluded.title,
  topic = excluded.topic,
  status = excluded.status,
  description = excluded.description,
  examples = excluded.examples,
  constraints = excluded.constraints,
  starter_code = excluded.starter_code;

insert into public.question_test_cases (
  id, question_id, input, expected_output, is_hidden, sort_order
) values
  ('tc_student_two_sum_01', 'q_student_demo_two_sum', 'nums = [2,7,11,15], target = 9', '[0,1]', false, 1),
  ('tc_student_two_sum_02', 'q_student_demo_two_sum', 'nums = [3,2,4], target = 6', '[1,2]', true, 2),
  ('tc_student_palindrome_01', 'q_student_demo_palindrome', 's = "race a car"', 'false', false, 1),
  ('tc_student_palindrome_02', 'q_student_demo_palindrome', 's = "A man, a plan, a canal: Panama"', 'true', true, 2),
  ('tc_student_binary_search_01', 'q_student_demo_binary_search', 'nums = [-1,0,3,5,9,12], target = 9', '4', false, 1),
  ('tc_student_binary_search_02', 'q_student_demo_binary_search', 'nums = [-1,0,3,5,9,12], target = 2', '-1', true, 2)
on conflict (id) do update set
  input = excluded.input,
  expected_output = excluded.expected_output,
  is_hidden = excluded.is_hidden,
  sort_order = excluded.sort_order;

insert into public.assessments (
  id, title, description, batch_ids, question_ids, duration_minutes,
  max_attempts, start_time, end_time, status, total_points, pass_percentage,
  settings, author_id, author_name
) values (
  'asm_student_demo',
  'Algorithms Skills Check',
  'A short practice assessment covering arrays, strings, and binary search.',
  array['batch_fsd_2025_01'],
  array['q_student_demo_two_sum', 'q_student_demo_palindrome', 'q_student_demo_binary_search'],
  45,
  3,
  now() - interval '1 day',
  now() + interval '30 days',
  'IN_PROGRESS',
  300,
  60,
  '{"shuffleQuestions":false,"shuffleOptions":false,"negativeMarking":false,"sectionTiming":false,"allowedLanguages":["typescript","javascript","python","java","cpp"],"proctoring":{"enableWebcam":false,"fullscreenRequired":false,"tabSwitchLimit":3,"blockCopyPaste":false,"trackAudio":false}}'::jsonb,
  'usr_inst_01',
  'Dr. Elena Rostova'
)
on conflict (id) do update set
  question_ids = excluded.question_ids,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  status = excluded.status,
  settings = excluded.settings;

insert into public.assignments (
  id, batch_id, instructor_id, title, description, due_date, total_points, status, tags
) values
(
  'asg_student_demo_open',
  'batch_fsd_2025_01',
  'usr_inst_01',
  'Build a Rate-Limited REST Cache',
  'Implement a token-bucket rate limiter and include a short explanation of your approach.',
  now() + interval '7 days',
  100,
  'ACTIVE',
  '["Backend", "Algorithms"]'::jsonb
),
(
  'asg_student_demo_closed',
  'batch_fsd_2025_01',
  'usr_inst_01',
  'Analyze Binary Search Complexity',
  'Explain the time and space complexity of iterative binary search.',
  now() - interval '3 days',
  50,
  'CLOSED',
  '["Algorithms"]'::jsonb
)
on conflict (id) do update set
  title = excluded.title,
  due_date = excluded.due_date,
  status = excluded.status,
  tags = excluded.tags;

insert into public.assignment_submissions (
  id, assignment_id, student_id, status, grade, max_grade, feedback, content, submitted_at
) values (
  'asub_student_demo_graded',
  'asg_student_demo_closed',
  (select student_id from pg_temp.student_demo_context where email = 'alex.rivera@student.codepulse.edu'),
  'GRADED',
  44,
  50,
  'Clear explanation and correct complexity analysis.',
  'Iterative binary search runs in O(log n) time and O(1) extra space.',
  now() - interval '4 days'
)
on conflict (assignment_id, student_id) do update set
  status = excluded.status,
  grade = excluded.grade,
  max_grade = excluded.max_grade,
  feedback = excluded.feedback,
  content = excluded.content,
  submitted_at = excluded.submitted_at;

insert into public.assignment_submissions (
  id, assignment_id, student_id, status, grade, max_grade, feedback, content, submitted_at
) values
(
  'asub_student_demo_priya',
  'asg_student_demo_closed',
  (select student_id from pg_temp.student_demo_context where email = 'priya.sharma@student.codepulse.edu'),
  'GRADED',
  47,
  50,
  'Accurate explanation with a clear complexity comparison.',
  'Binary search takes O(log n) time because each iteration halves the search interval, and O(1) extra space iteratively.',
  now() - interval '3 days'
),
(
  'asub_student_demo_marcus',
  'asg_student_demo_closed',
  (select student_id from pg_temp.student_demo_context where email = 'marcus.vance@student.codepulse.edu'),
  'GRADED',
  49,
  50,
  'Excellent analysis and discussion of the loop invariant.',
  'The search interval is halved each iteration, giving O(log n) time. The iterative implementation uses O(1) extra space.',
  now() - interval '2 days'
)
on conflict (assignment_id, student_id) do update set
  status = excluded.status,
  grade = excluded.grade,
  max_grade = excluded.max_grade,
  feedback = excluded.feedback,
  content = excluded.content,
  submitted_at = excluded.submitted_at;

insert into public.submissions (
  id, assessment_id, question_id, student_id, batch_id, language, code, status,
  score, max_score, total_tests, passed_tests, execution_time_ms, memory_used_mb, submitted_at
) values
(
  'sub_student_demo_two_sum',
  'asm_student_demo',
  'q_student_demo_two_sum',
  (select student_id from pg_temp.student_demo_context where email = 'alex.rivera@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function twoSum(nums: number[], target: number): number[] { const seen = new Map<number, number>(); for (let i = 0; i < nums.length; i++) { const other = target - nums[i]; if (seen.has(other)) return [seen.get(other)!, i]; seen.set(nums[i], i); } return []; }',
  'ACCEPTED',
  100,
  100,
  2,
  2,
  14,
  12.4,
  now() - interval '6 days'
),
(
  'sub_student_demo_palindrome',
  'asm_student_demo',
  'q_student_demo_palindrome',
  (select student_id from pg_temp.student_demo_context where email = 'alex.rivera@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function isPalindrome(s: string): boolean { const value = s.toLowerCase().replace(/[^a-z0-9]/g, ""); return value === value.split("").reverse().join(""); }',
  'ACCEPTED',
  100,
  100,
  2,
  2,
  21,
  13.1,
  now() - interval '3 days'
),
(
  'sub_student_demo_binary_search',
  'asm_student_demo',
  'q_student_demo_binary_search',
  (select student_id from pg_temp.student_demo_context where email = 'alex.rivera@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function search(nums: number[], target: number): number { let left = 0, right = nums.length - 1; while (left <= right) { const mid = Math.floor((left + right) / 2); if (nums[mid] === target) return mid; if (nums[mid] < target) left = mid + 1; else right = mid - 1; } return -1; }',
  'ACCEPTED',
  100,
  100,
  2,
  2,
  9,
  12.8,
  now() - interval '1 day'
),
(
  'sub_student_demo_priya_two_sum',
  'asm_student_demo',
  'q_student_demo_two_sum',
  (select student_id from pg_temp.student_demo_context where email = 'priya.sharma@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function twoSum(nums: number[], target: number): number[] { const indexes = new Map<number, number>(); for (let i = 0; i < nums.length; i++) { const match = indexes.get(target - nums[i]); if (match !== undefined) return [match, i]; indexes.set(nums[i], i); } return []; }',
  'ACCEPTED',
  90,
  100,
  2,
  2,
  18,
  14.2,
  now() - interval '5 days'
),
(
  'sub_student_demo_priya_palindrome',
  'asm_student_demo',
  'q_student_demo_palindrome',
  (select student_id from pg_temp.student_demo_context where email = 'priya.sharma@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function isPalindrome(s: string): boolean { const clean = s.toLowerCase().replace(/[^a-z0-9]/g, ""); return clean === [...clean].reverse().join(""); }',
  'ACCEPTED',
  87,
  100,
  2,
  2,
  24,
  15.1,
  now() - interval '2 days'
),
(
  'sub_student_demo_priya_binary_search',
  'asm_student_demo',
  'q_student_demo_binary_search',
  (select student_id from pg_temp.student_demo_context where email = 'priya.sharma@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function search(nums: number[], target: number): number { let low = 0, high = nums.length - 1; while (low <= high) { const mid = low + Math.floor((high - low) / 2); if (nums[mid] === target) return mid; if (nums[mid] < target) low = mid + 1; else high = mid - 1; } return -1; }',
  'ACCEPTED',
  94,
  100,
  2,
  2,
  12,
  13.8,
  now() - interval '1 day'
),
(
  'sub_student_demo_marcus_two_sum',
  'asm_student_demo',
  'q_student_demo_two_sum',
  (select student_id from pg_temp.student_demo_context where email = 'marcus.vance@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function twoSum(nums: number[], target: number): number[] { const positions = new Map<number, number>(); for (let i = 0; i < nums.length; i++) { const j = positions.get(target - nums[i]); if (j !== undefined) return [j, i]; positions.set(nums[i], i); } return []; }',
  'ACCEPTED',
  98,
  100,
  2,
  2,
  11,
  11.6,
  now() - interval '4 days'
),
(
  'sub_student_demo_marcus_palindrome',
  'asm_student_demo',
  'q_student_demo_palindrome',
  (select student_id from pg_temp.student_demo_context where email = 'marcus.vance@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function isPalindrome(s: string): boolean { let left = 0, right = s.length - 1; while (left < right) { while (left < right && !/[a-z0-9]/i.test(s[left])) left++; while (left < right && !/[a-z0-9]/i.test(s[right])) right--; if (s[left].toLowerCase() !== s[right].toLowerCase()) return false; left++; right--; } return true; }',
  'ACCEPTED',
  93,
  100,
  2,
  2,
  16,
  12.3,
  now() - interval '2 days'
),
(
  'sub_student_demo_marcus_binary_search',
  'asm_student_demo',
  'q_student_demo_binary_search',
  (select student_id from pg_temp.student_demo_context where email = 'marcus.vance@student.codepulse.edu'),
  'batch_fsd_2025_01',
  'typescript',
  'function search(nums: number[], target: number): number { let left = 0, right = nums.length - 1; while (left <= right) { const middle = Math.floor((left + right) / 2); if (nums[middle] === target) return middle; if (nums[middle] < target) left = middle + 1; else right = middle - 1; } return -1; }',
  'ACCEPTED',
  99,
  100,
  2,
  2,
  8,
  10.9,
  now() - interval '1 day'
)
on conflict (id) do update set
  code = excluded.code,
  status = excluded.status,
  score = excluded.score,
  max_score = excluded.max_score,
  total_tests = excluded.total_tests,
  passed_tests = excluded.passed_tests,
  execution_time_ms = excluded.execution_time_ms,
  memory_used_mb = excluded.memory_used_mb,
  submitted_at = excluded.submitted_at;

insert into public.announcements (
  id, author_id, author_name, batch_ids, title, message, status, publish_at
) values (
  'announcement_student_demo_welcome',
  'usr_inst_01',
  'Dr. Elena Rostova',
  array['batch_fsd_2025_01'],
  'Welcome to the Algorithms Skills Check',
  'Your practice assessment and the new assignments are now available in the student portal.',
  'PUBLISHED',
  now()
)
on conflict (id) do update set
  title = excluded.title,
  message = excluded.message,
  status = excluded.status,
  publish_at = excluded.publish_at;

insert into public.student_preferences (
  user_id, preferred_language, autocomplete_enabled,
  bracket_guides_enabled, success_sound_enabled
) select student_id, 'typescript', true, true, false
from pg_temp.student_demo_context
on conflict (user_id) do update set
  preferred_language = excluded.preferred_language,
  autocomplete_enabled = excluded.autocomplete_enabled,
  bracket_guides_enabled = excluded.bracket_guides_enabled,
  success_sound_enabled = excluded.success_sound_enabled,
  updated_at = now();

select 'profiles' as table_name, count(*) as seeded_rows
from public.profiles
where email in (
  'alex.rivera@student.codepulse.edu',
  'priya.sharma@student.codepulse.edu',
  'marcus.vance@student.codepulse.edu'
)
union all
select 'enrollments', count(*) from public.batch_enrollments where student_id in (select student_id from pg_temp.student_demo_context)
union all
select 'assessments', count(*) from public.assessments where id = 'asm_student_demo'
union all
select 'questions', count(*) from public.questions where id like 'q_student_demo_%'
union all
select 'submissions', count(*) from public.submissions where student_id in (select student_id from pg_temp.student_demo_context)
union all
select 'assignments', count(*) from public.assignments where id like 'asg_student_demo_%';

select
  p.name as student_name,
  be.performance_score,
  pg_catalog.rank() over (order by be.performance_score desc) as seed_rank
from public.batch_enrollments be
join public.profiles p on p.id = be.student_id
where be.batch_id = 'batch_fsd_2025_01'
  and be.student_id in (select student_id from pg_temp.student_demo_context)
order by seed_rank;

commit;
