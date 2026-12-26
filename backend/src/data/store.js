const questions = [
  {
    id: 'q_001',
    title: 'Two Sum',
    slug: 'two-sum',
    type: 'CODING',
    topic: 'Arrays',
    subtopic: 'Hash Table',
    difficulty: 'EASY',
    languages: ['javascript', 'typescript', 'python', 'cpp', 'java'],
    points: 100,
    status: 'PUBLISHED',
    description: 'Given an array of integers nums and an integer target, return indices of the two numbers that add up to target.',
    examples: [{ input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'nums[0] + nums[1] equals 9.' }],
    constraints: ['2 <= nums.length <= 10^4', '-10^9 <= nums[i], target <= 10^9'],
    testCases: [
      { id: 'tc_001', input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
      { id: 'tc_002', input: '[3,2,4]\n6', expectedOutput: '[1,2]', isHidden: false },
      { id: 'tc_003', input: '[3,3]\n6', expectedOutput: '[0,1]', isHidden: true },
    ],
    starterCode: {
      javascript: 'function solution(nums, target) {\n  // write your solution\n}',
      typescript: 'function solution(nums: number[], target: number): number[] {\n  // write your solution\n  return [];\n}',
      python: 'def solution(nums, target):\n    pass',
      cpp: 'vector<int> solution(vector<int> nums, int target) {\n  return {};\n}',
      java: 'class Solution {\n  public int[] solution(int[] nums, int target) {\n    return new int[] {};\n  }\n}',
    },
    acceptanceRate: 82,
    submissionsCount: 0,
    authorName: 'Dr. Elena Rostova',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'q_002',
    title: 'Valid Parentheses',
    slug: 'valid-parentheses',
    type: 'CODING',
    topic: 'Stacks',
    difficulty: 'EASY',
    languages: ['javascript', 'python', 'cpp', 'java'],
    points: 100,
    status: 'PUBLISHED',
    description: 'Given a string containing only brackets, determine whether the brackets are correctly closed and ordered.',
    examples: [{ input: 's = "()"', output: 'true' }],
    constraints: ['1 <= s.length <= 10^4', 's consists only of bracket characters'],
    testCases: [
      { id: 'tc_004', input: '()', expectedOutput: 'true', isHidden: false },
      { id: 'tc_005', input: '()[]{}', expectedOutput: 'true', isHidden: false },
      { id: 'tc_006', input: '(]', expectedOutput: 'false', isHidden: true },
    ],
    starterCode: {
      javascript: 'function solution(s) {\n  // write your solution\n}',
      python: 'def solution(s):\n    pass',
      cpp: 'bool solution(string s) {\n  return false;\n}',
      java: 'class Solution {\n  public boolean solution(String s) {\n    return false;\n  }\n}',
    },
    acceptanceRate: 76,
    submissionsCount: 0,
    authorName: 'Dr. Elena Rostova',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'q_003',
    title: 'Longest Common Subsequence',
    slug: 'longest-common-subsequence',
    type: 'CODING',
    topic: 'Dynamic Programming',
    difficulty: 'MEDIUM',
    languages: ['javascript', 'python', 'java'],
    points: 180,
    status: 'PUBLISHED',
    description: 'Find the length of the longest subsequence common to two strings.',
    examples: [{ input: 'text1 = "abcde", text2 = "ace"', output: '3' }],
    constraints: ['1 <= text1.length, text2.length <= 1000'],
    testCases: [
      { id: 'tc_007', input: 'abcde\nace', expectedOutput: '3', isHidden: false },
      { id: 'tc_008', input: 'abc\nabc', expectedOutput: '3', isHidden: false },
    ],
    starterCode: {
      javascript: 'function solution(text1, text2) {\n  return 0;\n}',
      python: 'def solution(text1, text2):\n    return 0',
      java: 'class Solution {\n  public int solution(String text1, String text2) {\n    return 0;\n  }\n}',
    },
    acceptanceRate: 58,
    submissionsCount: 0,
    authorName: 'Prof. Marcus Chen',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const submissions = [
  {
    id: 'sub_001',
    studentId: 'student_001',
    questionId: 'q_001',
    questionTitle: 'Two Sum',
    assessmentId: null,
    status: 'ACCEPTED',
    language: 'javascript',
    sourceCode: 'function solution(nums, target) { /* submitted */ }',
    testsPassed: 3,
    totalTests: 3,
    score: 100,
    runtimeMs: 42,
    memoryMb: 38,
    submittedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'sub_002',
    studentId: 'student_001',
    questionId: 'q_002',
    questionTitle: 'Valid Parentheses',
    assessmentId: null,
    status: 'WRONG_ANSWER',
    language: 'python',
    sourceCode: 'def solution(s):\n    return False',
    testsPassed: 1,
    totalTests: 3,
    score: 33,
    runtimeMs: 55,
    memoryMb: 34,
    submittedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function listQuestions(filters = {}) {
  let result = clone(questions);
  if (filters.status && filters.status !== 'ALL') result = result.filter((item) => item.status === filters.status);
  if (filters.topic && filters.topic !== 'ALL') result = result.filter((item) => item.topic.toLowerCase() === String(filters.topic).toLowerCase());
  if (filters.difficulty && filters.difficulty !== 'ALL') result = result.filter((item) => item.difficulty === filters.difficulty);
  if (filters.search) {
    const query = String(filters.search).toLowerCase();
    result = result.filter((item) => `${item.title} ${item.topic} ${item.description}`.toLowerCase().includes(query));
  }
  return result;
}

function getQuestion(id) {
  const question = questions.find((item) => item.id === id || item.slug === id);
  return question ? clone(question) : null;
}

function createQuestion(data) {
  const now = new Date().toISOString();
  const title = data.title || 'Untitled Problem';
  const id = `q_${Date.now()}`;
  const question = {
    id,
    title,
    slug: data.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    type: data.type || 'CODING',
    topic: data.topic || 'General Algorithms',
    subtopic: data.subtopic,
    difficulty: data.difficulty || 'MEDIUM',
    languages: data.languages || Object.keys(data.starterCode || {}),
    points: data.points || 100,
    status: data.status || 'PUBLISHED',
    description: data.description || 'Provide problem description here.',
    examples: data.examples || [],
    constraints: data.constraints || [],
    testCases: data.testCases || [],
    starterCode: data.starterCode || {},
    acceptanceRate: 0,
    submissionsCount: 0,
    authorName: data.authorName || 'Dr. Elena Rostova',
    createdAt: now,
    updatedAt: now,
  };
  questions.unshift(question);
  return clone(question);
}

function updateQuestion(id, updates) {
  const index = questions.findIndex((item) => item.id === id || item.slug === id);
  if (index === -1) return undefined;
  questions[index] = { ...questions[index], ...updates, updatedAt: new Date().toISOString() };
  return clone(questions[index]);
}

function deleteQuestion(id) {
  const index = questions.findIndex((item) => item.id === id || item.slug === id);
  if (index === -1) return false;
  questions.splice(index, 1);
  return true;
}

function listSubmissions(filters = {}) {
  let result = clone(submissions);
  if (filters.studentId) result = result.filter((item) => item.studentId === filters.studentId);
  if (filters.questionId) result = result.filter((item) => item.questionId === filters.questionId);
  if (filters.assessmentId) result = result.filter((item) => item.assessmentId === filters.assessmentId);
  if (filters.status && filters.status !== 'ALL') result = result.filter((item) => item.status === filters.status);
  return result.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
}

function getSubmission(id) {
  return clone(submissions.find((item) => item.id === id));
}

function createSubmission(data) {
  const question = questions.find((item) => item.id === data.questionId || item.slug === data.questionId);
  const totalTests = data.totalTests ?? question?.testCases?.length ?? 0;
  const testsPassed = data.testsPassed ?? (data.status === 'ACCEPTED' ? totalTests : 0);
  const score = data.score ?? (totalTests ? Math.round((testsPassed / totalTests) * 100) : 0);
  const status = data.status || (testsPassed === totalTests && totalTests > 0 ? 'ACCEPTED' : 'WRONG_ANSWER');
  const submission = {
    id: `sub_${Date.now()}`,
    studentId: data.studentId || 'student_001',
    questionId: question?.id || data.questionId,
    questionTitle: question?.title || data.questionTitle || 'Unknown Problem',
    assessmentId: data.assessmentId || null,
    status,
    language: data.language || 'javascript',
    sourceCode: data.sourceCode || '',
    testsPassed,
    totalTests,
    score,
    runtimeMs: data.runtimeMs ?? null,
    memoryMb: data.memoryMb ?? null,
    submittedAt: new Date().toISOString(),
  };
  submissions.unshift(submission);
  if (question) question.submissionsCount += 1;
  return clone(submission);
}

function getStudentDashboard(studentId = 'student_001') {
  const studentSubmissions = submissions.filter((item) => item.studentId === studentId);
  const accepted = studentSubmissions.filter((item) => item.status === 'ACCEPTED');
  const solvedIds = new Set(accepted.map((item) => item.questionId));
  return {
    studentId,
    stats: {
      problemsSolved: solvedIds.size,
      submissions: studentSubmissions.length,
      acceptedSubmissions: accepted.length,
      acceptanceRate: studentSubmissions.length
        ? Math.round((accepted.length / studentSubmissions.length) * 100)
        : 0,
      availableProblems: questions.filter((item) => item.status === 'PUBLISHED').length,
    },
    recentSubmissions: clone(studentSubmissions.slice(0, 5)),
  };
}

module.exports = {
  clone,
  createQuestion,
  createSubmission,
  deleteQuestion,
  getQuestion,
  getStudentDashboard,
  getSubmission,
  listQuestions,
  listSubmissions,
  updateQuestion,
};
