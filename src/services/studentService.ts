import { supabase } from '@/lib/supabase';
import {
  Assessment,
  Assignment,
  AssignmentSubmission,
  Question,
  Submission,
  User,
} from '@/types';

type ProfileRow = {
  id: string;
  auth_user_id: string;
  name: string;
  email: string;
  role: User['role'];
  avatar: string;
  university_id: string | null;
  university_name: string | null;
  college_id: string | null;
  college_name: string | null;
  college_code: string | null;
  department_id: string | null;
  department_name: string | null;
  status: User['status'];
  joined_date: string;
  phone: string | null;
  bio: string | null;
};

export interface StudentProfile extends User {
  batchIds: string[];
  batchName: string;
  enrollments: StudentEnrollment[];
}

export interface StudentEnrollment {
  batchId: string;
  batchName: string;
  enrolledAt: string;
}

export interface StudentProfileUpdate {
  name: string;
  avatar: string;
  phone: string;
  bio: string;
}

export interface StudentSubmission extends Submission {
  topic?: string;
  attemptNumber?: number;
}

export interface StudentExecutionLog {
  id: string;
  assessmentId?: string;
  questionId: string;
  questionTitle: string;
  studentId: string;
  batchId: string;
  language: string;
  code: string;
  status: Submission['status'];
  score: number;
  maxScore: number;
  totalTests: number;
  passedTests: number;
  executionTimeMs: number;
  memoryUsedMb: number;
  testCaseResults: Submission['testCaseResults'];
  errorMessage?: string;
  executedAt: string;
  attemptNumber?: number;
}

export interface StudentAssessment extends Omit<Assessment, 'submissionsCount'> {
  studentProgress: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  submittedQuestionIds: string[];
  studentScore: number;
}

export interface StudentWork extends Omit<AssignmentSubmission, 'studentName' | 'studentEmail'> {}

export interface StudentAssignment extends Omit<Assignment, 'submissionsCount' | 'totalStudents'> {
  allowedLanguages: string[];
  studentSubmission?: StudentWork;
}

export interface StudentClassSession {
  id: string;
  batchId: string;
  batchName: string;
  title: string;
  topic: string;
  description: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  status: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  meetUrl?: string;
  recordingUrl?: string;
}

export type StudentNotificationType =
  | 'live_class'
  | 'assessment_upcoming'
  | 'assignment_deadline'
  | 'assessment_result'
  | 'assignment_evaluation'
  | 'announcement';

export interface StudentNotification {
  id: string;
  type: StudentNotificationType;
  title: string;
  message: string;
  createdAt: string;
  readAt: string | null;
  entityType?: string;
  entityId?: string;
  actionUrl?: string;
}

export interface StudentNotificationPreferences {
  liveClassEnabled: boolean;
  assessmentUpcomingEnabled: boolean;
  assignmentDeadlineEnabled: boolean;
  assessmentResultsEnabled: boolean;
  assignmentEvaluationEnabled: boolean;
  instructorAnnouncementsEnabled: boolean;
  classReminderHours: number;
  assessmentReminderHours: number;
  assignmentReminderHours: number;
  emailNotificationsEnabled: boolean;
  emailClassAlertsEnabled: boolean;
  emailAssessmentAlertsEnabled: boolean;
  emailAssignmentAlertsEnabled: boolean;
  emailResultsEnabled: boolean;
  emailAnnouncementsEnabled: boolean;
}

export interface StudentPreferences {
  preferredLanguage: string;
  autocompleteEnabled: boolean;
  bracketGuidesEnabled: boolean;
  successSoundEnabled: boolean;
}

export interface StudentActivityDay {
  day: string;
  date: string;
  problems: number;
  score: number;
}

export interface StudentSummary {
  problemsSolved: number;
  submissions: number;
  acceptedSubmissions: number;
  acceptanceRate: number;
  averageScore: number | null;
  currentStreak: number;
  activeDays: number;
  xp: number;
  activity: StudentActivityDay[];
}

export interface StudentActivitySummary {
  currentStreak: number;
  activeDays: number;
  xp: number;
}

export interface StudentTopicPerformance {
  topic: string;
  score: number;
  submissions: number;
  averageRuntimeMs: number | null;
}

export interface StudentPerformanceData {
  topics: StudentTopicPerformance[];
  submissions: StudentSubmission[];
  averageRuntimeMs: number | null;
  currentStreak: number;
  activeDays: number;
  xp: number;
  averageScore: number | null;
}

const defaultPreferences: StudentPreferences = {
  preferredLanguage: 'typescript',
  autocompleteEnabled: true,
  bracketGuidesEnabled: true,
  successSoundEnabled: true,
};

const defaultNotificationPreferences: StudentNotificationPreferences = {
  liveClassEnabled: true,
  assessmentUpcomingEnabled: true,
  assignmentDeadlineEnabled: true,
  assessmentResultsEnabled: true,
  assignmentEvaluationEnabled: true,
  instructorAnnouncementsEnabled: true,
  classReminderHours: 24,
  assessmentReminderHours: 24,
  assignmentReminderHours: 24,
  emailNotificationsEnabled: false,
  emailClassAlertsEnabled: true,
  emailAssessmentAlertsEnabled: true,
  emailAssignmentAlertsEnabled: true,
  emailResultsEnabled: true,
  emailAnnouncementsEnabled: true,
};

const supportedAssignmentLanguages = ['javascript', 'typescript', 'python', 'cpp', 'java'];

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set the required VITE_SUPABASE environment variables.');
  }
  return supabase;
}

function throwOnError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function mapProfile(row: ProfileRow, enrollments: StudentEnrollment[]): StudentProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatar: row.avatar || '',
    universityId: row.university_id || undefined,
    universityName: row.university_name || undefined,
    collegeId: row.college_id || undefined,
    collegeName: row.college_name || undefined,
    collegeCode: row.college_code || undefined,
    departmentId: row.department_id || undefined,
    departmentName: row.department_name || undefined,
    status: row.status,
    joinedDate: row.joined_date,
    phone: row.phone || undefined,
    bio: row.bio || undefined,
    batchIds: enrollments.map((enrollment) => enrollment.batchId),
    batchName: enrollments.map((enrollment) => enrollment.batchName).join(', '),
    enrollments,
  };
}

function mapAssessment(row: Record<string, any>): StudentAssessment {
  const settings = row.settings || {};
  const proctoring = settings.proctoring || {};
  const now = Date.now();
  const start = new Date(row.start_time).getTime();
  const end = new Date(row.end_time).getTime();
  const status =
    row.status === 'COMPLETED' || row.status === 'EXPIRED'
      ? row.status
      : now < start
        ? 'UPCOMING'
        : now <= end
          ? 'IN_PROGRESS'
          : 'EXPIRED';

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    batchIds: row.batch_ids || [],
    questionIds: row.question_ids || [],
    durationMinutes: row.duration_minutes,
    maxAttempts: row.max_attempts,
    startTime: row.start_time,
    endTime: row.end_time,
    status,
    totalPoints: row.total_points,
    passPercentage: row.pass_percentage,
    settings: {
      shuffleQuestions: settings.shuffleQuestions ?? false,
      shuffleOptions: settings.shuffleOptions ?? false,
      negativeMarking: settings.negativeMarking ?? false,
      negativeMarkValue: settings.negativeMarkValue,
      sectionTiming: settings.sectionTiming ?? false,
      allowedLanguages: settings.allowedLanguages || [],
      accessibilityExtensionMinutes: settings.accessibilityExtensionMinutes,
      proctoring: {
        enableWebcam: proctoring.enableWebcam ?? false,
        fullscreenRequired: proctoring.fullscreenRequired ?? false,
        tabSwitchLimit: proctoring.tabSwitchLimit ?? 0,
        blockCopyPaste: proctoring.blockCopyPaste ?? false,
        trackAudio: proctoring.trackAudio ?? false,
      },
    },
    questionsCount: (row.question_ids || []).length,
    createdAt: row.created_at,
    authorName: row.author_name || undefined,
    studentProgress: 'NOT_STARTED',
    submittedQuestionIds: [],
    studentScore: 0,
  };
}

function mapQuestion(row: Record<string, any>): Question {
  const testCases = (row.question_test_cases || [])
    .filter((test: Record<string, any>) => !test.is_hidden)
    .sort((left: Record<string, any>, right: Record<string, any>) => left.sort_order - right.sort_order)
    .map((test: Record<string, any>) => ({
      id: test.id,
      input: test.input,
      expectedOutput: test.expected_output,
      isHidden: test.is_hidden,
      explanation: test.explanation || undefined,
      timeLimitMs: test.time_limit_ms,
      memoryLimitMb: test.memory_limit_mb,
    }));

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    type: row.type,
    topic: row.topic,
    subtopic: row.subtopic || undefined,
    difficulty: row.difficulty,
    languages: row.languages || [],
    points: row.points,
    isChallenge: row.is_challenge,
    timeLimitMs: row.time_limit_ms,
    memoryLimitMb: row.memory_limit_mb,
    authorId: row.author_id || undefined,
    authorName: row.author_name || undefined,
    status: row.status,
    description: row.description,
    examples: row.examples || [],
    constraints: row.constraints || [],
    starterCode: row.starter_code || {},
    testCases,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  };
}

function mapSubmission(row: Record<string, any>): StudentSubmission {
  const question = row.questions || {};
  const assessment = row.assessments || {};
  return {
    id: row.id,
    assessmentId: row.assessment_id || undefined,
    assessmentTitle: assessment.title || undefined,
    questionId: row.question_id,
    questionTitle: question.title || 'Question',
    topic: question.topic || undefined,
    studentId: row.student_id,
    batchId: row.batch_id || undefined,
    language: row.language,
    code: row.code,
    status: row.status,
    score: row.score,
    maxScore: row.max_score,
    totalPoints: row.max_score,
    totalTests: row.total_tests,
    passedTests: row.passed_tests,
    testsPassed: row.passed_tests,
    executionTimeMs: row.execution_time_ms,
    runtimeMs: row.execution_time_ms,
    memoryUsedMb: Number(row.memory_used_mb),
    memoryMB: Number(row.memory_used_mb),
    submittedAt: row.submitted_at,
    createdAt: row.submitted_at,
    testCaseResults: row.test_case_results || [],
    compilerMessage: row.compiler_message || undefined,
    runtimeError: row.runtime_error || undefined,
    manualMarks: row.manual_marks ?? undefined,
    evaluatorFeedback: row.evaluator_feedback || undefined,
    evaluatedBy: row.evaluated_by || undefined,
    evaluatedAt: row.evaluated_at || undefined,
  };
}

function toStudentAssignment(
  row: Record<string, any>,
  batchName: string,
  submission?: Record<string, any>
): StudentAssignment {
  const studentSubmission: StudentWork | undefined = submission
    ? {
        id: submission.id,
        assignmentId: submission.assignment_id,
        studentId: submission.student_id,
        submittedAt: submission.submitted_at,
        status: submission.status,
        grade: submission.grade ?? undefined,
        maxGrade: submission.max_grade,
        feedback: submission.feedback || undefined,
        content: submission.content,
        language: submission.language || undefined,
        fileName: submission.file_name || undefined,
      }
    : undefined;

  return {
    id: row.id,
    batchId: row.batch_id,
    batchName,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    totalPoints: row.total_points,
    status: row.status,
    allowedLanguages: Array.isArray(row.allowed_languages)
      ? row.allowed_languages.filter((language: string) => supportedAssignmentLanguages.includes(language))
      : supportedAssignmentLanguages,
    tags: row.tags || [],
    attachments: row.attachments || [],
    createdAt: row.created_at,
    studentSubmission,
  };
}

class StudentService {
  private profilePromise: Promise<StudentProfile> | null = null;
  private profileAuthId: string | null = null;

  async getProfile(): Promise<StudentProfile> {
    const client = requireSupabase();
    const { data: authData, error: authError } = await client.auth.getUser();
    throwOnError(authError);
    if (!authData.user) throw new Error('Sign in with your student account to view this page.');
    if (this.profilePromise && this.profileAuthId === authData.user.id) return this.profilePromise;

    this.profileAuthId = authData.user.id;
    this.profilePromise = (async () => {
      const { data: row, error } = await client
        .from('profiles')
        .select('*')
        .eq('auth_user_id', authData.user.id)
        .single();
      throwOnError(error);
      if (!row || row.role !== 'STUDENT') {
        throw new Error('The signed-in account does not have a student profile.');
      }

      const { data: enrollments, error: enrollmentError } = await client
        .from('batch_enrollments')
        .select('batch_id, enrolled_at, batches(name)')
        .eq('student_id', row.id);
      throwOnError(enrollmentError);

      const enrollmentDetails = (enrollments || []).map((item) => {
        const batch = item.batches as unknown as { name?: string } | null;
        return {
          batchId: item.batch_id,
          batchName: batch?.name || 'Batch',
          enrolledAt: item.enrolled_at,
        };
      });
      return mapProfile(row as ProfileRow, enrollmentDetails);
    })().catch((error: unknown) => {
      this.profilePromise = null;
      this.profileAuthId = null;
      throw error;
    });

    return this.profilePromise;
  }

  async updatePersonalProfile(updates: StudentProfileUpdate): Promise<StudentProfile> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const name = updates.name.trim();
    const avatar = updates.avatar.trim();
    const phone = updates.phone.trim();
    const bio = updates.bio.trim();

    if (!name || name.length > 120) {
      throw new Error('Name is required and must be 120 characters or fewer.');
    }
    if (avatar.length > 2048) {
      throw new Error('Profile photo URL must be 2048 characters or fewer.');
    }
    if (avatar) {
      let photoUrl: URL;
      try {
        photoUrl = new URL(avatar);
      } catch {
        throw new Error('Enter a valid HTTPS profile photo URL.');
      }
      if (photoUrl.protocol !== 'https:') {
        throw new Error('Profile photo URL must use HTTPS.');
      }
    }
    if (phone.length > 40) throw new Error('Phone number must be 40 characters or fewer.');
    if (bio.length > 500) throw new Error('Bio must be 500 characters or fewer.');

    const { error } = await client
      .from('profiles')
      .update({
        name,
        avatar,
        phone: phone || null,
        bio: bio || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.id);
    throwOnError(error);

    this.profilePromise = null;
    this.profileAuthId = null;
    return this.getProfile();
  }

  async getAssessments(): Promise<StudentAssessment[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    if (!profile.batchIds.length) return [];

    const { data, error } = await client
      .from('assessments')
      .select('*')
      .overlaps('batch_ids', profile.batchIds)
      .order('start_time', { ascending: true });
    throwOnError(error);
    const assessments = (data || []).map((row) => mapAssessment(row));
    if (!assessments.length) return [];

    const { data: submissionRows, error: submissionError } = await client
      .from('submissions')
      .select('assessment_id, question_id, score, submitted_at, id')
      .eq('student_id', profile.id)
      .in('assessment_id', assessments.map((assessment) => assessment.id))
      .order('submitted_at', { ascending: false })
      .order('id', { ascending: false });
    throwOnError(submissionError);

    const latestSubmissionByQuestion = new Map<string, Record<string, any>>();
    for (const row of submissionRows || []) {
      const key = `${row.assessment_id}:${row.question_id}`;
      if (!latestSubmissionByQuestion.has(key)) {
        latestSubmissionByQuestion.set(key, row);
      }
    }

    return assessments.map((assessment) => {
      const submittedQuestionIds = assessment.questionIds.filter((questionId) =>
        latestSubmissionByQuestion.has(`${assessment.id}:${questionId}`)
      );
      const studentScore = submittedQuestionIds.reduce(
        (score, questionId) =>
          score + Number(latestSubmissionByQuestion.get(`${assessment.id}:${questionId}`)?.score || 0),
        0
      );
      return {
        ...assessment,
        studentProgress: submittedQuestionIds.length === 0
          ? 'NOT_STARTED'
          : submittedQuestionIds.length === assessment.questionIds.length
            ? 'COMPLETED'
            : 'IN_PROGRESS',
        submittedQuestionIds,
        studentScore,
      };
    });
  }

  async getPublishedQuestions(): Promise<Question[]> {
    const client = requireSupabase();
    await this.getProfile();
    const { data, error } = await client
      .from('questions')
      .select('*, question_test_cases(*)')
      .eq('status', 'PUBLISHED')
      .order('created_at', { ascending: false });
    throwOnError(error);
    return (data || []).map((row) => mapQuestion(row));
  }

  async getAssessmentQuestions(assessmentId: string): Promise<{ assessment: StudentAssessment; questions: Question[] }> {
    const client = requireSupabase();
    const assessments = await this.getAssessments();
    const assessment = assessments.find((item) => item.id === assessmentId);
    if (!assessment) throw new Error('Assessment not found or not assigned to your batch.');
    if (assessment.status !== 'IN_PROGRESS') {
      throw new Error(
        assessment.status === 'UPCOMING'
          ? 'This assessment is not open yet.'
          : 'This assessment is no longer available.'
      );
    }
    if (!assessment.questionIds.length) return { assessment, questions: [] };

    const { data: questionRows, error } = await client
      .from('questions')
      .select('*, question_test_cases(*)')
      .in('id', assessment.questionIds)
      .eq('status', 'PUBLISHED');
    throwOnError(error);

    const questions = (questionRows || []).map((row) => mapQuestion(row));

    questions.sort(
      (left, right) =>
        assessment.questionIds.indexOf(left.id) - assessment.questionIds.indexOf(right.id)
    );
    return { assessment, questions };
  }

  async getSubmissions(): Promise<StudentSubmission[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { data, error } = await client
      .from('submissions')
      .select('*, questions(title, topic), assessments(title)')
      .eq('student_id', profile.id)
      .order('submitted_at', { ascending: false })
      .order('id', { ascending: false });
    throwOnError(error);
    const rows = data || [];
    const attemptsPerQuestion = new Map<string, number>();
    for (const row of rows) {
      attemptsPerQuestion.set(row.question_id, (attemptsPerQuestion.get(row.question_id) || 0) + 1);
    }

    const seenAttempts = new Map<string, number>();
    return rows.map((row) => {
      const currentAttempt = seenAttempts.get(row.question_id) || 0;
      seenAttempts.set(row.question_id, currentAttempt + 1);
      return {
        ...mapSubmission(row),
        attemptNumber: (attemptsPerQuestion.get(row.question_id) || 1) - currentAttempt,
      };
    });
  }

  async getSubmission(id: string): Promise<StudentSubmission | null> {
    const submissions = await this.getSubmissions();
    return submissions.find((item) => item.id === id) || null;
  }

  async getExecutionLogs(): Promise<StudentExecutionLog[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { data, error } = await client
      .from('student_execution_logs')
      .select('*, questions(title)')
      .eq('student_id', profile.id)
      .order('executed_at', { ascending: false })
      .order('id', { ascending: false });
    throwOnError(error);

    const rows = data || [];
    const totals = new Map<string, number>();
    for (const row of rows) {
      totals.set(row.question_id, (totals.get(row.question_id) || 0) + 1);
    }
    const seen = new Map<string, number>();

    return rows.map((row) => {
      const currentAttempt = seen.get(row.question_id) || 0;
      seen.set(row.question_id, currentAttempt + 1);
      const question = row.questions || {};
      return {
        id: row.id,
        assessmentId: row.assessment_id || undefined,
        questionId: row.question_id,
        questionTitle: question.title || 'Question',
        studentId: row.student_id,
        batchId: row.batch_id,
        language: row.language,
        code: row.code,
        status: row.status,
        score: row.score,
        maxScore: row.max_score,
        totalTests: row.total_tests,
        passedTests: row.passed_tests,
        executionTimeMs: row.execution_time_ms,
        memoryUsedMb: Number(row.memory_used_mb),
        testCaseResults: row.test_case_results || [],
        errorMessage: row.error_message || undefined,
        executedAt: row.executed_at,
        attemptNumber: (totals.get(row.question_id) || 1) - currentAttempt,
      };
    });
  }

  async createExecutionLog(
    execution: Omit<StudentExecutionLog, 'id' | 'studentId' | 'questionTitle' | 'executedAt' | 'attemptNumber' | 'batchId'>
  ): Promise<void> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    let batchId = profile.batchIds[0];

    if (execution.assessmentId) {
      const assessment = (await this.getAssessments()).find(
        (item) => item.id === execution.assessmentId
      );
      if (!assessment || !assessment.questionIds.includes(execution.questionId)) {
        throw new Error('The question is not part of an assessment assigned to your batches.');
      }
      if (assessment.status !== 'IN_PROGRESS') {
        throw new Error('This assessment is not currently accepting executions.');
      }
      const assessmentBatchId = assessment.batchIds.find((id) => profile.batchIds.includes(id));
      if (!assessmentBatchId) throw new Error('You are not enrolled in an assessment batch.');
      batchId = assessmentBatchId;
    }

    if (!batchId) throw new Error('Enroll in a batch before running assessment code.');
    const { error } = await client.from('student_execution_logs').insert({
      student_id: profile.id,
      assessment_id: execution.assessmentId || null,
      question_id: execution.questionId,
      batch_id: batchId,
      language: execution.language,
      code: execution.code,
      status: execution.status,
      score: execution.score,
      max_score: execution.maxScore,
      total_tests: execution.totalTests,
      passed_tests: execution.passedTests,
      execution_time_ms: execution.executionTimeMs,
      memory_used_mb: execution.memoryUsedMb,
      test_case_results: execution.testCaseResults || [],
      error_message: execution.errorMessage || null,
    });
    throwOnError(error);
  }

  async createSubmission(
    submission: Omit<Submission, 'id' | 'submittedAt' | 'createdAt' | 'studentId'>
  ): Promise<StudentSubmission> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    let batchId = profile.batchIds[0] || null;
    if (submission.assessmentId) {
      const assessment = (await this.getAssessments()).find(
        (item) => item.id === submission.assessmentId
      );
      if (!assessment || !assessment.questionIds.includes(submission.questionId)) {
        throw new Error('The question is not part of an assessment assigned to your batches.');
      }
      if (assessment.status !== 'IN_PROGRESS') {
        throw new Error('This assessment is not currently accepting submissions.');
      }
      batchId = assessment.batchIds.find((id) => profile.batchIds.includes(id)) || null;
      if (!batchId) throw new Error('You are not enrolled in an assessment batch.');
    }
    const payload = {
      assessment_id: submission.assessmentId || null,
      question_id: submission.questionId,
      student_id: profile.id,
      batch_id: batchId,
      language: submission.language,
      code: submission.code || '',
      status: submission.status,
      score: submission.score,
      max_score: submission.maxScore ?? submission.totalPoints ?? 0,
      total_tests: submission.totalTests,
      passed_tests: submission.passedTests ?? submission.testsPassed ?? 0,
      execution_time_ms: submission.executionTimeMs ?? submission.runtimeMs ?? 0,
      memory_used_mb: submission.memoryUsedMb ?? submission.memoryMB ?? 0,
      test_case_results: submission.testCaseResults || [],
      compiler_message: submission.compilerMessage || null,
      runtime_error: submission.runtimeError || null,
    };
    const { data, error } = await client
      .from('submissions')
      .insert(payload)
      .select('*, questions(title, topic), assessments(title)')
      .single();
    throwOnError(error);
    return mapSubmission(data);
  }

  async getAssignments(): Promise<StudentAssignment[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    if (!profile.batchIds.length) return [];

    const { data: rows, error } = await client
      .from('assignments')
      .select('*, batches(name)')
      .in('batch_id', profile.batchIds)
      .neq('status', 'DRAFT')
      .order('due_date', { ascending: true });
    throwOnError(error);
    if (!rows?.length) return [];

    const { data: submissions, error: submissionsError } = await client
      .from('assignment_submissions')
      .select('*')
      .eq('student_id', profile.id)
      .in('assignment_id', rows.map((row) => row.id));
    throwOnError(submissionsError);

    const byAssignment = new Map((submissions || []).map((item) => [item.assignment_id, item]));
    return rows.map((row) => {
      const batch = row.batches as unknown as { name?: string } | null;
      return toStudentAssignment(row, batch?.name || '', byAssignment.get(row.id));
    });
  }

  async submitAssignment(assignmentId: string, content: string, language: string): Promise<AssignmentSubmission> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const assignment = (await this.getAssignments()).find((item) => item.id === assignmentId);
    if (!assignment) throw new Error('Assignment not found or not assigned to your batch.');
    if (assignment.status !== 'ACTIVE') throw new Error('This assignment is not accepting submissions.');
    if (assignment.studentSubmission) throw new Error('You have already submitted this assignment.');
    if (!assignment.allowedLanguages.includes(language)) {
      throw new Error('The selected programming language is not allowed for this assignment.');
    }
    if (!content.trim()) throw new Error('Add your code solution before submitting.');
    const status = new Date(assignment.dueDate) < new Date() ? 'LATE' : 'SUBMITTED';
    const { data, error } = await client
      .from('assignment_submissions')
      .insert({
        assignment_id: assignmentId,
        student_id: profile.id,
        status,
        max_grade: assignment.totalPoints,
        content: content.trim(),
        language,
      })
      .select('*')
      .single();
    throwOnError(error);
    return {
      id: data.id,
      assignmentId: data.assignment_id,
      studentId: data.student_id,
      studentName: profile.name,
      studentEmail: profile.email,
      submittedAt: data.submitted_at,
      status: data.status,
      grade: data.grade ?? undefined,
      maxGrade: data.max_grade,
      feedback: data.feedback || undefined,
      content: data.content,
      language: data.language || undefined,
      fileName: data.file_name || undefined,
    };
  }

  async getNotifications(): Promise<StudentNotification[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { error: syncError } = await client.rpc('sync_student_notification_reminders');
    throwOnError(syncError);
    const { data, error } = await client
      .from('student_notifications')
      .select('*')
      .eq('student_id', profile.id)
      .order('created_at', { ascending: false });
    throwOnError(error);
    return (data || []).map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      message: row.message,
      createdAt: row.created_at,
      readAt: row.read_at,
      entityType: row.entity_type || undefined,
      entityId: row.entity_id || undefined,
      actionUrl: row.action_url || undefined,
    }));
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { error } = await client
      .from('student_notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('student_id', profile.id)
      .is('read_at', null);
    throwOnError(error);
  }

  async markAllNotificationsRead(): Promise<void> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { error } = await client
      .from('student_notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('student_id', profile.id)
      .is('read_at', null);
    throwOnError(error);
  }

  async getNotificationPreferences(): Promise<StudentNotificationPreferences> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { data, error } = await client
      .from('student_notification_preferences')
      .select('*')
      .eq('user_id', profile.id)
      .maybeSingle();
    throwOnError(error);
    if (!data) return defaultNotificationPreferences;
    return {
      liveClassEnabled: data.live_class_enabled,
      assessmentUpcomingEnabled: data.assessment_upcoming_enabled,
      assignmentDeadlineEnabled: data.assignment_deadline_enabled,
      assessmentResultsEnabled: data.assessment_results_enabled,
      assignmentEvaluationEnabled: data.assignment_evaluation_enabled,
      instructorAnnouncementsEnabled: data.instructor_announcements_enabled,
      classReminderHours: data.class_reminder_hours,
      assessmentReminderHours: data.assessment_reminder_hours,
      assignmentReminderHours: data.assignment_reminder_hours,
      emailNotificationsEnabled: data.email_notifications_enabled ?? false,
      emailClassAlertsEnabled: data.email_class_alerts_enabled ?? true,
      emailAssessmentAlertsEnabled: data.email_assessment_alerts_enabled ?? true,
      emailAssignmentAlertsEnabled: data.email_assignment_alerts_enabled ?? true,
      emailResultsEnabled: data.email_results_enabled ?? true,
      emailAnnouncementsEnabled: data.email_announcements_enabled ?? true,
    };
  }

  async updateNotificationPreferences(preferences: StudentNotificationPreferences): Promise<void> {
    const reminderHours = [
      preferences.classReminderHours,
      preferences.assessmentReminderHours,
      preferences.assignmentReminderHours,
    ];
    if (reminderHours.some((hours) => !Number.isInteger(hours) || hours < 1 || hours > 168)) {
      throw new Error('Reminder intervals must be whole numbers between 1 and 168 hours.');
    }

    const client = requireSupabase();
    const profile = await this.getProfile();
    const { error } = await client.from('student_notification_preferences').upsert(
      {
        user_id: profile.id,
        live_class_enabled: preferences.liveClassEnabled,
        assessment_upcoming_enabled: preferences.assessmentUpcomingEnabled,
        assignment_deadline_enabled: preferences.assignmentDeadlineEnabled,
        assessment_results_enabled: preferences.assessmentResultsEnabled,
        assignment_evaluation_enabled: preferences.assignmentEvaluationEnabled,
        instructor_announcements_enabled: preferences.instructorAnnouncementsEnabled,
        class_reminder_hours: preferences.classReminderHours,
        assessment_reminder_hours: preferences.assessmentReminderHours,
        assignment_reminder_hours: preferences.assignmentReminderHours,
        email_notifications_enabled: preferences.emailNotificationsEnabled,
        email_class_alerts_enabled: preferences.emailClassAlertsEnabled,
        email_assessment_alerts_enabled: preferences.emailAssessmentAlertsEnabled,
        email_assignment_alerts_enabled: preferences.emailAssignmentAlertsEnabled,
        email_results_enabled: preferences.emailResultsEnabled,
        email_announcements_enabled: preferences.emailAnnouncementsEnabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    throwOnError(error);
  }

  async getPreferences(): Promise<StudentPreferences> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { data, error } = await client
      .from('student_preferences')
      .select('*')
      .eq('user_id', profile.id)
      .maybeSingle();
    throwOnError(error);
    if (!data) return defaultPreferences;
    return {
      preferredLanguage: data.preferred_language,
      autocompleteEnabled: data.autocomplete_enabled,
      bracketGuidesEnabled: data.bracket_guides_enabled,
      successSoundEnabled: data.success_sound_enabled,
    };
  }

  async updatePreferences(preferences: StudentPreferences): Promise<void> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    const { error } = await client.from('student_preferences').upsert(
      {
        user_id: profile.id,
        preferred_language: preferences.preferredLanguage,
        autocomplete_enabled: preferences.autocompleteEnabled,
        bracket_guides_enabled: preferences.bracketGuidesEnabled,
        success_sound_enabled: preferences.successSoundEnabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    throwOnError(error);
  }

  async getActivitySummary(): Promise<StudentActivitySummary> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('get_student_activity_summary');
    throwOnError(error);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error('Student activity summary was not returned by Supabase.');
    return {
      currentStreak: Number(row.current_streak),
      activeDays: Number(row.active_days),
      xp: Number(row.xp),
    };
  }

  async getSummary(submissionRows?: StudentSubmission[]): Promise<StudentSummary> {
    const submissions = submissionRows || await this.getSubmissions();
    const activitySummary = await this.getActivitySummary();
    const accepted = submissions.filter((submission) => submission.status === 'ACCEPTED');
    const solved = new Set(accepted.map((submission) => submission.questionId));
    const now = new Date();
    const activity = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      const daySubmissions = submissions.filter((item) => item.submittedAt.slice(0, 10) === key);
      return {
        day: date.toLocaleDateString(undefined, { weekday: 'short' }),
        date: key,
        problems: new Set(
          daySubmissions.filter((item) => item.status === 'ACCEPTED').map((item) => item.questionId)
        ).size,
        score: daySubmissions.length
          ? Math.round(daySubmissions.reduce((sum, item) => sum + item.score, 0) / daySubmissions.length)
          : 0,
      };
    });

    const latestByAssessmentQuestion = new Map<string, StudentSubmission>();
    for (const submission of submissions) {
      if (!submission.assessmentId || !submission.maxScore) continue;
      const key = `${submission.assessmentId}:${submission.questionId}`;
      if (!latestByAssessmentQuestion.has(key)) latestByAssessmentQuestion.set(key, submission);
    }
    const scoresByAssessment = new Map<string, { score: number; maxScore: number }>();
    for (const submission of latestByAssessmentQuestion.values()) {
      const assessmentId = submission.assessmentId;
      if (!assessmentId) continue;
      const current = scoresByAssessment.get(assessmentId) || { score: 0, maxScore: 0 };
      current.score += submission.score;
      current.maxScore += submission.maxScore || 0;
      scoresByAssessment.set(assessmentId, current);
    }
    const assessmentScores = Array.from(scoresByAssessment.values());

    return {
      problemsSolved: solved.size,
      submissions: submissions.length,
      acceptedSubmissions: accepted.length,
      acceptanceRate: submissions.length ? Math.round((accepted.length / submissions.length) * 100) : 0,
      averageScore: assessmentScores.length
        ? assessmentScores.reduce(
            (sum, item) => sum + (item.score / item.maxScore) * 100,
            0
          ) / assessmentScores.length
        : null,
      currentStreak: activitySummary.currentStreak,
      activeDays: activitySummary.activeDays,
      xp: activitySummary.xp,
      activity,
    };
  }

  async getPerformance(): Promise<StudentPerformanceData> {
    const [submissions, activitySummary] = await Promise.all([
      this.getSubmissions(),
      this.getActivitySummary(),
    ]);
    const groups = new Map<string, StudentSubmission[]>();
    for (const submission of submissions) {
      const topic = submission.topic || 'Uncategorized';
      groups.set(topic, [...(groups.get(topic) || []), submission]);
    }

    const topics = Array.from(groups, ([topic, records]) => {
      const maxScore = records.reduce((sum, item) => sum + (item.maxScore || 0), 0);
      const earned = records.reduce((sum, item) => sum + item.score, 0);
      const timed = records.filter((item) => (item.executionTimeMs || 0) > 0);
      return {
        topic,
        score: maxScore ? Math.round((earned / maxScore) * 100) : 0,
        submissions: records.length,
        averageRuntimeMs: timed.length
          ? Math.round(timed.reduce((sum, item) => sum + (item.executionTimeMs || 0), 0) / timed.length)
          : null,
      };
    }).sort((left, right) => right.submissions - left.submissions);
    const timed = submissions.filter((item) => (item.executionTimeMs || 0) > 0);
    const scored = submissions.filter((item) => (item.maxScore || 0) > 0);

    return {
      topics,
      submissions,
      averageRuntimeMs: timed.length
        ? Math.round(timed.reduce((sum, item) => sum + (item.executionTimeMs || 0), 0) / timed.length)
        : null,
      currentStreak: activitySummary.currentStreak,
      activeDays: activitySummary.activeDays,
      xp: activitySummary.xp,
      averageScore: scored.length
        ? Math.round(
            scored.reduce((sum, item) => sum + (item.score / (item.maxScore || 1)) * 100, 0) /
              scored.length
          )
        : null,
    };
  }

  async joinBatchByCode(batchCode: string): Promise<{ batchId: string; batchName: string; batchCode: string }> {
    const client = requireSupabase();
    const cleanCode = batchCode.trim().toUpperCase();
    if (!cleanCode) throw new Error('Enter a batch code.');

    const { data, error } = await client.rpc('student_join_batch_by_code', {
      p_batch_code: cleanCode,
    });
    throwOnError(error);

    const row = (Array.isArray(data) ? data[0] : data) as
      | { batch_id: string; batch_name: string; batch_code: string }
      | undefined;
    if (!row?.batch_id) throw new Error('Unable to join batch.');

    this.profilePromise = null;
    this.profileAuthId = null;

    return {
      batchId: row.batch_id,
      batchName: row.batch_name,
      batchCode: row.batch_code,
    };
  }

  async getClassSessions(): Promise<StudentClassSession[]> {
    const client = requireSupabase();
    const profile = await this.getProfile();
    if (!profile.batchIds.length) return [];

    const { data: rows, error } = await client
      .from('class_sessions')
      .select('*, batches(name)')
      .in('batch_id', profile.batchIds)
      .neq('status', 'CANCELLED')
      .order('scheduled_date', { ascending: true })
      .order('scheduled_time', { ascending: true });
    throwOnError(error);

    return (rows || []).map((row: Record<string, any>) => {
      const batch = row.batches as { name?: string } | null;
      return {
        id: row.id,
        batchId: row.batch_id,
        batchName: batch?.name || '',
        title: row.title,
        topic: row.topic || '',
        description: row.description || '',
        scheduledDate: row.scheduled_date,
        scheduledTime: row.scheduled_time,
        durationMinutes: row.duration_minutes ?? 60,
        status: row.status,
        meetUrl: row.meet_url || undefined,
        recordingUrl: row.recording_url || undefined,
      };
    });
  }
}

export const studentService = new StudentService();